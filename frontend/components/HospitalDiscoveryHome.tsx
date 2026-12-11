'use client';

import Link from 'next/link';
import { useCallback, useEffect, useMemo, useState } from 'react';
import { HospitalMapPlaceholder } from '@/components/HospitalMapPlaceholder';
import { Icon } from '@/components/Icon';
import { VerificationBadge } from '@/components/VerificationBadge';
import {
  MAX_COMPARE_HOSPITALS,
  readCompareIds,
  toggleCompareId,
  writeCompareIds,
} from '@/lib/compare-selection';
import {
  DEFAULT_HOSPITAL_FILTERS,
  effectiveBedStatus,
  equipmentAccessLabel,
  EXAMPLE_SEARCH_PROMPTS,
  formatInr,
  formatVerificationDate,
  getAllEquipmentModalities,
  getAllHospitalSpecialties,
  LOCALITY_SUGGESTIONS,
  searchHospitals,
  type BedFilterOption,
  type CostRangeFilter,
  type DistanceFilterOption,
  type HospitalSearchFilters,
  type HospitalSortOption,
} from '@/lib/hospital-demo-data';
import type { BedAvailabilityStatus, HospitalOwnershipType } from '@/lib/hospital-types';

type GeolocationState =
  | { status: 'idle'; message: string }
  | { status: 'requesting'; message: string }
  | { status: 'granted'; message: string }
  | { status: 'denied'; message: string };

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

export function HospitalDiscoveryHome() {
  const [locationInput, setLocationInput] = useState('');
  const [searchQuery, setSearchQuery] = useState('');
  const [filters, setFilters] = useState<HospitalSearchFilters>(DEFAULT_HOSPITAL_FILTERS);
  const [sortBy, setSortBy] = useState<HospitalSortOption>('nearest');
  const [userCoords, setUserCoords] = useState<{ latitude: number; longitude: number } | null>(null);
  const [geoState, setGeoState] = useState<GeolocationState>({
    status: 'idle',
    message: 'Location detection runs only when you choose to share it.',
  });
  const [mobileNavOpen, setMobileNavOpen] = useState(false);
  const [viewMode, setViewMode] = useState<'list' | 'map'>('list');
  const [compareIds, setCompareIds] = useState<string[]>([]);
  const [compareLimitNotice, setCompareLimitNotice] = useState('');

  useEffect(() => {
    setCompareIds(readCompareIds());
    const sync = () => setCompareIds(readCompareIds());
    window.addEventListener('meditrack-compare-change', sync);
    return () => window.removeEventListener('meditrack-compare-change', sync);
  }, []);

  const handleCompareToggle = useCallback((hospitalId: string) => {
    const latest = readCompareIds();
    const { next, limitReached } = toggleCompareId(latest, hospitalId);
    setCompareIds(next);
    setCompareLimitNotice(
      limitReached
        ? `You can compare up to ${MAX_COMPARE_HOSPITALS} hospitals at once. Remove one to add another.`
        : '',
    );
  }, []);

  const specialties = useMemo(() => getAllHospitalSpecialties(), []);
  const modalities = useMemo(() => getAllEquipmentModalities(), []);

  const { anchor, results } = useMemo(
    () =>
      searchHospitals({
        query: searchQuery,
        locationQuery: locationInput,
        userCoords,
        filters,
        sortBy,
      }),
    [searchQuery, locationInput, userCoords, filters, sortBy],
  );

  const requestBrowserLocation = useCallback(() => {
    if (typeof navigator === 'undefined' || !navigator.geolocation) {
      setGeoState({
        status: 'denied',
        message:
          'Browser location is unavailable on this device. Enter a city, locality, or PIN code instead.',
      });
      return;
    }
    setGeoState({
      status: 'requesting',
      message: 'Waiting for your browser location permission…',
    });
    navigator.geolocation.getCurrentPosition(
      (position) => {
        setUserCoords({
          latitude: position.coords.latitude,
          longitude: position.coords.longitude,
        });
        setGeoState({
          status: 'granted',
          message:
            'Current location detected. Approximate distances are shown where coordinates exist.',
        });
      },
      () => {
        setGeoState({
          status: 'denied',
          message:
            'Location permission was not granted. You can search manually by city, locality, or PIN code.',
        });
      },
      { enableHighAccuracy: false, timeout: 8000, maximumAge: 60000 },
    );
  }, []);

  const jumpToResults = useCallback(() => {
    const el = document.getElementById('hospital-results');
    if (el) el.scrollIntoView({ behavior: 'smooth', block: 'start' });
  }, []);

  const applyExampleSearch = useCallback(
    (query: string) => {
      setSearchQuery(query);
      jumpToResults();
    },
    [jumpToResults],
  );

  const resetAll = useCallback(() => {
    setSearchQuery('');
    setLocationInput('');
    setFilters(DEFAULT_HOSPITAL_FILTERS);
    setSortBy('nearest');
  }, []);

  const hasAnyActiveFilter = useMemo(() => {
    return (
      searchQuery.trim().length > 0 ||
      locationInput.trim().length > 0 ||
      filters.ownershipType !== 'All' ||
      filters.specialty !== 'All' ||
      filters.costRange !== 'any' ||
      filters.bedStatus !== 'any' ||
      filters.distanceKm !== 'any' ||
      filters.equipmentModality !== 'All' ||
      filters.emergencyOnly ||
      filters.maternityOnly ||
      filters.nicuOnly ||
      filters.icuOnly ||
      filters.diagnosticsOnly
    );
  }, [searchQuery, locationInput, filters]);

  const toggleFlag = useCallback(
    (
      key: 'emergencyOnly' | 'maternityOnly' | 'nicuOnly' | 'icuOnly' | 'diagnosticsOnly',
    ) => {
      setFilters((prev) => ({ ...prev, [key]: !prev[key] }));
    },
    [],
  );

  return (
    <div className="public-shell">
      <a className="skip-link" href="#main-content">
        Skip to main content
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

          <nav className="desktop-nav" aria-label="Primary navigation">
            <a className="top-nav-link is-active-nav" href="#discover">
              Find Hospitals
            </a>
            <Link className="top-nav-link" href="/maternity">
              Maternity Care
            </Link>
            <Link className="top-nav-link" href="/compare">
              Compare ({compareIds.length})
            </Link>
            <Link className="top-nav-link" href="/equipment">
              Equipment Monitor
            </Link>
            <a className="top-nav-link" href="#about">
              About
            </a>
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
            <a
              className="mobile-nav-link"
              href="#discover"
              onClick={() => setMobileNavOpen(false)}
            >
              Find Hospitals
            </a>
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
            <a
              className="mobile-nav-link"
              href="#about"
              onClick={() => setMobileNavOpen(false)}
            >
              About &amp; Data
            </a>
          </nav>
        )}
      </header>

      <main className="page-container" id="main-content">
        {/* Hero Search & Location Discovery */}
        <section className="hero-section" id="discover" aria-labelledby="discovery-hero-heading">
          <div className="hero-card discovery-hero-card">
            <p className="sample-notice" role="note">
              <Icon name="info" size={15} />
              <span>
                Illustrative sample directory — not live hospital availability or verified pricing.
              </span>
            </p>

            <h1 className="hero-title" id="discovery-hero-heading">
              Find the right hospital near you.
            </h1>
            <p className="hero-subtitle">
              Compare nearby hospitals by services, estimated costs, facilities and availability.
            </p>

            <form
              className="discovery-search-form"
              role="search"
              aria-label="Search hospitals by location, service, treatment, or equipment"
              onSubmit={(event) => {
                event.preventDefault();
                jumpToResults();
              }}
            >
              <div className="discovery-inputs-grid">
                <div className="discovery-field-group">
                  <label htmlFor="location-search-input" className="discovery-field-label">
                    City, locality, or 6-digit PIN code
                  </label>
                  <div className="discovery-location-row">
                    <div className="hero-search-input-wrap">
                      <span className="hero-search-icon" aria-hidden="true">
                        <Icon name="mapPin" size={18} />
                      </span>
                      <input
                        id="location-search-input"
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
                    {geoState.message}
                  </p>
                </div>

                <div className="discovery-field-group">
                  <label htmlFor="service-search-input" className="discovery-field-label">
                    Hospital, service, treatment, or equipment
                  </label>
                  <div className="hero-search-input-wrap">
                    <span className="hero-search-icon" aria-hidden="true">
                      <Icon name="search" size={18} />
                    </span>
                    <input
                      id="service-search-input"
                      type="search"
                      className="hero-search-input"
                      placeholder="e.g. Maternity, Normal delivery, NICU, ICU, MRI, Ventilator…"
                      value={searchQuery}
                      onChange={(event) => setSearchQuery(event.target.value)}
                    />
                    {searchQuery && (
                      <button
                        type="button"
                        className="hero-search-clear"
                        aria-label="Clear service search"
                        onClick={() => setSearchQuery('')}
                      >
                        <Icon name="close" size={16} />
                      </button>
                    )}
                  </div>
                </div>
              </div>

              <div className="discovery-submit-row">
                <button type="submit" className="button button-primary hero-search-btn">
                  Find hospitals ({results.length} matching)
                </button>
                {hasAnyActiveFilter && (
                  <button
                    type="button"
                    className="button button-secondary"
                    onClick={resetAll}
                  >
                    Reset search &amp; filters
                  </button>
                )}
              </div>
            </form>

            <div className="example-searches-block" aria-label="Example searches">
              <span className="quick-label">Try an example search:</span>
              <div className="hero-quick-categories">
                {EXAMPLE_SEARCH_PROMPTS.map((item) => {
                  const isActive =
                    searchQuery.trim().toLowerCase() === item.query.toLowerCase();
                  return (
                    <button
                      key={item.label}
                      type="button"
                      className={`quick-chip ${isActive ? 'is-active' : ''}`}
                      onClick={() => applyExampleSearch(item.query)}
                      aria-pressed={isActive}
                    >
                      {item.label}
                    </button>
                  );
                })}
              </div>
            </div>

            <div className="emergency-note" role="note">
              <Icon name="alert" size={16} />
              <p>
                <strong>Medical emergencies &amp; labour:</strong> If you are in labour or facing a
                medical emergency, contact local emergency services or go to the nearest hospital
                immediately. This website does not confirm real-time bed or equipment availability.
              </p>
            </div>
          </div>
        </section>

        {/* Dedicated Maternity Discovery Entry */}
        <section className="section-block" id="maternity" aria-labelledby="maternity-heading">
          <div className="maternity-spotlight">
            <div className="maternity-spotlight-copy">
              <h2 className="section-title" id="maternity-heading">
                Find maternity hospitals near you.
              </h2>
              <p className="section-subtitle">
                Explore illustrative maternity entries covering normal delivery, C-section care,
                labour rooms, NICU support, blood bank access, and 24-hour maternity emergency
                readiness—with estimated INR cost ranges rather than a single guaranteed bill.
              </p>
              <div className="maternity-quick-actions">
                <Link className="button button-primary" href="/maternity">
                  Open maternity hospital finder →
                </Link>
                <button
                  type="button"
                  className="button button-secondary"
                  onClick={() => {
                    setFilters((prev) => ({ ...prev, maternityOnly: true, nicuOnly: true }));
                    jumpToResults();
                  }}
                >
                  Filter NICU + maternity below
                </button>
              </div>
            </div>
            <div className="maternity-guidance-box">
              <h3>Important guidance for families</h3>
              <ul>
                <li>
                  <strong>Costs vary by clinical need:</strong> Estimated ranges show typical ward
                  or package tariffs; final hospital bills depend on medical assessment.
                </li>
                <li>
                  <strong>Lowest cost is not always safest:</strong> For high-risk pregnancies,
                  check NICU, emergency obstetric care, and blood bank access first.
                </li>
                <li>
                  <strong>Always confirm before travel:</strong> Contact the hospital directly to
                  confirm maternity beds and doctor availability.
                </li>
              </ul>
            </div>
          </div>
        </section>

        {/* Hospital Discovery Results with Comprehensive Filters & Sorting */}
        <section
          className="section-block"
          id="hospital-results"
          aria-labelledby="results-heading"
        >
          <div className="section-head">
            <div>
              <h2 className="section-title" id="results-heading">
                Hospital discovery results
              </h2>
              <p className="section-subtitle" aria-live="polite">
                Showing {results.length} illustrative sample hospital
                {results.length === 1 ? '' : 's'}
                {anchor ? ` relative to ${anchor.label}` : ''}. No registration required.
              </p>
            </div>

            <div className="sort-control-wrap">
              <div className="view-mode-toggle" role="group" aria-label="Results view mode">
                <button
                  type="button"
                  className={`quick-chip ${viewMode === 'list' ? 'is-active' : ''}`}
                  aria-pressed={viewMode === 'list'}
                  onClick={() => setViewMode('list')}
                >
                  List view
                </button>
                <button
                  type="button"
                  className={`quick-chip ${viewMode === 'map' ? 'is-active' : ''}`}
                  aria-pressed={viewMode === 'map'}
                  onClick={() => setViewMode('map')}
                >
                  Map view
                </button>
              </div>
              <label htmlFor="hospital-sort-select" className="sort-label">
                Sort by
              </label>
              <select
                id="hospital-sort-select"
                className="filter-select"
                value={sortBy}
                onChange={(event) => setSortBy(event.target.value as HospitalSortOption)}
              >
                <option value="nearest">Nearest first</option>
                <option value="lowest-cost">Lowest estimated cost (INR)</option>
                <option value="highest-coverage">Highest verified facility coverage</option>
                <option value="recently-verified">Recently verified availability</option>
              </select>
            </div>
          </div>

          <div className="panel filter-panel" aria-label="Filter hospital results">
            <div className="filter-selects-grid">
              <label className="filter-group">
                <span className="filter-label">Hospital type</span>
                <select
                  aria-label="Filter by hospital type"
                  className="filter-select"
                  value={filters.ownershipType}
                  onChange={(event) =>
                    setFilters((prev) => ({
                      ...prev,
                      ownershipType: event.target.value as 'All' | HospitalOwnershipType,
                    }))
                  }
                >
                  <option value="All">All types</option>
                  <option value="Government">Government</option>
                  <option value="Private">Private</option>
                  <option value="Trust">Trust</option>
                  <option value="Charitable">Charitable</option>
                </select>
              </label>

              <label className="filter-group">
                <span className="filter-label">Treatment or specialty</span>
                <select
                  aria-label="Filter by specialty"
                  className="filter-select"
                  value={filters.specialty}
                  onChange={(event) =>
                    setFilters((prev) => ({ ...prev, specialty: event.target.value }))
                  }
                >
                  <option value="All">All specialties</option>
                  {specialties.map((spec) => (
                    <option key={spec} value={spec}>
                      {spec}
                    </option>
                  ))}
                </select>
              </label>

              <label className="filter-group">
                <span className="filter-label">Estimated cost range</span>
                <select
                  aria-label="Filter by estimated cost range"
                  className="filter-select"
                  value={filters.costRange}
                  onChange={(event) =>
                    setFilters((prev) => ({
                      ...prev,
                      costRange: event.target.value as CostRangeFilter,
                    }))
                  }
                >
                  <option value="any">Any cost</option>
                  <option value="under-10k">Under ₹10,000</option>
                  <option value="10k-30k">₹10,000 – ₹30,000</option>
                  <option value="above-30k">Above ₹30,000</option>
                </select>
              </label>

              <label className="filter-group">
                <span className="filter-label">Bed availability</span>
                <select
                  aria-label="Filter by bed availability"
                  className="filter-select"
                  value={filters.bedStatus}
                  onChange={(event) =>
                    setFilters((prev) => ({
                      ...prev,
                      bedStatus: event.target.value as BedFilterOption,
                    }))
                  }
                >
                  <option value="any">Any bed status</option>
                  <option value="available-verified">Available — verified</option>
                  <option value="limited-or-available">Available or limited — verified</option>
                  <option value="confirm">Requires hospital confirmation</option>
                </select>
              </label>

              <label className="filter-group">
                <span className="filter-label">Essential equipment</span>
                <select
                  aria-label="Filter by essential equipment"
                  className="filter-select"
                  value={filters.equipmentModality}
                  onChange={(event) =>
                    setFilters((prev) => ({ ...prev, equipmentModality: event.target.value }))
                  }
                >
                  <option value="All">All equipment</option>
                  {modalities.map((mod) => (
                    <option key={mod} value={mod}>
                      {mod}
                    </option>
                  ))}
                </select>
              </label>

              <label className="filter-group">
                <span className="filter-label">
                  Distance {anchor ? '' : '(set location first)'}
                </span>
                <select
                  aria-label="Filter by distance"
                  className="filter-select"
                  value={filters.distanceKm}
                  disabled={!anchor}
                  onChange={(event) =>
                    setFilters((prev) => ({
                      ...prev,
                      distanceKm: event.target.value as DistanceFilterOption,
                    }))
                  }
                >
                  <option value="any">Any distance</option>
                  <option value="5">Within 5 km</option>
                  <option value="10">Within 10 km</option>
                  <option value="25">Within 25 km</option>
                </select>
              </label>
            </div>

            <div className="filter-toggles-row" role="group" aria-label="Facility filters">
              <button
                type="button"
                className={`quick-chip ${filters.emergencyOnly ? 'is-active' : ''}`}
                aria-pressed={filters.emergencyOnly}
                onClick={() => toggleFlag('emergencyOnly')}
              >
                Emergency services
              </button>
              <button
                type="button"
                className={`quick-chip ${filters.maternityOnly ? 'is-active' : ''}`}
                aria-pressed={filters.maternityOnly}
                onClick={() => toggleFlag('maternityOnly')}
              >
                Maternity services
              </button>
              <button
                type="button"
                className={`quick-chip ${filters.nicuOnly ? 'is-active' : ''}`}
                aria-pressed={filters.nicuOnly}
                onClick={() => toggleFlag('nicuOnly')}
              >
                NICU
              </button>
              <button
                type="button"
                className={`quick-chip ${filters.icuOnly ? 'is-active' : ''}`}
                aria-pressed={filters.icuOnly}
                onClick={() => toggleFlag('icuOnly')}
              >
                ICU
              </button>
              <button
                type="button"
                className={`quick-chip ${filters.diagnosticsOnly ? 'is-active' : ''}`}
                aria-pressed={filters.diagnosticsOnly}
                onClick={() => toggleFlag('diagnosticsOnly')}
              >
                Diagnostic facilities
              </button>
              {hasAnyActiveFilter && (
                <button
                  type="button"
                  className="button button-secondary reset-filters-inline"
                  onClick={resetAll}
                >
                  Clear all
                </button>
              )}
            </div>
          </div>

          {results.length === 0 ? (
            <div className="panel empty-state">
              <p>
                No sample hospitals matched your current search and filter combination. Try
                clearing filters or searching another Indian city or PIN code.
              </p>
              <button
                type="button"
                className="button button-secondary"
                style={{ marginTop: 12 }}
                onClick={resetAll}
              >
                Show all sample hospitals
              </button>
            </div>
          ) : viewMode === 'map' ? (
            <HospitalMapPlaceholder
              anchor={anchor}
              radiusKm={filters.distanceKm}
              results={results}
            />
          ) : (
            <div className="hospital-cards-grid">
              {results.map(({ hospital, distanceKm }) => {
                const primaryBed = hospital.beds[0];
                const primaryBedStatus = primaryBed
                  ? effectiveBedStatus(primaryBed.status, primaryBed.verification.expiresAt)
                  : 'Information unavailable';
                const primaryCost = hospital.treatmentCosts[0];
                const isCompared = compareIds.includes(hospital.id);

                return (
                  <article key={hospital.id} className="hospital-discovery-card">
                    <div className="hospital-card-header">
                      <div className="hospital-card-badges">
                        <span className="ownership-badge">{hospital.ownershipType}</span>
                        {hospital.emergency24x7 && (
                          <span className="facility-highlight-badge">24h Emergency</span>
                        )}
                      </div>
                      {distanceKm !== null && (
                        <span className="distance-pill" title="Approximate illustrative distance">
                          ~{distanceKm} km away
                        </span>
                      )}
                    </div>

                    <h3 className="hospital-card-title">{hospital.name}</h3>

                    <p className="hospital-address-line">
                      <Icon name="mapPin" size={14} />
                      <span>
                        {hospital.location.locality}, {hospital.location.city},{' '}
                        {hospital.location.state} — {hospital.location.pinCode}
                      </span>
                    </p>
                    <p className="address-pending-note">
                      {hospital.location.addressLine ??
                        'Verified street address pending directory integration'}
                    </p>

                    <div className="hospital-card-section">
                      <span className="card-section-label">Specialties &amp; key facilities</span>
                      <div className="tag-list">
                        {hospital.specialties.slice(0, 3).map((spec) => (
                          <span key={spec} className="category-tag">
                            {spec}
                          </span>
                        ))}
                        {hospital.hasNicu && <span className="category-tag">NICU</span>}
                        {hospital.hasIcu && <span className="category-tag">ICU</span>}
                      </div>
                    </div>

                    <div className="hospital-metrics-strip">
                      <div className="metric-box">
                        <span className="card-section-label">Estimated cost range</span>
                        {primaryCost ? (
                          <>
                            <strong className="cost-range-value">
                              {formatInr(primaryCost.minCostInr)} –{' '}
                              {formatInr(primaryCost.maxCostInr)}
                            </strong>
                            <span className="metric-sub">{primaryCost.treatmentName}</span>
                          </>
                        ) : (
                          <span className="metric-sub">Estimated cost not listed</span>
                        )}
                      </div>

                      <div className="metric-box">
                        <span className="card-section-label">
                          Bed status ({primaryBed?.category ?? 'General'})
                        </span>
                        <span className={`status-pill ${bedStatusTone(primaryBedStatus)}`}>
                          {primaryBedStatus}
                        </span>
                        <span className="metric-sub">
                          {primaryBed?.verification.verificationStatus === 'Verified' &&
                          primaryBedStatus !== 'Verification expired'
                            ? `Verified ${formatVerificationDate(primaryBed.verification.lastVerifiedAt)}`
                            : 'Live bed availability is not connected. Contact the hospital to confirm.'}
                        </span>
                      </div>
                    </div>

                    <div className="hospital-card-section">
                      <span className="card-section-label">Equipment status snapshot</span>
                      <ul className="equipment-mini-list">
                        {hospital.equipment.slice(0, 2).map((eq) => (
                          <li key={eq.id}>
                            <strong>{eq.modality}:</strong> {equipmentAccessLabel(eq.accessState)}
                          </li>
                        ))}
                      </ul>
                    </div>

                    <VerificationBadge metadata={hospital.recordVerification} compact />

                    <div className="hospital-card-footer">
                      <span className="contact-status-note">
                        <Icon name="phone" size={13} />
                        <span>
                          {hospital.contactNumber ?? 'Verified phone pending directory setup'}
                        </span>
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

        {/* About & Roadmap Transparency */}
        <section className="about-section" id="about" aria-labelledby="about-heading">
          <div className="about-header">
            <h2 className="section-title" id="about-heading">
              About MediTrack and data transparency
            </h2>
            <p className="about-lead">
              MediTrack is being built for Indian families and hospital coordinators to compare
              services, INR cost estimates, bed verification status, and medical equipment access
              without visiting multiple hospitals in person.
            </p>
          </div>

          <div className="about-grid">
            <article className="about-card">
              <div className="about-card-icon">
                <Icon name="info" size={18} />
              </div>
              <h3>Illustrative sample data only</h3>
              <p>
                While live hospital partnerships and TiDB database access are being finalized, all
                hospitals, distances, INR cost estimates, and bed figures shown here are illustrative
                samples—never fabricated live hospital records.
              </p>
            </article>

            <article className="about-card">
              <div className="about-card-icon">
                <Icon name="shield" size={18} />
              </div>
              <h3>Honest verification &amp; freshness</h3>
              <p>
                MediTrack separates equipment existence, operational status, and patient
                availability, and expires outdated bed counts automatically instead of pretending stale
                numbers are live.
              </p>
            </article>

            <article className="about-card">
              <div className="about-card-icon">
                <Icon name="activity" size={18} />
              </div>
              <h3>Equipment monitor preserved</h3>
              <p>
                Need the standalone hospital equipment monitoring view?{' '}
                <Link href="/equipment" className="inline-text-link">
                  Open the Equipment Monitor →
                </Link>
              </p>
            </article>
          </div>
        </section>

        <footer className="dashboard-footer">
          <div className="brand footer-brand">
            <span className="brand-mark">
              <Icon name="hospital" size={16} />
            </span>
            <span>MediTrack</span>
          </div>
          <span>Illustrative sample directory · Always confirm availability with the hospital</span>
          <a className="footer-top-link" href="#discover">
            Back to top ↑
          </a>
        </footer>
      </main>

      {compareLimitNotice && (
        <div className="compare-toast" role="alert">
          <span>{compareLimitNotice}</span>
          <button
            type="button"
            className="compare-remove-btn"
            onClick={() => setCompareLimitNotice('')}
          >
            Dismiss
          </button>
        </div>
      )}

      {compareIds.length > 0 && (
        <div
          className="compare-floating-tray"
          role="region"
          aria-label="Selected hospitals to compare"
        >
          <div className="compare-tray-inner">
            <span>
              <strong>{compareIds.length}</strong> of {MAX_COMPARE_HOSPITALS} hospitals selected for
              comparison
            </span>
            <div className="compare-tray-actions">
              <button
                type="button"
                className="button button-secondary"
                onClick={() => {
                  setCompareIds(writeCompareIds([]));
                  setCompareLimitNotice('');
                }}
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
