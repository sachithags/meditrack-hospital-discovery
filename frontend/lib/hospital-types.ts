export type HospitalOwnershipType = 'Government' | 'Private' | 'Trust' | 'Charitable';

export type BedCategory =
  | 'General ward'
  | 'Private room'
  | 'ICU'
  | 'NICU'
  | 'Maternity'
  | 'Emergency'
  | 'Pediatric';

export type BedAvailabilityStatus =
  | 'Available — verified'
  | 'Limited availability — verified'
  | 'Currently full — verified'
  | 'Call hospital to confirm'
  | 'Information unavailable'
  | 'Verification expired';

export type EquipmentAccessState =
  | 'available_for_patient_use'
  | 'operational'
  | 'exists_at_hospital'
  | 'unverified';

export type EquipmentModality =
  | 'MRI'
  | 'CT Scanner'
  | 'X-Ray'
  | 'Ultrasound'
  | 'ECG'
  | 'Ventilator'
  | 'Infusion Pump'
  | 'Defibrillator'
  | 'Dialysis Machine'
  | 'Anaesthesia Workstation'
  | 'Patient Monitor'
  | 'NICU Equipment';

export interface VerificationMetadata {
  sourceName: string;
  verificationStatus: 'Verified' | 'Unverified' | 'Expired';
  lastVerifiedAt: string | null;
  expiresAt: string | null;
  requiresHospitalConfirmation: boolean;
}

export interface HospitalLocationInfo {
  addressLine: string | null;
  locality: string;
  city: string;
  state: string;
  pinCode: string;
  latitude: number;
  longitude: number;
  isIllustrativeCoordinate: true;
}

export interface HospitalBedSummary {
  category: BedCategory;
  totalBeds: number | null;
  occupiedBeds: number | null;
  availableBeds: number | null;
  status: BedAvailabilityStatus;
  verification: VerificationMetadata;
}

export interface TreatmentCostEstimate {
  id: string;
  treatmentName: string;
  category: 'Maternity' | 'Critical Care' | 'Diagnostics' | 'Consultation' | 'Room';
  minCostInr: number;
  maxCostInr: number;
  currency: 'INR';
  includedServices: string[];
  excludedServices: string[];
  verification: VerificationMetadata;
}

export interface HospitalEquipmentSummary {
  id: string;
  name: string;
  modality: EquipmentModality;
  department: string;
  existsAtHospital: boolean;
  isOperational: boolean | null;
  isAvailableForPatientUse: boolean | null;
  accessState: EquipmentAccessState;
  verification: VerificationMetadata;
}

export interface MaternityCapabilities {
  offersNormalDelivery: boolean;
  offersCSection: boolean;
  hasObstetricsGynecology: boolean;
  hasLabourDeliveryRoom: boolean;
  hasEmergencyObstetricCare: boolean;
  hasNicu: boolean;
  hasBloodBankAccess: boolean;
  has24HourMaternityEmergency: boolean;
  hasNeonatalCare: boolean;
}

export interface HospitalDiscoveryRecord {
  id: string;
  slug: string;
  name: string;
  isIllustrativeSample: true;
  ownershipType: HospitalOwnershipType;
  logoUrl: string | null;
  location: HospitalLocationInfo;
  contactNumber: string | null;
  contactConfirmationNote: string;
  emergency24x7: boolean;
  specialties: string[];
  importantFacilities: string[];
  maternity: MaternityCapabilities;
  hasIcu: boolean;
  hasNicu: boolean;
  hasDiagnostics: boolean;
  governmentSchemesAccepted: string[];
  beds: HospitalBedSummary[];
  equipment: HospitalEquipmentSummary[];
  treatmentCosts: TreatmentCostEstimate[];
  recordVerification: VerificationMetadata;
}

