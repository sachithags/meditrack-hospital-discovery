import Link from 'next/link';
import { Icon } from '@/components/Icon';
import { VerificationBadge } from '@/components/VerificationBadge';
import {
  effectiveBedStatus,
  equipmentAccessLabel,
  formatInr,
  formatVerificationDate,
} from '@/lib/hospital-demo-data';
import { buildDirectionsUrl, getMapProviderStatus } from '@/lib/map-provider';
import type { BedAvailabilityStatus, HospitalDiscoveryRecord } from '@/lib/hospital-types';

function bedStatusTone(status: BedAvailabilityStatus): string {
  switch (status) {
    case 'Available — verified':
      return 'status-available';
    case 'Limited availability — verified':
      return 'status-maintenance';
    case 'Currently full — verified':
    case 'Verification expired':
      return 'status-overdue-pill';
    default:
      return 'status-unknown';
  }
}

function booleanLabel(value: boolean | null, yesText: string, noText: string, unknownText: string): string {
  if (value === true) return yesText;
  if (value === false) return noText;
  return unknownText;
}

export function HospitalDetailsView({ hospital }: { hospital: HospitalDiscoveryRecord }) {
  const mapProviderStatus = getMapProviderStatus();
  const directionsUrl = buildDirectionsUrl(hospital, mapProviderStatus);
  const maternityRows = [
    { label: 'Normal delivery', available: hospital.maternity.offersNormalDelivery },
    { label: 'C-section delivery', available: hospital.maternity.offersCSection },
    { label: 'Obstetrics & Gynecology', available: hospital.maternity.hasObstetricsGynecology },
    { label: 'Labour & delivery rooms', available: hospital.maternity.hasLabourDeliveryRoom },
    { label: 'Emergency obstetric care', available: hospital.maternity.hasEmergencyObstetricCare },
    { label: 'NICU (Neonatal ICU)', available: hospital.maternity.hasNicu },
    { label: 'Blood bank access', available: hospital.maternity.hasBloodBankAccess },
    { label: '24-hour maternity emergency', available: hospital.maternity.has24HourMaternityEmergency },
    { label: 'Neonatal care', available: hospital.maternity.hasNeonatalCare },
  ];

  const verificationHistory = [
    {
      scope: 'Hospital profile & services',
      source: hospital.recordVerification.sourceName,
      status: hospital.recordVerification.verificationStatus,
      timestamp: formatVerificationDate(hospital.recordVerification.lastVerifiedAt),
    },
    ...hospital.beds.map((bed) => ({
      scope: `${bed.category} beds`,
      source: bed.verification.sourceName,
      status: effectiveBedStatus(bed.status, bed.verification.expiresAt),
      timestamp: formatVerificationDate(bed.verification.lastVerifiedAt),
    })),
    ...hospital.equipment.map((eq) => ({
      scope: `${eq.name} (${eq.modality})`,
      source: eq.verification.sourceName,
      status: eq.verification.verificationStatus,
      timestamp: formatVerificationDate(eq.verification.lastVerifiedAt),
    })),
  ];

  return (
    <div className="public-shell">
      <a className="skip-link" href="#main-content">
        Skip to hospital details
      </a>

      <header className="site-header">
        <div className="site-header-inner">
          <Link className="brand" href="/">
            <span className="brand-mark">
              <Icon name="hospital" size={18} />
            </span>
            <span className="brand-text">
              <span className="brand-name">MediTrack</span>
              <span className="brand-tagline">Hospital Discovery &amp; Availability</span>
            </span>
          </Link>

          <nav className="desktop-nav" aria-label="Hospital page navigation">
            <Link className="top-nav-link" href="/">
              ← Back to hospital search
            </Link>
            <Link className="top-nav-link" href="/equipment">
              Equipment Monitor
            </Link>
          </nav>
        </div>
      </header>

      <main className="page-container" id="main-content">
        <div className="detail-breadcrumb">
          <Link href="/">Hospital search</Link>
          <span aria-hidden="true">/</span>
          <span>{hospital.location.city}</span>
          <span aria-hidden="true">/</span>
          <span>{hospital.name}</span>
        </div>

        {/* 1. Hospital overview & 11. Last updated timestamp */}
        <section className="hero-card detail-overview-card" aria-labelledby="hospital-detail-title">
          <div className="detail-top-badges">
            <span className="ownership-badge">{hospital.ownershipType} Hospital</span>
            {hospital.emergency24x7 && (
              <span className="facility-highlight-badge">24-Hour Emergency</span>
            )}
            <span className="sample-notice" style={{ margin: 0 }}>
              <Icon name="info" size={14} />
              <span>Illustrative sample profile — confirm details with hospital</span>
            </span>
          </div>

          <h1 className="detail-title" id="hospital-detail-title">
            {hospital.name}
          </h1>

          <p className="detail-updated-line">
            <Icon name="clock" size={15} />
            <span>
              Last updated / verified:{' '}
              <strong>{formatVerificationDate(hospital.recordVerification.lastVerifiedAt)}</strong>{' '}
              (Source: {hospital.recordVerification.sourceName})
            </span>
          </p>

          <div style={{ marginTop: 12 }}>
            <VerificationBadge metadata={hospital.recordVerification} />
          </div>

          <div className="emergency-note" role="note">
            <Icon name="alert" size={16} />
            <p>
              For emergencies or if someone is in labour, contact local emergency services or visit
              the hospital directly rather than relying on online availability.
            </p>
          </div>
        </section>

        {/* 2. Address and location, 3. Contact information, 12. Directions and contact actions */}
        <div className="detail-two-col" id="location">
          <section className="panel detail-panel" aria-labelledby="location-heading">
            <div className="panel-head">
              <h2 className="panel-title" id="location-heading">
                Address &amp; location
              </h2>
            </div>
            <div className="detail-panel-body">
              <p className="detail-address-main">
                <Icon name="mapPin" size={16} />
                <span>
                  {hospital.location.locality}, {hospital.location.city}, {hospital.location.state}{' '}
                  — PIN {hospital.location.pinCode}
                </span>
              </p>
              <p className="detail-muted-note">
                {hospital.location.addressLine ??
                  'Verified street address is not yet connected to a live hospital directory.'}
              </p>
              <div className="map-placeholder-box" role="note">
                <strong>Directions &amp; map integration ({mapProviderStatus.providerLabel}):</strong>{' '}
                {mapProviderStatus.notice}
              </div>
              {directionsUrl && (
                <div className="detail-action-links">
                  <a
                    className="button button-secondary"
                    href={directionsUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                  >
                    Open directions ↗
                  </a>
                </div>
              )}
            </div>
          </section>

          <section className="panel detail-panel" aria-labelledby="contact-heading">
            <div className="panel-head">
              <h2 className="panel-title" id="contact-heading">
                Contact &amp; confirmation
              </h2>
            </div>
            <div className="detail-panel-body">
              <p className="detail-contact-main">
                <Icon name="phone" size={16} />
                <span>
                  {hospital.contactNumber ??
                    'Verified hospital contact number pending directory integration'}
                </span>
              </p>
              <p className="detail-muted-note">{hospital.contactConfirmationNote}</p>
              <div className="detail-action-links">
                <Link className="button button-secondary" href="/">
                  Compare other hospitals
                </Link>
              </div>
            </div>
          </section>
        </div>

        {/* 4. Medical specialties & 5. Maternity and emergency services */}
        <div className="detail-two-col">
          <section className="panel detail-panel" aria-labelledby="specialties-heading">
            <div className="panel-head">
              <h2 className="panel-title" id="specialties-heading">
                Medical specialties &amp; facilities
              </h2>
            </div>
            <div className="detail-panel-body">
              <div className="tag-list">
                {hospital.specialties.map((spec) => (
                  <span key={spec} className="category-tag">
                    {spec}
                  </span>
                ))}
              </div>
              <h3 className="detail-subheading">Important facilities</h3>
              <ul className="detail-bullet-list">
                {hospital.importantFacilities.map((fac) => (
                  <li key={fac}>{fac}</li>
                ))}
              </ul>
            </div>
          </section>

          <section className="panel detail-panel" aria-labelledby="maternity-detail-heading">
            <div className="panel-head">
              <h2 className="panel-title" id="maternity-detail-heading">
                Maternity &amp; emergency services
              </h2>
            </div>
            <div className="detail-panel-body">
              <ul className="maternity-checklist">
                {maternityRows.map((row) => (
                  <li key={row.label} className="maternity-check-item">
                    <span>{row.label}</span>
                    <span
                      className={`status-pill ${
                        row.available ? 'status-available' : 'status-unknown'
                      }`}
                    >
                      {row.available ? 'Listed in sample profile' : 'Not listed'}
                    </span>
                  </li>
                ))}
              </ul>
            </div>
          </section>
        </div>

        {/* 6. Bed availability */}
        <section className="panel detail-section-panel" aria-labelledby="beds-heading">
          <div className="panel-head">
            <div>
              <h2 className="panel-title" id="beds-heading">
                Bed availability
              </h2>
              <div className="panel-caption">
                Outdated bed records automatically switch to &ldquo;Verification expired&rdquo;.
                Always confirm with the hospital.
              </div>
            </div>
          </div>
          <div className="detail-panel-body">
            {hospital.beds.length === 0 ? (
              <p className="detail-muted-note">
                Live bed availability is not connected. Contact the hospital to confirm.
              </p>
            ) : (
              <div className="detail-cards-grid">
                {hospital.beds.map((bed) => {
                  const status = effectiveBedStatus(bed.status, bed.verification.expiresAt);
                  const hasCounts =
                    status !== 'Verification expired' &&
                    bed.totalBeds !== null &&
                    bed.availableBeds !== null;
                  return (
                    <article key={bed.category} className="detail-subcard">
                      <div className="detail-subcard-head">
                        <strong>{bed.category}</strong>
                        <span className={`status-pill ${bedStatusTone(status)}`}>{status}</span>
                      </div>
                      <p className="detail-subcard-body">
                        {status === 'Verification expired'
                          ? 'Previous bed verification has expired. Contact the hospital to confirm current availability.'
                          : hasCounts
                            ? `Available: ${bed.availableBeds} of ${bed.totalBeds} total (${bed.occupiedBeds ?? 0} occupied)`
                            : 'Live bed availability is not connected. Contact the hospital to confirm.'}
                      </p>
                      <VerificationBadge metadata={bed.verification} compact />
                    </article>
                  );
                })}
              </div>
            )}
          </div>
        </section>

        {/* 7. Equipment and diagnostic facilities */}
        <section className="panel detail-section-panel" aria-labelledby="equip-heading">
          <div className="panel-head">
            <div>
              <h2 className="panel-title" id="equip-heading">
                Equipment &amp; diagnostic facilities
              </h2>
              <div className="panel-caption">
                Distinguishes equipment existence, operational readiness, patient access, and
                verification status.
              </div>
            </div>
          </div>
          <div className="detail-panel-body">
            <div className="detail-cards-grid">
              {hospital.equipment.map((eq) => (
                <article key={eq.id} className="detail-subcard">
                  <div className="detail-subcard-head">
                    <strong>{eq.name}</strong>
                    <span className="category-tag">{eq.modality}</span>
                  </div>
                  <p className="detail-subcard-body">Department: {eq.department}</p>
                  <ul className="equipment-state-list">
                    <li>
                      <strong>Overall state:</strong> {equipmentAccessLabel(eq.accessState)}
                    </li>
                    <li>
                      <strong>Exists at hospital:</strong>{' '}
                      {booleanLabel(eq.existsAtHospital, 'Yes', 'No', 'Unconfirmed')}
                    </li>
                    <li>
                      <strong>Operational:</strong>{' '}
                      {booleanLabel(eq.isOperational, 'Yes', 'No', 'Not verified')}
                    </li>
                    <li>
                      <strong>Available for patient use:</strong>{' '}
                      {booleanLabel(eq.isAvailableForPatientUse, 'Yes', 'No', 'Not verified')}
                    </li>
                  </ul>
                  <VerificationBadge metadata={eq.verification} compact />
                </article>
              ))}
            </div>
          </div>
        </section>

        {/* 8. Estimated treatment costs & 9. Insurance and government scheme information */}
        <div className="detail-two-col">
          <section className="panel detail-panel" aria-labelledby="costs-heading">
            <div className="panel-head">
              <div>
                <h2 className="panel-title" id="costs-heading">
                  Estimated treatment costs (INR)
                </h2>
                <div className="panel-caption">
                  Illustrative cost ranges only. Final hospital bills depend on clinical assessment.
                </div>
              </div>
            </div>
            <div className="detail-panel-body">
              <div className="modal-list-stack">
                {hospital.treatmentCosts.map((cost) => (
                  <article key={cost.id} className="detail-subcard">
                    <div className="detail-subcard-head">
                      <strong>{cost.treatmentName}</strong>
                      <strong className="cost-range-value">
                        {formatInr(cost.minCostInr)} – {formatInr(cost.maxCostInr)}
                      </strong>
                    </div>
                    <p className="detail-subcard-body">
                      <strong>Included:</strong> {cost.includedServices.join(', ')}
                    </p>
                    <p className="detail-subcard-body">
                      <strong>Excluded:</strong> {cost.excludedServices.join(', ')}
                    </p>
                    <p className="detail-subcard-meta">
                      Source: {cost.verification.sourceName} · Verified:{' '}
                      {formatVerificationDate(cost.verification.lastVerifiedAt)}
                    </p>
                  </article>
                ))}
              </div>
            </div>
          </section>

          <section className="panel detail-panel" aria-labelledby="schemes-heading">
            <div className="panel-head">
              <h2 className="panel-title" id="schemes-heading">
                Insurance &amp; government schemes
              </h2>
            </div>
            <div className="detail-panel-body">
              {hospital.governmentSchemesAccepted.length === 0 ? (
                <p className="detail-muted-note">
                  No verified insurance or government scheme acceptance data is connected for this
                  hospital yet. Confirm eligibility with the hospital billing desk.
                </p>
              ) : (
                <ul className="detail-bullet-list">
                  {hospital.governmentSchemesAccepted.map((scheme) => (
                    <li key={scheme}>{scheme}</li>
                  ))}
                </ul>
              )}
            </div>
          </section>
        </div>

        {/* 10. Verification history */}
        <section className="panel detail-section-panel" aria-labelledby="history-heading">
          <div className="panel-head">
            <div>
              <h2 className="panel-title" id="history-heading">
                Verification history
              </h2>
              <div className="panel-caption">
                Illustrative record-level source and timestamp transparency.
              </div>
            </div>
          </div>
          <div className="table-wrap">
            <table className="equipment-table">
              <thead>
                <tr>
                  <th>Information area</th>
                  <th>Source</th>
                  <th>Status</th>
                  <th>Last verified</th>
                </tr>
              </thead>
              <tbody>
                {verificationHistory.map((entry, idx) => (
                  <tr key={`${entry.scope}-${idx}`}>
                    <td>
                      <strong>{entry.scope}</strong>
                    </td>
                    <td>{entry.source}</td>
                    <td>{entry.status}</td>
                    <td>{entry.timestamp}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>

        <footer className="dashboard-footer">
          <Link className="footer-top-link" href="/">
            ← Back to hospital search
          </Link>
          <span>Illustrative sample directory · Always confirm availability with the hospital</span>
        </footer>
      </main>
    </div>
  );
}

