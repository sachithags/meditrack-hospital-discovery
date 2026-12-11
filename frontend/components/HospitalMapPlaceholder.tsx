'use client';

import Link from 'next/link';
import { Icon } from '@/components/Icon';
import type { HospitalSearchResult, SearchAnchor } from '@/lib/hospital-demo-data';
import { buildDirectionsUrl, getMapProviderStatus } from '@/lib/map-provider';

export function HospitalMapPlaceholder({
  anchor,
  radiusKm,
  results,
}: {
  anchor: SearchAnchor | null;
  radiusKm: string;
  results: HospitalSearchResult[];
}) {
  const providerStatus = getMapProviderStatus();

  return (
    <section className="panel map-placeholder-panel" aria-labelledby="map-view-heading">
      <div className="panel-head">
        <div>
          <h3 className="panel-title" id="map-view-heading">
            Map &amp; location view ({providerStatus.providerLabel})
          </h3>
          <div className="panel-caption">
            {anchor
              ? `Search center: ${anchor.label} · Radius: ${radiusKm === 'any' ? 'All distances' : `Within ${radiusKm} km`}`
              : 'Enter an Indian city, locality, or PIN code (or use browser location) to calculate distances.'}
          </div>
        </div>
      </div>

      <div className="map-placeholder-canvas">
        <div className="map-placeholder-notice" role="note">
          <Icon name="mapPin" size={20} />
          <div>
            <strong>Map integration placeholder</strong>
            <p>{providerStatus.notice}</p>
            <p className="map-placeholder-sub">
              Showing verified distance and locality coordinates below without fabricating map tiles
              or pins.
            </p>
          </div>
        </div>

        <div className="map-pin-list" role="list" aria-label="Hospital locations">
          {results.map(({ hospital, distanceKm }) => {
            const directionsUrl = buildDirectionsUrl(hospital, providerStatus);
            return (
              <div key={hospital.id} className="map-pin-row" role="listitem">
                <div className="map-pin-info">
                  <strong>{hospital.name}</strong>
                  <span>
                    {hospital.location.locality}, {hospital.location.city},{' '}
                    {hospital.location.state} — {hospital.location.pinCode}
                  </span>
                  <small>
                    {hospital.location.addressLine ??
                      'Verified street address pending directory integration'}
                  </small>
                </div>
                <div className="map-pin-actions">
                  {distanceKm !== null && (
                    <span className="distance-pill">~{distanceKm} km away</span>
                  )}
                  {directionsUrl ? (
                    <a
                      className="button button-secondary"
                      href={directionsUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                    >
                      Directions ↗
                    </a>
                  ) : (
                    <span className="directions-pending-pill">Directions pending map setup</span>
                  )}
                  <Link className="button button-primary" href={`/hospitals/${hospital.slug}`}>
                    Details
                  </Link>
                </div>
              </div>
            );
          })}
        </div>
      </div>
    </section>
  );
}

