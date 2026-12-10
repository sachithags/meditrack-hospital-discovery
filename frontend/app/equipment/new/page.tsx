'use client';

import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { EquipmentForm } from '@/components/EquipmentForm';
import { createEquipment } from '@/lib/api';

export default function NewEquipmentPage() {
  const router = useRouter();
  return (
    <main className="content" style={{ maxWidth: 1050 }}>
      <div className="crumb" style={{ marginBottom: 26 }}><Link href="/dashboard">Equipment dashboard</Link> &nbsp;/&nbsp; Add equipment</div>
      <div className="page-head"><div><div className="eyebrow">Inventory record</div><h1 className="page-title">Add equipment</h1><p className="page-subtitle">Create a hospital equipment record in the connected database.</p></div></div>
      <EquipmentForm submitLabel="Save equipment" onSubmit={async (input) => { await createEquipment(input); router.push('/dashboard'); }} />
    </main>
  );
}
