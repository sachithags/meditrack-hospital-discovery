'use client';

import Link from 'next/link';
import { useCallback, useEffect, useMemo, useState } from 'react';
import { Icon } from '@/components/Icon';
import {
  MAX_COMPARE_HOSPITALS,
  readCompareIds,
  toggleCompareId,
  writeCompareIds,
} from '@/lib/compare-selection';
import {
  ALL_EQUIPMENT_MODALITIES,
  equipmentAccessLabel,
  formatVerificationDate,
  LOCALITY_SUGGESTIONS,
  searchHospitalEquipment,
} from '@/lib/hospital-demo-data';
import type { EquipmentAccessState } from '@/lib/hospital-types';

function accessBadgeClass(state: EquipmentAccessState): string {
  switch (state) {
    case 'available_for_patient_use':
      return 'status-available';
    case 'operational':
      return 'status-in-use';
    case 'exists_at_hospital':
      return 'status-maintenance';
    default:
      return 'status-unknown';
  }
}

function booleanText(val: boolean | null, yesText: string, noText: string, unknownText: string): string {
  if (val === true) return yesText;
  if (val === false) return noText;
  return unknownText;
}

export function HospitalEquipmentFinder() {
  const [query, setQuery] = useState('');
  const [locationInput, setLocationInput] = useState('');
  const [modality, setModality] = useState<string>('All');
  const [accessState, setAccessState] = useState<string>('All');
  const [userCoords, setUserCoords] = useState<{ latitude: number; longitude: number } | null>(null);
  const [geoMessage, setGeoMessage] = useState(
    'Location detection runs only when you choose to share it.',
  );
  const [compareIds, setCompareIds] = useState<string[]>([]);
  const [limitNotice, setLimitNotice] = useState('');
  const [mobileNavOpen, setMobileNavOpen] = useState(false);

  useEffect(() => {
    setCompareIds(readCompareIds());
    const sync = () => setCompareIds(readCompareIds());
    window.addEventListener('meditrack-compare-change', sync);
    return () => window.removeEventListener('meditrack-compare-change', sync);
  }, []);

  const requestLocation = useCallback(() => {
    if (typeof navigator === 'undefined' || !navigator.geolocation) {
      setGeoMessage('Browser location is unavailable. Enter a city, locality, or PIN code.');
      return;
    }
    setGeoMessage('Waiting for your browser location permission…');
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        setUserCoords({ latitude: pos.coords.latitude, longitude: pos.coords.longitude });
        setGeoMessage('Current location detected. Approximate distances are shown.');
      },
      () => {
        setGeoMessage('Location permission was not granted. Enter a city, locality, or PIN code.');
      },
      { enableHighAccuracy: false, timeout: 8000, maximumAge: 60000 },
    );
  }, []);

  const handleCompareToggle = useCallback((hospitalId: string) => {
    const latest = readCompareIds();
    const { next, limitReached } = toggleCompareId(latest, hospitalId);
    setCompareIds(next);
    setLimitNotice(
      limitReached
        ? `Compare selection is limited to ${MAX_COMPARE_HOSPITALS} hospitals.`
        : '',
    );
  }, []);

  const { anchor, results } = useMemo(
    () =>
      searchHospitalEquipment({
        query,
        locationQuery: locationInput,
        modality,
        accessState,
        userCoords,
      }),
    [query, locationInput, modality, accessState, userCoords],
  );

  return (
    <>
      <a className="skip-link" href="#hospital-equipment-finder">
        Skip to equipment finder
      </a>

      <header className="site-header">
        <div className="site-header-inner">
          <Link className="brand" href="/">
            <span className="brand-mark">
              <Icon name="activity" size={18} />
            </span>
            <span className="brand-text">
              <span className="brand-name">MediTrack</span>
              <span className="brand-tagline">Equipment &amp; Diagnostics</span>
            </span>
          </Link>

          <nav className="desktop-nav" aria-label="Primary navigation">
            <Link className="top-nav-link" href="/">
              Find Hospitals
            </Link>
            <Link className="top-nav-link" href="/maternity">
              Maternity Care
            </Link>
            <Link className="top-nav-link" href="/compare">
              Compare ({compareIds.length})
            </Link>
            <Link className="top-nav-link is-active-nav" href="/equipment">
              Equipment Monitor
            </Link>
          </nav>

          <button
            type="button"
            className="mobile-menu-toggle"
            aria-expanded={mobileNavOpen}
            aria-controls="mobile-nav-drawer"
            aria-label={mobileNavOpen ? 'Close navigation menu' : 'Open navigation menu'}
            onClick={() => setMobileNavOpen((prev) => !prev)}
          >
            <Icon name={mobileNavOpen ? 'close' : 'menu'} size={20} />
          </button>
        </div>

        {mobileNavOpen && (
          <nav
            id="mobile-nav-drawer"
            className="mobile-nav-drawer"
            aria-label="Mobile navigation"
          >
            <Link className="mobile-nav-link" href="/" onClick={() => setMobileNavOpen(false)}>
              Find Hospitals
            </Link>
            <Link
              className="mobile-nav-link"
              href="/maternity"
              onClick={() => setMobileNavOpen(false)}
            >
              Maternity Care
            </Link>
            <Link
              className="mobile-nav-link"
              href="/compare"
              onClick={() => setMobileNavOpen(false)}
            >
              Compare ({compareIds.length})
            </Link>
            <Link
              className="mobile-nav-link"
              href="/equipment"
              onClick={() => setMobileNavOpen(false)}
            >
              Equipment Monitor
            </Link>
          </nav>
        )}
      </header>

      <section
        className="page-container equipment-finder-wrapper"
        id="hospital-equipment-finder"
        aria-labelledby="equip-finder-heading"
      >
        <div className="hero-card" style={{ marginBottom: 20 }}>
          <div className="equip-finder-top-nav">
            <Link className="footer-top-link" href="/">
              ← Back to hospital search
            </Link>
            <a className="top-nav-link" href="#main-content">
              Jump to Sample Inventory Monitor ↓
            </a>
          </div>

        <p className="sample-notice" role="note" style={{ marginTop: 10 }}>
          <Icon name="info" size={15} />
          <span>
            Equipment existence, operational status, and patient access are tracked separately.
          </span>
        </p>

        <h2 className="hero-title" id="equip-finder-heading" style={{ fontSize: 'clamp(22px, 3vw, 32px)' }}>
          Find hospitals by medical equipment &amp; diagnostics
        </h2>
        <p className="hero-subtitle">
          Search across 12 equipment types—including MRI, CT scan, X-ray, ultrasound, ventilators,
          dialysis machines, and NICU equipment—with clear verification status.
        </p>

        <div className="discovery-search-form">
          <div className="discovery-inputs-grid">
            <div className="discovery-field-group">
              <label htmlFor="equip-loc-input" className="discovery-field-label">
                City, locality, or 6-digit PIN code
              </label>
              <div className="discovery-location-row">
                <div className="hero-search-input-wrap">
                  <span className="hero-search-icon" aria-hidden="true">
                    <Icon name="mapPin" size={18} />
                  </span>
                  <input
                    id="equip-loc-input"
                    type="text"
                    list="india-locality-suggestions"
                    className="hero-search-input"
                    placeholder="e.g. Koramangala, Bengaluru or 560034"
                    value={locationInput}
                    onChange={(event) => setLocationInput(event.target.value)}
                  />
                  <datalist id="india-locality-suggestions">
                    {LOCALITY_SUGGESTIONS.map((item) => (
                      <option key={item} value={item} />
                    ))}
                  </datalist>
                </div>
                <button
                  type="button"
                  className="button button-secondary location-detect-btn"
                  onClick={requestLocation}
                >
                  <Icon name="compass" size={16} />
                  <span>Use my location</span>
                </button>
              </div>
              <p className="location-status-note" aria-live="polite">
                {geoMessage}
              </p>
            </div>

            <div className="discovery-field-group">
              <label htmlFor="equip-query-input" className="discovery-field-label">
                Search equipment or hospital
              </label>
              <div className="hero-search-input-wrap">
                <span className="hero-search-icon" aria-hidden="true">
                  <Icon name="search" size={18} />
                </span>
                <input
                  id="equip-query-input"
                  type="search"
                  className="hero-search-input"
                  placeholder="e.g. MRI, CT Scanner, Ventilator, Dialysis…"
                  value={query}
                  onChange={(event) => setQuery(event.target.value)}
                />
              </div>
            </div>
          </div>

          <div className="equip-finder-filters">
            <label className="filter-group">
              <span className="filter-label">Equipment type</span>
              <select
                aria-label="Filter by equipment modality"
                className="filter-select"
                value={modality}
                onChange={(event) => setModality(event.target.value)}
              >
                <option value="All">All 12 equipment types</option>
                {ALL_EQUIPMENT_MODALITIES.map((mod) => (
                  <option key={mod} value={mod}>
                    {mod}
                  </option>
                ))}
              </select>
            </label>

            <label className="filter-group">
              <span className="filter-label">Availability state</span>
              <select
                aria-label="Filter by equipment availability state"
                className="filter-select"
                value={accessState}
                onChange={(event) => setAccessState(event.target.value)}
              >
                <option value="All">All 4 states</option>
                <option value="available_for_patient_use">Available for patient use</option>
                <option value="operational">Operational (patient access unconfirmed)</option>
                <option value="exists_at_hospital">Exists at hospital (operational unconfirmed)</option>
                <option value="unverified">Availability not verified</option>
              </select>
            </label>

            {(query || locationInput || modality !== 'All' || accessState !== 'All') && (
              <button
                type="button"
                className="button button-secondary"
                onClick={() => {
                  setQuery('');
                  setLocationInput('');
                  setModality('All');
                  setAccessState('All');
                }}
              >
                Reset
              </button>
            )}
          </div>
        </div>
      </div>

      {limitNotice && (
        <div className="emergency-note" role="alert" style={{ marginBottom: 14 }}>
          <Icon name="info" size={16} />
          <p>{limitNotice}</p>
        </div>
      )}

      <div className="section-head">
        <div>
          <h3 className="section-title" style={{ fontSize: 18 }}>
            Hospital equipment availability ({results.length} matching item
            {results.length === 1 ? '' : 's'})
            {anchor ? ` near ${anchor.label}` : ''}
          </h3>
        </div>
        {compareIds.length > 0 && (
          <div className="compare-tray-actions">
            <button
              type="button"
              className="button button-secondary"
              onClick={() => setCompareIds(writeCompareIds([]))}
            >
              Clear compare
            </button>
            <Link className="button button-primary" href={`/compare?ids=${compareIds.join(',')}`}>
              Compare ({compareIds.length})
            </Link>
          </div>
        )}
      </div>

      {results.length === 0 ? (
        <div className="panel empty-state">
          <p>No illustrative hospital equipment records matched these filters.</p>
        </div>
      ) : (
        <div className="hospital-cards-grid">
          {results.map(({ hospital, equipment, distanceKm }) => {
            const isCompared = compareIds.includes(hospital.id);
            return (
              <article key={`${hospital.id}-${equipment.id}`} className="hospital-discovery-card">
                <div className="hospital-card-header">
                  <div className="hospital-card-badges">
                    <span className="category-tag">{equipment.modality}</span>
                    <span className={`status-pill ${accessBadgeClass(equipment.accessState)}`}>
                      {equipmentAccessLabel(equipment.accessState)}
                    </span>
                  </div>
                  {distanceKm !== null && (
                    <span className="distance-pill">~{distanceKm} km away</span>
                  )}
                </div>

                <h4 className="hospital-card-title">{equipment.name}</h4>
                <p className="hospital-address-line">
                  <Icon name="hospital" size={14} />
                  <span>
                    {hospital.name} · {hospital.location.locality}, {hospital.location.city} (
                    {hospital.location.pinCode})
                  </span>
                </p>

                <dl className="equipment-4state-grid">
                  <div>
                    <dt>Exists at hospital</dt>
                    <dd>{booleanText(equipment.existsAtHospital, 'Yes', 'No', 'Unconfirmed')}</dd>
                  </div>
                  <div>
                    <dt>Operational</dt>
                    <dd>{booleanText(equipment.isOperational, 'Yes', 'No', 'Not verified')}</dd>
                  </div>
                  <div>
                    <dt>Available for patient use</dt>
                    <dd>
                      {booleanText(
                        equipment.isAvailableForPatientUse,
                        'Yes',
                        'No',
                        'Not verified',
                      )}
                    </dd>
                  </div>
                  <div>
                    <dt>Last verified</dt>
                    <dd>{formatVerificationDate(equipment.verification.lastVerifiedAt)}</dd>
                  </div>
                </dl>

                <div className="hospital-card-footer">
                  <span className="contact-status-note">
                    <Icon name="phone" size={13} />
                    <span>{hospital.contactNumber ?? 'Confirm slot with hospital'}</span>
                  </span>
                  <div className="hospital-card-actions">
                    <button
                      type="button"
                      className={`button ${isCompared ? 'button-primary' : 'button-secondary'} hospital-action-btn`}
                      aria-pressed={isCompared}
                      onClick={() => handleCompareToggle(hospital.id)}
                    >
                      {isCompared ? 'Selected' : 'Add to compare'}
                    </button>
                    <Link
                      className="button button-primary hospital-action-btn"
                      href={`/hospitals/${hospital.slug}`}
                    >
                      Hospital details
                    </Link>
                  </div>
                </div>
              </article>
            );
          })}
        </div>
      )}
    </section>
    </>
  );
}
