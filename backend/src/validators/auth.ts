import { z } from 'zod';

const passwordSchema = z
  .string()
  .min(12, 'Password must be at least 12 characters.')
  .refine((value) => Buffer.byteLength(value, 'utf8') <= 72, 'Password must be no more than 72 UTF-8 bytes.');

export const registerSchema = z.object({
  full_name: z.string().trim().min(1).max(150),
  email: z.string().trim().email().max(254),
  password: passwordSchema,
  registration_code: z.string().min(1).max(256),
  hospital: z.object({
    hospital_code: z.string().trim().min(2).max(50).regex(/^[A-Za-z0-9_-]+$/),
    name: z.string().trim().min(1).max(200),
    hospital_type: z.string().trim().max(100).nullable().optional(),
    address: z.string().trim().max(255).nullable().optional(),
    city: z.string().trim().max(100).nullable().optional(),
    state: z.string().trim().max(100).nullable().optional(),
    country: z.string().trim().max(100).nullable().optional(),
    postal_code: z.string().trim().max(30).nullable().optional(),
    contact_number: z.string().trim().max(50).nullable().optional(),
    official_email: z.string().trim().email().max(254).nullable().optional(),
    time_zone: z.string().trim().min(1).max(64).default('UTC'),
  }),
});

export const loginSchema = z.object({
  email: z.string().trim().email().max(254),
  password: z.string().min(1).max(256),
});

