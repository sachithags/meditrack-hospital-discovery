import type { Request, Response } from 'express';
import type { RowDataPacket } from 'mysql2';
import { ZodError, type ZodType } from 'zod';
import { pool } from '../db';
import { AppError, validationDetails } from '../middleware/errorHandler';
import type { ApiSuccess } from '../types';
import {
  compareHospitalsQuerySchema,
  listMaternityHospitalsQuerySchema,
  listPublicEquipmentQuerySchema,
  listPublicHospitalsQuerySchema,
} from '../validators/publicDiscovery';

type SqlParam = string | number | boolean | null;

type BedStatus =
  | 'Available — verified'
  | 'Limited availability — verified'
  | 'Currently full — verified'
  | 'Call hospital to confirm'
  | 'Information unavailable'
  | 'Verification expired';

interface PublicHospitalRow extends RowDataPacket {
  hospital_id: number;
  hospital_code: string;
  name: string;
  contact_number: string | null;
  slug: string;
  ownership_type: 'Government' | 'Private' | 'Trust' | 'Charitable';
  emergency_24x7: number | boolean;
  maternity_ready: number | boolean;
  has_icu: number | boolean;
  has_nicu: number | boolean;
  has_diagnostics: number | boolean;
  has_blood_bank: number | boolean;
  schemes_accepted: string | string[] | null;
  contact_confirmation_note: string | null;
  verification_status: 'Verified' | 'Unverified' | 'Expired';
  last_verified_at: string | null;
  expires_at: string | null;
  source_name: string | null;
  address_line: string | null;
  locality: string;
  city: string;
  state: string;
  pin_code: string;
  latitude: number | string | null;
  longitude: number | string | null;
  is_verified_address: number | boolean;
}

interface PublicServiceRow extends RowDataPacket {
  hospital_id: number;
  service_code: string;
  service_name: string;
  service_group: string;
  is_available: number | boolean;
  is_24x7: number | boolean;
  verification_status: string;
  last_verified_at: string | null;
}

interface PublicBedRow extends RowDataPacket {
  hospital_id: number;
  bed_category: string;
  total_beds: number | null;
  occupied_beds: number | null;
  available_beds: number | null;
  availability_status: BedStatus;
  verification_status: 'Verified' | 'Unverified' | 'Expired';
  last_updated_at: string | null;
  expires_at: string | null;
  source_name: string | null;
}

interface PublicPriceRow extends RowDataPacket {
  id: number;
  hospital_id: number;
  treatment_name: string;
  category: string;
  min_cost_inr: number;
  max_cost_inr: number;
  currency: string;
  included_services: string | string[] | null;
  excluded_services: string | string[] | null;
  verification_status: 'Verified' | 'Unverified' | 'Expired';
  last_verified_at: string | null;
  expires_at: string | null;
  source_name: string | null;
}

interface PublicEquipmentRow extends RowDataPacket {
  id: number;
  hospital_id: number;
  hospital_name?: string;
  hospital_slug?: string;
  city?: string;
  locality?: string;
  pin_code?: string;
  equipment_name: string;
  modality: string;
  department: string;
  exists_at_hospital: number | boolean;
  is_operational: number | boolean | null;
  is_available_for_patient_use: number | boolean | null;
  access_state: 'available_for_patient_use' | 'operational' | 'exists_at_hospital' | 'unverified';
  verification_status: 'Verified' | 'Unverified' | 'Expired';
  last_verified_at: string | null;
  expires_at: string | null;
  source_name: string | null;
}

interface AvailabilityHistoryRow extends RowDataPacket {
  id: number;
  hospital_id: number;
  domain: string;
  entity_ref: string | null;
  previous_state: string | null;
  new_state: string;
  verification_status: string;
  verified_at: string;
  source_name: string | null;
}

const parseQuery = <T>(query: unknown, schema: ZodType<T>): T => {
  try {
    return schema.parse(query);
  } catch (error) {
    if (error instanceof ZodError) {
      throw new AppError(
        'VALIDATION_ERROR',
        400,
        'Query validation failed.',
        validationDetails(error),
      );
    }
    throw error;
  }
};

const parseJsonStringArray = (value: string | string[] | null | undefined): string[] => {
  if (!value) return [];
  if (Array.isArray(value)) return value.map(String);
  try {
    const parsed = JSON.parse(value);
    return Array.isArray(parsed) ? parsed.map(String) : [];
  } catch {
    return [];
  }
};

export const resolveEffectiveBedStatus = (
  status: BedStatus,
  expiresAt: string | null,
  nowMs = Date.now(),
): BedStatus => {
  if (
    status === 'Available — verified' ||
    status === 'Limited availability — verified' ||
    status === 'Currently full — verified'
  ) {
    if (!expiresAt) return 'Verification expired';
    const expMs = Date.parse(expiresAt);
    if (Number.isNaN(expMs) || expMs <= nowMs) {
      return 'Verification expired';
    }
  }
  return status;
};

export const haversineKm = (
  lat1: number,
  lon1: number,
  lat2: number,
  lon2: number,
): number => {
  const toRad = (deg: number) => (deg * Math.PI) / 180;
  const r = 6371;
  const dLat = toRad(lat2 - lat1);
  const dLon = toRad(lon2 - lon1);
  const a =
    Math.sin(dLat / 2) * Math.sin(dLat / 2) +
    Math.cos(toRad(lat1)) * Math.cos(toRad(lat2)) * Math.sin(dLon / 2) * Math.sin(dLon / 2);
  return Math.round(r * 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a)) * 10) / 10;
};

const baseHospitalSelect = `
  SELECT h.id AS hospital_id, h.hospital_code, h.name, h.contact_number,
         hp.slug, hp.ownership_type, hp.emergency_24x7, hp.maternity_ready,
         hp.has_icu, hp.has_nicu, hp.has_diagnostics, hp.has_blood_bank,
         hp.schemes_accepted, hp.contact_confirmation_note,
         hp.verification_status, hp.last_verified_at, hp.expires_at,
         vs.name AS source_name,
         hl.address_line, hl.locality, hl.city, hl.state, hl.pin_code,
         hl.latitude, hl.longitude, hl.is_verified_address
  FROM hospitals h
  JOIN hospital_profiles hp ON hp.hospital_id = h.id
  JOIN hospital_locations hl ON hl.hospital_id = h.id
  LEFT JOIN verification_sources vs ON vs.id = hp.verification_source_id
  WHERE h.is_active = 1
`;

const loadHospitalRelations = async (hospitalIds: number[]) => {
  if (hospitalIds.length === 0) {
    return {
      servicesByHospital: new Map<number, PublicServiceRow[]>(),
      bedsByHospital: new Map<number, PublicBedRow[]>(),
      pricesByHospital: new Map<number, PublicPriceRow[]>(),
      equipmentByHospital: new Map<number, PublicEquipmentRow[]>(),
    };
  }

  const placeholders = hospitalIds.map(() => '?').join(', ');

  const [servicesRows] = await pool.execute<PublicServiceRow[]>(
    `SELECT hospital_id, service_code, service_name, service_group, is_available, is_24x7,
            verification_status, last_verified_at
     FROM hospital_services
     WHERE hospital_id IN (${placeholders}) AND is_available = 1`,
    hospitalIds,
  );

  const [bedRows] = await pool.execute<PublicBedRow[]>(
    `SELECT hb.hospital_id, hb.bed_category, hb.total_beds, hb.occupied_beds, hb.available_beds,
            hb.availability_status, hb.verification_status, hb.last_updated_at, hb.expires_at,
            vs.name AS source_name
     FROM hospital_beds hb
     LEFT JOIN verification_sources vs ON vs.id = hb.verification_source_id
     WHERE hb.hospital_id IN (${placeholders})`,
    hospitalIds,
  );

  const [priceRows] = await pool.execute<PublicPriceRow[]>(
    `SELECT tp.id, tp.hospital_id, tp.treatment_name, tp.category, tp.min_cost_inr,
            tp.max_cost_inr, tp.currency, tp.included_services, tp.excluded_services,
            tp.verification_status, tp.last_verified_at, tp.expires_at,
            vs.name AS source_name
     FROM treatment_prices tp
     LEFT JOIN verification_sources vs ON vs.id = tp.verification_source_id
     WHERE tp.hospital_id IN (${placeholders})`,
    hospitalIds,
  );

  const [equipmentRows] = await pool.execute<PublicEquipmentRow[]>(
    `SELECT ea.id, ea.hospital_id, ea.equipment_name, ea.modality, ea.department,
            ea.exists_at_hospital, ea.is_operational, ea.is_available_for_patient_use,
            ea.access_state, ea.verification_status, ea.last_verified_at, ea.expires_at,
            vs.name AS source_name
     FROM equipment_availability ea
     LEFT JOIN verification_sources vs ON vs.id = ea.verification_source_id
     WHERE ea.hospital_id IN (${placeholders})`,
    hospitalIds,
  );

  const groupBy = <T extends { hospital_id: number }>(rows: T[]) => {
    const map = new Map<number, T[]>();
    for (const row of rows) {
      const hid = Number(row.hospital_id);
      const list = map.get(hid) ?? [];
      list.push(row);
      map.set(hid, list);
    }
    return map;
  };

  return {
    servicesByHospital: groupBy(servicesRows),
    bedsByHospital: groupBy(bedRows),
    pricesByHospital: groupBy(priceRows),
    equipmentByHospital: groupBy(equipmentRows),
  };
};

const shapeHospitalRecord = (
  row: PublicHospitalRow,
  relations: Awaited<ReturnType<typeof loadHospitalRelations>>,
  coords?: { lat: number; lng: number },
) => {
  const hospitalId = Number(row.hospital_id);
  const services = relations.servicesByHospital.get(hospitalId) ?? [];
  const beds = (relations.bedsByHospital.get(hospitalId) ?? []).map((bed) => {
    const effectiveStatus = resolveEffectiveBedStatus(bed.availability_status, bed.expires_at);
    return {
      category: bed.bed_category,
      totalBeds: bed.total_beds === null ? null : Number(bed.total_beds),
      occupiedBeds: bed.occupied_beds === null ? null : Number(bed.occupied_beds),
      availableBeds:
        effectiveStatus === 'Verification expired' || bed.available_beds === null
          ? null
          : Number(bed.available_beds),
      status: effectiveStatus,
      verification: {
        sourceName: bed.source_name ?? 'Hospital directory',
        verificationStatus:
          effectiveStatus === 'Verification expired' ? 'Expired' : bed.verification_status,
        lastVerifiedAt: bed.last_updated_at,
        expiresAt: bed.expires_at,
        requiresHospitalConfirmation: true,
      },
    };
  });

  const treatmentCosts = (relations.pricesByHospital.get(hospitalId) ?? []).map((price) => ({
    id: Number(price.id),
    treatmentName: price.treatment_name,
    category: price.category,
    minCostInr: Number(price.min_cost_inr),
    maxCostInr: Number(price.max_cost_inr),
    currency: price.currency,
    includedServices: parseJsonStringArray(price.included_services),
    excludedServices: parseJsonStringArray(price.excluded_services),
    verification: {
      sourceName: price.source_name ?? 'Hospital tariff record',
      verificationStatus: price.verification_status,
      lastVerifiedAt: price.last_verified_at,
      expiresAt: price.expires_at,
      requiresHospitalConfirmation: true,
    },
  }));

  const equipment = (relations.equipmentByHospital.get(hospitalId) ?? []).map((eq) => ({
    id: Number(eq.id),
    name: eq.equipment_name,
    modality: eq.modality,
    department: eq.department,
    existsAtHospital: Boolean(eq.exists_at_hospital),
    isOperational: eq.is_operational === null ? null : Boolean(eq.is_operational),
    isAvailableForPatientUse:
      eq.is_available_for_patient_use === null ? null : Boolean(eq.is_available_for_patient_use),
    accessState: eq.access_state,
    verification: {
      sourceName: eq.source_name ?? 'Hospital biomedical record',
      verificationStatus: eq.verification_status,
      lastVerifiedAt: eq.last_verified_at,
      expiresAt: eq.expires_at,
      requiresHospitalConfirmation: true,
    },
  }));

  const lat = row.latitude === null ? null : Number(row.latitude);
  const lng = row.longitude === null ? null : Number(row.longitude);
  const distanceKm =
    coords && lat !== null && lng !== null ? haversineKm(coords.lat, coords.lng, lat, lng) : null;

  return {
    id: hospitalId,
    hospitalCode: row.hospital_code,
    slug: row.slug,
    name: row.name,
    ownershipType: row.ownership_type,
    emergency24x7: Boolean(row.emergency_24x7),
    maternityReady: Boolean(row.maternity_ready),
    hasIcu: Boolean(row.has_icu),
    hasNicu: Boolean(row.has_nicu),
    hasDiagnostics: Boolean(row.has_diagnostics),
    hasBloodBank: Boolean(row.has_blood_bank),
    schemesAccepted: parseJsonStringArray(row.schemes_accepted),
    contactNumber: row.contact_number,
    contactConfirmationNote:
      row.contact_confirmation_note ??
      'Confirm current bed availability and estimated charges directly with the hospital.',
    location: {
      addressLine: row.address_line,
      locality: row.locality,
      city: row.city,
      state: row.state,
      pinCode: row.pin_code,
      latitude: lat,
      longitude: lng,
      isVerifiedAddress: Boolean(row.is_verified_address),
    },
    distanceKm,
    services: services.map((s) => ({
      code: s.service_code,
      name: s.service_name,
      group: s.service_group,
      is24x7: Boolean(s.is_24x7),
      verificationStatus: s.verification_status,
      lastVerifiedAt: s.last_verified_at,
    })),
    beds,
    treatmentCosts,
    equipment,
    recordVerification: {
      sourceName: row.source_name ?? 'Hospital directory',
      verificationStatus: row.verification_status,
      lastVerifiedAt: row.last_verified_at,
      expiresAt: row.expires_at,
      requiresHospitalConfirmation: true,
    },
  };
};

export const listPublicHospitals = async (req: Request, res: Response): Promise<void> => {
  const query = parseQuery(req.query, listPublicHospitalsQuerySchema);
  const clauses: string[] = [];
  const params: SqlParam[] = [];

  if (query.ownershipType) {
    clauses.push('hp.ownership_type = ?');
    params.push(query.ownershipType);
  }
  if (query.pinCode) {
    clauses.push('hl.pin_code = ?');
    params.push(query.pinCode);
  }
  if (query.location) {
    const like = `%${query.location}%`;
    clauses.push('(hl.city LIKE ? OR hl.locality LIKE ? OR hl.state LIKE ? OR hl.pin_code LIKE ?)');
    params.push(like, like, like, like);
  }
  if (query.emergency === 'true') clauses.push('hp.emergency_24x7 = 1');
  if (query.maternity === 'true') clauses.push('hp.maternity_ready = 1');
  if (query.nicu === 'true') clauses.push('hp.has_nicu = 1');
  if (query.icu === 'true') clauses.push('hp.has_icu = 1');
  if (query.diagnostics === 'true') clauses.push('hp.has_diagnostics = 1');

  const sql =
    baseHospitalSelect +
    (clauses.length > 0 ? ` AND ${clauses.join(' AND ')}` : '') +
    ' ORDER BY h.name ASC';

  const [hospitalRows] = await pool.execute<PublicHospitalRow[]>(sql, params);
  const hospitalIds = hospitalRows.map((row) => Number(row.hospital_id));
  const relations = await loadHospitalRelations(hospitalIds);

  const coords =
    query.lat !== undefined && query.lng !== undefined
      ? { lat: query.lat, lng: query.lng }
      : undefined;

  let shaped = hospitalRows.map((row) => shapeHospitalRecord(row, relations, coords));

  if (query.radiusKm !== undefined && coords) {
    shaped = shaped.filter((h) => h.distanceKm !== null && h.distanceKm <= query.radiusKm!);
  }
  if (query.specialty) {
    const target = query.specialty.toLowerCase();
    shaped = shaped.filter((h) =>
      h.services.some((s) => s.name.toLowerCase().includes(target)),
    );
  }
  if (query.equipmentModality) {
    shaped = shaped.filter((h) =>
      h.equipment.some((eq) => eq.modality === query.equipmentModality),
    );
  }
  if (query.q) {
    const needle = query.q.toLowerCase();
    shaped = shaped.filter((h) =>
      [
        h.name,
        h.ownershipType,
        h.location.city,
        h.location.locality,
        h.location.pinCode,
        ...h.services.map((s) => s.name),
        ...h.equipment.map((e) => `${e.name} ${e.modality}`),
        ...h.treatmentCosts.map((c) => c.treatmentName),
      ]
        .join(' ')
        .toLowerCase()
        .includes(needle),
    );
  }
  if (query.costRange && query.costRange !== 'any') {
    shaped = shaped.filter((h) => {
      const procedural = h.treatmentCosts.filter(
        (c) => c.category !== 'Consultation' && c.category !== 'Room',
      );
      if (procedural.length === 0) return false;
      const minCost = Math.min(...procedural.map((c) => c.minCostInr));
      if (query.costRange === 'under-10k') return minCost < 10000;
      if (query.costRange === '10k-30k') return minCost >= 10000 && minCost <= 30000;
      return minCost > 30000;
    });
  }
  if (query.bedStatus && query.bedStatus !== 'any') {
    shaped = shaped.filter((h) => {
      if (query.bedStatus === 'available-verified') {
        return h.beds.some((b) => b.status === 'Available — verified');
      }
      if (query.bedStatus === 'limited-or-available') {
        return h.beds.some(
          (b) =>
            b.status === 'Available — verified' || b.status === 'Limited availability — verified',
        );
      }
      return h.beds.some(
        (b) =>
          b.status === 'Call hospital to confirm' ||
          b.status === 'Information unavailable' ||
          b.status === 'Verification expired',
      );
    });
  }

  if (query.sortBy === 'lowest-cost') {
    shaped.sort((a, b) => {
      const minA = a.treatmentCosts.length
        ? Math.min(...a.treatmentCosts.map((c) => c.minCostInr))
        : Number.MAX_SAFE_INTEGER;
      const minB = b.treatmentCosts.length
        ? Math.min(...b.treatmentCosts.map((c) => c.minCostInr))
        : Number.MAX_SAFE_INTEGER;
      return minA - minB;
    });
  } else if (query.sortBy === 'recently-verified') {
    shaped.sort((a, b) => {
      const tA = a.recordVerification.lastVerifiedAt
        ? Date.parse(a.recordVerification.lastVerifiedAt)
        : 0;
      const tB = b.recordVerification.lastVerifiedAt
        ? Date.parse(b.recordVerification.lastVerifiedAt)
        : 0;
      return tB - tA;
    });
  } else if (query.sortBy === 'nearest' && coords) {
    shaped.sort((a, b) => (a.distanceKm ?? 99999) - (b.distanceKm ?? 99999));
  }

  const response: ApiSuccess<typeof shaped> = {
    success: true,
    data: shaped,
    meta: { count: shaped.length },
  };
  res.status(200).json(response);
};

export const getPublicHospitalDetails = async (req: Request, res: Response): Promise<void> => {
  const idOrSlug = String(req.params.idOrSlug ?? '').trim();
  if (!idOrSlug) {
    throw new AppError('VALIDATION_ERROR', 400, 'Hospital identifier is required.');
  }

  const numericId = /^\d+$/.test(idOrSlug) ? Number(idOrSlug) : -1;
  const [rows] = await pool.execute<PublicHospitalRow[]>(
    `${baseHospitalSelect} AND (h.id = ? OR hp.slug = ?) LIMIT 1`,
    [numericId, idOrSlug],
  );

  if (rows.length === 0) {
    throw new AppError('NOT_FOUND', 404, 'Hospital not found.');
  }

  const hospitalId = Number(rows[0].hospital_id);
  const relations = await loadHospitalRelations([hospitalId]);
  const [historyRows] = await pool.execute<AvailabilityHistoryRow[]>(
    `SELECT ah.id, ah.hospital_id, ah.domain, ah.entity_ref, ah.previous_state,
            ah.new_state, ah.verification_status, ah.verified_at, vs.name AS source_name
     FROM availability_history ah
     LEFT JOIN verification_sources vs ON vs.id = ah.verification_source_id
     WHERE ah.hospital_id = ?
     ORDER BY ah.verified_at DESC
     LIMIT 25`,
    [hospitalId],
  );

  const shaped = {
    ...shapeHospitalRecord(rows[0], relations),
    verificationHistory: historyRows.map((entry) => ({
      id: Number(entry.id),
      domain: entry.domain,
      entityRef: entry.entity_ref,
      previousState: entry.previous_state,
      newState: entry.new_state,
      verificationStatus: entry.verification_status,
      verifiedAt: entry.verified_at,
      sourceName: entry.source_name ?? 'Hospital directory',
    })),
  };

  const response: ApiSuccess<typeof shaped> = { success: true, data: shaped };
  res.status(200).json(response);
};

export const listMaternityHospitals = async (req: Request, res: Response): Promise<void> => {
  const query = parseQuery(req.query, listMaternityHospitalsQuerySchema);
  const clauses: string[] = ['hp.maternity_ready = 1'];
  const params: SqlParam[] = [];

  if (query.pinCode) {
    clauses.push('hl.pin_code = ?');
    params.push(query.pinCode);
  }
  if (query.location) {
    const like = `%${query.location}%`;
    clauses.push('(hl.city LIKE ? OR hl.locality LIKE ? OR hl.state LIKE ? OR hl.pin_code LIKE ?)');
    params.push(like, like, like, like);
  }
  if (query.nicu === 'true') clauses.push('hp.has_nicu = 1');
  if (query.bloodBank === 'true') clauses.push('hp.has_blood_bank = 1');
  if (query.emergency24x7 === 'true') clauses.push('hp.emergency_24x7 = 1');

  const [hospitalRows] = await pool.execute<PublicHospitalRow[]>(
    `${baseHospitalSelect} AND ${clauses.join(' AND ')} ORDER BY h.name ASC`,
    params,
  );

  const hospitalIds = hospitalRows.map((row) => Number(row.hospital_id));
  const relations = await loadHospitalRelations(hospitalIds);
  const coords =
    query.lat !== undefined && query.lng !== undefined
      ? { lat: query.lat, lng: query.lng }
      : undefined;

  let shaped = hospitalRows.map((row) => shapeHospitalRecord(row, relations, coords));
  if (query.radiusKm !== undefined && coords) {
    shaped = shaped.filter((h) => h.distanceKm !== null && h.distanceKm <= query.radiusKm!);
  }
  if (query.normalDelivery === 'true') {
    shaped = shaped.filter((h) =>
      h.services.some((s) => s.code === 'normal_delivery' || /normal delivery/i.test(s.name)),
    );
  }
  if (query.cSection === 'true') {
    shaped = shaped.filter((h) =>
      h.services.some((s) => s.code === 'c_section' || /c-section/i.test(s.name)),
    );
  }

  const response: ApiSuccess<typeof shaped> = {
    success: true,
    data: shaped,
    meta: { count: shaped.length },
  };
  res.status(200).json(response);
};

export const comparePublicHospitals = async (req: Request, res: Response): Promise<void> => {
  const query = parseQuery(req.query, compareHospitalsQuerySchema);
  const numericIds = query.ids.filter((v) => /^\d+$/.test(v)).map(Number);
  const slugs = query.ids.filter((v) => !/^\d+$/.test(v));

  const conditions: string[] = [];
  const params: SqlParam[] = [];
  if (numericIds.length > 0) {
    conditions.push(`h.id IN (${numericIds.map(() => '?').join(', ')})`);
    params.push(...numericIds);
  }
  if (slugs.length > 0) {
    conditions.push(`hp.slug IN (${slugs.map(() => '?').join(', ')})`);
    params.push(...slugs);
  }

  const [hospitalRows] = await pool.execute<PublicHospitalRow[]>(
    `${baseHospitalSelect} AND (${conditions.join(' OR ')})`,
    params,
  );
  const hospitalIds = hospitalRows.map((row) => Number(row.hospital_id));
  const relations = await loadHospitalRelations(hospitalIds);
  const coords =
    query.lat !== undefined && query.lng !== undefined
      ? { lat: query.lat, lng: query.lng }
      : undefined;

  const shaped = hospitalRows.map((row) => shapeHospitalRecord(row, relations, coords));
  const response: ApiSuccess<typeof shaped> = {
    success: true,
    data: shaped,
    meta: { count: shaped.length },
  };
  res.status(200).json(response);
};

export const listPublicEquipmentAvailability = async (
  req: Request,
  res: Response,
): Promise<void> => {
  const query = parseQuery(req.query, listPublicEquipmentQuerySchema);
  const clauses: string[] = ['h.is_active = 1'];
  const params: SqlParam[] = [];

  if (query.modality) {
    clauses.push('ea.modality = ?');
    params.push(query.modality);
  }
  if (query.accessState) {
    clauses.push('ea.access_state = ?');
    params.push(query.accessState);
  }
  if (query.city) {
    clauses.push('hl.city LIKE ?');
    params.push(`%${query.city}%`);
  }
  if (query.pinCode) {
    clauses.push('hl.pin_code = ?');
    params.push(query.pinCode);
  }
  if (query.q) {
    const like = `%${query.q}%`;
    clauses.push('(ea.equipment_name LIKE ? OR ea.modality LIKE ? OR h.name LIKE ? OR hl.locality LIKE ?)');
    params.push(like, like, like, like);
  }

  const [rows] = await pool.execute<PublicEquipmentRow[]>(
    `SELECT ea.id, ea.hospital_id, h.name AS hospital_name, hp.slug AS hospital_slug,
            hl.city, hl.locality, hl.pin_code,
            ea.equipment_name, ea.modality, ea.department,
            ea.exists_at_hospital, ea.is_operational, ea.is_available_for_patient_use,
            ea.access_state, ea.verification_status, ea.last_verified_at, ea.expires_at,
            vs.name AS source_name
     FROM equipment_availability ea
     JOIN hospitals h ON h.id = ea.hospital_id
     JOIN hospital_profiles hp ON hp.hospital_id = h.id
     JOIN hospital_locations hl ON hl.hospital_id = h.id
     LEFT JOIN verification_sources vs ON vs.id = ea.verification_source_id
     WHERE ${clauses.join(' AND ')}
     ORDER BY ea.last_verified_at DESC, h.name ASC`,
    params,
  );

  const shaped = rows.map((row) => ({
    id: Number(row.id),
    hospitalId: Number(row.hospital_id),
    hospitalName: row.hospital_name ?? '',
    hospitalSlug: row.hospital_slug ?? '',
    location: {
      city: row.city ?? '',
      locality: row.locality ?? '',
      pinCode: row.pin_code ?? '',
    },
    equipmentName: row.equipment_name,
    modality: row.modality,
    department: row.department,
    existsAtHospital: Boolean(row.exists_at_hospital),
    isOperational: row.is_operational === null ? null : Boolean(row.is_operational),
    isAvailableForPatientUse:
      row.is_available_for_patient_use === null
        ? null
        : Boolean(row.is_available_for_patient_use),
    accessState: row.access_state,
    verification: {
      sourceName: row.source_name ?? 'Hospital biomedical log',
      verificationStatus: row.verification_status,
      lastVerifiedAt: row.last_verified_at,
      expiresAt: row.expires_at,
      requiresHospitalConfirmation: true,
    },
  }));

  const response: ApiSuccess<typeof shaped> = {
    success: true,
    data: shaped,
    meta: { count: shaped.length },
  };
  res.status(200).json(response);
};
