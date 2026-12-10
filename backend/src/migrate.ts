import dotenv from 'dotenv';
import { createHash } from 'node:crypto';
import { existsSync, readFileSync, readdirSync } from 'node:fs';
import { resolve } from 'node:path';

interface MigrationFile {
  version: string;
  checksum: string;
  statements: string[];
}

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

const assertSafeDevelopmentTarget = (): void => {
  const database = process.env.DB_NAME ?? '';
  const allowedDatabaseName = /^[a-z0-9_]+_(dev|test|staging)$/i.test(database);
  if (process.env.NODE_ENV === 'production') {
    throw new Error('Migration runner refuses NODE_ENV=production.');
  }
  if (process.env.MIGRATION_TARGET !== 'development' || !allowedDatabaseName || database === 'meditrack_db') {
    throw new Error('Set MIGRATION_TARGET=development and use a separate database ending in _dev, _test, or _staging.');
  }
}

const equipmentFoundationState = async (connection: Awaited<ReturnType<import('mysql2/promise').Pool['getConnection']>>) => {
  const [columns] = await connection.query(
    `SELECT COLUMN_NAME, COLUMN_TYPE FROM information_schema.COLUMNS
     WHERE TABLE_SCHEMA = DATABASE() AND TABLE_NAME = 'equipment'
       AND COLUMN_NAME IN ('hospital_id', 'status')`,
  );
  const foundColumns = columns as { COLUMN_NAME: string; COLUMN_TYPE: string }[];
  const hasHospitalId = foundColumns.some((column) => column.COLUMN_NAME === 'hospital_id');
  const statusType = foundColumns.find((column) => column.COLUMN_NAME === 'status')?.COLUMN_TYPE ?? '';
  const [indexes] = await connection.query(
    `SELECT DISTINCT INDEX_NAME FROM information_schema.STATISTICS
     WHERE TABLE_SCHEMA = DATABASE() AND TABLE_NAME = 'equipment'
       AND INDEX_NAME IN ('uq_equipment_hospital_id', 'idx_equipment_hospital_status')`,
  );
  const indexNames = new Set((indexes as { INDEX_NAME: string }[]).map((row) => row.INDEX_NAME));
  const [constraints] = await connection.query(
    `SELECT CONSTRAINT_NAME FROM information_schema.TABLE_CONSTRAINTS
     WHERE CONSTRAINT_SCHEMA = DATABASE() AND TABLE_NAME = 'equipment'
       AND CONSTRAINT_NAME = 'fk_equipment_hospital' AND CONSTRAINT_TYPE = 'FOREIGN KEY'`,
  );
  const complete = hasHospitalId &&
    indexNames.has('uq_equipment_hospital_id') &&
    indexNames.has('idx_equipment_hospital_status') &&
    (constraints as { CONSTRAINT_NAME: string }[]).length === 1;
  const absent = !hasHospitalId && indexNames.size === 0 && (constraints as unknown[]).length === 0;
  return { complete, absent, statusSupportsOutOfService: statusType.includes('Out of Service') };
};

const applyMigrations = async (migrations: MigrationFile[]): Promise<void> => {
  const envFile = resolve(process.cwd(), process.env.MIGRATION_ENV_FILE ?? '.env.migration');
  if (!existsSync(envFile)) {
    throw new Error('Development migration environment file is missing. Create backend/.env.migration from its example.');
  }
  const loaded = dotenv.config({ path: envFile, override: true, quiet: true });
  if (loaded.error) throw new Error('Could not load the development migration environment file.');
  assertSafeDevelopmentTarget();

  const { pool } = await import('./db');
  const connection = await pool.getConnection();
  try {
    const [databaseRows] = await connection.query('SELECT DATABASE() AS database_name');
    const currentDatabase = (databaseRows as { database_name: string | null }[])[0]?.database_name;
    if (!currentDatabase || currentDatabase !== process.env.DB_NAME || currentDatabase === 'meditrack_db') {
      throw new Error('Connected database does not match the approved isolated development target.');
    }

    await connection.query(
      `CREATE TABLE IF NOT EXISTS schema_migrations (
        version VARCHAR(128) PRIMARY KEY,
        checksum CHAR(64) NOT NULL,
        applied_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP
      )`,
    );

    for (const migration of migrations) {
      const [existing] = await connection.execute(
        'SELECT checksum FROM schema_migrations WHERE version = ?',
        [migration.version],
      );
      const applied = (existing as { checksum: string }[])[0];
      if (applied) {
        if (applied.checksum !== migration.checksum) {
          throw new Error(`Checksum mismatch for applied migration ${migration.version}.`);
        }
        console.log(`Already applied: ${migration.version}`);
        continue;
      }

      for (const [index, statement] of migration.statements.entries()) {
        if (/^ALTER\s+TABLE\s+equipment\b/i.test(statement)) {
          const state = await equipmentFoundationState(connection);
          if (state.complete) {
            if (!state.statusSupportsOutOfService) {
              await connection.query(
                `ALTER TABLE equipment MODIFY COLUMN status
                 ENUM('Available', 'In Use', 'Under Maintenance', 'Out of Service') NULL DEFAULT 'Available'`,
              );
            }
            continue;
          }
          if (!state.absent) {
            throw new Error('The equipment tenant schema is partially present; inspect it manually before continuing.');
          }
        }
        try {
          await connection.query(statement);
        } catch (error) {
          const code = typeof error === 'object' && error !== null && 'code' in error
            ? String(error.code)
            : 'UNKNOWN';
          throw new Error(`Migration ${migration.version} statement ${index + 1} failed (${code}).`);
        }
      }

      await connection.execute(
        'INSERT INTO schema_migrations (version, checksum) VALUES (?, ?)',
        [migration.version, migration.checksum],
      );
      console.log(`Applied: ${migration.version}`);
    }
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
