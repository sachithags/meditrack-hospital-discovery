import { resolve } from 'node:path';

export const resolveMigrationEnvPath = (backendDirectory: string): string =>
  resolve(backendDirectory, '.env.migration');

export const assertSafeDevelopmentConfig = (config: Record<string, string | undefined>): void => {
  const required = ['DB_HOST', 'DB_PORT', 'DB_USER', 'DB_PASSWORD'];
  if (required.some((key) => !config[key])) {
    throw new Error('Migration config must define non-empty DB_HOST, DB_PORT, DB_USER, and DB_PASSWORD.');
  }

  const port = Number(config.DB_PORT);
  if (!Number.isInteger(port) || port < 1 || port > 65535) {
    throw new Error('Migration config DB_PORT must be a valid TCP port.');
  }

  if (
    config.DB_NAME !== 'meditrack_dev' ||
    config.NODE_ENV !== 'development' ||
    config.MIGRATION_TARGET !== 'development' ||
    config.DB_SSL !== 'true'
  ) {
    throw new Error('Migrations require DB_NAME=meditrack_dev, NODE_ENV=development, MIGRATION_TARGET=development, and DB_SSL=true.');
  }
};
