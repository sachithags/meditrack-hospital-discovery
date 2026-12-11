'use client';

import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  CategoryDistributionChart,
  StatusDistributionChart,
} from '@/components/DashboardCharts';
import { Icon } from '@/components/Icon';
import {
  MaintenanceOverview,
  type MaintenanceFilterValue,
} from '@/components/MaintenanceOverview';
import type { EquipmentCategory, EquipmentStatus } from '@/lib/api';
import {
  CATEGORY_DESCRIPTIONS,
  computeDashboardSummary,
  DEMO_DATASET,
  EQUIPMENT_CATEGORIES,
  EQUIPMENT_STATUSES,
  getDaysUntilMaintenance,
  STATUS_EXPLANATIONS,
  type DemoEquipmentRecord,
} from '@/lib/demo-data';

function formatDate(date: string | null) {
  if (!date) return 'Not scheduled';
  const [year, month, day] = date.split('-').map(Number);
  return new Intl.DateTimeFormat('en-US', {
    month: 'short',
    day: 'numeric',
    year: 'numeric',
    timeZone: 'UTC',
  }).format(new Date(Date.UTC(year, month - 1, day)));
}

function StatusBadge({ status }: { status: EquipmentStatus | null }) {
  if (status === null) {
    return (
      <span className="status-pill status-unknown">
        <Icon name="info" size={12} />
        <span>Not set</span>
      </span>
    );
  }
  const className =
    status === 'Available'
      ? 'status-available'
      : status === 'In Use'
        ? 'status-in-use'
        : 'status-maintenance';
  const iconName =
    status === 'Available' ? 'check' : status === 'In Use' ? 'activity' : 'wrench';
  return (
    <span className={`status-pill ${className}`}>
      <Icon name={iconName} size={12} />
      <span>{status}</span>
    </span>
  );
}

function MaintenanceIndicator({ item }: { item: DemoEquipmentRecord }) {
  if (!item.maintenance_due) {
    return <span className="due-normal">Not scheduled</span>;
  }
  const daysUntil = getDaysUntilMaintenance(item.maintenance_due);
  if (item.is_overdue) {
    return (
      <div className="due-cell">
        <span className="due-overdue">{formatDate(item.maintenance_due)}</span>
        <span className="due-badge due-badge-overdue">
          Overdue ({item.days_overdue}d)
        </span>
      </div>
    );
  }
  if (daysUntil !== null && daysUntil >= 0 && daysUntil <= 14) {
    return (
      <div className="due-cell">
        <span className="due-soon-text">{formatDate(item.maintenance_due)}</span>
        <span className="due-badge due-badge-soon">Due in {daysUntil}d</span>
      </div>
    );
  }
  return (
    <div className="due-cell">
      <span className="due-normal">{formatDate(item.maintenance_due)}</span>
      <span className="due-badge due-badge-ok">Scheduled</span>
    </div>
  );
}

const navItems = [
  { href: '#categories', label: 'Categories' },
  { href: '#status', label: 'Status' },
  { href: '#equipment', label: 'Equipment' },
  { href: '#maintenance', label: 'Maintenance' },
  { href: '#about', label: 'About' },
];

export function PublicDashboard({ embedded = false }: { embedded?: boolean }) {
  const [search, setSearch] = useState('');
  const [category, setCategory] = useState<'All categories' | EquipmentCategory>('All categories');
  const [status, setStatus] = useState<'All statuses' | EquipmentStatus>('All statuses');
  const [maintenanceFilter, setMaintenanceFilter] = useState<MaintenanceFilterValue>('all');
  const [mobileNavOpen, setMobileNavOpen] = useState(false);
  const [selectedRecord, setSelectedRecord] = useState<DemoEquipmentRecord | null>(null);
  const lastFocusedRef = useRef<HTMLElement | null>(null);
  const modalCloseBtnRef = useRef<HTMLButtonElement | null>(null);

  const records = DEMO_DATASET.records;
  const summary = useMemo(() => computeDashboardSummary(records), [records]);

  const resetFilters = useCallback(() => {
    setSearch('');
    setCategory('All categories');
    setStatus('All statuses');
    setMaintenanceFilter('all');
  }, []);

  const openRecordDetail = useCallback((record: DemoEquipmentRecord) => {
    lastFocusedRef.current =
      document.activeElement instanceof HTMLElement ? document.activeElement : null;
    setSelectedRecord(record);
  }, []);

  const closeRecordDetail = useCallback(() => {
    setSelectedRecord(null);
    const previous = lastFocusedRef.current;
    if (previous) {
      window.requestAnimationFrame(() => previous.focus());
    }
  }, []);

  useEffect(() => {
    if (!selectedRecord) return;
    modalCloseBtnRef.current?.focus();
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        closeRecordDetail();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [selectedRecord, closeRecordDetail]);

  const filteredRecords = useMemo(() => {
    const query = search.trim().toLowerCase();
    return records.filter((item) => {
      if (category !== 'All categories' && item.category !== category) return false;
      if (status !== 'All statuses' && item.status !== status) return false;

      if (maintenanceFilter === 'overdue' && !item.is_overdue) return false;
      if (maintenanceFilter === 'due-soon') {
        if (item.is_overdue) return false;
        const days = getDaysUntilMaintenance(item.maintenance_due);
        if (days === null || days < 0 || days > 14) return false;
      }
      if (maintenanceFilter === 'scheduled') {
        if (item.is_overdue) return false;
        const days = getDaysUntilMaintenance(item.maintenance_due);
        if (days !== null && days >= 0 && days <= 14) return false;
      }

      if (!query) return true;
      return [
        item.name,
        item.category,
        CATEGORY_DESCRIPTIONS[item.category].label,
        item.hospital_name,
        item.department,
        item.location,
        item.equipment_model,
        item.serial_number,
      ].some((field) => field.toLowerCase().includes(query));
    });
  }, [records, search, category, status, maintenanceFilter]);

  const hasActiveFilters =
    search.trim().length > 0 ||
    category !== 'All categories' ||
    status !== 'All statuses' ||
    maintenanceFilter !== 'all';

  const jumpToEquipment = useCallback(() => {
    const el = document.getElementById('equipment');
    if (el) el.scrollIntoView({ behavior: 'smooth', block: 'start' });
  }, []);

  return (
    <div className={embedded ? 'embedded-monitor-shell' : 'public-shell'}>
      {!embedded && (
        <>
          <a className="skip-link" href="#main-content">
            Skip to main content
          </a>

          <header className="site-header">
            <div className="site-header-inner">
              <a className="brand" href="#overview">
                <span className="brand-mark">
                  <Icon name="activity" size={18} />
                </span>
                <span className="brand-text">
                  <span className="brand-name">MediTrack</span>
                  <span className="brand-tagline">Equipment Information</span>
                </span>
              </a>

              <nav className="desktop-nav" aria-label="Primary sections">
                {navItems.map((item) => (
                  <a key={item.href} className="top-nav-link" href={item.href}>
                    {item.label}
                  </a>
                ))}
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
                aria-label="Mobile sections"
              >
                {navItems.map((item) => (
                  <a
                    key={item.href}
                    className="mobile-nav-link"
                    href={item.href}
                    onClick={() => setMobileNavOpen(false)}
                  >
                    {item.label}
                  </a>
                ))}
              </nav>
            )}
          </header>
        </>
      )}

      <main className="page-container" id="main-content">
        {/* 1. Simple introduction and search */}
        <section className="hero-section" id="overview" aria-labelledby="hero-heading">
          <div className="hero-card">
            <p className="sample-notice" role="note">
              <Icon name="info" size={15} />
              <span>Sample information — not live hospital availability.</span>
            </p>

            <h1 className="hero-title" id="hero-heading">
              Find information about essential medical equipment
            </h1>
            <p className="hero-subtitle">
              Understand equipment categories, hospital locations, and maintenance information.
            </p>

            <form
              className="hero-search-form"
              role="search"
              aria-label="Search medical equipment"
              onSubmit={(event) => {
                event.preventDefault();
                jumpToEquipment();
              }}
            >
              <label htmlFor="hero-equipment-search" className="sr-only">
                Search by equipment name, category, hospital name, department, or location
              </label>
              <div className="hero-search-input-wrap">
                <span className="hero-search-icon" aria-hidden="true">
                  <Icon name="search" size={18} />
                </span>
                <input
                  id="hero-equipment-search"
                  type="search"
                  className="hero-search-input"
                  placeholder="Search by equipment, category, hospital, department, or location…"
                  value={search}
                  onChange={(event) => setSearch(event.target.value)}
                />
                {search && (
                  <button
                    type="button"
                    className="hero-search-clear"
                    aria-label="Clear search"
                    onClick={() => setSearch('')}
                  >
                    <Icon name="close" size={16} />
                  </button>
                )}
              </div>
              <button type="submit" className="button button-primary hero-search-btn">
                View matching items ({filteredRecords.length})
              </button>
            </form>

            <div className="hero-quick-categories" aria-label="Quick category filters">
              <span className="quick-label">Browse by type:</span>
              <button
                type="button"
                className={`quick-chip ${category === 'All categories' ? 'is-active' : ''}`}
                onClick={() => setCategory('All categories')}
                aria-pressed={category === 'All categories'}
              >
                All ({summary.total})
              </button>
              {summary.categoryCounts.map((entry) => (
                <button
                  key={entry.category}
                  type="button"
                  className={`quick-chip ${category === entry.category ? 'is-active' : ''}`}
                  onClick={() => {
                    setCategory(category === entry.category ? 'All categories' : entry.category);
                    jumpToEquipment();
                  }}
                  aria-pressed={category === entry.category}
                >
                  {CATEGORY_DESCRIPTIONS[entry.category].label} ({entry.count})
                </button>
              ))}
            </div>

            <div className="emergency-note" role="note">
              <Icon name="alert" size={16} />
              <p>
                For emergencies, contact your local emergency services or the hospital directly. This
                website does not confirm real-time equipment availability.
              </p>
            </div>
          </div>
        </section>

        {/* 2. Equipment category overview */}
        <section className="section-block" id="categories" aria-labelledby="categories-heading">
          <div className="section-head">
            <div>
              <h2 className="section-title" id="categories-heading">
                Equipment category overview
              </h2>
              <p className="section-subtitle">
                Select a category to filter the equipment list below.
              </p>
            </div>
          </div>

          <div className="category-overview-grid">
            {summary.categoryCounts.map((entry) => {
              const info = CATEGORY_DESCRIPTIONS[entry.category];
              const isSelected = category === entry.category;
              return (
                <button
                  key={entry.category}
                  type="button"
                  className={`category-overview-card ${isSelected ? 'is-selected' : ''}`}
                  onClick={() =>
                    setCategory(isSelected ? 'All categories' : entry.category)
                  }
                  aria-pressed={isSelected}
                >
                  <div className="category-card-top">
                    <span className="category-card-title">{info.label}</span>
                    <span className="category-card-count">{entry.count}</span>
                  </div>
                  <p className="category-card-desc">{info.summary}</p>
                  <div className="category-card-foot">
                    <span className="avail-text">{entry.available} listed available</span>
                    <span>{entry.inUse} in use</span>
                  </div>
                </button>
              );
            })}
          </div>

          <div className="secondary-chart-wrap">
            <CategoryDistributionChart
              summary={summary}
              activeCategory={category}
              onSelectCategory={setCategory}
            />
          </div>
        </section>

        {/* 3. Equipment status summary */}
        <section className="section-block" id="status" aria-labelledby="status-heading">
          <div className="section-head">
            <div>
              <h2 className="section-title" id="status-heading">
                Equipment status summary
              </h2>
              <p className="section-subtitle">
                Counts calculated directly from the {summary.total} sample records currently shown.
              </p>
            </div>
          </div>

          <div className="status-summary-grid">
            <button
              type="button"
              className={`stat-card stat-card-btn ${!hasActiveFilters ? 'is-selected' : ''}`}
              onClick={resetFilters}
            >
              <div className="stat-top">
                <span>Total equipment</span>
                <span className="stat-icon">
                  <Icon name="box" size={16} />
                </span>
              </div>
              <div className="stat-value">{summary.total}</div>
              <div className="stat-foot">Items in the sample inventory</div>
            </button>

            <button
              type="button"
              className={`stat-card stat-card-btn ${status === 'Available' ? 'is-selected' : ''}`}
              onClick={() => setStatus(status === 'Available' ? 'All statuses' : 'Available')}
              aria-pressed={status === 'Available'}
            >
              <div className="stat-top">
                <span>Equipment available</span>
                <span className="stat-icon stat-icon-mint">
                  <Icon name="check" size={16} />
                </span>
              </div>
              <div className="stat-value">{summary.available}</div>
              <div className="stat-foot">{STATUS_EXPLANATIONS.Available}</div>
            </button>

            <button
              type="button"
              className={`stat-card stat-card-btn ${status === 'In Use' ? 'is-selected' : ''}`}
              onClick={() => setStatus(status === 'In Use' ? 'All statuses' : 'In Use')}
              aria-pressed={status === 'In Use'}
            >
              <div className="stat-top">
                <span>Currently in use</span>
                <span className="stat-icon stat-icon-blue">
                  <Icon name="activity" size={16} />
                </span>
              </div>
              <div className="stat-value">{summary.inUse}</div>
              <div className="stat-foot">{STATUS_EXPLANATIONS['In Use']}</div>
            </button>

            <button
              type="button"
              className={`stat-card stat-card-btn ${status === 'Under Maintenance' ? 'is-selected' : ''}`}
              onClick={() =>
                setStatus(status === 'Under Maintenance' ? 'All statuses' : 'Under Maintenance')
              }
              aria-pressed={status === 'Under Maintenance'}
            >
              <div className="stat-top">
                <span>Under maintenance</span>
                <span className="stat-icon stat-icon-amber">
                  <Icon name="wrench" size={16} />
                </span>
              </div>
              <div className="stat-value">{summary.underMaintenance}</div>
              <div className="stat-foot">{STATUS_EXPLANATIONS['Under Maintenance']}</div>
            </button>
          </div>

          <div className="secondary-chart-wrap">
            <StatusDistributionChart
              summary={summary}
              activeStatus={status}
              onSelectStatus={setStatus}
            />
          </div>
        </section>

        {/* 4. Equipment list with filters */}
        <section className="section-block" id="equipment" aria-labelledby="inventory-heading">
          <div className="section-head">
            <div>
              <h2 className="section-title" id="inventory-heading">
                Equipment list
              </h2>
              <p className="section-subtitle" aria-live="polite">
                Showing {filteredRecords.length} of {records.length} items. Select any item for
                hospital location and maintenance details.
              </p>
            </div>
          </div>

          <div className="panel inventory-panel">
            <div className="panel-head inventory-filter-head">
              <div className="filters-bar">
                <label className="search-wrap" htmlFor="table-equipment-search">
                  <span className="search-symbol" aria-hidden="true">
                    <Icon name="search" size={15} />
                  </span>
                  <input
                    id="table-equipment-search"
                    type="search"
                    aria-label="Filter equipment list by keyword"
                    className="search-input"
                    placeholder="Filter by name, hospital, department…"
                    value={search}
                    onChange={(event) => setSearch(event.target.value)}
                  />
                </label>

                <label className="filter-field">
                  <span className="sr-only">Equipment category</span>
                  <select
                    aria-label="Filter by equipment category"
                    className="filter-select"
                    value={category}
                    onChange={(event) =>
                      setCategory(event.target.value as 'All categories' | EquipmentCategory)
                    }
                  >
                    <option value="All categories">All categories</option>
                    {EQUIPMENT_CATEGORIES.map((value) => (
                      <option key={value} value={value}>
                        {CATEGORY_DESCRIPTIONS[value].label}
                      </option>
                    ))}
                  </select>
                </label>

                <label className="filter-field">
                  <span className="sr-only">Current status</span>
                  <select
                    aria-label="Filter by current status"
                    className="filter-select"
                    value={status}
                    onChange={(event) =>
                      setStatus(event.target.value as 'All statuses' | EquipmentStatus)
                    }
                  >
                    <option value="All statuses">All statuses</option>
                    {EQUIPMENT_STATUSES.map((value) => (
                      <option key={value} value={value}>
                        {value}
                      </option>
                    ))}
                  </select>
                </label>

                <label className="filter-field">
                  <span className="sr-only">Maintenance schedule</span>
                  <select
                    aria-label="Filter by maintenance schedule"
                    className="filter-select"
                    value={maintenanceFilter}
                    onChange={(event) =>
                      setMaintenanceFilter(event.target.value as MaintenanceFilterValue)
                    }
                  >
                    <option value="all">All maintenance dates</option>
                    <option value="overdue">Overdue for maintenance</option>
                    <option value="due-soon">Due within 14 days</option>
                    <option value="scheduled">Scheduled later (&gt; 14 days)</option>
                  </select>
                </label>

                {hasActiveFilters && (
                  <button
                    type="button"
                    className="button button-secondary reset-filters-btn"
                    onClick={resetFilters}
                  >
                    <Icon name="close" size={14} />
                    Reset filters
                  </button>
                )}
              </div>
            </div>

            {filteredRecords.length === 0 ? (
              <div className="empty-state">
                <p>No equipment entries match your current search or filters.</p>
                {hasActiveFilters && (
                  <button
                    type="button"
                    className="button button-secondary"
                    style={{ marginTop: 12 }}
                    onClick={resetFilters}
                  >
                    Show all {records.length} items
                  </button>
                )}
              </div>
            ) : (
              <>
                <div className="table-wrap desktop-table-wrap">
                  <table className="equipment-table">
                    <thead>
                      <tr>
                        <th>Equipment &amp; Category</th>
                        <th>Hospital &amp; Department</th>
                        <th>Location in Facility</th>
                        <th>Current Status</th>
                        <th>Next Service Date</th>
                        <th>Details</th>
                      </tr>
                    </thead>
                    <tbody>
                      {filteredRecords.map((item) => {
                        const statusExplanation = item.status
                          ? STATUS_EXPLANATIONS[item.status]
                          : 'Status not listed.';
                        return (
                          <tr
                            key={item.id}
                            className="clickable-row"
                            onClick={() => openRecordDetail(item)}
                          >
                            <td>
                              <div className="equipment-name">{item.name}</div>
                              <div className="equipment-meta-line">
                                <span className="category-tag">
                                  {CATEGORY_DESCRIPTIONS[item.category].label}
                                </span>
                                <span className="equipment-sub">{item.equipment_model}</span>
                              </div>
                            </td>
                            <td>
                              <div className="hospital-cell-name">{item.hospital_name}</div>
                              <div className="equipment-sub">{item.department}</div>
                            </td>
                            <td>{item.location}</td>
                            <td>
                              <StatusBadge status={item.status} />
                              <div className="status-explanation">{statusExplanation}</div>
                            </td>
                            <td>
                              <MaintenanceIndicator item={item} />
                            </td>
                            <td>
                              <button
                                type="button"
                                className="button button-secondary inspect-btn"
                                aria-label={`View details for ${item.name}`}
                                onClick={(event) => {
                                  event.stopPropagation();
                                  openRecordDetail(item);
                                }}
                              >
                                Details
                              </button>
                            </td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>

                <div className="mobile-cards-list" aria-label="Equipment list">
                  {filteredRecords.map((item) => {
                    const statusExplanation = item.status
                      ? STATUS_EXPLANATIONS[item.status]
                      : 'Status not listed.';
                    return (
                      <article key={item.id} className="mobile-equipment-card">
                        <div className="mobile-card-top">
                          <div>
                            <h3 className="mobile-card-title">{item.name}</h3>
                            <span className="category-tag">
                              {CATEGORY_DESCRIPTIONS[item.category].label}
                            </span>
                          </div>
                          <StatusBadge status={item.status} />
                        </div>

                        <p className="mobile-status-note">{statusExplanation}</p>

                        <dl className="mobile-card-details">
                          <div>
                            <dt>Hospital</dt>
                            <dd>{item.hospital_name}</dd>
                          </div>
                          <div>
                            <dt>Hospital department</dt>
                            <dd>{item.department}</dd>
                          </div>
                          <div>
                            <dt>Location</dt>
                            <dd>{item.location}</dd>
                          </div>
                          <div>
                            <dt>Next service date</dt>
                            <dd>
                              <MaintenanceIndicator item={item} />
                            </dd>
                          </div>
                        </dl>

                        <div className="mobile-card-foot">
                          <button
                            type="button"
                            className="button button-secondary mobile-details-btn"
                            onClick={() => openRecordDetail(item)}
                          >
                            View equipment details
                          </button>
                        </div>
                      </article>
                    );
                  })}
                </div>
              </>
            )}

            <div className="table-foot">
              <span>
                Showing <strong>{filteredRecords.length}</strong> of <strong>{records.length}</strong>{' '}
                sample entries
              </span>
              <span>Read-only public view</span>
            </div>
          </div>
        </section>

        {/* 5. Maintenance information */}
        <MaintenanceOverview
          records={records}
          summary={summary}
          activeMaintenanceFilter={maintenanceFilter}
          onSelectMaintenanceFilter={setMaintenanceFilter}
          onInspectRecord={openRecordDetail}
        />

        {/* 6. About MediTrack and data limitations */}
        <section className="about-section" id="about" aria-labelledby="about-heading">
          <div className="about-header">
            <div>
              <h2 className="section-title" id="about-heading">
                About MediTrack and data limitations
              </h2>
              <p className="about-lead">
                MediTrack helps patients, families, and hospital operations teams understand what
                essential medical equipment exists in a facility, where it is located, and when its
                next maintenance service is scheduled.
              </p>
            </div>
          </div>

          <div className="about-grid">
            <article className="about-card">
              <div className="about-card-icon">
                <Icon name="info" size={18} />
              </div>
              <h3>Illustrative sample data</h3>
              <p>
                The equipment records currently shown on this website are illustrative sample data
                used while live hospital integration is pending. They do not represent real-time
                hospital inventory or live equipment availability.
              </p>
            </article>

            <article className="about-card">
              <div className="about-card-icon">
                <Icon name="alert" size={18} />
              </div>
              <h3>Not an emergency or booking service</h3>
              <p>
                MediTrack is not an emergency response service, ambulance dispatch, hospital
                admission tool, or device reservation system. In a medical emergency, contact local
                emergency services or the hospital directly.
              </p>
            </article>

            <article className="about-card">
              <div className="about-card-icon">
                <Icon name="shield" size={18} />
              </div>
              <h3>Planned hospital directory features</h3>
              <p>
                When live hospital data is connected, MediTrack is structured to support verified
                hospital addresses, direct hospital contact actions, availability verification
                timestamps, and location-based hospital discovery.
              </p>
            </article>
          </div>
        </section>

        <footer className="dashboard-footer">
          <div className="brand footer-brand">
            <span className="brand-mark">
              <Icon name="activity" size={16} />
            </span>
            <span>MediTrack</span>
          </div>
          <span>Sample information — not live hospital availability · Read-only public view</span>
          <a className="footer-top-link" href="#overview">
            Back to top ↑
          </a>
        </footer>
      </main>

      {selectedRecord && (
        <div
          className="modal-backdrop"
          role="presentation"
          onClick={closeRecordDetail}
        >
          <section
            aria-labelledby="inspect-modal-title"
            aria-modal="true"
            className="inspect-modal"
            role="dialog"
            onClick={(event) => event.stopPropagation()}
          >
            <div className="inspect-modal-head">
              <div>
                <span className="modal-category-kicker">
                  {CATEGORY_DESCRIPTIONS[selectedRecord.category].label}
                </span>
                <h2 id="inspect-modal-title">{selectedRecord.name}</h2>
                <p className="modal-model-sub">{selectedRecord.equipment_model}</p>
              </div>
              <button
                ref={modalCloseBtnRef}
                type="button"
                className="icon-button modal-close-btn"
                aria-label="Close equipment details"
                onClick={closeRecordDetail}
              >
                <Icon name="close" size={18} />
              </button>
            </div>

            <div className="modal-status-banner">
              <StatusBadge status={selectedRecord.status} />
              <p>
                {selectedRecord.status
                  ? STATUS_EXPLANATIONS[selectedRecord.status]
                  : 'Status not listed.'}
              </p>
            </div>

            <dl className="inspect-modal-grid">
              <div>
                <dt className="inspect-label">Hospital / facility</dt>
                <dd className="inspect-value">{selectedRecord.hospital_name}</dd>
              </div>
              <div>
                <dt className="inspect-label">Hospital department</dt>
                <dd className="inspect-value">{selectedRecord.department}</dd>
              </div>
              <div>
                <dt className="inspect-label">Location within facility</dt>
                <dd className="inspect-value">{selectedRecord.location}</dd>
              </div>
              <div>
                <dt className="inspect-label">Sample reference ID</dt>
                <dd className="inspect-value">{selectedRecord.serial_number}</dd>
              </div>
              <div>
                <dt className="inspect-label">Last maintenance date</dt>
                <dd className="inspect-value">{formatDate(selectedRecord.last_serviced)}</dd>
              </div>
              <div>
                <dt className="inspect-label">Next service date</dt>
                <dd className="inspect-value">
                  <MaintenanceIndicator item={selectedRecord} />
                </dd>
              </div>
            </dl>

            <div className="inspect-notes">
              <span className="inspect-label">Maintenance &amp; equipment notes</span>
              <p>{selectedRecord.notes ?? 'No additional notes recorded.'}</p>
            </div>

            <div className="hospital-directory-box" aria-label="Hospital confirmation notice">
              <span className="inspect-label">Hospital contact &amp; availability confirmation</span>
              <p>
                {selectedRecord.hospital_directory.verified_address &&
                selectedRecord.hospital_directory.contact_phone
                  ? `${selectedRecord.hospital_directory.verified_address} · ${selectedRecord.hospital_directory.contact_phone}`
                  : 'Verified hospital address, contact details, and live availability timestamps are not yet connected. Always confirm availability directly with the hospital.'}
              </p>
            </div>

            <div className="inspect-modal-foot">
              <span>Sample information — not live availability</span>
              <button
                type="button"
                className="button button-primary modal-done-btn"
                onClick={closeRecordDetail}
              >
                Close
              </button>
            </div>
          </section>
        </div>
      )}
    </div>
  );
}
