import { z } from 'zod';

const categorySchema = z.enum(['MRI', 'Ventilator', 'ECG', 'X-Ray', 'Other']);
const statusSchema = z.enum(['Available', 'In Use', 'Under Maintenance']);

const dateSchema = z
  .string()
  .regex(/^\d{4}-\d{2}-\d{2}$/, 'maintenance_due must use YYYY-MM-DD format')
  .refine((value) => {
    const [year, month, day] = value.split('-').map(Number);
    const date = new Date(Date.UTC(year, month - 1, day));
    return (
      date.getUTCFullYear() === year &&
      date.getUTCMonth() === month - 1 &&
      date.getUTCDate() === day
    );
  }, 'maintenance_due must be a valid calendar date');

export const createEquipmentSchema = z.object({
  name: z.string().trim().min(1).max(150),
  serial_number: z.string().trim().min(1).max(100),
  category: categorySchema,
  location: z.string().trim().min(1).max(150),
  department: z.string().trim().min(1).max(150),
  status: statusSchema.optional().default('Available'),
  maintenance_due: dateSchema.nullable().optional(),
  notes: z.string().nullable().optional(),
});

export const updateEquipmentSchema = createEquipmentSchema;

export const listEquipmentQuerySchema = z.object({
  status: statusSchema.optional(),
  overdue: z.enum(['true', 'false']).optional(),
});
