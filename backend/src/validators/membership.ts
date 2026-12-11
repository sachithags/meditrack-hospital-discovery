import { z } from 'zod';

export const membershipRoles = ['Hospital Admin', 'Hospital Manager', 'Department Manager', 'Staff', 'Viewer'] as const;

const departmentAssignment = (role: (typeof membershipRoles)[number], departmentId: number | null) =>
  (role === 'Department Manager') === (departmentId !== null);

export const createMembershipSchema = z.object({
  email: z.string().trim().email().max(254),
  role: z.enum(membershipRoles),
  department_id: z.number().int().positive().nullable().default(null),
}).refine((value) => departmentAssignment(value.role, value.department_id), {
  path: ['department_id'],
  message: 'Department Managers require a department; other roles must not have one.',
});

export const updateMembershipSchema = z.object({
  role: z.enum(membershipRoles).optional(),
  department_id: z.number().int().positive().nullable().optional(),
  is_active: z.boolean().optional(),
}).refine((value) => Object.keys(value).length > 0, { message: 'At least one field must be provided.' });

export type CreateMembershipInput = z.infer<typeof createMembershipSchema>;
export type UpdateMembershipInput = z.infer<typeof updateMembershipSchema>;
