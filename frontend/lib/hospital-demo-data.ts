import type {
  BedAvailabilityStatus,
  EquipmentAccessState,
  HospitalDiscoveryRecord,
  VerificationMetadata,
} from '@/lib/hospital-types';

export interface SearchAnchor {
  label: string;
  latitude: number;
  longitude: number;
  source: 'browser-gps' | 'locality-match';
}

export const EXAMPLE_SEARCH_PROMPTS = [
  { label: 'Maternity hospitals near me', query: 'Maternity' },
  { label: 'Hospitals with delivery facilities', query: 'Normal delivery' },
  { label: 'Affordable hospitals for childbirth', query: 'Childbirth' },
  { label: 'Hospitals with ICU beds', query: 'ICU' },
  { label: 'Hospitals with NICU facilities', query: 'NICU' },
  { label: 'Hospitals with MRI', query: 'MRI' },
  { label: 'Hospitals with emergency services', query: 'Emergency' },
  { label: 'Hospitals with ventilators', query: 'Ventilator' },
] as const;

export const LOCALITY_SUGGESTIONS = [
  'Indiranagar, Bengaluru (560038)',
  'Victoria Road / Fort, Bengaluru (560002)',
  'Parel, Mumbai (400012)',
  'Safdarjung Enclave, New Delhi (110029)',
  'Park Town, Chennai (600003)',
  'Somajiguda, Hyderabad (500082)',
] as const;

const ILLUSTRATIVE_ANCHORS: { keywords: string[]; label: string; latitude: number; longitude: number }[] = [
  { keywords: ['560038', 'indiranagar', 'hal', 'domlur'], label: 'Indiranagar, Bengaluru (560038)', latitude: 12.9784, longitude: 77.6408 },
  { keywords: ['560002', 'kr market', 'kalasipalya', 'bengaluru', 'bangalore'], label: 'Central Bengaluru (560002)', latitude: 12.9634, longitude: 77.5736 },
  { keywords: ['560034', 'koramangala'], label: 'Koramangala, Bengaluru (560034)', latitude: 12.9352, longitude: 77.6245 },
  { keywords: ['560010', 'rajajinagar'], label: 'Rajajinagar, Bengaluru (560010)', latitude: 12.9982, longitude: 77.5530 },
  { keywords: ['400012', 'parel', 'mumbai', 'dadar'], label: 'Parel, Mumbai (400012)', latitude: 19.0022, longitude: 72.8416 },
  { keywords: ['110029', 'safdarjung', 'delhi', 'new delhi', 'aiims'], label: 'Safdarjung Enclave, New Delhi (110029)', latitude: 28.5672, longitude: 77.2066 },
  { keywords: ['600003', 'park town', 'chennai'], label: 'Park Town, Chennai (600003)', latitude: 13.0818, longitude: 80.2772 },
  { keywords: ['500082', 'somajiguda', 'hyderabad'], label: 'Somajiguda, Hyderabad (500082)', latitude: 17.4239, longitude: 78.4586 },
];

export const SAMPLE_REFERENCE_TIMESTAMP = '2026-12-11T06:00:00Z';

export function formatInr(amount: number): string {
  return new Intl.NumberFormat('en-IN', {
    style: 'currency',
    currency: 'INR',
    maximumFractionDigits: 0,
  }).format(amount);
}

export function formatVerificationDate(iso: string | null): string {
  if (!iso) return 'Not yet verified';
  const parsed = new Date(iso);
  if (Number.isNaN(parsed.getTime())) return 'Not yet verified';
  return `${new Intl.DateTimeFormat('en-IN', {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
    hour12: true,
    timeZone: 'Asia/Kolkata',
  }).format(parsed)} IST`;
}

export function isVerificationFresh(expiresAt: string | null, referenceIso = SAMPLE_REFERENCE_TIMESTAMP): boolean {
  if (!expiresAt) return false;
  const expMs = Date.parse(expiresAt);
  const refMs = Date.parse(referenceIso);
  if (Number.isNaN(expMs) || Number.isNaN(refMs)) return false;
  return expMs > refMs;
}

export function effectiveBedStatus(
  status: BedAvailabilityStatus,
  expiresAt: string | null,
): BedAvailabilityStatus {
  if (
    (status === 'Available — verified' ||
      status === 'Limited availability — verified' ||
      status === 'Currently full — verified') &&
    !isVerificationFresh(expiresAt)
  ) {
    return 'Verification expired';
  }
  return status;
}

export interface VerificationFreshnessSummary {
  state: 'Verified' | 'Expired' | 'Unverified';
  label: string;
  sourceText: string;
  verifiedAtText: string;
  expiryText: string;
  requiresConfirmation: boolean;
}

export function evaluateVerificationFreshness(
  metadata: VerificationMetadata,
  referenceIso = SAMPLE_REFERENCE_TIMESTAMP,
): VerificationFreshnessSummary {
  const verifiedAtText = formatVerificationDate(metadata.lastVerifiedAt);
  const sourceText = metadata.sourceName;
  const requiresConfirmation = metadata.requiresHospitalConfirmation;

  if (metadata.verificationStatus === 'Unverified') {
    return {
      state: 'Unverified',
      label: 'Unverified — confirm with hospital',
      sourceText,
      verifiedAtText,
      expiryText: 'No active verification window',
      requiresConfirmation,
    };
  }

  const fresh = metadata.verificationStatus === 'Verified' && isVerificationFresh(metadata.expiresAt, referenceIso);
  if (!fresh || metadata.verificationStatus === 'Expired') {
    return {
      state: 'Expired',
      label: 'Verification expired — confirm with hospital',
      sourceText,
      verifiedAtText,
      expiryText: metadata.expiresAt
        ? `Expired (${formatVerificationDate(metadata.expiresAt)})`
        : 'Verification window expired',
      requiresConfirmation: true,
    };
  }

  return {
    state: 'Verified',
    label: 'Verified',
    sourceText,
    verifiedAtText,
    expiryText: metadata.expiresAt
      ? `Valid until ${formatVerificationDate(metadata.expiresAt)}`
      : 'Verified',
    requiresConfirmation,
  };
}

export function equipmentAccessLabel(state: EquipmentAccessState): string {
  switch (state) {
    case 'available_for_patient_use':
      return 'Available for patient use (verified)';
    case 'operational':
      return 'Operational (patient access unconfirmed)';
    case 'exists_at_hospital':
      return 'Exists at hospital (operational status unconfirmed)';
    case 'unverified':
      return 'Availability not verified';
  }
}

export function haversineDistanceKm(
  lat1: number,
  lon1: number,
  lat2: number,
  lon2: number,
): number {
  const toRad = (deg: number) => (deg * Math.PI) / 180;
  const r = 6371;
  const dLat = toRad(lat2 - lat1);
  const dLon = toRad(lon2 - lon1);
  const a =
    Math.sin(dLat / 2) * Math.sin(dLat / 2) +
    Math.cos(toRad(lat1)) * Math.cos(toRad(lat2)) * Math.sin(dLon / 2) * Math.sin(dLon / 2);
  const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
  return Math.round(r * c * 10) / 10;
}

export function resolveLocationAnchor(
  locationQuery: string,
  userCoords: { latitude: number; longitude: number } | null,
): SearchAnchor | null {
  const trimmed = locationQuery.trim().toLowerCase();
  if (trimmed) {
    const match = ILLUSTRATIVE_ANCHORS.find((anchor) =>
      anchor.keywords.some((keyword) => trimmed.includes(keyword)),
    );
    if (match) {
      return {
        label: match.label,
        latitude: match.latitude,
        longitude: match.longitude,
        source: 'locality-match',
      };
    }
  }
  if (userCoords) {
    return {
      label: 'Your current browser location',
      latitude: userCoords.latitude,
      longitude: userCoords.longitude,
      source: 'browser-gps',
    };
  }
  return null;
}

export const ILLUSTRATIVE_HOSPITALS: HospitalDiscoveryRecord[] = [
  {
    id: 'hosp-blr-govt-01',
    slug: 'sample-government-maternity-general-bengaluru',
    name: 'Sample Government General & Maternity Hospital (Illustrative)',
    isIllustrativeSample: true,
    ownershipType: 'Government',
    logoUrl: null,
    location: {
      addressLine: null,
      locality: 'Victoria Road / Fort Area',
      city: 'Bengaluru',
      state: 'Karnataka',
      pinCode: '560002',
      latitude: 12.9638,
      longitude: 77.5742,
      isIllustrativeCoordinate: true,
    },
    contactNumber: null,
    contactConfirmationNote:
      'Live hospital directory phone number is not yet connected. Contact the hospital desk directly before travel.',
    emergency24x7: true,
    specialties: [
      'Obstetrics & Gynecology',
      'Neonatology',
      'General Medicine',
      'Emergency & Trauma',
      'Pediatrics',
      'Radiology',
    ],
    importantFacilities: [
      '24-Hour Maternity Emergency',
      'Labour & Delivery Rooms',
      'Emergency Obstetric Care',
      'NICU',
      'ICU',
      'Blood Bank Access',
      'Diagnostic X-Ray & Ultrasound',
    ],
    maternity: {
      offersNormalDelivery: true,
      offersCSection: true,
      hasObstetricsGynecology: true,
      hasLabourDeliveryRoom: true,
      hasEmergencyObstetricCare: true,
      hasNicu: true,
      hasBloodBankAccess: true,
      has24HourMaternityEmergency: true,
      hasNeonatalCare: true,
    },
    hasIcu: true,
    hasNicu: true,
    hasDiagnostics: true,
    governmentSchemesAccepted: ['Ayushman Bharat (PM-JAY) — illustrative eligibility', 'State maternal care scheme (confirm at desk)'],
    beds: [
      {
        category: 'Maternity',
        totalBeds: null,
        occupiedBeds: null,
        availableBeds: null,
        status: 'Call hospital to confirm',
        verification: {
          sourceName: 'Sample public hospital directory',
          verificationStatus: 'Unverified',
          lastVerifiedAt: null,
          expiresAt: null,
          requiresHospitalConfirmation: true,
        },
      },
      {
        category: 'NICU',
        totalBeds: 18,
        occupiedBeds: 14,
        availableBeds: 4,
        status: 'Limited availability — verified',
        verification: {
          sourceName: 'Sample hospital ward desk update',
          verificationStatus: 'Verified',
          lastVerifiedAt: '2026-12-11T04:30:00Z',
          expiresAt: '2026-12-11T10:30:00Z',
          requiresHospitalConfirmation: true,
        },
      },
      {
        category: 'ICU',
        totalBeds: null,
        occupiedBeds: null,
        availableBeds: null,
        status: 'Call hospital to confirm',
        verification: {
          sourceName: 'Sample hospital directory',
          verificationStatus: 'Unverified',
          lastVerifiedAt: null,
          expiresAt: null,
          requiresHospitalConfirmation: true,
        },
      },
    ],
    equipment: [
      {
        id: 'eq-blr-1',
        name: 'Digital X-Ray System',
        modality: 'X-Ray',
        department: 'Radiology',
        existsAtHospital: true,
        isOperational: true,
        isAvailableForPatientUse: true,
        accessState: 'available_for_patient_use',
        verification: {
          sourceName: 'Sample biomedical log',
          verificationStatus: 'Verified',
          lastVerifiedAt: '2026-12-11T03:00:00Z',
          expiresAt: '2026-12-12T03:00:00Z',
          requiresHospitalConfirmation: true,
        },
      },
      {
        id: 'eq-blr-2',
        name: 'ICU & Neonatal Ventilators',
        modality: 'Ventilator',
        department: 'Critical Care',
        existsAtHospital: true,
        isOperational: true,
        isAvailableForPatientUse: null,
        accessState: 'operational',
        verification: {
          sourceName: 'Sample biomedical log',
          verificationStatus: 'Verified',
          lastVerifiedAt: '2026-12-10T14:00:00Z',
          expiresAt: '2026-12-11T14:00:00Z',
          requiresHospitalConfirmation: true,
        },
      },
    ],
    treatmentCosts: [
      {
        id: 'cost-blr-g1',
        treatmentName: 'Normal Delivery (Childbirth)',
        category: 'Maternity',
        minCostInr: 1500,
        maxCostInr: 6000,
        currency: 'INR',
        includedServices: ['General maternity ward stay', 'Delivery room assistance', 'Basic postnatal care'],
        excludedServices: ['External specialty medicines', 'Private room upgrades'],
        verification: {
          sourceName: 'Illustrative public tariff schedule',
          verificationStatus: 'Verified',
          lastVerifiedAt: '2026-12-01T08:00:00Z',
          expiresAt: '2027-01-01T08:00:00Z',
          requiresHospitalConfirmation: true,
        },
      },
      {
        id: 'cost-blr-g2',
        treatmentName: 'C-Section Delivery',
        category: 'Maternity',
        minCostInr: 4000,
        maxCostInr: 15000,
        currency: 'INR',
        includedServices: ['Surgical theatre fees', 'Anaesthesia', 'Standard inpatient stay'],
        excludedServices: ['Extended NICU stay if required', 'Non-formulary consumables'],
        verification: {
          sourceName: 'Illustrative public tariff schedule',
          verificationStatus: 'Verified',
          lastVerifiedAt: '2026-12-01T08:00:00Z',
          expiresAt: '2027-01-01T08:00:00Z',
          requiresHospitalConfirmation: true,
        },
      },
      {
        id: 'cost-blr-g3',
        treatmentName: 'OPD Specialist Consultation',
        category: 'Consultation',
        minCostInr: 20,
        maxCostInr: 100,
        currency: 'INR',
        includedServices: ['Outpatient obstetric or medical consultation'],
        excludedServices: ['Lab tests and scans'],
        verification: {
          sourceName: 'Illustrative public tariff schedule',
          verificationStatus: 'Verified',
          lastVerifiedAt: '2026-12-01T08:00:00Z',
          expiresAt: '2027-01-01T08:00:00Z',
          requiresHospitalConfirmation: true,
        },
      },
      {
        id: 'cost-blr-g4',
        treatmentName: 'General Ward / Maternity Bed (per day)',
        category: 'Room',
        minCostInr: 100,
        maxCostInr: 500,
        currency: 'INR',
        includedServices: ['Shared general ward bed', 'Standard nursing'],
        excludedServices: ['Special diet', 'Attendant cot'],
        verification: {
          sourceName: 'Illustrative public tariff schedule',
          verificationStatus: 'Verified',
          lastVerifiedAt: '2026-12-01T08:00:00Z',
          expiresAt: '2027-01-01T08:00:00Z',
          requiresHospitalConfirmation: true,
        },
      },
    ],
    recordVerification: {
      sourceName: 'Illustrative sample dataset',
      verificationStatus: 'Verified',
      lastVerifiedAt: '2026-12-11T04:30:00Z',
      expiresAt: '2026-12-11T16:30:00Z',
      requiresHospitalConfirmation: true,
    },
  },
  {
    id: 'hosp-blr-char-02',
    slug: 'sample-seva-charitable-maternity-indiranagar',
    name: 'Sample Seva Charitable Maternity & Care Center (Illustrative)',
    isIllustrativeSample: true,
    ownershipType: 'Charitable',
    logoUrl: null,
    location: {
      addressLine: null,
      locality: 'Indiranagar',
      city: 'Bengaluru',
      state: 'Karnataka',
      pinCode: '560038',
      latitude: 12.9781,
      longitude: 77.6414,
      isIllustrativeCoordinate: true,
    },
    contactNumber: null,
    contactConfirmationNote:
      'Live hospital phone integration pending. Confirm delivery room and NICU availability directly with the hospital.',
    emergency24x7: true,
    specialties: [
      'Obstetrics & Gynecology',
      'Maternity & Childbirth',
      'Neonatal Care',
      'Diagnostic Ultrasound',
    ],
    importantFacilities: [
      'Normal & C-Section Delivery',
      'Labour & Delivery Rooms',
      'NICU',
      '24-Hour Maternity Emergency',
      'Blood Bank Tie-up',
      'Ultrasound & ECG',
    ],
    maternity: {
      offersNormalDelivery: true,
      offersCSection: true,
      hasObstetricsGynecology: true,
      hasLabourDeliveryRoom: true,
      hasEmergencyObstetricCare: true,
      hasNicu: true,
      hasBloodBankAccess: true,
      has24HourMaternityEmergency: true,
      hasNeonatalCare: true,
    },
    hasIcu: false,
    hasNicu: true,
    hasDiagnostics: true,
    governmentSchemesAccepted: ['Subsidized charitable care slabs (subject to verification)'],
    beds: [
      {
        category: 'Maternity',
        totalBeds: 24,
        occupiedBeds: 16,
        availableBeds: 8,
        status: 'Available — verified',
        verification: {
          sourceName: 'Sample trust bed desk',
          verificationStatus: 'Verified',
          lastVerifiedAt: '2026-12-11T05:15:00Z',
          expiresAt: '2026-12-11T11:15:00Z',
          requiresHospitalConfirmation: true,
        },
      },
      {
        category: 'NICU',
        totalBeds: 10,
        occupiedBeds: 7,
        availableBeds: 3,
        status: 'Limited availability — verified',
        verification: {
          sourceName: 'Sample trust bed desk',
          verificationStatus: 'Verified',
          lastVerifiedAt: '2026-12-11T05:15:00Z',
          expiresAt: '2026-12-11T11:15:00Z',
          requiresHospitalConfirmation: true,
        },
      },
    ],
    equipment: [
      {
        id: 'eq-blr-3',
        name: 'Obstetric Ultrasound System',
        modality: 'Ultrasound',
        department: 'Maternity Diagnostics',
        existsAtHospital: true,
        isOperational: true,
        isAvailableForPatientUse: true,
        accessState: 'available_for_patient_use',
        verification: {
          sourceName: 'Sample clinic log',
          verificationStatus: 'Verified',
          lastVerifiedAt: '2026-12-11T04:00:00Z',
          expiresAt: '2026-12-12T04:00:00Z',
          requiresHospitalConfirmation: true,
        },
      },
      {
        id: 'eq-blr-4',
        name: 'NICU Neonatal Warmers & Monitors',
        modality: 'NICU Equipment',
        department: 'Neonatal Care',
        existsAtHospital: true,
        isOperational: true,
        isAvailableForPatientUse: true,
        accessState: 'available_for_patient_use',
        verification: {
          sourceName: 'Sample clinic log',
          verificationStatus: 'Verified',
          lastVerifiedAt: '2026-12-11T04:00:00Z',
          expiresAt: '2026-12-12T04:00:00Z',
          requiresHospitalConfirmation: true,
        },
      },
    ],
    treatmentCosts: [
      {
        id: 'cost-blr-c1',
        treatmentName: 'Normal Delivery (Childbirth)',
        category: 'Maternity',
        minCostInr: 12000,
        maxCostInr: 18000,
        currency: 'INR',
        includedServices: ['Obstetrician fees', 'Labour room', '2-day general ward stay'],
        excludedServices: ['Blood transfusion', 'NICU stay', 'Private room'],
        verification: {
          sourceName: 'Illustrative charitable schedule',
          verificationStatus: 'Verified',
          lastVerifiedAt: '2026-12-08T10:00:00Z',
          expiresAt: '2027-01-08T10:00:00Z',
          requiresHospitalConfirmation: true,
        },
      },
      {
        id: 'cost-blr-c2',
        treatmentName: 'C-Section Delivery',
        category: 'Maternity',
        minCostInr: 22000,
        maxCostInr: 34000,
        currency: 'INR',
        includedServices: ['Surgery & anaesthesia', '3–4 day ward stay', 'Routine newborn check'],
        excludedServices: ['Emergency complications', 'Special diagnostics'],
        verification: {
          sourceName: 'Illustrative charitable schedule',
          verificationStatus: 'Verified',
          lastVerifiedAt: '2026-12-08T10:00:00Z',
          expiresAt: '2027-01-08T10:00:00Z',
          requiresHospitalConfirmation: true,
        },
      },
      {
        id: 'cost-blr-c3',
        treatmentName: 'Obstetric Consultation',
        category: 'Consultation',
        minCostInr: 250,
        maxCostInr: 450,
        currency: 'INR',
        includedServices: ['Antenatal or specialist visit'],
        excludedServices: ['Ultrasound and blood work'],
        verification: {
          sourceName: 'Illustrative charitable schedule',
          verificationStatus: 'Verified',
          lastVerifiedAt: '2026-12-08T10:00:00Z',
          expiresAt: '2027-01-08T10:00:00Z',
          requiresHospitalConfirmation: true,
        },
      },
      {
        id: 'cost-blr-c4',
        treatmentName: 'Semi-Private Maternity Room (per day)',
        category: 'Room',
        minCostInr: 1200,
        maxCostInr: 2200,
        currency: 'INR',
        includedServices: ['Room accommodation', 'Routine nursing'],
        excludedServices: ['Meals', 'Extra consumables'],
        verification: {
          sourceName: 'Illustrative charitable schedule',
          verificationStatus: 'Verified',
          lastVerifiedAt: '2026-12-08T10:00:00Z',
          expiresAt: '2027-01-08T10:00:00Z',
          requiresHospitalConfirmation: true,
        },
      },
    ],
    recordVerification: {
      sourceName: 'Illustrative sample dataset',
      verificationStatus: 'Verified',
      lastVerifiedAt: '2026-12-11T05:15:00Z',
      expiresAt: '2026-12-11T17:15:00Z',
      requiresHospitalConfirmation: true,
    },
  },
  {
    id: 'hosp-blr-priv-03',
    slug: 'sample-trust-multispecialty-koramangala',
    name: 'Sample Trust Multi-Specialty & Diagnostic Hospital (Illustrative)',
    isIllustrativeSample: true,
    ownershipType: 'Trust',
    logoUrl: null,
    location: {
      addressLine: null,
      locality: 'Koramangala',
      city: 'Bengaluru',
      state: 'Karnataka',
      pinCode: '560034',
      latitude: 12.9355,
      longitude: 77.6248,
      isIllustrativeCoordinate: true,
    },
    contactNumber: null,
    contactConfirmationNote:
      'Live bed and imaging slot integration is not connected. Confirm MRI and ICU bed status with hospital reception.',
    emergency24x7: true,
    specialties: [
      'Critical Care & ICU',
      'Cardiology',
      'Obstetrics & Gynecology',
      'Radiology & Imaging (MRI / CT)',
      'Nephrology & Dialysis',
    ],
    importantFacilities: [
      '24-Hour Emergency & Trauma',
      'ICU & Ventilator Support',
      '1.5T MRI & CT Scan',
      'Normal & C-Section Delivery',
      'Dialysis Unit',
      'Blood Bank Access',
    ],
    maternity: {
      offersNormalDelivery: true,
      offersCSection: true,
      hasObstetricsGynecology: true,
      hasLabourDeliveryRoom: true,
      hasEmergencyObstetricCare: true,
      hasNicu: false,
      hasBloodBankAccess: true,
      has24HourMaternityEmergency: true,
      hasNeonatalCare: false,
    },
    hasIcu: true,
    hasNicu: false,
    hasDiagnostics: true,
    governmentSchemesAccepted: ['State emergency trauma scheme (confirm eligibility)'],
    beds: [
      {
        category: 'ICU',
        totalBeds: 20,
        occupiedBeds: 15,
        availableBeds: 5,
        status: 'Available — verified',
        verification: {
          sourceName: 'Sample trust ICU coordinator',
          verificationStatus: 'Verified',
          lastVerifiedAt: '2026-12-11T04:45:00Z',
          expiresAt: '2026-12-11T10:45:00Z',
          requiresHospitalConfirmation: true,
        },
      },
      {
        category: 'General ward',
        totalBeds: 60,
        occupiedBeds: 42,
        availableBeds: 18,
        status: 'Available — verified',
        verification: {
          sourceName: 'Sample trust bed desk',
          verificationStatus: 'Verified',
          lastVerifiedAt: '2026-12-10T06:00:00Z',
          expiresAt: '2026-12-10T18:00:00Z',
          requiresHospitalConfirmation: true,
        },
      },
    ],
    equipment: [
      {
        id: 'eq-blr-5',
        name: '1.5T Wide-Bore MRI Scanner',
        modality: 'MRI',
        department: 'Radiology',
        existsAtHospital: true,
        isOperational: true,
        isAvailableForPatientUse: true,
        accessState: 'available_for_patient_use',
        verification: {
          sourceName: 'Sample imaging desk',
          verificationStatus: 'Verified',
          lastVerifiedAt: '2026-12-11T05:00:00Z',
          expiresAt: '2026-12-11T17:00:00Z',
          requiresHospitalConfirmation: true,
        },
      },
      {
        id: 'eq-blr-6',
        name: '64-Slice CT Scanner',
        modality: 'CT Scanner',
        department: 'Radiology',
        existsAtHospital: true,
        isOperational: true,
        isAvailableForPatientUse: null,
        accessState: 'operational',
        verification: {
          sourceName: 'Sample imaging desk',
          verificationStatus: 'Verified',
          lastVerifiedAt: '2026-12-10T18:00:00Z',
          expiresAt: '2026-12-11T18:00:00Z',
          requiresHospitalConfirmation: true,
        },
      },
      {
        id: 'eq-blr-7',
        name: 'ICU Mechanical Ventilators',
        modality: 'Ventilator',
        department: 'Intensive Care',
        existsAtHospital: true,
        isOperational: true,
        isAvailableForPatientUse: true,
        accessState: 'available_for_patient_use',
        verification: {
          sourceName: 'Sample ICU biomedical check',
          verificationStatus: 'Verified',
          lastVerifiedAt: '2026-12-11T04:45:00Z',
          expiresAt: '2026-12-11T16:45:00Z',
          requiresHospitalConfirmation: true,
        },
      },
      {
        id: 'eq-blr-8',
        name: 'Hemodialysis Machines',
        modality: 'Dialysis Machine',
        department: 'Nephrology',
        existsAtHospital: true,
        isOperational: null,
        isAvailableForPatientUse: null,
        accessState: 'exists_at_hospital',
        verification: {
          sourceName: 'Sample equipment registry',
          verificationStatus: 'Unverified',
          lastVerifiedAt: null,
          expiresAt: null,
          requiresHospitalConfirmation: true,
        },
      },
    ],
    treatmentCosts: [
      {
        id: 'cost-blr-t1',
        treatmentName: 'Normal Delivery (Childbirth)',
        category: 'Maternity',
        minCostInr: 20000,
        maxCostInr: 32000,
        currency: 'INR',
        includedServices: ['Delivery suite', 'Obstetrician care', 'Semi-private or ward bed'],
        excludedServices: ['Neonatal ICU referral', 'Special blood components'],
        verification: {
          sourceName: 'Illustrative trust tariff card',
          verificationStatus: 'Verified',
          lastVerifiedAt: '2026-12-05T09:00:00Z',
          expiresAt: '2027-01-05T09:00:00Z',
          requiresHospitalConfirmation: true,
        },
      },
      {
        id: 'cost-blr-t2',
        treatmentName: 'Brain / Spine MRI Scan (Plain)',
        category: 'Diagnostics',
        minCostInr: 4500,
        maxCostInr: 7500,
        currency: 'INR',
        includedServices: ['MRI scan procedure', 'Radiologist report'],
        excludedServices: ['Contrast dye', 'Sedation if required'],
        verification: {
          sourceName: 'Illustrative trust tariff card',
          verificationStatus: 'Verified',
          lastVerifiedAt: '2026-12-05T09:00:00Z',
          expiresAt: '2027-01-05T09:00:00Z',
          requiresHospitalConfirmation: true,
        },
      },
    ],
    recordVerification: {
      sourceName: 'Illustrative sample dataset',
      verificationStatus: 'Verified',
      lastVerifiedAt: '2026-12-11T04:45:00Z',
      expiresAt: '2026-12-11T16:45:00Z',
      requiresHospitalConfirmation: true,
    },
  },
  {
    id: 'hosp-blr-priv-04',
    slug: 'sample-metro-private-care-rajajinagar',
    name: 'Sample Metro Private Medical Center (Illustrative)',
    isIllustrativeSample: true,
    ownershipType: 'Private',
    logoUrl: null,
    location: {
      addressLine: null,
      locality: 'Rajajinagar',
      city: 'Bengaluru',
      state: 'Karnataka',
      pinCode: '560010',
      latitude: 12.9985,
      longitude: 77.5535,
      isIllustrativeCoordinate: true,
    },
    contactNumber: null,
    contactConfirmationNote:
      'Live bed availability is not connected. Contact the hospital to confirm room rates and bed status.',
    emergency24x7: true,
    specialties: [
      'Obstetrics & Gynecology',
      'NICU & Pediatrics',
      'Critical Care & ICU',
      'Radiology (MRI / X-Ray)',
    ],
    importantFacilities: [
      '24-Hour Emergency',
      'ICU & NICU',
      'MRI & Digital X-Ray',
      'Labour & Delivery Suites',
    ],
    maternity: {
      offersNormalDelivery: true,
      offersCSection: true,
      hasObstetricsGynecology: true,
      hasLabourDeliveryRoom: true,
      hasEmergencyObstetricCare: true,
      hasNicu: true,
      hasBloodBankAccess: true,
      has24HourMaternityEmergency: true,
      hasNeonatalCare: true,
    },
    hasIcu: true,
    hasNicu: true,
    hasDiagnostics: true,
    governmentSchemesAccepted: [],
    beds: [
      {
        category: 'Maternity',
        totalBeds: null,
        occupiedBeds: null,
        availableBeds: null,
        status: 'Information unavailable',
        verification: {
          sourceName: 'Pending hospital integration',
          verificationStatus: 'Unverified',
          lastVerifiedAt: null,
          expiresAt: null,
          requiresHospitalConfirmation: true,
        },
      },
      {
        category: 'ICU',
        totalBeds: null,
        occupiedBeds: null,
        availableBeds: null,
        status: 'Call hospital to confirm',
        verification: {
          sourceName: 'Pending hospital integration',
          verificationStatus: 'Unverified',
          lastVerifiedAt: null,
          expiresAt: null,
          requiresHospitalConfirmation: true,
        },
      },
    ],
    equipment: [
      {
        id: 'eq-blr-9',
        name: '3.0T MRI Scanner',
        modality: 'MRI',
        department: 'Radiology',
        existsAtHospital: true,
        isOperational: null,
        isAvailableForPatientUse: null,
        accessState: 'unverified',
        verification: {
          sourceName: 'Unverified registry entry',
          verificationStatus: 'Unverified',
          lastVerifiedAt: null,
          expiresAt: null,
          requiresHospitalConfirmation: true,
        },
      },
    ],
    treatmentCosts: [
      {
        id: 'cost-blr-p1',
        treatmentName: 'Normal Delivery (Childbirth)',
        category: 'Maternity',
        minCostInr: 35000,
        maxCostInr: 55000,
        currency: 'INR',
        includedServices: ['Private/semi-private delivery package', 'Doctor & nursing care'],
        excludedServices: ['NICU admission', 'Additional diagnostic panels'],
        verification: {
          sourceName: 'Illustrative private estimate',
          verificationStatus: 'Verified',
          lastVerifiedAt: '2026-12-03T12:00:00Z',
          expiresAt: '2027-01-03T12:00:00Z',
          requiresHospitalConfirmation: true,
        },
      },
      {
        id: 'cost-blr-p2',
        treatmentName: 'C-Section Delivery',
        category: 'Maternity',
        minCostInr: 55000,
        maxCostInr: 85000,
        currency: 'INR',
        includedServices: ['OT charges', 'Surgeon & anaesthetist fees', '3-day room stay'],
        excludedServices: ['Blood products', 'Extended stay'],
        verification: {
          sourceName: 'Illustrative private estimate',
          verificationStatus: 'Verified',
          lastVerifiedAt: '2026-12-03T12:00:00Z',
          expiresAt: '2027-01-03T12:00:00Z',
          requiresHospitalConfirmation: true,
        },
      },
    ],
    recordVerification: {
      sourceName: 'Illustrative sample dataset',
      verificationStatus: 'Unverified',
      lastVerifiedAt: null,
      expiresAt: null,
      requiresHospitalConfirmation: true,
    },
  },
  {
    id: 'hosp-mum-govt-05',
    slug: 'sample-public-hospital-parel-mumbai',
    name: 'Sample Public Tertiary & Maternity Hospital — Parel (Illustrative)',
    isIllustrativeSample: true,
    ownershipType: 'Government',
    logoUrl: null,
    location: {
      addressLine: null,
      locality: 'Parel',
      city: 'Mumbai',
      state: 'Maharashtra',
      pinCode: '400012',
      latitude: 19.0025,
      longitude: 72.8419,
      isIllustrativeCoordinate: true,
    },
    contactNumber: null,
    contactConfirmationNote:
      'Live bed availability is not connected. Contact the hospital to confirm current ward and ICU bed status.',
    emergency24x7: true,
    specialties: [
      'Obstetrics & Gynecology',
      'Emergency & Trauma',
      'ICU & Ventilator Care',
      'Radiology (MRI / CT / X-Ray)',
      'Cardiology',
    ],
    importantFacilities: [
      '24-Hour Emergency Services',
      'Maternity & Delivery Wing',
      'NICU & Pediatric Care',
      'ICU & Ventilators',
      'MRI & CT Scan',
      'Blood Bank',
    ],
    maternity: {
      offersNormalDelivery: true,
      offersCSection: true,
      hasObstetricsGynecology: true,
      hasLabourDeliveryRoom: true,
      hasEmergencyObstetricCare: true,
      hasNicu: true,
      hasBloodBankAccess: true,
      has24HourMaternityEmergency: true,
      hasNeonatalCare: true,
    },
    hasIcu: true,
    hasNicu: true,
    hasDiagnostics: true,
    governmentSchemesAccepted: ['MJPJAY (Maharashtra)', 'PM-JAY Ayushman Bharat (confirm at counter)'],
    beds: [
      {
        category: 'Emergency',
        totalBeds: null,
        occupiedBeds: null,
        availableBeds: null,
        status: 'Call hospital to confirm',
        verification: {
          sourceName: 'Sample public directory',
          verificationStatus: 'Unverified',
          lastVerifiedAt: null,
          expiresAt: null,
          requiresHospitalConfirmation: true,
        },
      },
      {
        category: 'ICU',
        totalBeds: 32,
        occupiedBeds: 32,
        availableBeds: 0,
        status: 'Currently full — verified',
        verification: {
          sourceName: 'Sample ICU desk update',
          verificationStatus: 'Verified',
          lastVerifiedAt: '2026-12-11T05:00:00Z',
          expiresAt: '2026-12-11T11:00:00Z',
          requiresHospitalConfirmation: true,
        },
      },
    ],
    equipment: [
      {
        id: 'eq-mum-1',
        name: '1.5T MRI Scanner',
        modality: 'MRI',
        department: 'Radiology',
        existsAtHospital: true,
        isOperational: true,
        isAvailableForPatientUse: true,
        accessState: 'available_for_patient_use',
        verification: {
          sourceName: 'Sample hospital imaging unit',
          verificationStatus: 'Verified',
          lastVerifiedAt: '2026-12-11T03:30:00Z',
          expiresAt: '2026-12-11T15:30:00Z',
          requiresHospitalConfirmation: true,
        },
      },
      {
        id: 'eq-mum-2',
        name: 'Emergency Defibrillators',
        modality: 'Defibrillator',
        department: 'Emergency Care',
        existsAtHospital: true,
        isOperational: true,
        isAvailableForPatientUse: true,
        accessState: 'available_for_patient_use',
        verification: {
          sourceName: 'Sample emergency desk',
          verificationStatus: 'Verified',
          lastVerifiedAt: '2026-12-11T04:00:00Z',
          expiresAt: '2026-12-12T04:00:00Z',
          requiresHospitalConfirmation: true,
        },
      },
      {
        id: 'eq-mum-3',
        name: 'ICU Multiparameter Patient Monitors',
        modality: 'Patient Monitor',
        department: 'Intensive Care',
        existsAtHospital: true,
        isOperational: true,
        isAvailableForPatientUse: true,
        accessState: 'available_for_patient_use',
        verification: {
          sourceName: 'Sample ICU desk',
          verificationStatus: 'Verified',
          lastVerifiedAt: '2026-12-11T04:30:00Z',
          expiresAt: '2026-12-11T16:30:00Z',
          requiresHospitalConfirmation: true,
        },
      },
      {
        id: 'eq-mum-4',
        name: 'Dual-Channel Volumetric Infusion Pumps',
        modality: 'Infusion Pump',
        department: 'Intensive Care',
        existsAtHospital: true,
        isOperational: true,
        isAvailableForPatientUse: null,
        accessState: 'operational',
        verification: {
          sourceName: 'Sample biomedical check',
          verificationStatus: 'Verified',
          lastVerifiedAt: '2026-12-10T22:00:00Z',
          expiresAt: '2026-12-11T22:00:00Z',
          requiresHospitalConfirmation: true,
        },
      },
    ],
    treatmentCosts: [
      {
        id: 'cost-mum-1',
        treatmentName: 'Normal Delivery (Childbirth)',
        category: 'Maternity',
        minCostInr: 1000,
        maxCostInr: 5000,
        currency: 'INR',
        includedServices: ['General ward delivery care', 'Standard inpatient monitoring'],
        excludedServices: ['External pharmacy purchases'],
        verification: {
          sourceName: 'Illustrative public tariff',
          verificationStatus: 'Verified',
          lastVerifiedAt: '2026-12-01T09:00:00Z',
          expiresAt: '2027-01-01T09:00:00Z',
          requiresHospitalConfirmation: true,
        },
      },
    ],
    recordVerification: {
      sourceName: 'Illustrative sample dataset',
      verificationStatus: 'Verified',
      lastVerifiedAt: '2026-12-11T05:00:00Z',
      expiresAt: '2026-12-11T17:00:00Z',
      requiresHospitalConfirmation: true,
    },
  },
  {
    id: 'hosp-del-govt-06',
    slug: 'sample-public-referral-hospital-new-delhi',
    name: 'Sample Public Referral & Neonatal Hospital — Safdarjung (Illustrative)',
    isIllustrativeSample: true,
    ownershipType: 'Government',
    logoUrl: null,
    location: {
      addressLine: null,
      locality: 'Safdarjung Enclave',
      city: 'New Delhi',
      state: 'Delhi',
      pinCode: '110029',
      latitude: 28.5675,
      longitude: 77.2069,
      isIllustrativeCoordinate: true,
    },
    contactNumber: null,
    contactConfirmationNote:
      'Live bed availability is not connected. Contact the hospital to confirm emergency and NICU capacity.',
    emergency24x7: true,
    specialties: [
      'Obstetrics & Gynecology',
      'Neonatal Care & NICU',
      'Critical Care & Ventilators',
      'Emergency Medicine',
    ],
    importantFacilities: [
      '24-Hour Emergency',
      'Emergency Obstetric Care',
      'NICU & Pediatric ICU',
      'CT, X-Ray & Ultrasound',
      'Blood Bank',
    ],
    maternity: {
      offersNormalDelivery: true,
      offersCSection: true,
      hasObstetricsGynecology: true,
      hasLabourDeliveryRoom: true,
      hasEmergencyObstetricCare: true,
      hasNicu: true,
      hasBloodBankAccess: true,
      has24HourMaternityEmergency: true,
      hasNeonatalCare: true,
    },
    hasIcu: true,
    hasNicu: true,
    hasDiagnostics: true,
    governmentSchemesAccepted: ['PM-JAY Ayushman Bharat', 'Central maternal support schemes (confirm eligibility)'],
    beds: [
      {
        category: 'NICU',
        totalBeds: null,
        occupiedBeds: null,
        availableBeds: null,
        status: 'Call hospital to confirm',
        verification: {
          sourceName: 'Sample public directory',
          verificationStatus: 'Unverified',
          lastVerifiedAt: null,
          expiresAt: null,
          requiresHospitalConfirmation: true,
        },
      },
    ],
    equipment: [
      {
        id: 'eq-del-1',
        name: 'ICU & Neonatal Ventilators',
        modality: 'Ventilator',
        department: 'Critical Care',
        existsAtHospital: true,
        isOperational: true,
        isAvailableForPatientUse: true,
        accessState: 'available_for_patient_use',
        verification: {
          sourceName: 'Sample biomedical check',
          verificationStatus: 'Verified',
          lastVerifiedAt: '2026-12-11T04:15:00Z',
          expiresAt: '2026-12-11T16:15:00Z',
          requiresHospitalConfirmation: true,
        },
      },
    ],
    treatmentCosts: [
      {
        id: 'cost-del-1',
        treatmentName: 'Normal Delivery (Childbirth)',
        category: 'Maternity',
        minCostInr: 1000,
        maxCostInr: 4500,
        currency: 'INR',
        includedServices: ['Labour room & delivery', 'General ward bed'],
        excludedServices: ['Out-of-stock consumables'],
        verification: {
          sourceName: 'Illustrative public tariff',
          verificationStatus: 'Verified',
          lastVerifiedAt: '2026-12-01T08:00:00Z',
          expiresAt: '2027-01-01T08:00:00Z',
          requiresHospitalConfirmation: true,
        },
      },
    ],
    recordVerification: {
      sourceName: 'Illustrative sample dataset',
      verificationStatus: 'Verified',
      lastVerifiedAt: '2026-12-11T04:15:00Z',
      expiresAt: '2026-12-11T16:15:00Z',
      requiresHospitalConfirmation: true,
    },
  },
  {
    id: 'hosp-che-govt-07',
    slug: 'sample-government-hospital-park-town-chennai',
    name: 'Sample Government General & Imaging Hospital — Park Town (Illustrative)',
    isIllustrativeSample: true,
    ownershipType: 'Government',
    logoUrl: null,
    location: {
      addressLine: null,
      locality: 'Park Town',
      city: 'Chennai',
      state: 'Tamil Nadu',
      pinCode: '600003',
      latitude: 13.0821,
      longitude: 80.2775,
      isIllustrativeCoordinate: true,
    },
    contactNumber: null,
    contactConfirmationNote:
      'Live hospital directory phone number is not yet connected. Confirm ward and radiology queue times directly.',
    emergency24x7: true,
    specialties: [
      'Emergency & Trauma',
      'General Medicine',
      'Radiology (MRI / CT / X-Ray)',
      'Obstetrics & Gynecology',
      'Cardiology',
    ],
    importantFacilities: [
      '24-Hour Emergency',
      'ICU & Ventilator Care',
      'MRI & CT Diagnostics',
      'Maternity Care',
      'Blood Bank Access',
    ],
    maternity: {
      offersNormalDelivery: true,
      offersCSection: true,
      hasObstetricsGynecology: true,
      hasLabourDeliveryRoom: true,
      hasEmergencyObstetricCare: true,
      hasNicu: false,
      hasBloodBankAccess: true,
      has24HourMaternityEmergency: true,
      hasNeonatalCare: false,
    },
    hasIcu: true,
    hasNicu: false,
    hasDiagnostics: true,
    governmentSchemesAccepted: [
      'CMCHIS (Tamil Nadu Health Insurance)',
      'PM-JAY Ayushman Bharat (confirm eligibility)',
    ],
    beds: [
      {
        category: 'General ward',
        totalBeds: 120,
        occupiedBeds: 98,
        availableBeds: 22,
        status: 'Available — verified',
        verification: {
          sourceName: 'Sample public ward desk',
          verificationStatus: 'Verified',
          lastVerifiedAt: '2026-12-11T04:50:00Z',
          expiresAt: '2026-12-11T10:50:00Z',
          requiresHospitalConfirmation: true,
        },
      },
      {
        category: 'ICU',
        totalBeds: 24,
        occupiedBeds: 21,
        availableBeds: 3,
        status: 'Limited availability — verified',
        verification: {
          sourceName: 'Sample public ICU desk',
          verificationStatus: 'Verified',
          lastVerifiedAt: '2026-12-11T04:50:00Z',
          expiresAt: '2026-12-11T10:50:00Z',
          requiresHospitalConfirmation: true,
        },
      },
    ],
    equipment: [
      {
        id: 'eq-che-1',
        name: '1.5T MRI Scanner',
        modality: 'MRI',
        department: 'Radiology',
        existsAtHospital: true,
        isOperational: true,
        isAvailableForPatientUse: true,
        accessState: 'available_for_patient_use',
        verification: {
          sourceName: 'Sample radiology log',
          verificationStatus: 'Verified',
          lastVerifiedAt: '2026-12-11T04:20:00Z',
          expiresAt: '2026-12-11T16:20:00Z',
          requiresHospitalConfirmation: true,
        },
      },
      {
        id: 'eq-che-2',
        name: 'Digital X-Ray & Ultrasound',
        modality: 'X-Ray',
        department: 'Radiology',
        existsAtHospital: true,
        isOperational: true,
        isAvailableForPatientUse: true,
        accessState: 'available_for_patient_use',
        verification: {
          sourceName: 'Sample radiology log',
          verificationStatus: 'Verified',
          lastVerifiedAt: '2026-12-11T04:20:00Z',
          expiresAt: '2026-12-11T16:20:00Z',
          requiresHospitalConfirmation: true,
        },
      },
    ],
    treatmentCosts: [
      {
        id: 'cost-che-1',
        treatmentName: 'Normal Delivery (Childbirth)',
        category: 'Maternity',
        minCostInr: 1200,
        maxCostInr: 4800,
        currency: 'INR',
        includedServices: ['General ward bed', 'Delivery room care'],
        excludedServices: ['Outsourced specialty diagnostics'],
        verification: {
          sourceName: 'Illustrative public tariff',
          verificationStatus: 'Verified',
          lastVerifiedAt: '2026-12-01T08:00:00Z',
          expiresAt: '2027-01-01T08:00:00Z',
          requiresHospitalConfirmation: true,
        },
      },
      {
        id: 'cost-che-2',
        treatmentName: 'OPD Specialist Consultation',
        category: 'Consultation',
        minCostInr: 20,
        maxCostInr: 100,
        currency: 'INR',
        includedServices: ['Outpatient doctor consultation'],
        excludedServices: ['Lab tests and imaging'],
        verification: {
          sourceName: 'Illustrative public tariff',
          verificationStatus: 'Verified',
          lastVerifiedAt: '2026-12-01T08:00:00Z',
          expiresAt: '2027-01-01T08:00:00Z',
          requiresHospitalConfirmation: true,
        },
      },
    ],
    recordVerification: {
      sourceName: 'Illustrative sample dataset',
      verificationStatus: 'Verified',
      lastVerifiedAt: '2026-12-11T04:50:00Z',
      expiresAt: '2026-12-11T16:50:00Z',
      requiresHospitalConfirmation: true,
    },
  },
  {
    id: 'hosp-hyd-trust-08',
    slug: 'sample-trust-cardiac-maternity-hyderabad',
    name: 'Sample Trust Maternal & Critical Care Hospital — Somajiguda (Illustrative)',
    isIllustrativeSample: true,
    ownershipType: 'Trust',
    logoUrl: null,
    location: {
      addressLine: null,
      locality: 'Somajiguda',
      city: 'Hyderabad',
      state: 'Telangana',
      pinCode: '500082',
      latitude: 17.4242,
      longitude: 78.4589,
      isIllustrativeCoordinate: true,
    },
    contactNumber: null,
    contactConfirmationNote:
      'Live contact number is pending hospital directory integration. Always verify availability at hospital reception.',
    emergency24x7: true,
    specialties: [
      'Obstetrics & Gynecology',
      'Neonatal Care & NICU',
      'Cardiology & ECG',
      'Critical Care & ICU',
      'Radiology & Ultrasound',
    ],
    importantFacilities: [
      '24-Hour Maternity Emergency',
      'NICU & ICU',
      'ECG & Ultrasound',
      'Dialysis & Infusion Pumps',
      'Blood Bank Access',
    ],
    maternity: {
      offersNormalDelivery: true,
      offersCSection: true,
      hasObstetricsGynecology: true,
      hasLabourDeliveryRoom: true,
      hasEmergencyObstetricCare: true,
      hasNicu: true,
      hasBloodBankAccess: true,
      has24HourMaternityEmergency: true,
      hasNeonatalCare: true,
    },
    hasIcu: true,
    hasNicu: true,
    hasDiagnostics: true,
    governmentSchemesAccepted: ['Aarogyasri (confirm scheme eligibility at hospital desk)'],
    beds: [
      {
        category: 'Maternity',
        totalBeds: 30,
        occupiedBeds: 22,
        availableBeds: 8,
        status: 'Available — verified',
        verification: {
          sourceName: 'Sample trust maternity desk',
          verificationStatus: 'Verified',
          lastVerifiedAt: '2026-12-11T05:10:00Z',
          expiresAt: '2026-12-11T11:10:00Z',
          requiresHospitalConfirmation: true,
        },
      },
      {
        category: 'Private room',
        totalBeds: 16,
        occupiedBeds: 13,
        availableBeds: 3,
        status: 'Limited availability — verified',
        verification: {
          sourceName: 'Sample trust bed desk',
          verificationStatus: 'Verified',
          lastVerifiedAt: '2026-12-11T05:10:00Z',
          expiresAt: '2026-12-11T11:10:00Z',
          requiresHospitalConfirmation: true,
        },
      },
    ],
    equipment: [
      {
        id: 'eq-hyd-1',
        name: '12-Lead Digital ECG & Patient Monitors',
        modality: 'ECG',
        department: 'Cardiology',
        existsAtHospital: true,
        isOperational: true,
        isAvailableForPatientUse: true,
        accessState: 'available_for_patient_use',
        verification: {
          sourceName: 'Sample cardiology unit',
          verificationStatus: 'Verified',
          lastVerifiedAt: '2026-12-11T04:40:00Z',
          expiresAt: '2026-12-11T16:40:00Z',
          requiresHospitalConfirmation: true,
        },
      },
      {
        id: 'eq-hyd-2',
        name: 'Anaesthesia Workstation',
        modality: 'Anaesthesia Workstation',
        department: 'Surgical Services',
        existsAtHospital: true,
        isOperational: true,
        isAvailableForPatientUse: null,
        accessState: 'operational',
        verification: {
          sourceName: 'Sample OT biomedical log',
          verificationStatus: 'Verified',
          lastVerifiedAt: '2026-12-10T20:00:00Z',
          expiresAt: '2026-12-11T20:00:00Z',
          requiresHospitalConfirmation: true,
        },
      },
    ],
    treatmentCosts: [
      {
        id: 'cost-hyd-1',
        treatmentName: 'Normal Delivery (Childbirth)',
        category: 'Maternity',
        minCostInr: 15000,
        maxCostInr: 25000,
        currency: 'INR',
        includedServices: ['Labour room', 'Obstetrician consultation', '2-day general/semi-private stay'],
        excludedServices: ['NICU care', 'Private suite upgrade'],
        verification: {
          sourceName: 'Illustrative trust tariff',
          verificationStatus: 'Verified',
          lastVerifiedAt: '2026-12-04T09:00:00Z',
          expiresAt: '2027-01-04T09:00:00Z',
          requiresHospitalConfirmation: true,
        },
      },
      {
        id: 'cost-hyd-2',
        treatmentName: 'C-Section Delivery',
        category: 'Maternity',
        minCostInr: 28000,
        maxCostInr: 42000,
        currency: 'INR',
        includedServices: ['Operation theatre', 'Surgeon & anaesthesia', '3-day inpatient stay'],
        excludedServices: ['Neonatal intensive stay', 'Blood components'],
        verification: {
          sourceName: 'Illustrative trust tariff',
          verificationStatus: 'Verified',
          lastVerifiedAt: '2026-12-04T09:00:00Z',
          expiresAt: '2027-01-04T09:00:00Z',
          requiresHospitalConfirmation: true,
        },
      },
    ],
    recordVerification: {
      sourceName: 'Illustrative sample dataset',
      verificationStatus: 'Verified',
      lastVerifiedAt: '2026-12-11T05:10:00Z',
      expiresAt: '2026-12-11T17:10:00Z',
      requiresHospitalConfirmation: true,
    },
  },
];

export type HospitalSortOption =
  | 'nearest'
  | 'lowest-cost'
  | 'highest-coverage'
  | 'recently-verified';

export type CostRangeFilter = 'any' | 'under-10k' | '10k-30k' | 'above-30k';
export type BedFilterOption = 'any' | 'available-verified' | 'limited-or-available' | 'confirm';
export type DistanceFilterOption = 'any' | '5' | '10' | '25';

export interface HospitalSearchFilters {
  ownershipType: 'All' | HospitalDiscoveryRecord['ownershipType'];
  specialty: string;
  costRange: CostRangeFilter;
  bedStatus: BedFilterOption;
  distanceKm: DistanceFilterOption;
  equipmentModality: string;
  emergencyOnly: boolean;
  maternityOnly: boolean;
  nicuOnly: boolean;
  icuOnly: boolean;
  diagnosticsOnly: boolean;
}

export const DEFAULT_HOSPITAL_FILTERS: HospitalSearchFilters = {
  ownershipType: 'All',
  specialty: 'All',
  costRange: 'any',
  bedStatus: 'any',
  distanceKm: 'any',
  equipmentModality: 'All',
  emergencyOnly: false,
  maternityOnly: false,
  nicuOnly: false,
  icuOnly: false,
  diagnosticsOnly: false,
};

export interface HospitalSearchResult {
  hospital: HospitalDiscoveryRecord;
  distanceKm: number | null;
  verifiedCoverageScore: number;
  lowestEstimatedCostInr: number | null;
}

export function getLowestEstimatedCostInr(hospital: HospitalDiscoveryRecord): number | null {
  const procedural = hospital.treatmentCosts.filter(
    (c) => c.category !== 'Consultation' && c.category !== 'Room',
  );
  const pool = procedural.length > 0 ? procedural : hospital.treatmentCosts;
  if (pool.length === 0) return null;
  return Math.min(...pool.map((c) => c.minCostInr));
}

export function getHospitalChargeByCategory(
  hospital: HospitalDiscoveryRecord,
  category: 'Consultation' | 'Room',
) {
  return hospital.treatmentCosts.find((c) => c.category === category) ?? null;
}

export function getTreatmentCostByKeyword(
  hospital: HospitalDiscoveryRecord,
  keyword: string,
) {
  const lower = keyword.toLowerCase();
  return (
    hospital.treatmentCosts.find((c) => c.treatmentName.toLowerCase().includes(lower)) ?? null
  );
}

export function getVerifiedFacilityCoverageScore(hospital: HospitalDiscoveryRecord): number {
  const verifiedEquipment = hospital.equipment.filter(
    (eq) => eq.verification.verificationStatus === 'Verified',
  ).length;
  const verifiedBeds = hospital.beds.filter((bed) => {
    const status = effectiveBedStatus(bed.status, bed.verification.expiresAt);
    return status === 'Available — verified' || status === 'Limited availability — verified';
  }).length;
  const facilityFlags = [
    hospital.emergency24x7,
    hospital.maternity.offersNormalDelivery,
    hospital.hasIcu,
    hospital.hasNicu,
    hospital.hasDiagnostics,
  ].filter(Boolean).length;
  return verifiedEquipment * 2 + verifiedBeds * 2 + facilityFlags;
}

export function getHospitalBySlug(slug: string): HospitalDiscoveryRecord | null {
  return ILLUSTRATIVE_HOSPITALS.find((item) => item.slug === slug || item.id === slug) ?? null;
}

export function getAllHospitalSpecialties(): string[] {
  const set = new Set<string>();
  for (const hospital of ILLUSTRATIVE_HOSPITALS) {
    for (const spec of hospital.specialties) set.add(spec);
  }
  return Array.from(set).sort((a, b) => a.localeCompare(b));
}

export function getAllEquipmentModalities(): string[] {
  const set = new Set<string>();
  for (const hospital of ILLUSTRATIVE_HOSPITALS) {
    for (const eq of hospital.equipment) set.add(eq.modality);
  }
  return Array.from(set).sort((a, b) => a.localeCompare(b));
}

export function searchHospitals(params: {
  query: string;
  locationQuery: string;
  userCoords: { latitude: number; longitude: number } | null;
  filters?: HospitalSearchFilters;
  sortBy?: HospitalSortOption;
}): { anchor: SearchAnchor | null; results: HospitalSearchResult[] } {
  const anchor = resolveLocationAnchor(params.locationQuery, params.userCoords);
  const queryText = params.query.trim().toLowerCase();
  const locationText = params.locationQuery.trim().toLowerCase();
  const filters = params.filters ?? DEFAULT_HOSPITAL_FILTERS;
  const sortBy = params.sortBy ?? 'nearest';

  const withDistances: HospitalSearchResult[] = ILLUSTRATIVE_HOSPITALS.map((hospital) => ({
    hospital,
    distanceKm: anchor
      ? haversineDistanceKm(
          anchor.latitude,
          anchor.longitude,
          hospital.location.latitude,
          hospital.location.longitude,
        )
      : null,
    verifiedCoverageScore: getVerifiedFacilityCoverageScore(hospital),
    lowestEstimatedCostInr: getLowestEstimatedCostInr(hospital),
  }));

  const filtered = withDistances.filter(({ hospital, distanceKm, lowestEstimatedCostInr }) => {
    if (locationText && !anchor) {
      const locationMatch = [
        hospital.location.city,
        hospital.location.locality,
        hospital.location.state,
        hospital.location.pinCode,
      ].some((field) => field.toLowerCase().includes(locationText));
      if (!locationMatch) return false;
    }

    if (filters.distanceKm !== 'any' && distanceKm !== null) {
      if (distanceKm > Number(filters.distanceKm)) return false;
    }

    if (filters.ownershipType !== 'All' && hospital.ownershipType !== filters.ownershipType) {
      return false;
    }

    if (
      filters.specialty !== 'All' &&
      !hospital.specialties.some((s) => s.toLowerCase() === filters.specialty.toLowerCase())
    ) {
      return false;
    }

    if (filters.equipmentModality !== 'All') {
      if (!hospital.equipment.some((eq) => eq.modality === filters.equipmentModality)) {
        return false;
      }
    }

    if (filters.emergencyOnly && !hospital.emergency24x7) return false;
    if (
      filters.maternityOnly &&
      !hospital.maternity.offersNormalDelivery &&
      !hospital.maternity.offersCSection
    ) {
      return false;
    }
    if (filters.nicuOnly && !hospital.hasNicu) return false;
    if (filters.icuOnly && !hospital.hasIcu) return false;
    if (filters.diagnosticsOnly && !hospital.hasDiagnostics) return false;

    if (filters.costRange !== 'any') {
      if (lowestEstimatedCostInr === null) return false;
      if (filters.costRange === 'under-10k' && lowestEstimatedCostInr >= 10000) return false;
      if (
        filters.costRange === '10k-30k' &&
        (lowestEstimatedCostInr < 10000 || lowestEstimatedCostInr > 30000)
      ) {
        return false;
      }
      if (filters.costRange === 'above-30k' && lowestEstimatedCostInr <= 30000) return false;
    }

    if (filters.bedStatus !== 'any') {
      const effectiveStatuses = hospital.beds.map((bed) =>
        effectiveBedStatus(bed.status, bed.verification.expiresAt),
      );
      if (
        filters.bedStatus === 'available-verified' &&
        !effectiveStatuses.includes('Available — verified')
      ) {
        return false;
      }
      if (
        filters.bedStatus === 'limited-or-available' &&
        !effectiveStatuses.some(
          (s) => s === 'Available — verified' || s === 'Limited availability — verified',
        )
      ) {
        return false;
      }
      if (
        filters.bedStatus === 'confirm' &&
        !effectiveStatuses.some(
          (s) =>
            s === 'Call hospital to confirm' ||
            s === 'Information unavailable' ||
            s === 'Verification expired',
        )
      ) {
        return false;
      }
    }

    if (!queryText) return true;

    const tokens = queryText
      .split(/\s+/)
      .filter(
        (t) =>
          ![
            'hospital',
            'hospitals',
            'near',
            'me',
            'with',
            'for',
            'and',
            'facilities',
            'beds',
            'services',
          ].includes(t),
      );
    const effectiveTokens = tokens.length > 0 ? tokens : [queryText];

    const haystack = [
      hospital.name,
      hospital.ownershipType,
      hospital.location.city,
      hospital.location.locality,
      hospital.location.pinCode,
      ...hospital.specialties,
      ...hospital.importantFacilities,
      ...hospital.equipment.map((eq) => `${eq.name} ${eq.modality} ${eq.department}`),
      ...hospital.treatmentCosts.map((c) => `${c.treatmentName} ${c.category}`),
      hospital.maternity.offersNormalDelivery ? 'normal delivery childbirth maternity' : '',
      hospital.maternity.offersCSection ? 'c-section cesarean maternity' : '',
      hospital.hasIcu ? 'icu intensive care' : '',
      hospital.hasNicu ? 'nicu neonatal' : '',
      hospital.emergency24x7 ? 'emergency 24x7' : '',
    ]
      .join(' ')
      .toLowerCase();

    return effectiveTokens.every((token) => haystack.includes(token));
  });

  filtered.sort((a, b) => {
    if (sortBy === 'lowest-cost') {
      if (a.lowestEstimatedCostInr === null && b.lowestEstimatedCostInr === null) {
        return a.hospital.name.localeCompare(b.hospital.name);
      }
      if (a.lowestEstimatedCostInr === null) return 1;
      if (b.lowestEstimatedCostInr === null) return -1;
      return a.lowestEstimatedCostInr - b.lowestEstimatedCostInr;
    }
    if (sortBy === 'highest-coverage') {
      if (b.verifiedCoverageScore !== a.verifiedCoverageScore) {
        return b.verifiedCoverageScore - a.verifiedCoverageScore;
      }
    }
    if (sortBy === 'recently-verified') {
      const timeA = a.hospital.recordVerification.lastVerifiedAt
        ? Date.parse(a.hospital.recordVerification.lastVerifiedAt)
        : 0;
      const timeB = b.hospital.recordVerification.lastVerifiedAt
        ? Date.parse(b.hospital.recordVerification.lastVerifiedAt)
        : 0;
      if (timeB !== timeA) return timeB - timeA;
    }
    if (a.distanceKm !== null && b.distanceKm !== null && a.distanceKm !== b.distanceKm) {
      return a.distanceKm - b.distanceKm;
    }
    return a.hospital.name.localeCompare(b.hospital.name);
  });

  return { anchor, results: filtered };
}

export const ALL_EQUIPMENT_MODALITIES = [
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
] as const;

export interface HospitalEquipmentSearchResult {
  hospital: HospitalDiscoveryRecord;
  equipment: HospitalDiscoveryRecord['equipment'][number];
  distanceKm: number | null;
}

export function searchHospitalEquipment(params: {
  query: string;
  locationQuery: string;
  modality: string;
  accessState: string;
  userCoords: { latitude: number; longitude: number } | null;
}): { anchor: SearchAnchor | null; results: HospitalEquipmentSearchResult[] } {
  const anchor = resolveLocationAnchor(params.locationQuery, params.userCoords);
  const qLower = params.query.trim().toLowerCase();
  const locLower = params.locationQuery.trim().toLowerCase();

  const matches: HospitalEquipmentSearchResult[] = [];
  for (const hospital of ILLUSTRATIVE_HOSPITALS) {
    if (locLower && !anchor) {
      const locHit = [
        hospital.location.city,
        hospital.location.locality,
        hospital.location.state,
        hospital.location.pinCode,
      ].some((f) => f.toLowerCase().includes(locLower));
      if (!locHit) continue;
    }

    const distanceKm = anchor
      ? haversineDistanceKm(
          anchor.latitude,
          anchor.longitude,
          hospital.location.latitude,
          hospital.location.longitude,
        )
      : null;

    for (const eq of hospital.equipment) {
      if (params.modality !== 'All' && eq.modality !== params.modality) continue;
      if (params.accessState !== 'All' && eq.accessState !== params.accessState) continue;
      if (qLower) {
        const hay = `${eq.name} ${eq.modality} ${eq.department} ${hospital.name} ${hospital.location.city} ${hospital.location.locality}`.toLowerCase();
        if (!hay.includes(qLower)) continue;
      }
      matches.push({ hospital, equipment: eq, distanceKm });
    }
  }

  matches.sort((a, b) => {
    if (a.distanceKm !== null && b.distanceKm !== null && a.distanceKm !== b.distanceKm) {
      return a.distanceKm - b.distanceKm;
    }
    return a.hospital.name.localeCompare(b.hospital.name);
  });

  return { anchor, results: matches };
}


