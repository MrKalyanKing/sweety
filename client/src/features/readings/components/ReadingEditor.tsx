import { useState, type FormEvent } from 'react';
import { Button } from '../../../shared/components/Button';
import { Input } from '../../../shared/components/Input';
import { ErrorBanner } from '../../../shared/components/Feedback';
import {
  slotLabels,
  slots,
  validateReading,
  type Reading,
  type Slot,
} from '../schemas/readingSchema';
import { readingService } from '../services/readingService';
import { apiErrorMessage } from '../../../lib/axios';
import { CalendarPicker } from '../../../shared/components/CalendarPicker';
export function ReadingEditor({
  date,
  slot: initialSlot,
  reading,
  existing,
  onCancel,
  onSaved,
}: {
  date: string;
  slot: Slot;
  reading?: Reading;
  existing: Reading[];
  onCancel: () => void;
  onSaved: () => void;
}) {
  const [day, setDay] = useState(reading?.date ?? date),
    [slot, setSlot] = useState(initialSlot),
    [value, setValue] = useState(reading ? String(reading.value) : ''),
    [error, setError] = useState(''),
    [busy, setBusy] = useState(false);
  async function submit(e: FormEvent) {
    e.preventDefault();
    const validated = validateReading(day, slot, value, existing, reading?.id);
    if ('error' in validated) {
      setError(validated.error ?? 'Invalid reading.');
      return;
    }
    setBusy(true);
    setError('');
    try {
      if (reading) await readingService.update(reading.id, validated.data);
      else await readingService.create(validated.data);
      onSaved();
    } catch (e) {
      setError(apiErrorMessage(e));
    } finally {
      setBusy(false);
    }
  }
  return (
    <form className="editor" onSubmit={submit} noValidate>
      <h2>{reading ? 'Edit reading' : 'Log a reading'}</h2>
      <p className="muted">Enter the measurement recorded by your glucose meter.</p>
      {error && <ErrorBanner>{error}</ErrorBanner>}
      <CalendarPicker label="Date" date={day} onChange={setDay} disabled={busy} />
      <div className="field">
        <label htmlFor="slot">Time slot</label>
        <select id="slot" value={slot} onChange={(e) => setSlot(e.target.value as Slot)}>
          {slots.map((s) => (
            <option value={s} key={s}>
              {slotLabels[s]}
            </option>
          ))}
        </select>
      </div>
      <Input
        label="Glucose value (mg/dL)"
        type="number"
        min={40}
        max={600}
        step={1}
        inputMode="numeric"
        autoFocus
        value={value}
        onChange={(e) => setValue(e.target.value)}
      />
      <div className="editor-actions">
        <Button variant="secondary" type="button" disabled={busy} onClick={onCancel}>
          Cancel
        </Button>
        <Button type="submit" busy={busy}>
          {reading ? 'Save changes' : 'Add reading'}
        </Button>
      </div>
    </form>
  );
}
