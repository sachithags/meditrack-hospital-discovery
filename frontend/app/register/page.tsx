'use client';

import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { FormEvent, useState } from 'react';
import { registerHospital } from '@/lib/api';

export default function RegisterPage() {
  const router = useRouter();
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  const submit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    setBusy(true);
    setError('');
    try {
      await registerHospital({
        full_name: String(form.get('full_name') ?? ''),
        email: String(form.get('email') ?? ''),
        password: String(form.get('password') ?? ''),
        registration_code: String(form.get('registration_code') ?? ''),
        hospital: {
          hospital_code: String(form.get('hospital_code') ?? ''),
          name: String(form.get('hospital_name') ?? ''),
          hospital_type: String(form.get('hospital_type') ?? '') || undefined,
          city: String(form.get('city') ?? '') || undefined,
          state: String(form.get('state') ?? '') || undefined,
          country: String(form.get('country') ?? '') || undefined,
        },
      });
      router.replace('/hospitals');
    } catch (failure) {
      setError(failure instanceof Error ? failure.message : 'Unable to register the hospital.');
    } finally {
      setBusy(false);
    }
  };

  return (
    <main className="auth-page auth-page-wide">
      <section className="auth-card auth-card-wide">
        <Link href="/" className="brand auth-brand"><span className="brand-mark">M</span><span>MediTrack</span></Link>
        <div className="eyebrow">Administrator onboarding</div>
        <h1>Register a hospital</h1>
        <p className="auth-intro">Create the hospital workspace and its first administrator account.</p>
        <div className="info-callout">Onboarding requires the registration code configured privately on the MediTrack server. The code is sent only with this HTTPS form submission; it is never stored in the browser.</div>
        <form onSubmit={submit} className="auth-form">
          <h2 className="form-section-title">Administrator</h2>
          <div className="form-grid">
            <label className="form-field"><span className="form-label">Full name</span><input name="full_name" autoComplete="name" className="form-input" required maxLength={150} /></label>
            <label className="form-field"><span className="form-label">Work email</span><input name="email" autoComplete="email" className="form-input" type="email" required maxLength={254} /></label>
            <label className="form-field"><span className="form-label">Password (12+ characters)</span><input name="password" autoComplete="new-password" className="form-input" type="password" required minLength={12} /></label>
            <label className="form-field"><span className="form-label">Onboarding code</span><input name="registration_code" autoComplete="off" className="form-input" type="password" required /></label>
          </div>
          <h2 className="form-section-title">Hospital</h2>
          <div className="form-grid">
            <label className="form-field"><span className="form-label">Hospital name</span><input name="hospital_name" className="form-input" required maxLength={200} /></label>
            <label className="form-field"><span className="form-label">Unique hospital code</span><input name="hospital_code" className="form-input" required minLength={2} maxLength={50} pattern="[A-Za-z0-9_-]+" /></label>
            <label className="form-field"><span className="form-label">Hospital type (optional)</span><input name="hospital_type" className="form-input" maxLength={100} /></label>
            <label className="form-field"><span className="form-label">City (optional)</span><input name="city" className="form-input" maxLength={100} /></label>
            <label className="form-field"><span className="form-label">State / region (optional)</span><input name="state" className="form-input" maxLength={100} /></label>
            <label className="form-field"><span className="form-label">Country (optional)</span><input name="country" className="form-input" maxLength={100} /></label>
          </div>
          {error && <div className="form-error" role="alert">{error}</div>}
          <div className="form-actions"><Link className="button button-secondary" href="/login">Back to sign in</Link><button className="button button-primary" type="submit" disabled={busy}>{busy ? 'Creating workspace…' : 'Create hospital workspace'}</button></div>
        </form>
      </section>
    </main>
  );
}
