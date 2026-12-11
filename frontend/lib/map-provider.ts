import type { HospitalDiscoveryRecord } from '@/lib/hospital-types';

export type MapProviderKind = 'none' | 'osm' | 'google' | 'mappls';

export interface MapProviderStatus {
  configured: boolean;
  provider: MapProviderKind;
  providerLabel: string;
  notice: string;
}

export function getMapProviderStatus(): MapProviderStatus {
  const raw = (process.env.NEXT_PUBLIC_MAP_PROVIDER ?? 'none').trim().toLowerCase();
  if (raw === 'osm' || raw === 'google' || raw === 'mappls') {
    const labels: Record<Exclude<MapProviderKind, 'none'>, string> = {
      osm: 'OpenStreetMap',
      google: 'Google Maps',
      mappls: 'Mappls (MapmyIndia)',
    };
    return {
      configured: true,
      provider: raw,
      providerLabel: labels[raw],
      notice: `Map integration configured via ${labels[raw]}.`,
    };
  }

  return {
    configured: false,
    provider: 'none',
    providerLabel: 'Not configured',
    notice:
      'No map provider API key or tile integration is configured yet. Interactive map tiles and hospital pins will activate once a map provider is configured and verified hospital coordinates are connected.',
  };
}

export function buildDirectionsUrl(
  hospital: HospitalDiscoveryRecord,
  providerStatus = getMapProviderStatus(),
): string | null {
  if (!providerStatus.configured) return null;
  if (hospital.location.isIllustrativeCoordinate && !hospital.location.addressLine) {
    return null;
  }
  const dest = `${hospital.location.latitude},${hospital.location.longitude}`;
  return `https://www.google.com/maps/dir/?api=1&destination=${encodeURIComponent(dest)}`;
}

