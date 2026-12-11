'use client';

import Link from 'next/link';
import { useCallback, useEffect, useMemo, useState } from 'react';
import { Icon } from '@/components/Icon';
import { VerificationBadge } from '@/components/VerificationBadge';
import {
  MAX_COMPARE_HOSPITALS,
  readCompareIds,
  toggleCompareId,
  writeCompareIds,
} from '@/lib/compare-selection';
import {
  effectiveBedStatus,
  equipmentAccessLabel,
  formatInr,
  formatVerificationDate,
  getHospitalChargeByCategory,
  getTreatmentCostByKeyword,
  haversineDistanceKm,
  ILLUSTRATIVE_HOSPITALS,
  LOCALITY_SUGGESTIONS,
  resolveLocationAnchor,
} from '@/lib/hospital-demo-data';
import type { HospitalDiscoveryRecord } from '@/lib/hospital-types';

function formatCostCell(
  cost: ReturnType<typeof getTreatmentCostByKeyword>,
  fallbackText: string,
) {
  if (!cost) return <span className="compare-muted">{fallbackText}</span>;
  return (
    <div className="compare-cost-cell">
      <strong className="cost-range-value">
        {formatInr(cost.minCostInr)} – {formatInr(cost.maxCostInr)}
      </strong>
      <span>{cost.treatmentName}</span>
      <small>Includes: {cost.includedServices.join(', ')}</small>
      <small>Excludes: {cost.excludedServices.join(', ')}</small>
      <small>
        Source: {cost.verification.sourceName} · Verified{' '}
        {formatVerificationDate(cost.verification.lastVerifiedAt)}
      </small>
    </div>
  );
}

export function HospitalCompareView({ initialIds }: { initialIds?: string[] }) {
  const [selectedIds, setSelectedIds] = useState<string[]>(() =>
    initialIds && initialIds.length > 0 ? initialIds.slice(0, MAX_COMPARE_HOSPITALS) : [],
  );
  const [locationInput, setLocationInput] = useState('');
  const [limitNotice, setLimitNotice] = useState('');
  const [mobileNavOpen, setMobileNavOpen] = useState(false);

  useEffect(() => {
    if (initialIds && initialIds.length > 0) {
      writeCompareIds(initialIds);
      return;
    }
    setSelectedIds(readCompareIds());
    const sync = () => setSelectedIds(readCompareIds());
    window.addEventListener('meditrack-compare-change', sync);
    return () => window.removeEventListener('meditrack-compare-change', sync);
  }, [initialIds]);

  const anchor = useMemo(
    () => resolveLocationAnchor(locationInput, null),
    [locationInput],
  );

  const comparedHospitals: { hospital: HospitalDiscoveryRecord; distanceKm: number | null }[] =
    useMemo(() => {
      return selectedIds
        .map((id) => ILLUSTRATIVE_HOSPITALS.find((h) => h.id === id))
        .filter((h): h is HospitalDiscoveryRecord => Boolean(h))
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
        }));
    }, [selectedIds, anchor]);

  const handleToggle = useCallback((hospitalId: string) => {
    const latest = readCompareIds();
    const { next, limitReached } = toggleCompareId(latest, hospitalId);
    setSelectedIds(next);
    setLimitNotice(
      limitReached
        ? `You can compare up to ${MAX_COMPARE_HOSPITALS} hospitals at once. Remove one to add another.`
        : '',
    );
  }, []);

  const clearSelection = useCallback(() => {
    setSelectedIds(writeCompareIds([]));
    setLimitNotice('');
  }, []);

  const loadSampleBengaluruComparison = useCallback(() => {
    const sample = ['hosp-blr-govt-01', 'hosp-blr-char-02', 'hosp-blr-priv-03'];
    setSelectedIds(writeCompareIds(sample));
    setLocationInput('Indiranagar, Bengaluru (560038)');
    setLimitNotice('');
  }, []);

  return (
    <div className="public-shell">
      <a className="skip-link" href="#main-content">
        Skip to comparison
      </a>

      <header className="site-header">
        <div className="site-header-inner">
          <Link className="brand" href="/">
            <span className="brand-mark">
              <Icon name="hospital" size={18} />
            </span>
            <span className="brand-text">
              <span className="brand-name">MediTrack</span>
              <span className="brand-tagline">Hospital Comparison</span>
            </span>
          </Link>

          <nav className="desktop-nav" aria-label="Primary navigation">
            <Link className="top-nav-link" href="/">
              Find Hospitals
            </Link>
            <Link className="top-nav-link" href="/maternity">
              Maternity Care
            </Link>
            <Link className="top-nav-link is-active-nav" href="/compare">
              Compare ({comparedHospitals.length})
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
            <Link
              className="mobile-nav-link"
              href="/"
              onClick={() => setMobileNavOpen(false)}
            >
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
              Compare ({comparedHospitals.length})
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
        <section className="hero-card compare-hero" aria-labelledby="compare-heading">
          <p className="sample-notice" role="note">
            <Icon name="info" size={15} />
            <span>
              Illustrative sample comparison — estimated INR costs vary by clinical assessment and
              hospital room choice.
            </span>
          </p>
          <h1 className="hero-title" id="compare-heading">
            Compare hospitals side by side
          </h1>
          <p className="hero-subtitle">
            Select up to {MAX_COMPARE_HOSPITALS} hospitals to compare distance, ownership type,
            estimated INR treatment costs, maternity/ICU/NICU facilities, equipment, bed
            availability, and verification dates.
          </p>

          <div className="compare-controls-row">
            <div className="compare-location-field">
              <label htmlFor="compare-location-input" className="discovery-field-label">
                Reference locality or PIN code (for distance)
              </label>
              <input
                id="compare-location-input"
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

            <div className="compare-quick-btns">
              <button
                type="button"
                className="button button-secondary"
                onClick={loadSampleBengaluruComparison}
              >
                Load sample Bengaluru comparison (3 hospitals)
              </button>
              {selectedIds.length > 0 && (
                <button
                  type="button"
                  className="button button-secondary"
                  onClick={clearSelection}
                >
                  Clear selection
                </button>
              )}
            </div>
          </div>

          <div className="emergency-note" role="note">
            <Icon name="alert" size={16} />
            <p>
              <strong>Safety note:</strong> Lower estimated cost does not automatically mean a
              hospital is safest for every condition. Always confirm clinical suitability, bed
              availability, and final charges directly with the hospital.
            </p>
          </div>
        </section>

        {/* Hospital Picker (up to 4) */}
        <section className="section-block" aria-labelledby="picker-heading">
          <div className="section-head">
            <div>
              <h2 className="section-title" id="picker-heading">
                Select hospitals to compare ({comparedHospitals.length} / {MAX_COMPARE_HOSPITALS})
              </h2>
              <p className="section-subtitle">
                Choose up to four illustrative hospitals below or from the main search page.
              </p>
            </div>
          </div>

          {limitNotice && (
            <div className="emergency-note" role="alert" style={{ marginBottom: 14 }}>
              <Icon name="info" size={16} />
              <p>{limitNotice}</p>
            </div>
          )}

          <div className="compare-picker-grid">
            {ILLUSTRATIVE_HOSPITALS.map((hospital) => {
              const isSelected = selectedIds.includes(hospital.id);
              return (
                <button
                  key={hospital.id}
                  type="button"
                  className={`compare-picker-chip ${isSelected ? 'is-selected' : ''}`}
                  aria-pressed={isSelected}
                  onClick={() => handleToggle(hospital.id)}
                >
                  <span className="compare-picker-top">
                    <strong>{hospital.name}</strong>
                    <span className="ownership-badge">{hospital.ownershipType}</span>
                  </span>
                  <span className="compare-picker-sub">
                    {hospital.location.locality}, {hospital.location.city} ({hospital.location.pinCode})
                  </span>
                </button>
              );
            })}
          </div>
        </section>

        {/* Comparison Output */}
        {comparedHospitals.length === 0 ? (
          <div className="panel empty-state">
            <p>
              Select at least 2 hospitals above (or click &ldquo;Load sample Bengaluru comparison&rdquo;)
              to compare costs, facilities, beds, and verification details side by side.
            </p>
          </div>
        ) : (
          <section className="section-block" aria-labelledby="matrix-heading">
            <div className="section-head">
              <h2 className="section-title" id="matrix-heading">
                Side-by-side comparison
              </h2>
            </div>

            {/* Desktop Table */}
            <div className="panel desktop-compare-wrap">
              <div className="table-wrap">
                <table className="compare-table">
                  <thead>
                    <tr>
                      <th>Comparison Criteria</th>
                      {comparedHospitals.map(({ hospital }) => (
                        <th key={hospital.id}>
                          <div className="compare-col-head">
                            <Link href={`/hospitals/${hospital.slug}`}>{hospital.name}</Link>
                            <button
                              type="button"
                              className="compare-remove-btn"
                              onClick={() => handleToggle(hospital.id)}
                            >
                              Remove
                            </button>
                          </div>
                        </th>
                      ))}
                    </tr>
                  </thead>
                  <tbody>
                    <tr>
                      <th>Distance</th>
                      {comparedHospitals.map(({ hospital, distanceKm }) => (
                        <td key={hospital.id}>
                          {distanceKm !== null
                            ? `~${distanceKm} km from ${anchor?.label}`
                            : `${hospital.location.locality}, ${hospital.location.city} (enter locality above for distance)`}
                        </td>
                      ))}
                    </tr>
                    <tr>
                      <th>Hospital type</th>
                      {comparedHospitals.map(({ hospital }) => (
                        <td key={hospital.id}>
                          <span className="ownership-badge">{hospital.ownershipType}</span>
                        </td>
                      ))}
                    </tr>
                    <tr>
                      <th>Treatment estimated cost (INR)</th>
                      {comparedHospitals.map(({ hospital }) => {
                        const primary =
                          getTreatmentCostByKeyword(hospital, 'normal delivery') ??
                          hospital.treatmentCosts.find(
                            (c) => c.category !== 'Consultation' && c.category !== 'Room',
                          ) ??
                          null;
                        return (
                          <td key={hospital.id}>
                            {formatCostCell(primary, 'Not listed — confirm with hospital')}
                          </td>
                        );
                      })}
                    </tr>
                    <tr>
                      <th>Consultation charges</th>
                      {comparedHospitals.map(({ hospital }) => (
                        <td key={hospital.id}>
                          {formatCostCell(
                            getHospitalChargeByCategory(hospital, 'Consultation'),
                            'Not listed — confirm with hospital',
                          )}
                        </td>
                      ))}
                    </tr>
                    <tr>
                      <th>Room charges</th>
                      {comparedHospitals.map(({ hospital }) => (
                        <td key={hospital.id}>
                          {formatCostCell(
                            getHospitalChargeByCategory(hospital, 'Room'),
                            'Not listed — confirm with hospital',
                          )}
                        </td>
                      ))}
                    </tr>
                    <tr>
                      <th>Specialties</th>
                      {comparedHospitals.map(({ hospital }) => (
                        <td key={hospital.id}>{hospital.specialties.join(', ')}</td>
                      ))}
                    </tr>
                    <tr>
                      <th>Maternity services</th>
                      {comparedHospitals.map(({ hospital }) => (
                        <td key={hospital.id}>
                          {hospital.maternity.offersNormalDelivery ? 'Normal delivery' : 'No normal delivery'}
                          {' · '}
                          {hospital.maternity.offersCSection ? 'C-Section' : 'No C-Section'}
                          {' · '}
                          {hospital.maternity.has24HourMaternityEmergency
                            ? '24h Maternity Emergency'
                            : 'Scheduled hours'}
                        </td>
                      ))}
                    </tr>
                    <tr>
                      <th>ICU / NICU</th>
                      {comparedHospitals.map(({ hospital }) => (
                        <td key={hospital.id}>
                          ICU: {hospital.hasIcu ? 'Listed' : 'Not listed'} · NICU:{' '}
                          {hospital.hasNicu ? 'Listed' : 'Not listed'}
                        </td>
                      ))}
                    </tr>
                    <tr>
                      <th>Diagnostic facilities</th>
                      {comparedHospitals.map(({ hospital }) => (
                        <td key={hospital.id}>
                          {hospital.hasDiagnostics ? 'Diagnostic imaging listed' : 'Not listed'}
                        </td>
                      ))}
                    </tr>
                    <tr>
                      <th>Equipment availability</th>
                      {comparedHospitals.map(({ hospital }) => (
                        <td key={hospital.id}>
                          <ul className="compare-mini-list">
                            {hospital.equipment.map((eq) => (
                              <li key={eq.id}>
                                <strong>{eq.modality}:</strong> {equipmentAccessLabel(eq.accessState)}
                              </li>
                            ))}
                          </ul>
                        </td>
                      ))}
                    </tr>
                    <tr>
                      <th>Bed availability</th>
                      {comparedHospitals.map(({ hospital }) => (
                        <td key={hospital.id}>
                          <ul className="compare-mini-list">
                            {hospital.beds.map((bed) => {
                              const status = effectiveBedStatus(
                                bed.status,
                                bed.verification.expiresAt,
                              );
                              return (
                                <li key={bed.category}>
                                  <strong>{bed.category}:</strong> {status}
                                  {status !== 'Verification expired' &&
                                  bed.availableBeds !== null &&
                                  bed.totalBeds !== null
                                    ? ` (${bed.availableBeds}/${bed.totalBeds})`
                                    : ''}
                                </li>
                              );
                            })}
                          </ul>
                        </td>
                      ))}
                    </tr>
                    <tr>
                      <th>Insurance / govt. schemes</th>
                      {comparedHospitals.map(({ hospital }) => (
                        <td key={hospital.id}>
                          {hospital.governmentSchemesAccepted.length > 0
                            ? hospital.governmentSchemesAccepted.join(', ')
                            : 'No verified scheme data connected'}
                        </td>
                      ))}
                    </tr>
                    <tr>
                      <th>Last verification date</th>
                      {comparedHospitals.map(({ hospital }) => (
                        <td key={hospital.id}>
                          <VerificationBadge metadata={hospital.recordVerification} compact />
                        </td>
                      ))}
                    </tr>
                    <tr>
                      <th>Confirm &amp; details</th>
                      {comparedHospitals.map(({ hospital }) => (
                        <td key={hospital.id}>
                          <div className="compare-action-cell">
                            <span>{hospital.contactConfirmationNote}</span>
                            <Link
                              className="button button-primary"
                              href={`/hospitals/${hospital.slug}`}
                            >
                              Hospital details
                            </Link>
                          </div>
                        </td>
                      ))}
                    </tr>
                  </tbody>
                </table>
              </div>
            </div>

            {/* Mobile Comparison Cards */}
            <div className="mobile-compare-cards">
              {comparedHospitals.map(({ hospital, distanceKm }) => {
                const primary =
                  getTreatmentCostByKeyword(hospital, 'normal delivery') ??
                  hospital.treatmentCosts.find(
                    (c) => c.category !== 'Consultation' && c.category !== 'Room',
                  ) ??
                  null;
                const consult = getHospitalChargeByCategory(hospital, 'Consultation');
                const room = getHospitalChargeByCategory(hospital, 'Room');

                return (
                  <article key={hospital.id} className="mobile-equipment-card">
                    <div className="mobile-card-top">
                      <div>
                        <span className="ownership-badge">{hospital.ownershipType}</span>
                        <h3 className="mobile-card-title" style={{ marginTop: 8 }}>
                          {hospital.name}
                        </h3>
                      </div>
                      <button
                        type="button"
                        className="compare-remove-btn"
                        onClick={() => handleToggle(hospital.id)}
                      >
                        Remove
                      </button>
                    </div>

                    <dl className="mobile-card-details">
                      <div>
                        <dt>Distance &amp; locality</dt>
                        <dd>
                          {distanceKm !== null
                            ? `~${distanceKm} km away · `
                            : ''}
                          {hospital.location.locality}, {hospital.location.city} ({hospital.location.pinCode})
                        </dd>
                      </div>
                      <div>
                        <dt>Treatment estimated cost</dt>
                        <dd>
                          {primary
                            ? `${primary.treatmentName}: ${formatInr(primary.minCostInr)} – ${formatInr(primary.maxCostInr)}`
                            : 'Not listed — confirm with hospital'}
                        </dd>
                      </div>
                      <div>
                        <dt>Consultation &amp; room charges</dt>
                        <dd>
                          Consultation:{' '}
                          {consult
                            ? `${formatInr(consult.minCostInr)} – ${formatInr(consult.maxCostInr)}`
                            : 'Not listed'}{' '}
                          · Room:{' '}
                          {room
                            ? `${formatInr(room.minCostInr)} – ${formatInr(room.maxCostInr)}`
                            : 'Not listed'}
                        </dd>
                      </div>
                      <div>
                        <dt>Maternity, ICU &amp; NICU</dt>
                        <dd>
                          {hospital.maternity.offersNormalDelivery ? 'Normal delivery, ' : ''}
                          {hospital.maternity.offersCSection ? 'C-Section, ' : ''}
                          ICU: {hospital.hasIcu ? 'Listed' : 'Not listed'}, NICU:{' '}
                          {hospital.hasNicu ? 'Listed' : 'Not listed'}
                        </dd>
                      </div>
                      <div>
                        <dt>Bed availability</dt>
                        <dd>
                          {hospital.beds
                            .map(
                              (b) =>
                                `${b.category}: ${effectiveBedStatus(b.status, b.verification.expiresAt)}`,
                            )
                            .join(' · ')}
                        </dd>
                      </div>
                      <div>
                        <dt>Schemes &amp; last verified</dt>
                        <dd>
                          {hospital.governmentSchemesAccepted.length > 0
                            ? hospital.governmentSchemesAccepted.join(', ')
                            : 'No scheme data'}{' '}
                          · Verified{' '}
                          {formatVerificationDate(hospital.recordVerification.lastVerifiedAt)}
                        </dd>
                      </div>
                    </dl>

                    <Link className="button button-primary mobile-details-btn" href={`/hospitals/${hospital.slug}`}>
                      Open hospital details
                    </Link>
                  </article>
                );
              })}
            </div>
          </section>
        )}

        <footer className="dashboard-footer">
          <Link className="footer-top-link" href="/">
            ← Back to hospital search
          </Link>
          <span>Illustrative sample comparison · Confirm final costs and beds with hospital</span>
        </footer>
      </main>
    </div>
  );
}

