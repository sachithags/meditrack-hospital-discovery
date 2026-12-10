const requiredEquipmentColumns = [
  'id',
  'name',
  'serial_number',
  'category',
  'location',
  'department',
  'status',
  'maintenance_due',
  'notes',
  'created_at',
  'updated_at',
] as const;

export const assertEquipmentBaseSchema = (columns: readonly string[]): void => {
  const present = new Set(columns);
  const missing = requiredEquipmentColumns.filter((column) => !present.has(column));
  if (missing.length > 0) {
    throw new Error(
      'The isolated database must first be initialized with backend/sql/schema.sql (empty equipment table); do not run seed.sql.',
    );
  }
};
