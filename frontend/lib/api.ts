export type EquipmentCategory = 'MRI' | 'Ventilator' | 'ECG' | 'X-Ray' | 'Other';
export type EquipmentStatus = 'Available' | 'In Use' | 'Under Maintenance';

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
  maintenance_due: string | null;
  notes: string | null;
}

interface ApiSuccess<T> {
  success: true;
  data: T;
  meta?: { count: number };
}

interface ApiFailure {
  success: false;
  error?: { message?: string; details?: { field: string; message: string }[] };
}

export class ApiRequestError extends Error {}

const apiBase = (process.env.NEXT_PUBLIC_API_URL ?? 'http://localhost:4000').replace(/\/+$/, '');

const request = async <T>(path: string, init?: RequestInit): Promise<T> => {
  let response: Response;
  try {
    const selectedHospital = typeof window === 'undefined' ? null : window.sessionStorage.getItem('meditrackHospitalId');
    response = await fetch(`${apiBase}${path}`, {
      ...init,
      cache: 'no-store',
      credentials: 'include',
      headers: {
        'Content-Type': 'application/json',
        ...(selectedHospital ? { 'x-hospital-id': selectedHospital } : {}),
        ...init?.headers,
      },
    });
  } catch {
    throw new ApiRequestError('Cannot reach the MediTrack API. Check that the backend is running.');
  }

  const body = (await response.json().catch(() => null)) as ApiSuccess<T> | ApiFailure | null;
  if (!response.ok || !body || body.success === false) {
    const details = body && 'error' in body ? body.error?.details : undefined;
    const message = body && 'error' in body ? body.error?.message : undefined;
    throw new ApiRequestError(
      [message, ...(details ?? []).map((detail) => `${detail.field}: ${detail.message}`)]
        .filter(Boolean)
        .join(' ')
        || `API request failed (${response.status}).`,
    );
  }
  return body.data;
};

export interface SessionUser {
  id: number;
  email: string;
  full_name: string;
  platform_role: 'Super Admin' | 'User';
}

export interface AuthorizedHospital {
  id: number;
  hospital_code: string;
  name: string;
  city?: string | null;
  state?: string | null;
  role?: 'Super Admin' | 'Hospital Admin' | 'Hospital Manager' | 'Department Manager' | 'Staff' | 'Viewer';
}

export interface CurrentSession {
  user: SessionUser;
  hospitals: AuthorizedHospital[];
}

export type HospitalRole = 'Super Admin' | 'Hospital Admin' | 'Hospital Manager' | 'Department Manager' | 'Staff' | 'Viewer';

export interface HospitalMembership {
  membership_id: number;
  user_id: number;
  email: string;
  full_name: string;
  role: Exclude<HospitalRole, 'Super Admin'>;
  department_id: number | null;
  department_name: string | null;
  is_active: boolean;
  created_at?: string;
}

export const getCurrentSession = () => request<CurrentSession>('/api/auth/me');

export const login = (credentials: { email: string; password: string }) =>
  request<{ user: SessionUser }>('/api/auth/login', { method: 'POST', body: JSON.stringify(credentials) });

export const logout = () => request<{ logged_out: true }>('/api/auth/logout', { method: 'POST' });

export interface HospitalRegistrationInput {
  full_name: string;
  email: string;
  password: string;
  registration_code: string;
  hospital: {
    hospital_code: string;
    name: string;
    hospital_type?: string;
    city?: string;
    state?: string;
    country?: string;
  };
}

export const registerHospital = (input: HospitalRegistrationInput) =>
  request<{ user: SessionUser; hospital: AuthorizedHospital }>('/api/auth/register', {
    method: 'POST',
    body: JSON.stringify(input),
  });

export const listEquipment = async (filters: { status?: string; overdue?: boolean } = {}) => {
  const query = new URLSearchParams();
  if (filters.status) query.set('status', filters.status);
  if (filters.overdue) query.set('overdue', 'true');
  const suffix = query.size > 0 ? `?${query.toString()}` : '';
  return request<Equipment[]>(`/api/equipment${suffix}`);
};

export const getEquipment = (id: string | number) =>
  request<Equipment>(`/api/equipment/${encodeURIComponent(String(id))}`);

export const createEquipment = (input: EquipmentInput) =>
  request<Equipment>('/api/equipment', { method: 'POST', body: JSON.stringify(input) });

export const updateEquipment = (id: number, input: EquipmentInput) =>
  request<Equipment>(`/api/equipment/${id}`, { method: 'PUT', body: JSON.stringify(input) });

export const deleteEquipment = (id: number) =>
  request<{ id: number }>(`/api/equipment/${id}`, { method: 'DELETE' });

export const listMemberships = () => request<HospitalMembership[]>('/api/memberships');

export const createMembership = (input: { email: string; role: HospitalMembership['role']; department_id: number | null }) =>
  request<HospitalMembership>('/api/memberships', { method: 'POST', body: JSON.stringify(input) });

export const updateMembership = (id: number, input: Partial<Pick<HospitalMembership, 'role' | 'department_id' | 'is_active'>>) =>
  request<HospitalMembership>(`/api/memberships/${id}`, { method: 'PATCH', body: JSON.stringify(input) });
