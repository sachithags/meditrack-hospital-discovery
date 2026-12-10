export interface ColumnDefinition {
  name: string;
  type: string;
  nullable: boolean;
  defaultValue: string | null;
  autoIncrement: boolean;
  onUpdate: string | null;
}

export interface IndexDefinition {
  name: string;
  unique: boolean;
  columns: string[];
}

export interface ForeignKeyDefinition {
  name: string;
  columns: string[];
  referencedTable: string;
  referencedColumns: string[];
  deleteRule: string;
  updateRule: string;
}

export interface TableDefinition {
  name: string;
  columns: ColumnDefinition[];
  indexes: IndexDefinition[];
  foreignKeys: ForeignKeyDefinition[];
}

export type MigrationOperation =
  | { kind: 'createTable'; definition: TableDefinition }
  | { kind: 'addColumn'; table: string; definition: ColumnDefinition }
  | { kind: 'addIndex'; table: string; definition: IndexDefinition }
  | { kind: 'addForeignKey'; table: string; definition: ForeignKeyDefinition }
  | { kind: 'modifyColumn'; table: string; definition: ColumnDefinition };

export interface MigrationObjectStore {
  getTableDefinition(table: string): Promise<TableDefinition | null>;
  executeDdl(sql: string): Promise<void>;
}

export type ForwardColumnDefinitions = ReadonlyMap<string, readonly ColumnDefinition[]>;

const unquoteIdentifier = (value: string): string => value.trim().replace(/^`|`$/g, '');

const splitTopLevel = (value: string): string[] => {
  const parts: string[] = [];
  let start = 0;
  let depth = 0;
  let quote: string | null = null;
  for (let index = 0; index < value.length; index += 1) {
    const char = value[index];
    if (quote) {
      if (char === quote && value[index + 1] === quote && quote !== '`') {
        index += 1;
      } else if (char === quote && value[index - 1] !== '\\') {
        quote = null;
      }
      continue;
    }
    if (char === "'" || char === '"' || char === '`') {
      quote = char;
    } else if (char === '(') {
      depth += 1;
    } else if (char === ')') {
      depth -= 1;
    } else if (char === ',' && depth === 0) {
      parts.push(value.slice(start, index).trim());
      start = index + 1;
    }
  }
  const last = value.slice(start).trim();
  if (last) parts.push(last);
  return parts;
};

const findClosingParenthesis = (sql: string, openAt: number): number => {
  let depth = 0;
  let quote: string | null = null;
  for (let index = openAt; index < sql.length; index += 1) {
    const char = sql[index];
    if (quote) {
      if (char === quote && sql[index + 1] === quote && quote !== '`') {
        index += 1;
      } else if (char === quote && sql[index - 1] !== '\\') {
        quote = null;
      }
      continue;
    }
    if (char === "'" || char === '"' || char === '`') quote = char;
    else if (char === '(') depth += 1;
    else if (char === ')' && --depth === 0) return index;
  }
  throw new Error('Invalid migration SQL: unmatched parenthesis.');
};

const compactSql = (value: string): string => {
  let result = '';
  let quote: string | null = null;
  for (let index = 0; index < value.length; index += 1) {
    const char = value[index];
    if (quote) {
      result += char;
      if (char === quote && value[index + 1] === quote && quote !== '`') {
        result += value[index + 1];
        index += 1;
      } else if (char === quote && value[index - 1] !== '\\') {
        quote = null;
      }
    } else if (char === "'" || char === '"') {
      quote = char;
      result += char;
    } else if (char === '`') {
      // Identifiers are compared without MySQL's optional quoting.
    } else if (!/\s/.test(char)) {
      result += char.toLowerCase();
    }
  }
  return result;
};

export const normalizeColumnType = (value: string): string => compactSql(value);

const isStringColumnType = (columnType: string | undefined): boolean =>
  columnType !== undefined && /^(?:char|varchar|tinytext|text|mediumtext|longtext|enum|set|binary|varbinary|tinyblob|blob|mediumblob|longblob)\b/i.test(columnType.trim());

const normalizeDefault = (
  value: string | null,
  columnType?: string,
  source: 'sql' | 'metadata' = 'sql',
): string | null => {
  if (value === null) return null;
  const unquote = (candidate: string): string | null => {
    const quote = candidate[0];
    if ((quote === "'" || quote === '"') && candidate[candidate.length - 1] === quote) {
      const literal = candidate.slice(1, -1);
      return quote === "'" ? literal.replace(/''/g, "'") : literal.replace(/""/g, '"');
    }
    return null;
  };
  if (source === 'metadata' && isStringColumnType(columnType)) {
    // TiDB returns string defaults as values, not SQL tokens. Their quotes and whitespace may be data.
    return value;
  }
  const trimmed = value.trim();
  const literal = unquote(trimmed);
  if (literal !== null) return literal;
  if (source === 'sql' && /^NULL$/i.test(trimmed)) return null;
  if (isStringColumnType(columnType)) return trimmed;
  if (/^NULL$/i.test(trimmed)) return null;
  if (/^CURRENT_TIMESTAMP(?:\(\d+\))?$/i.test(trimmed)) return trimmed.toLowerCase();
  if (/^[-+]?\d+(?:\.\d+)?$/.test(trimmed)) return trimmed;
  // TiDB may return unquoted non-expression defaults; preserve their case and contents.
  return trimmed;
};

export const normalizeColumnDefault = (value: string | null, columnType?: string): string | null =>
  normalizeDefault(value, columnType, 'metadata');

const parseColumn = (part: string): ColumnDefinition & { primary: boolean; unique: boolean } => {
  const match = part.match(/^(`?[\w$]+`?)\s+([a-z]+\s*\([^)]*\)|[a-z]+)\s*(.*)$/i);
  if (!match) throw new Error(`Unsupported migration column definition: ${part}`);
  const [, rawName, rawType, options] = match;
  const primary = /\bPRIMARY\s+KEY\b/i.test(options);
  const defaultMatch = options.match(/\bDEFAULT\s+('(?:''|[^'])*'|CURRENT_TIMESTAMP(?:\(\d+\))?|NULL|[-+]?\d+(?:\.\d+)?)/i);
  const onUpdateMatch = options.match(/\bON\s+UPDATE\s+(CURRENT_TIMESTAMP(?:\(\d+\))?)/i);
  return {
    name: unquoteIdentifier(rawName),
    type: compactSql(rawType),
    nullable: !primary && !/\bNOT\s+NULL\b/i.test(options),
    defaultValue: defaultMatch ? normalizeDefault(defaultMatch[1], rawType) : null,
    autoIncrement: /\bAUTO_INCREMENT\b/i.test(options),
    onUpdate: onUpdateMatch ? compactSql(onUpdateMatch[1]) : null,
    primary,
    unique: !primary && /\bUNIQUE\b/i.test(options),
  };
};

const parseColumnsList = (value: string): string[] => splitTopLevel(value).map(unquoteIdentifier);

const parseForeignKey = (part: string): ForeignKeyDefinition | null => {
  const match = part.match(
    /^CONSTRAINT\s+(`?[\w$]+`?)\s+FOREIGN\s+KEY\s*\(([^)]*)\)\s+REFERENCES\s+(`?[\w$]+`?)\s*\(([^)]*)\)([\s\S]*)$/i,
  );
  if (!match) return null;
  const [, rawName, columns, rawReferencedTable, referencedColumns, options] = match;
  const deleteMatch = options.match(/\bON\s+DELETE\s+(RESTRICT|CASCADE|SET\s+NULL|NO\s+ACTION)/i);
  const updateMatch = options.match(/\bON\s+UPDATE\s+(RESTRICT|CASCADE|SET\s+NULL|NO\s+ACTION)/i);
  return {
    name: unquoteIdentifier(rawName),
    columns: parseColumnsList(columns),
    referencedTable: unquoteIdentifier(rawReferencedTable),
    referencedColumns: parseColumnsList(referencedColumns),
    deleteRule: (deleteMatch?.[1] ?? 'RESTRICT').trim().toUpperCase().replace(/\s+/g, ' '),
    updateRule: (updateMatch?.[1] ?? 'NO ACTION').trim().toUpperCase().replace(/\s+/g, ' '),
  };
};

const parseIndex = (part: string): IndexDefinition | null => {
  const primary = part.match(/^PRIMARY\s+KEY\s*\(([^)]*)\)/i);
  if (primary) return { name: 'PRIMARY', unique: true, columns: parseColumnsList(primary[1]) };
  const index = part.match(/^(UNIQUE\s+)?(?:KEY|INDEX)\s+(`?[\w$]+`?)\s*\(([^)]*)\)/i);
  if (!index) return null;
  return {
    name: unquoteIdentifier(index[2]),
    unique: Boolean(index[1]),
    columns: parseColumnsList(index[3]),
  };
};

const addImplicitForeignKeyIndexes = (definition: TableDefinition): void => {
  for (const foreignKey of definition.foreignKeys) {
    const covered = definition.indexes.some((index) =>
      foreignKey.columns.every((column, position) => index.columns[position] === column),
    );
    if (!covered) {
      definition.indexes.push({ name: foreignKey.name, unique: false, columns: foreignKey.columns });
    }
  }
};

export const parseCreateTable = (sql: string): TableDefinition => {
  const match = sql.match(/^CREATE\s+TABLE\s+IF\s+NOT\s+EXISTS\s+(`?[\w$]+`?)\s*\(/i);
  if (!match) throw new Error('Unsupported migration SQL: expected CREATE TABLE IF NOT EXISTS.');
  const openAt = sql.indexOf('(', match[0].length - 1);
  const closeAt = findClosingParenthesis(sql, openAt);
  const definition: TableDefinition = {
    name: unquoteIdentifier(match[1]),
    columns: [],
    indexes: [],
    foreignKeys: [],
  };
  for (const part of splitTopLevel(sql.slice(openAt + 1, closeAt))) {
    const foreignKey = parseForeignKey(part);
    if (foreignKey) {
      definition.foreignKeys.push(foreignKey);
      continue;
    }
    const index = parseIndex(part);
    if (index) {
      definition.indexes.push(index);
      continue;
    }
    const column = parseColumn(part);
    const { primary, unique, ...columnDefinition } = column;
    definition.columns.push(columnDefinition);
    if (primary) definition.indexes.push({ name: 'PRIMARY', unique: true, columns: [column.name] });
    else if (unique) definition.indexes.push({ name: column.name, unique: true, columns: [column.name] });
  }
  addImplicitForeignKeyIndexes(definition);
  return definition;
};

export const parseMigrationOperation = (sql: string): MigrationOperation => {
  if (/^CREATE\s+TABLE\s+IF\s+NOT\s+EXISTS\b/i.test(sql)) {
    return { kind: 'createTable', definition: parseCreateTable(sql) };
  }
  const tableMatch = sql.match(/^ALTER\s+TABLE\s+(`?[\w$]+`?)\s+([\s\S]+)$/i);
  if (!tableMatch) throw new Error('Unsupported migration SQL statement.');
  const table = unquoteIdentifier(tableMatch[1]);
  const change = tableMatch[2].trim().replace(/;\s*$/, '');
  const addColumn = change.match(/^ADD\s+COLUMN\s+([\s\S]+)$/i);
  if (addColumn) {
    const { primary: _primary, unique: _unique, ...definition } = parseColumn(addColumn[1]);
    return { kind: 'addColumn', table, definition };
  }
  const addedDefinition = change.replace(/^ADD\s+/i, '');
  const addIndex = addedDefinition.match(/^(UNIQUE\s+)?(?:KEY|INDEX)\s+(`?[\w$]+`?)\s*\(([^)]*)\)$/i);
  if (addIndex) {
    return {
      kind: 'addIndex',
      table,
      definition: { name: unquoteIdentifier(addIndex[2]), unique: Boolean(addIndex[1]), columns: parseColumnsList(addIndex[3]) },
    };
  }
  const addConstraint = parseForeignKey(addedDefinition);
  if (addConstraint) return { kind: 'addForeignKey', table, definition: addConstraint };
  const modifyColumn = change.match(/^MODIFY\s+COLUMN\s+([\s\S]+)$/i);
  if (modifyColumn) {
    const { primary: _primary, unique: _unique, ...definition } = parseColumn(modifyColumn[1]);
    return { kind: 'modifyColumn', table, definition };
  }
  throw new Error(`Unsupported migration ALTER operation: ${change}`);
};

const sameColumn = (left: ColumnDefinition, right: ColumnDefinition): boolean =>
  left.name === right.name && left.type === right.type && left.nullable === right.nullable &&
  left.defaultValue === right.defaultValue && left.autoIncrement === right.autoIncrement && left.onUpdate === right.onUpdate;

const sameIndex = (left: IndexDefinition, right: IndexDefinition): boolean =>
  left.name === right.name && left.unique === right.unique &&
  left.columns.join('\0') === right.columns.join('\0');

const sameForeignKey = (left: ForeignKeyDefinition, right: ForeignKeyDefinition): boolean =>
  left.name === right.name && left.columns.join('\0') === right.columns.join('\0') &&
  left.referencedTable === right.referencedTable && left.referencedColumns.join('\0') === right.referencedColumns.join('\0') &&
  left.deleteRule === right.deleteRule && left.updateRule === right.updateRule;

const sameTable = (
  left: TableDefinition,
  right: TableDefinition,
  forwardColumnDefinitions: ForwardColumnDefinitions,
): boolean => {
  if (left.name !== right.name || left.columns.length !== right.columns.length) return false;
  if (!left.columns.every((column, index) => {
    const expected = right.columns[index];
    if (sameColumn(column, expected)) return true;
    return (forwardColumnDefinitions.get(`${right.name}.${expected.name}`) ?? [])
      .some((forwardDefinition) => sameColumn(column, forwardDefinition));
  })) return false;
  if (left.indexes.length !== right.indexes.length || !left.indexes.every((index) => {
    const other = right.indexes.find((candidate) => candidate.name === index.name);
    return other !== undefined && sameIndex(index, other);
  })) return false;
  return left.foreignKeys.length === right.foreignKeys.length && left.foreignKeys.every((foreignKey) => {
    const other = right.foreignKeys.find((candidate) => candidate.name === foreignKey.name);
    return other !== undefined && sameForeignKey(foreignKey, other);
  });
};

const enumValues = (type: string): string[] | null => {
  const match = type.match(/^enum\((.*)\)$/i);
  if (!match) return null;
  return splitTopLevel(match[1]).map((value) => normalizeDefault(value) ?? '');
};

const canExtendEnum = (current: ColumnDefinition, target: ColumnDefinition): boolean => {
  if (current.name !== target.name || current.nullable !== target.nullable ||
    current.defaultValue !== target.defaultValue || current.autoIncrement !== target.autoIncrement ||
    current.onUpdate !== target.onUpdate) return false;
  const currentValues = enumValues(current.type);
  const targetValues = enumValues(target.type);
  return currentValues !== null && targetValues !== null && currentValues.length < targetValues.length &&
    currentValues.every((value, index) => value === targetValues[index]);
};

const conflict = (object: string): Error => new Error(`Schema conflict: existing ${object} does not match the migration definition.`);

export const reconcileMigrationStatement = async (
  store: MigrationObjectStore,
  sql: string,
  forwardColumnDefinitions: ForwardColumnDefinitions = new Map(),
): Promise<'created' | 'added' | 'modified' | 'skipped'> => {
  const operation = parseMigrationOperation(sql);
  if (operation.kind === 'createTable') {
    const existing = await store.getTableDefinition(operation.definition.name);
    if (existing) {
      if (!sameTable(existing, operation.definition, forwardColumnDefinitions)) throw conflict(`table ${operation.definition.name}`);
      return 'skipped';
    }
    await store.executeDdl(sql);
    const created = await store.getTableDefinition(operation.definition.name);
    if (!created || !sameTable(created, operation.definition, forwardColumnDefinitions)) throw conflict(`new table ${operation.definition.name}`);
    return 'created';
  }

  const table = await store.getTableDefinition(operation.table);
  if (!table) throw new Error(`Schema conflict: required table ${operation.table} is missing.`);

  if (operation.kind === 'addColumn') {
    const current = table.columns.find((column) => column.name === operation.definition.name);
    if (current) {
      if (!sameColumn(current, operation.definition)) throw conflict(`column ${operation.table}.${operation.definition.name}`);
      return 'skipped';
    }
  } else if (operation.kind === 'modifyColumn') {
    const current = table.columns.find((column) => column.name === operation.definition.name);
    if (!current) throw new Error(`Schema conflict: column ${operation.table}.${operation.definition.name} is missing.`);
    if (sameColumn(current, operation.definition)) return 'skipped';
    if (!canExtendEnum(current, operation.definition)) throw conflict(`column ${operation.table}.${operation.definition.name}`);
  } else if (operation.kind === 'addIndex') {
    const current = table.indexes.find((index) => index.name === operation.definition.name);
    if (current) {
      if (!sameIndex(current, operation.definition)) throw conflict(`index ${operation.table}.${operation.definition.name}`);
      return 'skipped';
    }
    if (table.indexes.some((index) => index.unique === operation.definition.unique && index.columns.join('\0') === operation.definition.columns.join('\0'))) {
      throw conflict(`equivalent index on ${operation.table}`);
    }
  } else if (operation.kind === 'addForeignKey') {
    const current = table.foreignKeys.find((foreignKey) => foreignKey.name === operation.definition.name);
    if (current) {
      if (!sameForeignKey(current, operation.definition)) throw conflict(`foreign key ${operation.table}.${operation.definition.name}`);
      return 'skipped';
    }
    if (table.foreignKeys.some((foreignKey) =>
      foreignKey.columns.join('\0') === operation.definition.columns.join('\0') &&
      foreignKey.referencedTable === operation.definition.referencedTable &&
      foreignKey.referencedColumns.join('\0') === operation.definition.referencedColumns.join('\0'),
    )) throw conflict(`equivalent foreign key on ${operation.table}`);
  }

  await store.executeDdl(sql);
  const updated = await store.getTableDefinition(operation.table);
  if (!updated) throw new Error(`Schema conflict: table ${operation.table} disappeared after DDL.`);
  if (operation.kind === 'addColumn') {
    const column = updated.columns.find((candidate) => candidate.name === operation.definition.name);
    if (!column || !sameColumn(column, operation.definition)) throw conflict(`column ${operation.table}.${operation.definition.name}`);
  } else if (operation.kind === 'modifyColumn') {
    const column = updated.columns.find((candidate) => candidate.name === operation.definition.name);
    if (!column || !sameColumn(column, operation.definition)) throw conflict(`column ${operation.table}.${operation.definition.name}`);
  } else if (operation.kind === 'addIndex') {
    const index = updated.indexes.find((candidate) => candidate.name === operation.definition.name);
    if (!index || !sameIndex(index, operation.definition)) throw conflict(`index ${operation.table}.${operation.definition.name}`);
  } else if (operation.kind === 'addForeignKey') {
    const foreignKey = updated.foreignKeys.find((candidate) => candidate.name === operation.definition.name);
    if (!foreignKey || !sameForeignKey(foreignKey, operation.definition)) throw conflict(`foreign key ${operation.table}.${operation.definition.name}`);
  }
  return operation.kind === 'addColumn' || operation.kind === 'addIndex' || operation.kind === 'addForeignKey'
    ? 'added'
    : 'modified';
};
