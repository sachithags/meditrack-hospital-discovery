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
  effectiveBedStatus,
  formatInr,
  formatVerificationDate,
  getHospitalChargeByCategory,
  getTreatmentCostByKeyword,
  haversineDistanceKm,
  ILLUSTRATIVE_HOSPITALS,
  LOCALITY_SUGGESTIONS,
  resolveLocationAnchor,
} from '@/lib/hospital-demo-data';
import type { MaternityCapabilities } from '@/lib/hospital-types';

type MaternityCapabilityKey = keyof MaternityCapabilities;

const MATERNITY_FILTERS: { key: MaternityCapabilityKey; label: string }[] = [
  { key: 'offersNormalDelivery', label: 'Normal delivery' },
  { key: 'offersCSection', label: 'C-section' },
  { key: 'hasObstetricsGynecology', label: 'Obstetrics & gynecology' },
  { key: 'hasLabourDeliveryRoom', label: 'Labour & delivery rooms' },
  { key: 'hasEmergencyObstetricCare', label: 'Emergency obstetric care' },
  { key: 'hasNicu', label: 'NICU' },
  { key: 'hasBloodBankAccess', label: 'Blood bank access' },
  { key: 'has24HourMaternityEmergency', label: '24-hour maternity emergency' },
  { key: 'hasNeonatalCare', label: 'Neonatal care' },
];

export function MaternityDiscoveryView() {
  const [locationInput, setLocationInput] = useState('');
  const [userCoords, setUserCoords] = useState<{ latitude: number; longitude: number } | null>(null);
  const [geoMessage, setGeoMessage] = useState(
    'Location detection runs only when you choose to share it.',
  );
  const [requiredCapabilities, setRequiredCapabilities] = useState<MaternityCapabilityKey[]>([
    'offersNormalDelivery',
  ]);
  const [compareIds, setCompareIds] = useState<string[]>([]);
  const [limitNotice, setLimitNotice] = useState('');
  const [mobileNavOpen, setMobileNavOpen] = useState(false);

  useEffect(() => {
    setCompareIds(readCompareIds());
    const sync = () => setCompareIds(readCompareIds());
    window.addEventListener('meditrack-compare-change', sync);
    return () => window.removeEventListener('meditrack-compare-change', sync);
  }, []);

  const requestBrowserLocation = useCallback(() => {
    if (typeof navigator === 'undefined' || !navigator.geolocation) {
      setGeoMessage('Browser location is unavailable. Enter a city, locality, or PIN code.');
      return;
    }
    setGeoMessage('Waiting for your location permission…');
    navigator.geolocation.getCurrentPosition(
      (position) => {
        setUserCoords({
          latitude: position.coords.latitude,
          longitude: position.coords.longitude,
        });
        setGeoMessage('Current location detected. Approximate distances are shown.');
      },
      () => {
        setGeoMessage('Location permission was not granted. Enter a city, locality, or PIN code.');
      },
      { enableHighAccuracy: false, timeout: 8000, maximumAge: 60000 },
    );
  }, []);

  const toggleCapability = useCallback((key: MaternityCapabilityKey) => {
    setRequiredCapabilities((prev) =>
      prev.includes(key) ? prev.filter((item) => item !== key) : [...prev, key],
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

  const anchor = useMemo(
    () => resolveLocationAnchor(locationInput, userCoords),
    [locationInput, userCoords],
  );

  const maternityResults = useMemo(() => {
    const locLower = locationInput.trim().toLowerCase();
    return ILLUSTRATIVE_HOSPITALS.filter((hospital) => {
      if (locLower && !anchor) {
        const matchesLoc = [
          hospital.location.city,
          hospital.location.locality,
          hospital.location.state,
          hospital.location.pinCode,
        ].some((f) => f.toLowerCase().includes(locLower));
        if (!matchesLoc) return false;
      }
      return requiredCapabilities.every((cap) => hospital.maternity[cap]);
    })
      .map((hospital) => ({
        hospital,
        distanceKm: anchor
          ? haversineDistanceKm(
              anchor.latitude,
              anchor.longitude,
              hospital.location.latitude,
              hospital.location.longitude,
            )
          : null,
      }))
      .sort((a, b) => {
        if (a.distanceKm !== null && b.distanceKm !== null) {
          return a.distanceKm - b.distanceKm;
        }
        return a.hospital.name.localeCompare(b.hospital.name);
      });
  }, [locationInput, anchor, requiredCapabilities]);

  return (
    <div className="public-shell">
      <a className="skip-link" href="#main-content">
        Skip to maternity hospitals
      </a>

      <header className="site-header">
        <div className="site-header-inner">
          <Link className="brand" href="/">
            <span className="brand-mark">
              <Icon name="hospital" size={18} />
            </span>
            <span className="brand-text">
              <span className="brand-name">MediTrack</span>
              <span className="brand-tagline">Maternity Care Discovery</span>
            </span>
          </Link>

          <nav className="desktop-nav" aria-label="Primary navigation">
            <Link className="top-nav-link" href="/">
              Find Hospitals
            </Link>
            <Link className="top-nav-link is-active-nav" href="/maternity">
              Maternity Care
            </Link>
            <Link className="top-nav-link" href="/compare">
              Compare ({compareIds.length})
            </Link>
            <Link className="top-nav-link" href="/equipment">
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

      <main className="page-container" id="main-content">
        <section className="hero-card" style={{ marginBottom: 24 }} aria-labelledby="maternity-page-title">
          <p className="sample-notice" role="note">
            <Icon name="info" size={15} />
            <span>
              Illustrative sample values only — always confirm maternity beds and charges directly
              with the hospital.
            </span>
          </p>

          <h1 className="hero-title" id="maternity-page-title">
            Find maternity hospitals near you.
          </h1>
          <p className="hero-subtitle">
            Compare estimated normal delivery and C-section cost ranges (INR), NICU readiness,
            blood bank access, and maternity bed verification status.
          </p>

          <div className="emergency-note" role="alert">
            <Icon name="alert" size={16} />
            <p>
              <strong>Urgent labour &amp; pregnancy emergency notice:</strong> If a woman is in
              labour or experiencing an emergency, contact local emergency services or go to the
              nearest hospital immediately instead of delaying care to compare hospitals.
            </p>
          </div>

          <div className="discovery-search-form">
            <div className="discovery-field-group">
              <label htmlFor="maternity-location-input" className="discovery-field-label">
                Enter your city, locality, or 6-digit PIN code
              </label>
              <div className="discovery-location-row">
                <div className="hero-search-input-wrap">
                  <span className="hero-search-icon" aria-hidden="true">
                    <Icon name="mapPin" size={18} />
                  </span>
                  <input
                    id="maternity-location-input"
                    type="text"
                    list="india-locality-suggestions"
                    className="hero-search-input"
                    placeholder="e.g. Indiranagar, Bengaluru or 560038"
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
                  onClick={requestBrowserLocation}
                >
                  <Icon name="compass" size={16} />
                  <span>Use my location</span>
                </button>
              </div>
              <p className="location-status-note" aria-live="polite">
                {geoMessage}
              </p>
            </div>

            <div className="example-searches-block" style={{ marginTop: 4 }}>
              <span className="quick-label">Required maternity services &amp; facilities:</span>
              <div className="hero-quick-categories" role="group" aria-label="Maternity capability filters">
                {MATERNITY_FILTERS.map((item) => {
                  const isActive = requiredCapabilities.includes(item.key);
                  return (
                    <button
                      key={item.key}
                      type="button"
                      className={`quick-chip ${isActive ? 'is-active' : ''}`}
                      aria-pressed={isActive}
                      onClick={() => toggleCapability(item.key)}
                    >
                      {item.label}
                    </button>
                  );
                })}
              </div>
            </div>
          </div>
        </section>

        {limitNotice && (
          <div className="emergency-note" role="alert" style={{ marginBottom: 16 }}>
            <Icon name="info" size={16} />
            <p>{limitNotice}</p>
          </div>
        )}

        <section className="section-block" aria-labelledby="maternity-results-heading">
          <div className="section-head">
            <div>
              <h2 className="section-title" id="maternity-results-heading">
                Matching maternity hospitals ({maternityResults.length})
              </h2>
              <p className="section-subtitle">
                Cheapest estimated delivery cost is not automatically the safest option—review NICU,
                blood bank access, and emergency obstetric care together.
              </p>
            </div>
            {compareIds.length > 0 && (
              <Link className="button button-primary" href={`/compare?ids=${compareIds.join(',')}`}>
                Compare selected ({compareIds.length})
              </Link>
            )}
          </div>

          {maternityResults.length === 0 ? (
            <div className="panel empty-state">
              <p>
                No illustrative hospitals match all selected maternity filters in this locality. Try
                unchecking some filters or clearing the locality search.
              </p>
              <button
                type="button"
                className="button button-secondary"
                style={{ marginTop: 12 }}
                onClick={() => {
                  setRequiredCapabilities(['offersNormalDelivery']);
                  setLocationInput('');
                }}
              >
                Reset maternity filters
              </button>
            </div>
          ) : (
            <div className="hospital-cards-grid">
              {maternityResults.map(({ hospital, distanceKm }) => {
                const normalCost = getTreatmentCostByKeyword(hospital, 'normal delivery');
                const cSectionCost = getTreatmentCostByKeyword(hospital, 'c-section');
                const consultCost = getHospitalChargeByCategory(hospital, 'Consultation');
                const roomCost = getHospitalChargeByCategory(hospital, 'Room');
                const maternityBed =
                  hospital.beds.find((b) => b.category === 'Maternity') ?? hospital.beds[0];
                const bedStatus = maternityBed
                  ? effectiveBedStatus(maternityBed.status, maternityBed.verification.expiresAt)
                  : 'Information unavailable';
                const isCompared = compareIds.includes(hospital.id);

                return (
                  <article key={hospital.id} className="hospital-discovery-card">
                    <div className="hospital-card-header">
                      <div className="hospital-card-badges">
                        <span className="ownership-badge">{hospital.ownershipType}</span>
                        {hospital.maternity.hasNicu && (
                          <span className="facility-highlight-badge">NICU</span>
                        )}
                        {hospital.maternity.has24HourMaternityEmergency && (
                          <span className="facility-highlight-badge">24h Maternity Emergency</span>
                        )}
                      </div>
                      {distanceKm !== null && (
                        <span className="distance-pill">~{distanceKm} km away</span>
                      )}
                    </div>

                    <h3 className="hospital-card-title">{hospital.name}</h3>
                    <p className="hospital-address-line">
                      <Icon name="mapPin" size={14} />
                      <span>
                        {hospital.location.locality}, {hospital.location.city} —{' '}
                        {hospital.location.pinCode}
                      </span>
                    </p>

                    <div className="hospital-metrics-strip">
                      <div className="metric-box">
                        <span className="card-section-label">Normal delivery (est. INR)</span>
                        {normalCost ? (
                          <>
                            <strong className="cost-range-value">
                              {formatInr(normalCost.minCostInr)} –{' '}
                              {formatInr(normalCost.maxCostInr)}
                            </strong>
                            <span className="metric-sub">
                              Excludes: {normalCost.excludedServices.join(', ')}
                            </span>
                          </>
                        ) : (
                          <span className="metric-sub">Not listed — confirm with hospital</span>
                        )}
                      </div>

                      <div className="metric-box">
                        <span className="card-section-label">C-section (est. INR)</span>
                        {cSectionCost ? (
                          <>
                            <strong className="cost-range-value">
                              {formatInr(cSectionCost.minCostInr)} –{' '}
                              {formatInr(cSectionCost.maxCostInr)}
                            </strong>
                            <span className="metric-sub">
                              Excludes: {cSectionCost.excludedServices.join(', ')}
                            </span>
                          </>
                        ) : (
                          <span className="metric-sub">Not listed — confirm with hospital</span>
                        )}
                      </div>
                    </div>

                    <dl className="maternity-extra-charges">
                      <div>
                        <dt>Consultation charges</dt>
                        <dd>
                          {consultCost
                            ? `${formatInr(consultCost.minCostInr)} – ${formatInr(consultCost.maxCostInr)}`
                            : 'Confirm with hospital'}
                        </dd>
                      </div>
                      <div>
                        <dt>Room charges</dt>
                        <dd>
                          {roomCost
                            ? `${formatInr(roomCost.minCostInr)} – ${formatInr(roomCost.maxCostInr)}`
                            : 'Confirm with hospital'}
                        </dd>
                      </div>
                      <div>
                        <dt>Schemes / insurance</dt>
                        <dd>
                          {hospital.governmentSchemesAccepted.length > 0
                            ? hospital.governmentSchemesAccepted.join(', ')
                            : 'Confirm eligibility at hospital'}
                        </dd>
                      </div>
                      <div>
                        <dt>Bed status ({maternityBed?.category ?? 'Maternity'})</dt>
                        <dd>
                          <strong>{bedStatus}</strong> ·{' '}
                          {maternityBed?.verification.lastVerifiedAt
                            ? formatVerificationDate(maternityBed.verification.lastVerifiedAt)
                            : 'Contact hospital to confirm'}
                        </dd>
                      </div>
                    </dl>

                    <div className="hospital-card-footer">
                      <button
                        type="button"
                        className={`button ${isCompared ? 'button-primary' : 'button-secondary'} hospital-action-btn`}
                        aria-pressed={isCompared}
                        onClick={() => handleCompareToggle(hospital.id)}
                      >
                        {isCompared ? 'Selected for compare' : 'Add to compare'}
                      </button>
                      <Link
                        className="button button-secondary hospital-action-btn"
                        href={`/hospitals/${hospital.slug}`}
                      >
                        Full maternity details
                      </Link>
                    </div>
                  </article>
                );
              })}
            </div>
          )}
        </section>
      </main>

      {compareIds.length > 0 && (
        <div className="compare-floating-tray" role="region" aria-label="Selected hospitals to compare">
          <div className="compare-tray-inner">
            <span>
              <strong>{compareIds.length}</strong> of {MAX_COMPARE_HOSPITALS} hospitals selected
            </span>
            <div className="compare-tray-actions">
              <button
                type="button"
                className="button button-secondary"
                onClick={() => setCompareIds(writeCompareIds([]))}
              >
                Clear
              </button>
              <Link
                className="button button-primary"
                href={`/compare?ids=${compareIds.join(',')}`}
              >
                Compare side by side →
              </Link>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

