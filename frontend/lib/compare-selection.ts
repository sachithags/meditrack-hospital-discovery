export const COMPARE_STORAGE_KEY = 'meditrackCompareHospitalIds';
export const MAX_COMPARE_HOSPITALS = 4;

export function readCompareIds(): string[] {
  if (typeof window === 'undefined') return [];
  try {
    const raw = window.localStorage.getItem(COMPARE_STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    return parsed.filter((item): item is string => typeof item === 'string').slice(0, MAX_COMPARE_HOSPITALS);
  } catch {
    return [];
  }
}

export function writeCompareIds(ids: string[]): string[] {
  const unique = Array.from(new Set(ids)).slice(0, MAX_COMPARE_HOSPITALS);
  if (typeof window !== 'undefined') {
    try {
      window.localStorage.setItem(COMPARE_STORAGE_KEY, JSON.stringify(unique));
      window.dispatchEvent(new Event('meditrack-compare-change'));
    } catch {
      // Ignore storage quota errors in private browsing.
    }
  }
  return unique;
}

export function toggleCompareId(current: string[], hospitalId: string): { next: string[]; limitReached: boolean } {
  if (current.includes(hospitalId)) {
    return { next: writeCompareIds(current.filter((id) => id !== hospitalId)), limitReached: false };
  }
  if (current.length >= MAX_COMPARE_HOSPITALS) {
    return { next: current, limitReached: true };
  }
  return { next: writeCompareIds([...current, hospitalId]), limitReached: false };
}

