'use client';

import Link from 'next/link';
import { useCallback, useEffect, useMemo, useState } from 'react';
import { Icon } from '@/components/Icon';
import type { AuthorizedHospital, CurrentSession, Equipment, EquipmentStatus } from '@/lib/api';
import { deleteEquipment, getCurrentSession, listEquipment, logout } from '@/lib/api';

const statuses = ['All statuses', 'Available', 'In Use', 'Under Maintenance'] as const;

function Sidebar({ user, hospital, onLogout }: { user: CurrentSession['user'] | null; hospital: AuthorizedHospital | null; onLogout: () => void }) {
  return (
    <aside className="sidebar">
      <Link className="brand" href="/dashboard">
        <span className="brand-mark"><Icon name="check" size={19} /></span>
        <span>MediTrack</span>
      </Link>
      <div className="nav-label">WORKSPACE</div>
      <Link className="nav-link active" href="/dashboard"><Icon name="grid" /> Overview</Link>
      <Link className="nav-link" href="/dashboard#equipment-inventory"><Icon name="box" /> Equipment</Link>
      <Link className="nav-link" href="/dashboard?overdue=true"><Icon name="calendar" /> Maintenance</Link>
      <div className="side-bottom">
        <div className="profile">
          <span className="avatar">{user?.full_name.slice(0, 1).toUpperCase() ?? 'M'}</span>
          <div><div className="profile-name">{user?.full_name ?? 'MediTrack user'}</div><div className="profile-role">{hospital?.name ?? user?.email ?? 'Hospital workspace'}</div></div>
        </div>
        <button className="signout-link" onClick={onLogout}>Sign out</button>
      </div>
    </aside>
  );
}

function StatusBadge({ status }: { status: EquipmentStatus | null }) {
  if (status === null) {
    return <span className="status-pill status-unknown"><span className="status-dot" />Not set</span>;
  }
  const className = status === 'Available' ? 'status-available' : status === 'In Use' ? 'status-in-use' : 'status-maintenance';
  return <span className={`status-pill ${className}`}><span className="status-dot" />{status}</span>;
}

function dateLabel(date: string | null) {
  if (!date) return 'Not scheduled';
  const [year, month, day] = date.split('-').map(Number);
  return new Intl.DateTimeFormat('en', { month: 'short', day: 'numeric', year: 'numeric', timeZone: 'UTC' })
    .format(new Date(Date.UTC(year, month - 1, day)));
}

export default function DashboardPage() {
  const [items, setItems] = useState<Equipment[]>([]);
  const [allItems, setAllItems] = useState<Equipment[]>([]);
  const [status, setStatus] = useState<(typeof statuses)[number]>('All statuses');
  const [overdueOnly, setOverdueOnly] = useState(false);
  const [search, setSearch] = useState('');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [refresh, setRefresh] = useState(0);
  const [deleting, setDeleting] = useState<Equipment | null>(null);
  const [deleteBusy, setDeleteBusy] = useState(false);
  const [deleteError, setDeleteError] = useState('');
  const [session, setSession] = useState<CurrentSession | null>(null);
  const [selectedHospital, setSelectedHospital] = useState<AuthorizedHospital | null>(null);

  useEffect(() => {
    let active = true;
    getCurrentSession().then((value) => {
      if (!active) return;
      setSession(value);
      const selected = window.sessionStorage.getItem('meditrackHospitalId');
      setSelectedHospital(value.hospitals.find((hospital) => String(hospital.id) === selected) ?? null);
    }).catch(() => { if (active) setSession(null); });
    return () => { active = false; };
  }, []);

  const signOut = useCallback(async () => {
    try { await logout(); } catch { /* A cleared or expired server session is still signed out locally. */ }
    window.sessionStorage.removeItem('meditrackHospitalId');
    window.location.assign('/login');
  }, []);

  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    if (params.get('overdue') === 'true') setOverdueOnly(true);
    const queryStatus = params.get('status');
    if (queryStatus && statuses.includes(queryStatus as (typeof statuses)[number])) {
      setStatus(queryStatus as (typeof statuses)[number]);
    }
  }, []);

  useEffect(() => {
    let active = true;
    listEquipment()
      .then((data) => { if (active) setAllItems(data); })
      .catch(() => { if (active) setAllItems([]); });
    return () => { active = false; };
  }, [refresh]);

  useEffect(() => {
    let active = true;
    setLoading(true);
    setError('');
    listEquipment({
      status: status === 'All statuses' ? undefined : status,
      overdue: overdueOnly,
    })
      .then((data) => { if (active) setItems(data); })
      .catch((fetchError) => {
        if (active) setError(fetchError instanceof Error ? fetchError.message : 'Could not load equipment.');
      })
      .finally(() => { if (active) setLoading(false); });
    return () => { active = false; };
  }, [status, overdueOnly, refresh]);

  const visibleItems = useMemo(() => {
    const query = search.trim().toLowerCase();
    if (!query) return items;
    return items.filter((item) => [item.name, item.serial_number, item.department, item.location, item.category]
      .some((value) => value.toLowerCase().includes(query)));
  }, [items, search]);

  const overdueCount = allItems.filter((item) => item.is_overdue).length;
  const maintenanceCount = allItems.filter((item) => item.status === 'Under Maintenance').length;
  const inUseCount = allItems.filter((item) => item.status === 'In Use').length;
  const canManageEquipment = ['Super Admin', 'Hospital Admin', 'Hospital Manager', 'Department Manager'].includes(selectedHospital?.role ?? '');

  const confirmDelete = useCallback(async () => {
    if (!deleting) return;
    setDeleteBusy(true);
    setDeleteError('');
    try {
      await deleteEquipment(deleting.id);
      setDeleting(null);
      setRefresh((value) => value + 1);
    } catch (deleteFailure) {
      setDeleteError(deleteFailure instanceof Error ? deleteFailure.message : 'Could not delete this item.');
    } finally {
      setDeleteBusy(false);
    }
  }, [deleting]);

  return (
    <div className="app-shell">
      <Sidebar user={session?.user ?? null} hospital={selectedHospital} onLogout={() => { void signOut(); }} />
      <main className="main-area">
        <header className="topbar">
          <div className="crumb">{selectedHospital?.name ?? 'Hospital Operations'}&nbsp; / &nbsp;<strong>Overview</strong></div>
          <div className="top-actions"><Link className="button button-secondary switch-hospital" href="/hospitals">Switch hospital</Link><span className="avatar">{session?.user.full_name.slice(0, 1).toUpperCase() ?? 'M'}</span></div>
        </header>
        <div className="content">
          <div className="page-head">
            <div><div className="eyebrow">Operations overview</div><h1 className="page-title">Equipment dashboard</h1><p className="page-subtitle">Track hospital assets, availability, and upcoming maintenance.</p></div>
            {canManageEquipment && <Link className="button button-primary" href="/equipment/new"><Icon name="plus" size={15} /> Add equipment</Link>}
          </div>

          <section aria-label="Equipment summary" className="stats-grid">
            <article className="stat-card"><div className="stat-top"><span>Total equipment</span><span className="stat-icon"><Icon name="box" size={15} /></span></div><div className="stat-value">{allItems.length}</div><div className="stat-foot">Registered hospital assets</div></article>
            <article className="stat-card"><div className="stat-top"><span>Currently in use</span><span className="stat-icon"><Icon name="chart" size={15} /></span></div><div className="stat-value">{inUseCount}</div><div className="stat-foot">Across all departments</div></article>
            <article className="stat-card"><div className="stat-top"><span>Needs maintenance</span><span className="stat-icon"><Icon name="calendar" size={15} /></span></div><div className="stat-value">{maintenanceCount}</div><div className="stat-foot">Marked under maintenance</div></article>
            <article className="stat-card"><div className="stat-top"><span>Overdue service</span><span className="stat-icon"><Icon name="alert" size={15} /></span></div><div className="stat-value">{overdueCount}</div><div className="stat-foot">Past scheduled maintenance date</div></article>
          </section>

          <section className="panel" id="equipment-inventory">
            <div className="panel-head">
              <div><h2 className="panel-title">Equipment inventory</h2><div className="panel-caption">Equipment records retrieved from your MediTrack API</div></div>
              <div className="filters">
                <label className="search-wrap"><span className="search-symbol"><Icon name="search" size={14} /></span><input aria-label="Search equipment" className="search-input" placeholder="Search equipment…" value={search} onChange={(event) => setSearch(event.target.value)} /></label>
                <select aria-label="Filter by status" className="filter-select" value={status} onChange={(event) => setStatus(event.target.value as (typeof statuses)[number])}>{statuses.map((value) => <option key={value}>{value}</option>)}</select>
                <select aria-label="Filter overdue equipment" className="filter-select" value={overdueOnly ? 'overdue' : 'all'} onChange={(event) => setOverdueOnly(event.target.value === 'overdue')}><option value="all">All maintenance</option><option value="overdue">Overdue only</option></select>
              </div>
            </div>
            {error ? <div className="error-state"><div className="error-card" role="alert">{error}</div><button className="button button-secondary" onClick={() => setRefresh((value) => value + 1)}>Retry</button></div> : loading ? <div className="loading-state" role="status">Loading live equipment records…</div> : visibleItems.length === 0 ? <div className="empty-state">No equipment matches these filters.</div> : (
              <div className="table-wrap">
                <table className="equipment-table">
                  <thead><tr><th>Equipment</th><th>Category</th><th>Department</th><th>Location</th><th>Status</th><th>Maintenance due</th><th>Actions</th></tr></thead>
                  <tbody>{visibleItems.map((item) => (
                    <tr key={item.id}>
                      <td><div className="equipment-name">{item.name}</div><div className="equipment-serial">{item.serial_number}</div></td>
                      <td><span className="category-tag">{item.category}</span></td>
                      <td>{item.department}</td><td>{item.location}</td><td><StatusBadge status={item.status} /></td>
                      <td className={item.is_overdue ? 'due-overdue' : 'due-normal'}>{dateLabel(item.maintenance_due)}{item.is_overdue && ` · ${item.days_overdue}d overdue`}</td>
                      <td>{canManageEquipment && <div className="row-actions"><Link className="small-action" aria-label={`Edit ${item.name}`} href={`/equipment/${item.id}/edit`}><Icon name="edit" size={14} /></Link>{['Super Admin', 'Hospital Admin', 'Hospital Manager'].includes(selectedHospital?.role ?? '') && <button className="small-action delete" aria-label={`Delete ${item.name}`} onClick={() => { setDeleteError(''); setDeleting(item); }}><Icon name="trash" size={14} /></button>}</div>}</td>
                    </tr>
                  ))}</tbody>
                </table>
              </div>
            )}
            {!loading && !error && <div className="table-foot"><span>Showing {visibleItems.length} of {items.length} matching records</span><button className="button button-secondary" style={{ minHeight: 30, padding: '0 10px', fontSize: 10 }} onClick={() => setRefresh((value) => value + 1)}>Refresh data</button></div>}
          </section>
        </div>
      </main>
      {deleting && <div className="modal-backdrop" role="presentation"><section aria-labelledby="delete-title" aria-modal="true" className="confirm-modal" role="dialog"><h2 id="delete-title">Delete equipment?</h2><p><strong>{deleting.name}</strong> ({deleting.serial_number}) will be removed from the inventory. This action cannot be undone.</p>{deleteError && <div className="form-error" role="alert">{deleteError}</div>}<div className="form-actions"><button className="button button-secondary" disabled={deleteBusy} onClick={() => setDeleting(null)}>Cancel</button><button className="button button-danger" disabled={deleteBusy} onClick={confirmDelete}>{deleteBusy ? 'Deleting…' : 'Delete equipment'}</button></div></section></div>}
    </div>
  );
}
