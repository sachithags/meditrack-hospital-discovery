import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import {
  parseCreateTable,
  parseMigrationOperation,
  type ColumnDefinition,
  type MigrationObjectStore,
  type TableDefinition,
} from '../src/migrationObjects';
import { runMigrations, type MigrationFile, type MigrationStore } from '../src/migrationRunner';

const backendDirectory = resolve(__dirname, '..');
const readSql = (path: string): string => readFileSync(resolve(backendDirectory, path), 'utf8');
const migrationFiles = (): MigrationFile[] => ['001_multihospital_foundation.sql', '002_add_viewer_role.sql'].map((name) => {
  const sql = readSql(`sql/migrations/${name}`);
  const withoutComments = sql.split(/\r?\n/).filter((line) => !line.trim().startsWith('--')).join('\n');
  return {
    version: name.replace(/\.sql$/i, ''),
    checksum: createHash('sha256').update(sql).digest('hex'),
    statements: withoutComments.split(/;\s*(?:\r?\n|$)/).map((part) => part.trim()).filter(Boolean),
  };
});

const clone = <T>(value: T): T => JSON.parse(JSON.stringify(value)) as T;

class FakeMigrationStore implements MigrationStore {
  selectedDatabase = 'meditrack_dev';
  tables = new Map<string, TableDefinition>();
  checksums = new Map<string, string>();
  executedDdl: string[] = [];
  failOnSql: RegExp | null = null;

  async getSelectedDatabase(): Promise<string> { return this.selectedDatabase; }
  async getTableDefinition(table: string): Promise<TableDefinition | null> {
    const definition = this.tables.get(table);
    return definition ? clone(definition) : null;
  }
  async getMigrationChecksum(version: string): Promise<string | null> { return this.checksums.get(version) ?? null; }
  async recordMigration(version: string, checksum: string): Promise<void> { this.checksums.set(version, checksum); }
  async executeDdl(sql: string): Promise<void> {
    this.executedDdl.push(sql);
    if (this.failOnSql?.test(sql)) throw Object.assign(new Error('fake DDL failure'), { code: 'FAKE_DDL_FAILURE' });
    applyStatementToStore(this, sql);
  }
}

const applyStatementToStore = (store: FakeMigrationStore, sql: string): void => {
  const operation = parseMigrationOperation(sql);
  if (operation.kind === 'createTable') {
    if (!store.tables.has(operation.definition.name)) store.tables.set(operation.definition.name, clone(operation.definition));
    return;
  }
  const definition = store.tables.get(operation.table);
  if (!definition) throw new Error(`Missing fake table ${operation.table}`);
  if (operation.kind === 'addColumn') {
    definition.columns.push(clone(operation.definition));
  } else if (operation.kind === 'addIndex') {
    definition.indexes.push(clone(operation.definition));
  } else if (operation.kind === 'addForeignKey') {
    definition.foreignKeys.push(clone(operation.definition));
  } else if (operation.kind === 'modifyColumn') {
    const index = definition.columns.findIndex((column) => column.name === operation.definition.name);
    definition.columns[index] = clone(operation.definition);
  }
};

const freshStore = (): FakeMigrationStore => {
  const store = new FakeMigrationStore();
  store.tables.set('equipment', parseCreateTable(readSql('sql/schema.sql')));
  return store;
};

const partialStore = (): FakeMigrationStore => {
  const store = freshStore();
  const ledgerSql = `CREATE TABLE IF NOT EXISTS schema_migrations (
    version VARCHAR(128) PRIMARY KEY,
    checksum CHAR(64) NOT NULL,
    applied_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP
  )`;
  applyStatementToStore(store, ledgerSql);
  for (const statement of migrationFiles()[0].statements.slice(0, 9)) applyStatementToStore(store, statement);
  return store;
};

const prepareEquipmentProgress = (store: FakeMigrationStore, throughStatement: number): void => {
  for (const statement of migrationFiles()[0].statements.slice(9, 9 + throughStatement)) {
    applyStatementToStore(store, statement);
  }
};

const run = (store: MigrationStore, migrations = migrationFiles()): Promise<void> =>
  runMigrations(store, migrations, 'meditrack_dev');

describe('resumable migration runner', () => {
  beforeEach(() => jest.spyOn(console, 'log').mockImplementation(() => undefined));
  afterEach(() => jest.restoreAllMocks());

  it('applies from an untouched development schema', async () => {
    const store = freshStore();
    await run(store);
    expect(store.checksums.size).toBe(2);
    expect(store.tables.has('schema_migrations')).toBe(true);
    for (const table of [
      'users', 'hospitals', 'departments', 'user_hospital_memberships', 'sessions',
      'auth_login_attempts', 'wards', 'beds', 'bed_status_history', 'equipment_status_history',
      'maintenance_tasks', 'audit_logs',
    ]) expect(store.tables.has(table)).toBe(true);
    const equipment = store.tables.get('equipment');
    expect(equipment?.columns.find((column) => column.name === 'hospital_id')?.nullable).toBe(true);
  });

  it('resumes the current partial schema without recreating its nine matching empty tables', async () => {
    const store = partialStore();
    const priorTables = [...store.tables.keys()];
    await run(store);
    expect(store.checksums.size).toBe(2);
    for (const table of priorTables) expect(store.tables.has(table)).toBe(true);
    expect(store.executedDdl.some((sql) => /CREATE\s+TABLE\s+IF\s+NOT\s+EXISTS\s+(users|hospitals|departments|user_hospital_memberships|sessions|auth_login_attempts|wards|beds|bed_status_history)\b/i.test(sql))).toBe(false);
  });

  it('resumes when only hospital_id was added before interruption', async () => {
    const store = partialStore();
    prepareEquipmentProgress(store, 1);
    await run(store);
    expect(store.executedDdl.some((sql) => /ADD\s+COLUMN\s+hospital_id/i.test(sql))).toBe(false);
    expect(store.checksums.size).toBe(2);
  });

  it('resumes when an equipment index was added before interruption', async () => {
    const store = partialStore();
    prepareEquipmentProgress(store, 2);
    await run(store);
    expect(store.executedDdl.some((sql) => /ADD\s+UNIQUE\s+KEY\s+uq_equipment_hospital_id/i.test(sql))).toBe(false);
    expect(store.checksums.size).toBe(2);
  });

  it('resumes when the equipment foreign key was added before interruption', async () => {
    const store = partialStore();
    prepareEquipmentProgress(store, 4);
    await run(store);
    expect(store.executedDdl.some((sql) => /ADD\s+CONSTRAINT\s+fk_equipment_hospital/i.test(sql))).toBe(false);
    expect(store.checksums.size).toBe(2);
  });

  it('resumes when the status enum was extended before interruption', async () => {
    const store = partialStore();
    prepareEquipmentProgress(store, 5);
    await run(store);
    expect(store.executedDdl.some((sql) => /MODIFY\s+COLUMN\s+status/i.test(sql))).toBe(false);
    expect(store.checksums.size).toBe(2);
  });

  it('skips every object and migration already completed with matching checksums', async () => {
    const store = freshStore();
    await run(store);
    store.executedDdl = [];
    await run(store);
    expect(store.executedDdl).toEqual([]);
  });

  it('repairs a missing object even when the recorded migration checksum matches', async () => {
    const store = freshStore();
    const migrations = migrationFiles();
    await run(store, migrations);
    const equipment = store.tables.get('equipment');
    if (equipment) equipment.indexes = equipment.indexes.filter((index) => index.name !== 'idx_equipment_hospital_status');
    store.executedDdl = [];
    await run(store, migrations);
    expect(store.executedDdl).toHaveLength(1);
    expect(store.executedDdl[0]).toMatch(/ADD\s+KEY\s+idx_equipment_hospital_status/);
    expect(store.checksums.size).toBe(2);
  });

  it('stops when an existing object conflicts with the intended definition', async () => {
    const store = partialStore();
    const hospitalId: ColumnDefinition = {
      name: 'hospital_id', type: 'int', nullable: false, defaultValue: null,
      autoIncrement: false, onUpdate: null,
    };
    store.tables.get('equipment')?.columns.push(hospitalId);
    await expect(run(store)).rejects.toThrow(/Schema conflict: existing column equipment\.hospital_id/);
    expect(store.checksums.size).toBe(0);
  });

  it('stops when an existing index has the expected name but different columns', async () => {
    const store = partialStore();
    prepareEquipmentProgress(store, 2);
    const index = store.tables.get('equipment')?.indexes.find((item) => item.name === 'uq_equipment_hospital_id');
    if (index) index.columns = ['hospital_id', 'serial_number'];
    await expect(run(store)).rejects.toThrow(/Schema conflict: existing index equipment\.uq_equipment_hospital_id/);
  });

  it('stops when an existing foreign key has the expected name but a different reference', async () => {
    const store = partialStore();
    prepareEquipmentProgress(store, 4);
    const foreignKey = store.tables.get('equipment')?.foreignKeys.find((item) => item.name === 'fk_equipment_hospital');
    if (foreignKey) foreignKey.referencedTable = 'users';
    await expect(run(store)).rejects.toThrow(/Schema conflict: existing foreign key equipment\.fk_equipment_hospital/);
  });

  it('stops when an existing table does not match its migration definition', async () => {
    const store = partialStore();
    const hospitals = store.tables.get('hospitals');
    if (hospitals) hospitals.columns.find((column) => column.name === 'name')!.type = 'varchar(120)';
    await expect(run(store)).rejects.toThrow(/Schema conflict: existing table hospitals/);
  });

  it('stops when a migration checksum differs from its applied ledger value', async () => {
    const store = partialStore();
    store.checksums.set('001_multihospital_foundation', 'old-checksum');
    await expect(run(store)).rejects.toThrow(/Checksum mismatch for applied migration 001_multihospital_foundation/);
  });

  it('checks all recorded checksums before repairing any migration object', async () => {
    const store = freshStore();
    const migrations = migrationFiles();
    await run(store, migrations);
    const equipment = store.tables.get('equipment');
    if (equipment) equipment.indexes = equipment.indexes.filter((index) => index.name !== 'idx_equipment_hospital_status');
    store.checksums.set('002_add_viewer_role', 'different-checksum');
    store.executedDdl = [];
    await expect(run(store, migrations)).rejects.toThrow(/Checksum mismatch for applied migration 002_add_viewer_role/);
    expect(store.executedDdl).toEqual([]);
  });

  it('does not start migration 002 or record 001 when a migration 001 step fails', async () => {
    const store = partialStore();
    store.failOnSql = /idx_equipment_hospital_status/;
    await expect(run(store)).rejects.toThrow(/Migration 001_multihospital_foundation statement 12 failed/);
    expect(store.checksums.has('001_multihospital_foundation')).toBe(false);
    expect(store.checksums.has('002_add_viewer_role')).toBe(false);
    expect(store.executedDdl.some((sql) => /MODIFY\s+COLUMN\s+role/i.test(sql))).toBe(false);
  });

  it('refuses a production database before issuing DDL', async () => {
    const store = freshStore();
    store.selectedDatabase = 'meditrack_db';
    await expect(run(store)).rejects.toThrow(/isolated meditrack_dev/);
    expect(store.executedDdl).toEqual([]);
  });
});

describe('migration object parser', () => {
  it('recognizes the separated equipment operations in execution order', () => {
    const statements = migrationFiles()[0].statements.slice(9, 14).map(parseMigrationOperation);
    expect(statements.map(({ kind }) => kind)).toEqual([
      'addColumn', 'addIndex', 'addIndex', 'addForeignKey', 'modifyColumn',
    ]);
  });
});
