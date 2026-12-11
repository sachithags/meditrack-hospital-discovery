import { z } from 'zod';

const optionalBooleanFlag = z.enum(['true', 'false']).optional();
const optionalCoord = (min: number, max: number) =>
  z.coerce.number().min(min).max(max).optional();

export const ownershipTypeSchema = z.enum(['Government', 'Private', 'Trust', 'Charitable']);

export const equipmentModalitySchema = z.enum([
  'MRI',
  'CT Scanner',
  'X-Ray',
  'Ultrasound',
  'ECG',
  'Ventilator',
  'Infusion Pump',
  'Defibrillator',
  'Dialysis Machine',
  'Anaesthesia Workstation',
  'Patient Monitor',
  'NICU Equipment',
]);

export const equipmentAccessStateSchema = z.enum([
  'available_for_patient_use',
  'operational',
  'exists_at_hospital',
  'unverified',
]);

export const listPublicHospitalsQuerySchema = z.object({
  q: z.string().trim().max(150).optional(),
  location: z.string().trim().max(150).optional(),
  pinCode: z
    .string()
    .trim()
    .regex(/^\d{6}$/, 'pinCode must be a 6-digit Indian PIN code.')
    .optional(),
  lat: optionalCoord(-90, 90),
  lng: optionalCoord(-180, 180),
  radiusKm: z.coerce.number().positive().max(500).optional(),
  ownershipType: ownershipTypeSchema.optional(),
  specialty: z.string().trim().max(150).optional(),
  equipmentModality: equipmentModalitySchema.optional(),
  costRange: z.enum(['any', 'under-10k', '10k-30k', 'above-30k']).optional(),
  bedStatus: z
    .enum(['any', 'available-verified', 'limited-or-available', 'confirm'])
    .optional(),
  emergency: optionalBooleanFlag,
  maternity: optionalBooleanFlag,
  nicu: optionalBooleanFlag,
  icu: optionalBooleanFlag,
  diagnostics: optionalBooleanFlag,
  sortBy: z
    .enum(['nearest', 'lowest-cost', 'highest-coverage', 'recently-verified'])
    .optional(),
});

export const listMaternityHospitalsQuerySchema = z.object({
  location: z.string().trim().max(150).optional(),
  pinCode: z
    .string()
    .trim()
    .regex(/^\d{6}$/, 'pinCode must be a 6-digit Indian PIN code.')
    .optional(),
  lat: optionalCoord(-90, 90),
  lng: optionalCoord(-180, 180),
  radiusKm: z.coerce.number().positive().max(500).optional(),
  normalDelivery: optionalBooleanFlag,
  cSection: optionalBooleanFlag,
  nicu: optionalBooleanFlag,
  bloodBank: optionalBooleanFlag,
  emergency24x7: optionalBooleanFlag,
});

export const compareHospitalsQuerySchema = z.object({
  ids: z
    .string()
    .trim()
    .min(1, 'Provide between 1 and 4 hospital IDs or slugs.')
    .transform((raw) =>
      raw
        .split(',')
        .map((part) => part.trim())
        .filter(Boolean),
    )
    .refine(
      (list) => list.length >= 1 && list.length <= 4,
      'Compare supports between 1 and 4 hospitals at a time.',
    ),
  lat: optionalCoord(-90, 90),
  lng: optionalCoord(-180, 180),
});

export const listPublicEquipmentQuerySchema = z.object({
  q: z.string().trim().max(150).optional(),
  modality: equipmentModalitySchema.optional(),
  city: z.string().trim().max(100).optional(),
  pinCode: z
    .string()
    .trim()
    .regex(/^\d{6}$/, 'pinCode must be a 6-digit Indian PIN code.')
    .optional(),
  accessState: equipmentAccessStateSchema.optional(),
});

