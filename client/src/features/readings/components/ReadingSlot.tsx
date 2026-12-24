import { Sunrise, Coffee, Sun, Moon, Plus, Pencil, Trash2 } from 'lucide-react';
import { slotLabels, type Slot, type Reading } from '../schemas/readingSchema';
const icons = { morning: Sunrise, after_breakfast: Coffee, after_lunch: Sun, after_dinner: Moon };
export function ReadingSlot({
  slot,
  reading,
  onEdit,
  onDelete,
  onAdd,
}: {
  slot: Slot;
  reading?: Reading;
  onEdit: (item: Reading) => void;
  onDelete: (item: Reading) => void;
  onAdd: (slot: Slot) => void;
}) {
  const Icon = icons[slot];
  return (
    <article className="reading-slot">
      <div className="slot-icon">
        <Icon size={22} />
      </div>
      <div className="slot-name">
        <h3>{slotLabels[slot]}</h3>
        <span>{reading ? 'Recorded' : 'Not recorded'}</span>
      </div>
      {reading ? (
        <>
          <div className="reading-value">
            {reading.value}
            <small> mg/dL</small>
          </div>
          <div className="row-actions">
            <button
              className="icon-button glass"
              aria-label={`Edit ${slotLabels[slot]}`}
              onClick={() => onEdit(reading)}
            >
              <Pencil size={17} />
            </button>
            <button
              className="icon-button glass danger-text"
              aria-label={`Delete ${slotLabels[slot]}`}
              onClick={() => onDelete(reading)}
            >
              <Trash2 size={17} />
            </button>
          </div>
        </>
      ) : (
        <button
          className="icon-button glass"
          aria-label={`Add ${slotLabels[slot]}`}
          onClick={() => onAdd(slot)}
        >
          <Plus size={23} />
        </button>
      )}
    </article>
  );
}
