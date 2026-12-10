'use client';

import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useEffect, useState } from 'react';
import { AuthorizedHospital, CurrentSession, getCurrentSession, logout } from '@/lib/api';

export default function HospitalSelectionPage() {
  const router = useRouter();
  const [session, setSession] = useState<CurrentSession | null>(null);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    let active = true;
    getCurrentSession().then((value) => { if (active) setSession(value); })
      .catch((failure) => { if (active) setError(failure instanceof Error ? failure.message : 'Could not load your hospitals.'); });
    return () => { active = false; };
  }, []);

  const selectHospital = (hospital: AuthorizedHospital) => {
    window.sessionStorage.setItem('meditrackHospitalId', String(hospital.id));
    router.replace('/dashboard');
  };

  const signOut = async () => {
    setBusy(true);
    try { await logout(); } catch { /* The local selection is cleared even if the session already expired. */ }
    window.sessionStorage.removeItem('meditrackHospitalId');
    router.replace('/login');
  };

  return (
    <main className="hospital-select-page">
      <header className="selection-header"><Link href="/" className="brand"><span className="brand-mark">M</span><span>MediTrack</span></Link><button className="button button-secondary" onClick={signOut} disabled={busy}>{busy ? 'Signing out…' : 'Sign out'}</button></header>
      <section className="selection-content">
        <div className="eyebrow">Your authorized workspaces</div>
        <h1>Select a hospital</h1>
        <p className="auth-intro">Choose a hospital where your account has active membership.</p>
        {error && <div className="error-card" role="alert">{error}</div>}
        {!session && !error && <div className="loading-state" role="status">Loading authorized hospitals…</div>}
        {session && session.hospitals.length === 0 && <div className="empty-state selection-empty">No active hospital memberships are attached to this account. Ask a hospital administrator to invite you.</div>}
        {session && session.hospitals.length > 0 && <div className="hospital-grid">{session.hospitals.map((hospital) => (
          <button className="hospital-card" key={hospital.id} onClick={() => selectHospital(hospital)}>
            <span className="hospital-initials" aria-hidden="true">{hospital.name.slice(0, 1).toUpperCase()}</span>
            <span className="hospital-card-content"><strong>{hospital.name}</strong><span>{[hospital.city, hospital.state].filter(Boolean).join(', ') || hospital.hospital_code}</span>{hospital.role && <small>{hospital.role}</small>}</span>
            <span className="hospital-arrow" aria-hidden="true">→</span>
          </button>
        ))}</div>}
        <p className="selection-note">Hospital access is verified by MediTrack on every API request.</p>
      </section>
    </main>
  );
}
