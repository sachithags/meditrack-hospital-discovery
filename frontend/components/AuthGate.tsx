'use client';

import { usePathname, useRouter } from 'next/navigation';
import { useEffect, useState } from 'react';
import { getCurrentSession } from '@/lib/api';

const publicPaths = new Set(['/', '/login', '/register']);

export function AuthGate({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  const router = useRouter();
  const isPublic = publicPaths.has(pathname);
  const [ready, setReady] = useState(isPublic);

  useEffect(() => {
    if (isPublic) {
      setReady(true);
      return;
    }

    let active = true;
    setReady(false);
    getCurrentSession()
      .then((session) => {
        if (!active) return;
        if (pathname === '/hospitals') {
          setReady(true);
          return;
        }
        const selectedId = window.sessionStorage.getItem('meditrackHospitalId');
        const selected = session.hospitals.some((hospital) => String(hospital.id) === selectedId);
        if (!selected) {
          window.sessionStorage.removeItem('meditrackHospitalId');
          router.replace('/hospitals');
          return;
        }
        const selectedHospital = session.hospitals.find((hospital) => String(hospital.id) === selectedId);
        const writePage = pathname === '/equipment/new' || /^\/equipment\/\d+\/edit$/.test(pathname);
        const writableRoles = ['Super Admin', 'Hospital Admin', 'Hospital Manager', 'Department Manager'];
        if (writePage && !writableRoles.includes(selectedHospital?.role ?? '')) {
          router.replace('/dashboard');
          return;
        }
        setReady(true);
      })
      .catch(() => {
        if (!active) return;
        window.sessionStorage.removeItem('meditrackHospitalId');
        router.replace('/login');
      });

    return () => { active = false; };
  }, [isPublic, pathname, router]);

  if (isPublic || ready) return children;
  return <main className="auth-gate" role="status">Checking your MediTrack session…</main>;
}
