import type { Equipment, EquipmentCategory, EquipmentStatus } from '@/lib/api';

export interface HospitalDirectoryInfo {
  hospital_name: string;
  verified_address: string | null;
  contact_phone: string | null;
  availability_verified_at: string | null;
}

export interface DemoEquipmentRecord extends Equipment {
  hospital_name: string;
  hospital_directory: HospitalDirectoryInfo;
  equipment_model: string;
  last_serviced: string;
}

export interface DemoDatasetSnapshot {
  isSampleData: true;
  referenceDate: string;
  records: DemoEquipmentRecord[];
}

export const EQUIPMENT_CATEGORIES: EquipmentCategory[] = [
  'MRI',
  'Ventilator',
  'ECG',
  'X-Ray',
  'Other',
];

export const EQUIPMENT_STATUSES: EquipmentStatus[] = [
  'Available',
  'In Use',
  'Under Maintenance',
];

export const CATEGORY_DESCRIPTIONS: Record<EquipmentCategory, { label: string; summary: string }> = {
  MRI: {
    label: 'MRI Scanners',
    summary: 'Detailed body and brain imaging systems.',
  },
  Ventilator: {
    label: 'Ventilators',
    summary: 'Breathing support devices for intensive and emergency care.',
  },
  ECG: {
    label: 'ECG Monitors',
    summary: 'Heart rhythm recording and cardiac monitoring equipment.',
  },
  'X-Ray': {
    label: 'X-Ray Systems',
    summary: 'Diagnostic imaging units for wards, radiology, and surgery.',
  },
  Other: {
    label: 'Critical Care & Support',
    summary: 'Infusion pumps, defibrillators, ultrasound, and patient monitors.',
  },
};

export const STATUS_EXPLANATIONS: Record<EquipmentStatus, string> = {
  Available: 'Listed as available in the sample inventory.',
  'In Use': 'Currently marked as in use.',
  'Under Maintenance': 'Currently marked for maintenance.',
};

const REFERENCE_DATE = '2026-12-11';

function computeOverdue(
  maintenanceDue: string | null,
  referenceDate = REFERENCE_DATE,
): { is_overdue: boolean; days_overdue: number } {
  if (!maintenanceDue) {
    return { is_overdue: false, days_overdue: 0 };
  }
  const dueMs = Date.parse(`${maintenanceDue}T00:00:00Z`);
  const refMs = Date.parse(`${referenceDate}T00:00:00Z`);
  if (Number.isNaN(dueMs) || Number.isNaN(refMs) || dueMs >= refMs) {
    return { is_overdue: false, days_overdue: 0 };
  }
  const days = Math.floor((refMs - dueMs) / (1000 * 60 * 60 * 24));
  return { is_overdue: days > 0, days_overdue: days };
}

export function getDaysUntilMaintenance(
  maintenanceDue: string | null,
  referenceDate = REFERENCE_DATE,
): number | null {
  if (!maintenanceDue) return null;
  const dueMs = Date.parse(`${maintenanceDue}T00:00:00Z`);
  const refMs = Date.parse(`${referenceDate}T00:00:00Z`);
  if (Number.isNaN(dueMs) || Number.isNaN(refMs)) return null;
  return Math.round((dueMs - refMs) / (1000 * 60 * 60 * 24));
}

type RawDemoItem = Omit<
  DemoEquipmentRecord,
  'is_overdue' | 'days_overdue' | 'created_at' | 'updated_at' | 'hospital_directory'
>;

const SAMPLE_HOSPITAL_NORTH = 'Sample General Hospital (Illustrative)';
const SAMPLE_HOSPITAL_CENTRAL = 'Sample Community Medical Center (Illustrative)';

const rawDemoEquipment: RawDemoItem[] = [
  {
    id: 1,
    name: '1.5T Wide-Bore MRI Scanner',
    serial_number: 'SAMPLE-MRI-101',
    equipment_model: '1.5 Tesla Imaging Unit',
    category: 'MRI',
    hospital_name: SAMPLE_HOSPITAL_NORTH,
    location: 'Imaging Wing, Suite 1A',
    department: 'Diagnostic Imaging',
    status: 'In Use',
    maintenance_due: '2027-01-18',
    last_serviced: '2026-07-18',
    notes: 'Routine cooling system inspection scheduled for next service date.',
  },
  {
    id: 2,
    name: '3.0T Neuro MRI System',
    serial_number: 'SAMPLE-MRI-102',
    equipment_model: '3.0 Tesla Neuro Unit',
    category: 'MRI',
    hospital_name: SAMPLE_HOSPITAL_NORTH,
    location: 'Imaging Wing, Suite 1B',
    department: 'Diagnostic Imaging',
    status: 'Available',
    maintenance_due: '2027-02-05',
    last_serviced: '2026-08-05',
    notes: 'Calibration verified during last maintenance visit.',
  },
  {
    id: 3,
    name: 'Compact Extremity MRI Unit',
    serial_number: 'SAMPLE-MRI-103',
    equipment_model: 'Orthopedic Imaging Unit',
    category: 'MRI',
    hospital_name: SAMPLE_HOSPITAL_CENTRAL,
    location: 'Outpatient Annex, Bay 2',
    department: 'Orthopedics',
    status: 'Under Maintenance',
    maintenance_due: '2026-11-28',
    last_serviced: '2026-05-20',
    notes: 'Cooling module inspection in progress.',
  },
  {
    id: 4,
    name: 'ICU Critical Care Ventilator A1',
    serial_number: 'SAMPLE-VNT-201',
    equipment_model: 'Critical Care Breathing Support',
    category: 'Ventilator',
    hospital_name: SAMPLE_HOSPITAL_NORTH,
    location: 'Intensive Care Unit, Pod A',
    department: 'Intensive Care',
    status: 'In Use',
    maintenance_due: '2026-12-20',
    last_serviced: '2026-06-20',
    notes: 'Upcoming 6-month airflow sensor check.',
  },
  {
    id: 5,
    name: 'ICU Critical Care Ventilator A2',
    serial_number: 'SAMPLE-VNT-202',
    equipment_model: 'Critical Care Breathing Support',
    category: 'Ventilator',
    hospital_name: SAMPLE_HOSPITAL_NORTH,
    location: 'Intensive Care Unit, Pod A',
    department: 'Intensive Care',
    status: 'Available',
    maintenance_due: '2027-01-29',
    last_serviced: '2026-07-29',
    notes: 'Standard preventive check completed on last service date.',
  },
  {
    id: 6,
    name: 'Transport Emergency Ventilator T1',
    serial_number: 'SAMPLE-VNT-203',
    equipment_model: 'Portable Breathing Unit',
    category: 'Ventilator',
    hospital_name: SAMPLE_HOSPITAL_CENTRAL,
    location: 'Emergency Department, Zone 1',
    department: 'Emergency Care',
    status: 'In Use',
    maintenance_due: '2026-12-03',
    last_serviced: '2026-06-03',
    notes: 'Battery capacity check past scheduled service date.',
  },
  {
    id: 7,
    name: 'Neonatal Respiratory Ventilator N1',
    serial_number: 'SAMPLE-VNT-204',
    equipment_model: 'Neonatal Breathing Support',
    category: 'Ventilator',
    hospital_name: SAMPLE_HOSPITAL_NORTH,
    location: 'Pediatric Wing, Room 204',
    department: 'Neonatal Care',
    status: 'Available',
    maintenance_due: '2027-03-12',
    last_serviced: '2026-09-12',
    notes: 'Humidifier and pressure checks completed.',
  },
  {
    id: 8,
    name: 'High-Flow Respiratory Support Unit',
    serial_number: 'SAMPLE-VNT-205',
    equipment_model: 'High-Flow Oxygen Support',
    category: 'Ventilator',
    hospital_name: SAMPLE_HOSPITAL_CENTRAL,
    location: 'Respiratory Care Unit, Bay 5',
    department: 'Pulmonology',
    status: 'Under Maintenance',
    maintenance_due: '2026-11-19',
    last_serviced: '2026-05-19',
    notes: 'Oxygen mixer valve replacement underway.',
  },
  {
    id: 9,
    name: 'Non-Invasive BiPAP Ventilator B2',
    serial_number: 'SAMPLE-VNT-206',
    equipment_model: 'Non-Invasive Support Unit',
    category: 'Ventilator',
    hospital_name: SAMPLE_HOSPITAL_CENTRAL,
    location: 'Step-Down Care Unit, Station 3',
    department: 'Pulmonology',
    status: 'Available',
    maintenance_due: '2026-12-23',
    last_serviced: '2026-06-23',
    notes: 'Scheduled air filter kit replacement due soon.',
  },
  {
    id: 10,
    name: '12-Lead Digital ECG Cart C1',
    serial_number: 'SAMPLE-ECG-301',
    equipment_model: '12-Lead Cardiac Recorder',
    category: 'ECG',
    hospital_name: SAMPLE_HOSPITAL_NORTH,
    location: 'Cardiology Lab, Room 108',
    department: 'Cardiology',
    status: 'Available',
    maintenance_due: '2027-02-14',
    last_serviced: '2026-08-14',
    notes: 'Lead cable inspection passed.',
  },
  {
    id: 11,
    name: '12-Lead Digital ECG Cart C2',
    serial_number: 'SAMPLE-ECG-302',
    equipment_model: '12-Lead Cardiac Recorder',
    category: 'ECG',
    hospital_name: SAMPLE_HOSPITAL_CENTRAL,
    location: 'Emergency Department, Triage Desk',
    department: 'Emergency Care',
    status: 'In Use',
    maintenance_due: '2026-12-18',
    last_serviced: '2026-06-18',
    notes: 'Routine calibration check due within 7 days.',
  },
  {
    id: 12,
    name: 'Bedside Cardiac Telemetry Monitor M4',
    serial_number: 'SAMPLE-ECG-303',
    equipment_model: 'Bedside Heart Monitor',
    category: 'ECG',
    hospital_name: SAMPLE_HOSPITAL_NORTH,
    location: 'Intensive Care Unit, Pod B',
    department: 'Intensive Care',
    status: 'In Use',
    maintenance_due: '2027-01-09',
    last_serviced: '2026-07-09',
    notes: 'Wireless monitoring check completed on last service.',
  },
  {
    id: 13,
    name: 'Stress Test ECG Acquisition System',
    serial_number: 'SAMPLE-ECG-304',
    equipment_model: 'Cardiac Stress System',
    category: 'ECG',
    hospital_name: SAMPLE_HOSPITAL_NORTH,
    location: 'Cardiology Lab, Suite 112',
    department: 'Cardiology',
    status: 'Under Maintenance',
    maintenance_due: '2026-12-01',
    last_serviced: '2026-06-01',
    notes: 'Interface cable servicing in progress.',
  },
  {
    id: 14,
    name: 'Portable Ward ECG Unit P3',
    serial_number: 'SAMPLE-ECG-305',
    equipment_model: 'Compact Ward ECG',
    category: 'ECG',
    hospital_name: SAMPLE_HOSPITAL_CENTRAL,
    location: 'General Ward, Station 2',
    department: 'Internal Medicine',
    status: 'Available',
    maintenance_due: '2027-03-01',
    last_serviced: '2026-09-01',
    notes: 'Thermal printer and leads serviced.',
  },
  {
    id: 15,
    name: 'Mobile Digital X-Ray System XR1',
    serial_number: 'SAMPLE-XRY-401',
    equipment_model: 'Portable Digital X-Ray',
    category: 'X-Ray',
    hospital_name: SAMPLE_HOSPITAL_NORTH,
    location: 'Imaging Wing, Alcove 2',
    department: 'Radiology',
    status: 'In Use',
    maintenance_due: '2027-01-22',
    last_serviced: '2026-07-22',
    notes: 'Detector panel battery and calibration checked.',
  },
  {
    id: 16,
    name: 'Ceiling-Suspended DR X-Ray Room 1',
    serial_number: 'SAMPLE-XRY-402',
    equipment_model: 'Fixed Digital X-Ray Suite',
    category: 'X-Ray',
    hospital_name: SAMPLE_HOSPITAL_NORTH,
    location: 'Radiology Suite, Room 1',
    department: 'Radiology',
    status: 'Available',
    maintenance_due: '2026-12-21',
    last_serviced: '2026-06-21',
    notes: 'Annual output inspection due soon.',
  },
  {
    id: 17,
    name: 'Surgical C-Arm Fluoroscopy Unit',
    serial_number: 'SAMPLE-XRY-403',
    equipment_model: 'Surgical Imaging C-Arm',
    category: 'X-Ray',
    hospital_name: SAMPLE_HOSPITAL_CENTRAL,
    location: 'Surgical Wing, Bay 4',
    department: 'Surgical Services',
    status: 'In Use',
    maintenance_due: '2026-11-25',
    last_serviced: '2026-05-25',
    notes: 'Alignment review past scheduled maintenance date.',
  },
  {
    id: 18,
    name: 'Dental & Maxillofacial X-Ray Unit',
    serial_number: 'SAMPLE-XRY-404',
    equipment_model: 'Panoramic X-Ray Unit',
    category: 'X-Ray',
    hospital_name: SAMPLE_HOSPITAL_CENTRAL,
    location: 'Outpatient Annex, Room 6',
    department: 'Radiology',
    status: 'Available',
    maintenance_due: '2027-02-28',
    last_serviced: '2026-08-28',
    notes: 'Sensor alignment verified.',
  },
  {
    id: 19,
    name: 'Dual-Channel Infusion Pump I1',
    serial_number: 'SAMPLE-OTH-501',
    equipment_model: 'Fluid Infusion Pump',
    category: 'Other',
    hospital_name: SAMPLE_HOSPITAL_NORTH,
    location: 'Intensive Care Unit, Pod C',
    department: 'Intensive Care',
    status: 'In Use',
    maintenance_due: '2027-01-12',
    last_serviced: '2026-07-12',
    notes: 'Flow pressure check completed on last service.',
  },
  {
    id: 20,
    name: 'Biphasic Defibrillator D2',
    serial_number: 'SAMPLE-OTH-502',
    equipment_model: 'Cardiac Defibrillator',
    category: 'Other',
    hospital_name: SAMPLE_HOSPITAL_CENTRAL,
    location: 'Emergency Department, Station 1',
    department: 'Emergency Care',
    status: 'Available',
    maintenance_due: '2026-12-15',
    last_serviced: '2026-06-15',
    notes: 'Energy discharge test due within 4 days.',
  },
  {
    id: 21,
    name: 'Point-of-Care Ultrasound System U1',
    serial_number: 'SAMPLE-OTH-503',
    equipment_model: 'Portable Ultrasound',
    category: 'Other',
    hospital_name: SAMPLE_HOSPITAL_NORTH,
    location: 'Emergency Department, Zone 2',
    department: 'Emergency Care',
    status: 'In Use',
    maintenance_due: '2027-02-19',
    last_serviced: '2026-08-19',
    notes: 'Ultrasound probe check passed.',
  },
  {
    id: 22,
    name: 'Dialysis Hemofiltration Console H1',
    serial_number: 'SAMPLE-OTH-504',
    equipment_model: 'Renal Therapy Console',
    category: 'Other',
    hospital_name: SAMPLE_HOSPITAL_NORTH,
    location: 'Renal Care Unit, Station 1',
    department: 'Nephrology',
    status: 'Under Maintenance',
    maintenance_due: '2026-12-06',
    last_serviced: '2026-06-06',
    notes: 'Pump seal replacement in progress.',
  },
  {
    id: 23,
    name: 'Anesthesia Delivery Workstation AN1',
    serial_number: 'SAMPLE-OTH-505',
    equipment_model: 'Operating Room Anesthesia Unit',
    category: 'Other',
    hospital_name: SAMPLE_HOSPITAL_CENTRAL,
    location: 'Surgical Wing, Suite 2',
    department: 'Surgical Services',
    status: 'Available',
    maintenance_due: '2027-01-30',
    last_serviced: '2026-07-30',
    notes: 'Gas circuit pressure test passed.',
  },
  {
    id: 24,
    name: 'Multiparameter Patient Monitor PM8',
    serial_number: 'SAMPLE-OTH-506',
    equipment_model: 'Bedside Vital Signs Monitor',
    category: 'Other',
    hospital_name: SAMPLE_HOSPITAL_CENTRAL,
    location: 'General Ward, Station 1',
    department: 'Internal Medicine',
    status: 'Available',
    maintenance_due: '2026-12-24',
    last_serviced: '2026-06-24',
    notes: 'Upcoming vital-signs sensor verification.',
  },
];

export const DEMO_DATASET: DemoDatasetSnapshot = {
  isSampleData: true,
  referenceDate: REFERENCE_DATE,
  records: rawDemoEquipment.map((item) => {
    const overdue = computeOverdue(item.maintenance_due, REFERENCE_DATE);
    return {
      ...item,
      hospital_directory: {
        hospital_name: item.hospital_name,
        verified_address: null,
        contact_phone: null,
        availability_verified_at: null,
      },
      created_at: '2026-01-15T08:00:00Z',
      updated_at: '2026-12-11T06:00:00Z',
      ...overdue,
    };
  }),
};

export interface DashboardSummary {
  total: number;
  available: number;
  inUse: number;
  underMaintenance: number;
  overdueCount: number;
  dueSoonCount: number;
  onTrackCount: number;
  categoryCounts: {
    category: EquipmentCategory;
    count: number;
    available: number;
    inUse: number;
    maintenance: number;
  }[];
  statusCounts: { status: EquipmentStatus; count: number; percentage: number }[];
}

export function computeDashboardSummary(records: DemoEquipmentRecord[]): DashboardSummary {
  const total = records.length;
  const available = records.filter((item) => item.status === 'Available').length;
  const inUse = records.filter((item) => item.status === 'In Use').length;
  const underMaintenance = records.filter((item) => item.status === 'Under Maintenance').length;
  const overdueCount = records.filter((item) => item.is_overdue).length;
  const dueSoonCount = records.filter((item) => {
    if (item.is_overdue) return false;
    const days = getDaysUntilMaintenance(item.maintenance_due);
    return days !== null && days >= 0 && days <= 14;
  }).length;
  const onTrackCount = Math.max(0, total - overdueCount - dueSoonCount);

  const categoryCounts = EQUIPMENT_CATEGORIES.map((category) => {
    const subset = records.filter((item) => item.category === category);
    return {
      category,
      count: subset.length,
      available: subset.filter((item) => item.status === 'Available').length,
      inUse: subset.filter((item) => item.status === 'In Use').length,
      maintenance: subset.filter((item) => item.status === 'Under Maintenance').length,
    };
  });

  const statusCounts: { status: EquipmentStatus; count: number; percentage: number }[] = [
    {
      status: 'Available',
      count: available,
      percentage: total > 0 ? Math.round((available / total) * 100) : 0,
    },
    {
      status: 'In Use',
      count: inUse,
      percentage: total > 0 ? Math.round((inUse / total) * 100) : 0,
    },
    {
      status: 'Under Maintenance',
      count: underMaintenance,
      percentage: total > 0 ? Math.round((underMaintenance / total) * 100) : 0,
    },
  ];

  return {
    total,
    available,
    inUse,
    underMaintenance,
    overdueCount,
    dueSoonCount,
    onTrackCount,
    categoryCounts,
    statusCounts,
  };
}
