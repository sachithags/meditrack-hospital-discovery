'use client';

import Link from 'next/link';
import { useParams, useRouter } from 'next/navigation';
import { useEffect, useState } from 'react';
import { EquipmentForm } from '@/components/EquipmentForm';
import { getEquipment, updateEquipment, type Equipment } from '@/lib/api';

export default function EditEquipmentPage() {
  const params = useParams<{ id: string }>();
  const router = useRouter();
  const id = params.id;
  const [item, setItem] = useState<Equipment | null>(null);
  const [error, setError] = useState('');

  useEffect(() => {
    let active = true;
    getEquipment(id)
      .then((data) => { if (active) setItem(data); })
      .catch((failure) => { if (active) setError(failure instanceof Error ? failure.message : 'Could not load this equipment.'); });
    return () => { active = false; };
  }, [id]);

  return (
    <main className="content" style={{ maxWidth: 1050 }}>
      <div className="crumb" style={{ marginBottom: 26 }}><Link href="/dashboard">Equipment dashboard</Link> &nbsp;/&nbsp; Edit equipment</div>
      <div className="page-head"><div><div className="eyebrow">Inventory record</div><h1 className="page-title">Edit equipment</h1><p className="page-subtitle">Update equipment details and maintenance information.</p></div></div>
      {error ? <div className="error-card" role="alert">{error}</div> : !item ? <div className="loading-state" role="status">Loading equipment…</div> : <EquipmentForm key={item.id} initial={item} submitLabel="Save changes" onSubmit={async (input) => { await updateEquipment(item.id, input); router.push('/dashboard'); }} />}
    </main>
  );
}
