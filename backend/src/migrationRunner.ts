import { assertEquipmentBaseSchema } from './migrationPreflight';
import {
  parseMigrationOperation,
  reconcileMigrationStatement,
  type ColumnDefinition,
  type MigrationObjectStore,
} from './migrationObjects';

export interface MigrationFile {
  version: string;
  checksum: string;
  statements: string[];
}

export interface MigrationStore extends MigrationObjectStore {
  getSelectedDatabase(): Promise<string | null>;
  getMigrationChecksum(version: string): Promise<string | null>;
  recordMigration(version: string, checksum: string): Promise<void>;
}

const getErrorCode = (error: unknown): string =>
  typeof error === 'object' && error !== null && 'code' in error ? String(error.code) : 'UNKNOWN';

export const runMigrations = async (
  store: MigrationStore,
  migrations: MigrationFile[],
  expectedDatabase: string,
): Promise<void> => {
  const selectedDatabase = await store.getSelectedDatabase();
  if (expectedDatabase !== 'meditrack_dev' || selectedDatabase !== 'meditrack_dev' || selectedDatabase !== expectedDatabase) {
    throw new Error('Connected database does not match the isolated meditrack_dev migration target.');
  }

  const equipment = await store.getTableDefinition('equipment');
  if (!equipment) throw new Error('The isolated development database is missing its base equipment table.');
  assertEquipmentBaseSchema(equipment.columns.map(({ name }) => name));

  await reconcileMigrationStatement(store,
    `CREATE TABLE IF NOT EXISTS schema_migrations (
      version VARCHAR(128) PRIMARY KEY,
      checksum CHAR(64) NOT NULL,
      applied_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP
    )`,
  );

  const forwardColumnDefinitions = new Map<string, ColumnDefinition[]>();
  for (const migration of migrations) {
    for (const statement of migration.statements) {
      const operation = parseMigrationOperation(statement);
      if (operation.kind !== 'modifyColumn') continue;
      const key = `${operation.table}.${operation.definition.name}`;
      const definitions = forwardColumnDefinitions.get(key) ?? [];
      definitions.push(operation.definition);
      forwardColumnDefinitions.set(key, definitions);
    }
  }

  const recordedChecksums = new Map<string, string | null>();
  for (const migration of migrations) {
    const appliedChecksum = await store.getMigrationChecksum(migration.version);
    if (appliedChecksum !== null && appliedChecksum !== migration.checksum) {
      throw new Error(`Checksum mismatch for applied migration ${migration.version}.`);
    }
    recordedChecksums.set(migration.version, appliedChecksum);
  }

  for (const migration of migrations) {
    const wasRecorded = recordedChecksums.get(migration.version) !== null;
    if (wasRecorded) console.log(`Verifying recorded migration: ${migration.version}`);

    for (const [index, statement] of migration.statements.entries()) {
      try {
        const result = await reconcileMigrationStatement(store, statement, forwardColumnDefinitions);
        console.log(`${result}: ${migration.version} statement ${index + 1}`);
      } catch (error) {
        if (error instanceof Error && error.message.startsWith('Schema conflict:')) {
          throw new Error(`Migration ${migration.version} statement ${index + 1} stopped: ${error.message}`);
        }
        throw new Error(`Migration ${migration.version} statement ${index + 1} failed (${getErrorCode(error)}).`);
      }
    }

    if (!wasRecorded) {
      await store.recordMigration(migration.version, migration.checksum);
      console.log(`Recorded: ${migration.version}`);
    }
  }
};
