import dotenv from 'dotenv';
import { createHash } from 'node:crypto';
import { existsSync, readFileSync, readdirSync } from 'node:fs';
import { resolve } from 'node:path';
import type { PoolConnection } from 'mysql2/promise';
import { assertSafeDevelopmentConfig, resolveMigrationEnvPath } from './migrationConfig';
import { runMigrations, type MigrationFile, type MigrationStore } from './migrationRunner';
import type {
  ColumnDefinition,
  ForeignKeyDefinition,
  IndexDefinition,
  TableDefinition,
} from './migrationObjects';
import { normalizeColumnDefault, normalizeColumnType } from './migrationObjects';

const migrationDirectory = resolve(__dirname, '..', 'sql', 'migrations');
const isPlan = process.argv.includes('--plan');
const isApply = process.argv.includes('--apply');

const readMigrations = (): MigrationFile[] => {
  if (!existsSync(migrationDirectory)) return [];
  return readdirSync(migrationDirectory)
    .filter((name) => /^\d+_[a-z0-9_-]+\.sql$/i.test(name))
    .sort()
    .map((name) => {
      const sql = readFileSync(resolve(migrationDirectory, name), 'utf8');
      const withoutComments = sql
        .split(/\r?\n/)
        .filter((line) => !line.trim().startsWith('--'))
        .join('\n');
      const statements = withoutComments
        .split(/;\s*(?:\r?\n|$)/)
        .map((statement) => statement.trim())
        .filter(Boolean);
      return {
        version: name.replace(/\.sql$/i, ''),
        checksum: createHash('sha256').update(sql).digest('hex'),
        statements,
      };
    });
};

const printPlan = (migrations: MigrationFile[]): void => {
  console.log(JSON.stringify({
    mode: 'plan-only',
    databaseConnectionOpened: false,
    migrationCount: migrations.length,
    migrations: migrations.map(({ version, statements }) => ({ version, statementCount: statements.length })),
  }));
};

interface DatabaseRow {
  [column: string]: unknown;
}

const mapTableDefinition = async (connection: PoolConnection, table: string): Promise<TableDefinition | null> => {
  const [tableRows] = await connection.execute(
    'SELECT TABLE_NAME FROM information_schema.TABLES WHERE TABLE_SCHEMA = DATABASE() AND TABLE_NAME = ?',
    [table],
  );
  if ((tableRows as DatabaseRow[]).length === 0) return null;

  const [columnRows] = await connection.execute(
    `SELECT COLUMN_NAME, COLUMN_TYPE, IS_NULLABLE, COLUMN_DEFAULT, EXTRA
     FROM information_schema.COLUMNS
     WHERE TABLE_SCHEMA = DATABASE() AND TABLE_NAME = ? ORDER BY ORDINAL_POSITION`,
    [table],
  );
  const columns = (columnRows as DatabaseRow[]).map((row): ColumnDefinition => {
    const extra = String(row.EXTRA ?? '');
    const onUpdateMatch = extra.match(/on update (current_timestamp(?:\(\d+\))?)/i);
    return {
      name: String(row.COLUMN_NAME),
      type: normalizeColumnType(String(row.COLUMN_TYPE)),
      nullable: row.IS_NULLABLE === 'YES',
      defaultValue: normalizeColumnDefault(
        row.COLUMN_DEFAULT === null ? null : String(row.COLUMN_DEFAULT),
        String(row.COLUMN_TYPE),
      ),
      autoIncrement: /auto_increment/i.test(extra),
      onUpdate: onUpdateMatch?.[1]?.toLowerCase() ?? null,
    };
  });

  const [indexRows] = await connection.execute(
    `SELECT INDEX_NAME, NON_UNIQUE, COLUMN_NAME
     FROM information_schema.STATISTICS
     WHERE TABLE_SCHEMA = DATABASE() AND TABLE_NAME = ?
     ORDER BY INDEX_NAME, SEQ_IN_INDEX`,
    [table],
  );
  const indexMap = new Map<string, IndexDefinition>();
  for (const row of indexRows as DatabaseRow[]) {
    const name = String(row.INDEX_NAME);
    const index = indexMap.get(name) ?? { name, unique: Number(row.NON_UNIQUE) === 0, columns: [] };
    index.columns.push(String(row.COLUMN_NAME));
    indexMap.set(name, index);
  }

  const [foreignKeyRows] = await connection.execute(
    `SELECT kcu.CONSTRAINT_NAME, kcu.COLUMN_NAME, kcu.REFERENCED_TABLE_NAME,
            kcu.REFERENCED_COLUMN_NAME, rc.DELETE_RULE, rc.UPDATE_RULE, kcu.ORDINAL_POSITION
     FROM information_schema.KEY_COLUMN_USAGE kcu
     LEFT JOIN information_schema.REFERENTIAL_CONSTRAINTS rc
       ON rc.CONSTRAINT_SCHEMA = kcu.CONSTRAINT_SCHEMA
       AND rc.TABLE_NAME = kcu.TABLE_NAME
       AND rc.CONSTRAINT_NAME = kcu.CONSTRAINT_NAME
     WHERE kcu.TABLE_SCHEMA = DATABASE() AND kcu.TABLE_NAME = ?
       AND kcu.REFERENCED_TABLE_NAME IS NOT NULL
     ORDER BY kcu.CONSTRAINT_NAME, kcu.ORDINAL_POSITION`,
    [table],
  );
  const foreignKeyMap = new Map<string, ForeignKeyDefinition>();
  for (const row of foreignKeyRows as DatabaseRow[]) {
    const name = String(row.CONSTRAINT_NAME);
    const foreignKey = foreignKeyMap.get(name) ?? {
      name,
      columns: [],
      referencedTable: String(row.REFERENCED_TABLE_NAME),
      referencedColumns: [],
      deleteRule: String(row.DELETE_RULE ?? 'RESTRICT').toUpperCase().replace(/\s+/g, ' '),
      updateRule: String(row.UPDATE_RULE ?? 'NO ACTION').toUpperCase().replace(/\s+/g, ' '),
    };
    foreignKey.columns.push(String(row.COLUMN_NAME));
    foreignKey.referencedColumns.push(String(row.REFERENCED_COLUMN_NAME));
    foreignKeyMap.set(name, foreignKey);
  }

  return {
    name: table,
    columns,
    indexes: [...indexMap.values()],
    foreignKeys: [...foreignKeyMap.values()],
  };
};

const applyMigrations = async (migrations: MigrationFile[]): Promise<void> => {
  const envFile = resolveMigrationEnvPath(process.cwd());
  if (!existsSync(envFile)) {
    throw new Error('Development migration environment file is missing. Create backend/.env.migration from its example.');
  }
  const loaded = dotenv.config({ path: envFile, override: true, quiet: true });
  if (loaded.error) throw new Error('Could not load the development migration environment file.');
  assertSafeDevelopmentConfig(loaded.parsed ?? {});

  const { pool } = await import('./db');
  const connection = await pool.getConnection();
  const store: MigrationStore = {
    getSelectedDatabase: async () => {
      const [rows] = await connection.query('SELECT DATABASE() AS database_name');
      return (rows as DatabaseRow[])[0]?.database_name == null ? null : String((rows as DatabaseRow[])[0].database_name);
    },
    getTableDefinition: (table) => mapTableDefinition(connection, table),
    executeDdl: async (sql) => { await connection.query(sql); },
    getMigrationChecksum: async (version) => {
      const [rows] = await connection.execute('SELECT checksum FROM schema_migrations WHERE version = ?', [version]);
      const row = (rows as DatabaseRow[])[0];
      return row?.checksum == null ? null : String(row.checksum);
    },
    recordMigration: async (version, checksum) => {
      await connection.execute('INSERT INTO schema_migrations (version, checksum) VALUES (?, ?)', [version, checksum]);
    },
  };

  try {
    await runMigrations(store, migrations, loaded.parsed?.DB_NAME ?? '');
  } finally {
    connection.release();
    await pool.end();
  }
};

const migrations = readMigrations();
if (isPlan) {
  printPlan(migrations);
} else if (isApply) {
  void applyMigrations(migrations).catch((error: unknown) => {
    const message = error instanceof Error ? error.message : 'Migration failed.';
    console.error(message);
    process.exitCode = 1;
  });
} else {
  console.error('Choose --plan or --apply.');
  process.exitCode = 1;
}
