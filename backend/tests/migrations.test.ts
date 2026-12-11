import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { assertSafeDevelopmentConfig, resolveMigrationEnvPath } from '../src/migrationConfig';
import { parseMigrationOperation } from '../src/migrationObjects';
import { assertEquipmentBaseSchema } from '../src/migrationPreflight';

const migrationSql = readFileSync(
  resolve(__dirname, '../sql/migrations/001_multihospital_foundation.sql'),
  'utf8',
);
const rolesMigrationSql = readFileSync(
  resolve(__dirname, '../sql/migrations/002_add_viewer_role.sql'),
  'utf8',
);
const discoveryMigrationSql = readFileSync(
  resolve(__dirname, '../sql/migrations/003_public_hospital_discovery.sql'),
  'utf8',
);

describe('multi-hospital foundation migration draft', () => {
  it('adds a nullable tenant key without recreating or backfilling legacy equipment', () => {
    expect(migrationSql).toMatch(/ADD COLUMN hospital_id INT NULL/i);
    expect(migrationSql).not.toMatch(/CREATE\s+TABLE\s+(?:IF\s+NOT\s+EXISTS\s+)?equipment\b/i);
    expect(migrationSql).not.toMatch(/UPDATE\s+equipment\b/i);
    expect(migrationSql).not.toMatch(/INSERT\s+INTO\s+equipment\b/i);
  });

  it('contains additive tables for identity, memberships and hospital operations', () => {
    for (const table of [
      'users', 'sessions', 'hospitals', 'user_hospital_memberships', 'departments',
      'wards', 'beds', 'bed_status_history', 'equipment_status_history',
      'maintenance_tasks', 'audit_logs', 'auth_login_attempts',
    ]) {
      expect(migrationSql).toMatch(new RegExp(`CREATE TABLE IF NOT EXISTS ${table}\\b`, 'i'));
    }
  });

  it('contains no destructive SQL or seed-style equipment writes', () => {
    expect(migrationSql).not.toMatch(/\b(DROP|TRUNCATE|DELETE\s+FROM)\b/i);
    expect(migrationSql).not.toMatch(/\bUPDATE\s+equipment\b/i);
    expect(migrationSql).not.toMatch(/\bINSERT\s+INTO\s+equipment\b/i);
  });

  it('preserves nullable legacy status while adding Out of Service', () => {
    expect(migrationSql).toMatch(/MODIFY COLUMN status[\s\S]*?NULL DEFAULT 'Available'/i);
    expect(migrationSql).toMatch(/'Out of Service'/);
  });

  it('adds the Viewer role without deleting or rewriting existing memberships', () => {
    expect(rolesMigrationSql).toMatch(/MODIFY COLUMN role ENUM[\s\S]*'Viewer'/i);
    expect(rolesMigrationSql).not.toMatch(/\b(DROP|DELETE|UPDATE|TRUNCATE)\b/i);
  });

  it('adds public discovery, affordability, bed freshness and equipment availability tables safely', () => {
    for (const table of [
      'verification_sources',
      'hospital_profiles',
      'hospital_locations',
      'hospital_services',
      'hospital_beds',
      'bed_availability_updates',
      'treatment_prices',
      'equipment_availability',
      'availability_history',
    ]) {
      expect(discoveryMigrationSql).toMatch(new RegExp(`CREATE TABLE IF NOT EXISTS ${table}\\b`, 'i'));
    }
    expect(discoveryMigrationSql).not.toMatch(/\b(DROP|TRUNCATE|DELETE\s+FROM)\b/i);
    expect(discoveryMigrationSql).not.toMatch(/\bUPDATE\s+equipment\b/i);

    const statements = discoveryMigrationSql
      .split(/\r?\n/)
      .filter((line) => !line.trim().startsWith('--'))
      .join('\n')
      .split(/;\s*(?:\r?\n|$)/)
      .map((statement) => statement.trim())
      .filter(Boolean);
    expect(statements).toHaveLength(9);
    for (const statement of statements) {
      expect(() => parseMigrationOperation(statement)).not.toThrow();
    }
  });
});

describe('development migration target guard', () => {
  const safeConfig = {
    DB_HOST: 'dev.example.test',
    DB_PORT: '4000',
    DB_USER: 'dev-user',
    DB_PASSWORD: 'private-test-value',
    DB_NAME: 'meditrack_dev',
    DB_SSL: 'true',
    NODE_ENV: 'development',
    MIGRATION_TARGET: 'development',
  };

  it('accepts only the exact isolated development settings', () => {
    expect(() => assertSafeDevelopmentConfig(safeConfig)).not.toThrow();
  });

  it('rejects production and every database name other than meditrack_dev', () => {
    for (const DB_NAME of ['meditrack_db', 'meditrack_test', 'meditrack_staging']) {
      expect(() => assertSafeDevelopmentConfig({ ...safeConfig, DB_NAME })).toThrow();
    }
    expect(() => assertSafeDevelopmentConfig({ ...safeConfig, NODE_ENV: 'production' })).toThrow();
  });

  it('cannot select a different migration environment file through an environment override', () => {
    expect(resolveMigrationEnvPath('C:/project/backend')).toBe(resolve('C:/project/backend', '.env.migration'));
    expect(() => assertSafeDevelopmentConfig({ ...safeConfig, DB_NAME: 'meditrack_db' })).toThrow();
  });

  it('requires verified TLS and an explicit development migration target', () => {
    expect(() => assertSafeDevelopmentConfig({ ...safeConfig, DB_SSL: 'false' })).toThrow();
    expect(() => assertSafeDevelopmentConfig({ ...safeConfig, MIGRATION_TARGET: 'production' })).toThrow();
  });

  it('requires database settings and a valid port', () => {
    expect(() => assertSafeDevelopmentConfig({ ...safeConfig, DB_PASSWORD: '' })).toThrow();
    expect(() => assertSafeDevelopmentConfig({ ...safeConfig, DB_PORT: 'not-a-port' })).toThrow();
  });
});

describe('development migration base schema preflight', () => {
  const equipmentColumns = [
    'id', 'name', 'serial_number', 'category', 'location', 'department', 'status',
    'maintenance_due', 'notes', 'created_at', 'updated_at',
  ];

  it('accepts the existing equipment base schema', () => {
    expect(() => assertEquipmentBaseSchema(equipmentColumns)).not.toThrow();
  });

  it('stops before any DDL when the development database is empty or incomplete', () => {
    expect(() => assertEquipmentBaseSchema([])).toThrow(/initialize.*schema\.sql.*do not run seed\.sql/i);
    expect(() => assertEquipmentBaseSchema(equipmentColumns.filter((column) => column !== 'status')))
      .toThrow(/initialize.*schema\.sql/i);
  });
});
