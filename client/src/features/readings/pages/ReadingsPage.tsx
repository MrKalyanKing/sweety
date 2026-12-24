import { useState, useCallback } from 'react';
import Skeleton from 'react-loading-skeleton';
import { Plus, Activity } from 'lucide-react';
import { todayLocal, formatDate } from '../../../shared/utils/dates';
import { Button } from '../../../shared/components/Button';
import { DateNavigator } from '../../../shared/components/DateNavigator';
import { ErrorBanner } from '../../../shared/components/Feedback';
import { Modal } from '../../../shared/components/Modal';
import { slots, type Slot, type Reading, slotLabels } from '../schemas/readingSchema';
import { useReadings } from '../hooks/useReadings';
import { ReadingSlot } from '../components/ReadingSlot';
import { ReadingHistory } from '../components/ReadingHistory';
import { ReadingEditor } from '../components/ReadingEditor';
import { readingService } from '../services/readingService';
import { apiErrorMessage } from '../../../lib/axios';
export default function ReadingsPage() {
  const [date, setDate] = useState(todayLocal),
    [edit, setEdit] = useState<{ slot: Slot; reading?: Reading } | null>(null),
    [deletion, setDeletion] = useState<Reading | null>(null),
    [deleteError, setDeleteError] = useState(''),
    [deleting, setDeleting] = useState(false);
  const { readings, loading, error, reload } = useReadings(date);
  const [historyVersion, setHistoryVersion] = useState(0);
  const reloadAll = useCallback(() => {
    reload();
    setHistoryVersion((v) => v + 1);
  }, [reload]);
  const close = useCallback(() => setEdit(null), []);
  const save = useCallback(() => {
    setEdit(null);
    reloadAll();
  }, [reloadAll]);
  const openAdd = useCallback((slot: Slot) => setEdit({ slot }), []);
  const openEdit = useCallback((reading: Reading) => setEdit({ slot: reading.slot, reading }), []);
  const openDelete = useCallback((item: Reading) => {
    setDeletion(item);
    setDeleteError('');
  }, []);
  async function confirmDelete() {
    if (!deletion) return;
    setDeleting(true);
    try {
      await readingService.delete(deletion.id);
      setDeletion(null);
      reloadAll();
    } catch (e) {
      setDeleteError(apiErrorMessage(e));
    } finally {
      setDeleting(false);
    }
  }
  const next = slots.find((slot) => !readings.some((item) => item.slot === slot));
  return (
    <section className="page">
      <header className="page-heading">
        <div>
          <div className="eyebrow">
            <Activity size={15} /> Daily journal
          </div>
          <h1>Glucose readings</h1>
          <p className="muted">Track your measurements, one moment at a time.</p>
        </div>
        <Button disabled={loading || !next || !!error} onClick={() => next && openAdd(next)}>
          <Plus size={19} /> Add reading
        </Button>
      </header>
      <div className="section-bar">
        <DateNavigator date={date} onChange={setDate} />
        <span className="muted small">{formatDate(date)}</span>
      </div>
      <div className="content-card progress-card">
        <div>
          <p className="eyebrow">Daily progress</p>
          <h2>
            {loading ? '…' : readings.length}
            <span> / 4 readings</span>
          </h2>
          <p className="muted small">A place for every meal.</p>
        </div>
        <div className="progress-dots" aria-label={`${readings.length} of 4 readings recorded`}>
          {slots.map((slot) => (
            <span
              key={slot}
              className={readings.some((item) => item.slot === slot) ? 'done' : ''}
            />
          ))}
        </div>
      </div>
      {error && (
        <ErrorBanner>
          {error}{' '}
          <button type="button" className="text-button" onClick={reload}>
            Retry
          </button>
        </ErrorBanner>
      )}
      <div className="content-card panel">
        <div className="panel-heading">
          <h2>Reading slots</h2>
          <span className="muted small">mg/dL</span>
        </div>
        {loading ? (
          <Skeleton count={4} height={78} style={{ marginBottom: 8 }} />
        ) : (
          !error &&
          slots.map((slot) => (
            <ReadingSlot
              key={slot}
              slot={slot}
              reading={readings.find((item) => item.slot === slot)}
              onEdit={openEdit}
              onDelete={openDelete}
              onAdd={openAdd}
            />
          ))
        )}
      </div>
      <ReadingHistory version={historyVersion} onSelectDate={setDate} />
      <p className="footnote">
        Sweety is a personal tracking journal, not a diagnostic or treatment tool.
      </p>
      {edit && (
        <Modal title={edit.reading ? 'Edit reading' : 'Add reading'} onClose={close}>
          <ReadingEditor
            date={date}
            slot={edit.slot}
            reading={edit.reading}
            existing={readings}
            onCancel={close}
            onSaved={save}
          />
        </Modal>
      )}
      {deletion && (
        <Modal title="Delete reading" onClose={() => !deleting && setDeletion(null)}>
          <h2>Delete this reading?</h2>
          <p className="muted">
            {slotLabels[deletion.slot]} · {deletion.value} mg/dL. This action cannot be undone.
          </p>
          {deleteError && <ErrorBanner>{deleteError}</ErrorBanner>}
          <div className="editor-actions">
            <Button variant="secondary" disabled={deleting} onClick={() => setDeletion(null)}>
              Cancel
            </Button>
            <Button variant="danger" busy={deleting} onClick={confirmDelete}>
              Delete
            </Button>
          </div>
        </Modal>
      )}
    </section>
  );
}
