'use client';

import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { FormEvent, useState } from 'react';
import { login } from '@/lib/api';

export default function LoginPage() {
  const router = useRouter();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  const submit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setBusy(true);
    setError('');
    try {
      await login({ email, password });
      router.replace('/hospitals');
    } catch (failure) {
      setError(failure instanceof Error ? failure.message : 'Unable to sign in.');
    } finally {
      setBusy(false);
    }
  };

  return (
    <main className="auth-page">
      <section className="auth-card">
        <Link href="/" className="brand auth-brand"><span className="brand-mark">M</span><span>MediTrack</span></Link>
        <div className="eyebrow">Hospital operations workspace</div>
        <h1>Welcome back</h1>
        <p className="auth-intro">Sign in with your MediTrack account to continue.</p>
        <form onSubmit={submit} className="auth-form">
          <label className="form-field"><span className="form-label">Email address</span><input autoComplete="username" className="form-input" type="email" required value={email} onChange={(event) => setEmail(event.target.value)} /></label>
          <label className="form-field"><span className="form-label">Password</span><input autoComplete="current-password" className="form-input" type="password" required value={password} onChange={(event) => setPassword(event.target.value)} /></label>
          {error && <div className="form-error" role="alert">{error}</div>}
          <button className="button button-primary auth-submit" type="submit" disabled={busy}>{busy ? 'Signing in…' : 'Sign in'}</button>
        </form>
        <div className="auth-divider" />
        <p className="auth-foot">Setting up a hospital for the first time? <Link href="/register">Register a hospital</Link></p>
        <p className="auth-security">Your session is protected with a server-managed HttpOnly cookie.</p>
      </section>
    </main>
  );
}
