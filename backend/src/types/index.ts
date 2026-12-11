export type EquipmentCategory = 'MRI' | 'Ventilator' | 'ECG' | 'X-Ray' | 'Other';

export type EquipmentStatus = 'Available' | 'In Use' | 'Under Maintenance';

export type PlatformRole = 'Super Admin' | 'User';
export type HospitalRole = 'Super Admin' | 'Hospital Admin' | 'Hospital Manager' | 'Department Manager' | 'Staff' | 'Viewer';

export interface AuthUser {
  id: number;
  email: string;
  full_name: string;
  platform_role: PlatformRole;
}

export interface HospitalContext {
  hospitalId: number;
  role: HospitalRole;
  departmentId: number | null;
  departmentName: string | null;
}

export interface Equipment {
  id: number;
  name: string;
  serial_number: string;
  category: EquipmentCategory;
  location: string;
  department: string;
  status: EquipmentStatus | null;
  maintenance_due: string | null;
  notes: string | null;
  created_at: string | null;
  updated_at: string | null;
  is_overdue: boolean;
  days_overdue: number;
}

export interface EquipmentInput {
  name: string;
  serial_number: string;
  category: EquipmentCategory;
  location: string;
  department: string;
  status: EquipmentStatus;
  maintenance_due?: string | null;
  notes?: string | null;
}

export interface ApiSuccess<T> {
  success: true;
  data: T;
  meta?: { count: number };
}

export type ApiErrorCode = 'VALIDATION_ERROR' | 'NOT_FOUND' | 'DUPLICATE' | 'CONFLICT' | 'INTERNAL' | 'UNAUTHORIZED' | 'FORBIDDEN' | 'RATE_LIMITED';

export interface ApiErrorDetail {
  field: string;
  message: string;
}

export interface ApiError {
  success: false;
  error: {
    code: ApiErrorCode;
    message: string;
    details: ApiErrorDetail[];
  };
}
