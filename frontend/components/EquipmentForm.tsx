'use client';

import { FormEvent, useState } from 'react';
import Link from 'next/link';
import type { Equipment, EquipmentCategory, EquipmentInput, EquipmentStatus } from '@/lib/api';

const categories: EquipmentCategory[] = ['MRI', 'Ventilator', 'ECG', 'X-Ray', 'Other'];
const statuses: EquipmentStatus[] = ['Available', 'In Use', 'Under Maintenance'];

export function EquipmentForm({
  initial,
  submitLabel,
  onSubmit,
}: {
  initial?: Equipment;
  submitLabel: string;
  onSubmit: (input: EquipmentInput) => Promise<void>;
}) {
  const [name, setName] = useState(initial?.name ?? '');
  const [serial, setSerial] = useState(initial?.serial_number ?? '');
  const [category, setCategory] = useState<EquipmentCategory>(initial?.category ?? 'MRI');
  const [location, setLocation] = useState(initial?.location ?? '');
  const [department, setDepartment] = useState(initial?.department ?? '');
  const [status, setStatus] = useState<EquipmentStatus>(initial?.status ?? 'Available');
  const [maintenanceDue, setMaintenanceDue] = useState(initial?.maintenance_due ?? '');
  const [notes, setNotes] = useState(initial?.notes ?? '');
  const [error, setError] = useState('');
  const [saving, setSaving] = useState(false);

  const handleSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setSaving(true);
    setError('');
    try {
      await onSubmit({
        name,
        serial_number: serial,
        category,
        location,
        department,
        status,
        maintenance_due: maintenanceDue || null,
        notes: notes || null,
      });
    } catch (submitError) {
      setError(submitError instanceof Error ? submitError.message : 'Could not save equipment.');
    } finally {
      setSaving(false);
    }
  };

  return (
    <form className="form-card" onSubmit={handleSubmit}>
      <div className="form-grid">
        <label className="form-field">
          <span className="form-label">Equipment name *</span>
          <input className="form-input" required maxLength={150} value={name} onChange={(event) => setName(event.target.value)} placeholder="e.g. 1.5T MRI Scanner" />
        </label>
        <label className="form-field">
          <span className="form-label">Serial number *</span>
          <input className="form-input" required maxLength={100} value={serial} onChange={(event) => setSerial(event.target.value)} placeholder="e.g. MRI-2025-041" />
        </label>
        <label className="form-field">
          <span className="form-label">Category *</span>
          <select className="form-input" value={category} onChange={(event) => setCategory(event.target.value as EquipmentCategory)}>
            {categories.map((value) => <option key={value}>{value}</option>)}
          </select>
        </label>
        <label className="form-field">
          <span className="form-label">Status *</span>
          <select className="form-input" value={status} onChange={(event) => setStatus(event.target.value as EquipmentStatus)}>
            {statuses.map((value) => <option key={value}>{value}</option>)}
          </select>
        </label>
        <label className="form-field">
          <span className="form-label">Location *</span>
          <input className="form-input" required maxLength={150} value={location} onChange={(event) => setLocation(event.target.value)} placeholder="Block A, Floor 2" />
        </label>
        <label className="form-field">
          <span className="form-label">Department *</span>
          <input className="form-input" required maxLength={150} value={department} onChange={(event) => setDepartment(event.target.value)} placeholder="Radiology" />
        </label>
        <label className="form-field">
          <span className="form-label">Maintenance due</span>
          <input className="form-input" type="date" value={maintenanceDue} onChange={(event) => setMaintenanceDue(event.target.value)} />
        </label>
        <label className="form-field full">
          <span className="form-label">Notes</span>
          <textarea className="form-input" value={notes} onChange={(event) => setNotes(event.target.value)} placeholder="Add service history or operational notes" />
        </label>
      </div>
      {error && <div className="form-error" role="alert">{error}</div>}
      <div className="form-actions">
        <Link className="button button-secondary" href="/">Cancel</Link>
        <button className="button button-primary" disabled={saving} type="submit">{saving ? 'Saving…' : submitLabel}</button>
      </div>
    </form>
  );
}
