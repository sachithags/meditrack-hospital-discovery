import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';

const migrationSql = readFileSync(
  resolve(__dirname, '../sql/migrations/001_multihospital_foundation.sql'),
  'utf8',
);
const rolesMigrationSql = readFileSync(
  resolve(__dirname, '../sql/migrations/002_add_viewer_role.sql'),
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
});
