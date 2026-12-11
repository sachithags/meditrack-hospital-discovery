jest.mock('../src/db', () => ({
  pool: { execute: jest.fn() },
}));

import request from 'supertest';
import { pool } from '../src/db';
import { app } from '../src/app';

const execute = pool.execute as jest.Mock;
const dbResult = (rows: unknown[]): [unknown[], unknown[]] => [rows, []];

const sampleHospitalRow = {
  hospital_id: 101,
  hospital_code: 'SAMPLE-BLR-01',
  name: 'Sample General & Maternity Hospital',
  contact_number: null,
  slug: 'sample-general-maternity-bengaluru',
  ownership_type: 'Government',
  emergency_24x7: 1,
  maternity_ready: 1,
  has_icu: 1,
  has_nicu: 1,
  has_diagnostics: 1,
  has_blood_bank: 1,
  schemes_accepted: JSON.stringify(['PM-JAY Ayushman Bharat']),
  contact_confirmation_note: 'Contact hospital desk to confirm beds.',
  verification_status: 'Verified',
  last_verified_at: '2026-12-11T05:00:00Z',
  expires_at: '2099-01-01T00:00:00Z',
  source_name: 'Official sample tariff',
  address_line: null,
  locality: 'Victoria Road',
  city: 'Bengaluru',
  state: 'Karnataka',
  pin_code: '560002',
  latitude: 12.9638,
  longitude: 77.5742,
  is_verified_address: 0,
};

const sampleServicesRows = [
  {
    hospital_id: 101,
    service_code: 'normal_delivery',
    service_name: 'Normal delivery',
    service_group: 'Maternity',
    is_available: 1,
    is_24x7: 1,
    verification_status: 'Verified',
    last_verified_at: '2026-12-11T05:00:00Z',
  },
];

const sampleBedsRows = [
  {
    hospital_id: 101,
    bed_category: 'Maternity',
    total_beds: 20,
    occupied_beds: 15,
    available_beds: 5,
    availability_status: 'Available — verified',
    verification_status: 'Verified',
    last_updated_at: '2026-12-11T05:00:00Z',
    expires_at: '2099-01-01T00:00:00Z',
    source_name: 'Ward desk',
  },
  {
    hospital_id: 101,
    bed_category: 'ICU',
    total_beds: 10,
    occupied_beds: 8,
    available_beds: 2,
    availability_status: 'Available — verified',
    verification_status: 'Verified',
    last_updated_at: '2025-01-01T00:00:00Z',
    expires_at: '2025-01-02T00:00:00Z',
    source_name: 'Stale desk',
  },
];

const samplePricesRows = [
  {
    id: 1,
    hospital_id: 101,
    treatment_name: 'Normal Delivery',
    category: 'Maternity',
    min_cost_inr: 1500,
    max_cost_inr: 6000,
    currency: 'INR',
    included_services: JSON.stringify(['General ward', 'Delivery room']),
    excluded_services: JSON.stringify(['Private room']),
    verification_status: 'Verified',
    last_verified_at: '2026-12-01T08:00:00Z',
    expires_at: '2099-01-01T00:00:00Z',
    source_name: 'Public tariff',
  },
];

const sampleEquipmentRows = [
  {
    id: 11,
    hospital_id: 101,
    equipment_name: '1.5T MRI Scanner',
    modality: 'MRI',
    department: 'Radiology',
    exists_at_hospital: 1,
    is_operational: 1,
    is_available_for_patient_use: 1,
    access_state: 'available_for_patient_use',
    verification_status: 'Verified',
    last_verified_at: '2026-12-11T04:00:00Z',
    expires_at: '2099-01-01T00:00:00Z',
    source_name: 'Biomedical log',
  },
];

beforeEach(() => {
  execute.mockReset();
});

describe('Public Read-Only Discovery API (/api/public)', () => {
  it('lists public hospitals with distance calculation and auto-expired stale bed records', async () => {
    execute
      .mockResolvedValueOnce(dbResult([sampleHospitalRow]))
      .mockResolvedValueOnce(dbResult(sampleServicesRows))
      .mockResolvedValueOnce(dbResult(sampleBedsRows))
      .mockResolvedValueOnce(dbResult(samplePricesRows))
      .mockResolvedValueOnce(dbResult(sampleEquipmentRows));

    const res = await request(app).get(
      '/api/public/hospitals?pinCode=560002&lat=12.9784&lng=77.6408&equipmentModality=MRI',
    );

    expect(res.status).toBe(200);
    expect(res.body.success).toBe(true);
    expect(res.body.meta.count).toBe(1);
    const hospital = res.body.data[0];
    expect(hospital.name).toBe(sampleHospitalRow.name);
    expect(hospital.distanceKm).toBeGreaterThan(0);
    // Fresh bed stays available; expired 2025 bed automatically marks Verification expired & hides stale count
    expect(hospital.beds[0].status).toBe('Available — verified');
    expect(hospital.beds[0].availableBeds).toBe(5);
    expect(hospital.beds[1].status).toBe('Verification expired');
    expect(hospital.beds[1].availableBeds).toBeNull();
  });

  it('returns 400 validation error for invalid 6-digit Indian PIN code', async () => {
    const res = await request(app).get('/api/public/hospitals?pinCode=123');
    expect(res.status).toBe(400);
    expect(res.body.success).toBe(false);
    expect(res.body.error.code).toBe('VALIDATION_ERROR');
  });

  it('returns full hospital details by slug including verification history', async () => {
    execute
      .mockResolvedValueOnce(dbResult([sampleHospitalRow]))
      .mockResolvedValueOnce(dbResult(sampleServicesRows))
      .mockResolvedValueOnce(dbResult(sampleBedsRows))
      .mockResolvedValueOnce(dbResult(samplePricesRows))
      .mockResolvedValueOnce(dbResult(sampleEquipmentRows))
      .mockResolvedValueOnce(
        dbResult([
          {
            id: 50,
            hospital_id: 101,
            domain: 'Beds',
            entity_ref: 'Maternity',
            previous_state: 'Call hospital to confirm',
            new_state: 'Available — verified',
            verification_status: 'Verified',
            verified_at: '2026-12-11T05:00:00Z',
            source_name: 'Ward desk',
          },
        ]),
      );

    const res = await request(app).get('/api/public/hospitals/sample-general-maternity-bengaluru');
    expect(res.status).toBe(200);
    expect(res.body.data.slug).toBe('sample-general-maternity-bengaluru');
    expect(res.body.data.verificationHistory).toHaveLength(1);
  });

  it('returns 404 when a public hospital slug or ID does not exist', async () => {
    execute.mockResolvedValueOnce(dbResult([]));
    const res = await request(app).get('/api/public/hospitals/does-not-exist');
    expect(res.status).toBe(404);
    expect(res.body.error.code).toBe('NOT_FOUND');
  });

  it('lists maternity hospitals filtered by normalDelivery', async () => {
    execute
      .mockResolvedValueOnce(dbResult([sampleHospitalRow]))
      .mockResolvedValueOnce(dbResult(sampleServicesRows))
      .mockResolvedValueOnce(dbResult(sampleBedsRows))
      .mockResolvedValueOnce(dbResult(samplePricesRows))
      .mockResolvedValueOnce(dbResult(sampleEquipmentRows));

    const res = await request(app).get('/api/public/maternity?normalDelivery=true&nicu=true');
    expect(res.status).toBe(200);
    expect(res.body.data).toHaveLength(1);
    expect(res.body.data[0].maternityReady).toBe(true);
  });

  it('compares 1 to 4 hospitals and rejects more than 4 IDs', async () => {
    const tooMany = await request(app).get('/api/public/compare?ids=1,2,3,4,5');
    expect(tooMany.status).toBe(400);
    expect(tooMany.body.error.code).toBe('VALIDATION_ERROR');

    execute
      .mockResolvedValueOnce(dbResult([sampleHospitalRow]))
      .mockResolvedValueOnce(dbResult(sampleServicesRows))
      .mockResolvedValueOnce(dbResult(sampleBedsRows))
      .mockResolvedValueOnce(dbResult(samplePricesRows))
      .mockResolvedValueOnce(dbResult(sampleEquipmentRows));

    const valid = await request(app).get('/api/public/compare?ids=101');
    expect(valid.status).toBe(200);
    expect(valid.body.data).toHaveLength(1);
  });

  it('returns 4-state public equipment availability across hospitals', async () => {
    execute.mockResolvedValueOnce(
      dbResult([
        {
          ...sampleEquipmentRows[0],
          hospital_name: sampleHospitalRow.name,
          hospital_slug: sampleHospitalRow.slug,
          city: 'Bengaluru',
          locality: 'Victoria Road',
          pin_code: '560002',
        },
      ]),
    );

    const res = await request(app).get('/api/public/equipment?modality=MRI&city=Bengaluru');
    expect(res.status).toBe(200);
    expect(res.body.data[0].existsAtHospital).toBe(true);
    expect(res.body.data[0].isOperational).toBe(true);
    expect(res.body.data[0].isAvailableForPatientUse).toBe(true);
    expect(res.body.data[0].accessState).toBe('available_for_patient_use');
  });

  it('does not expose public POST, PUT, PATCH, or DELETE operations', async () => {
    const postRes = await request(app).post('/api/public/hospitals').send({ name: 'Test' });
    const delRes = await request(app).delete('/api/public/hospitals/101');
    expect(postRes.status).toBe(404);
    expect(delRes.status).toBe(404);
  });
});

