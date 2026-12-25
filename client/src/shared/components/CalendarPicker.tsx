import { useId, useLayoutEffect, useRef, useState, type KeyboardEvent } from 'react';
import { CalendarDays, ChevronLeft, ChevronRight, X } from 'lucide-react';
import { formatDate, todayLocal } from '../utils/dates';
import {
  isSelectableCalendarDate,
  keyboardCalendarDate,
  monthGrid,
  monthStart,
  shiftCalendarMonth,
  MIN_DATE,
} from '../utils/calendar';
import './CalendarPicker.css';

const weekdays = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
const fullDate = (date: string) =>
  new Intl.DateTimeFormat('en-IN', { dateStyle: 'full', timeZone: 'UTC' }).format(
    new Date(date + 'T00:00:00Z')
  );
const monthLabel = (date: string) =>
  new Intl.DateTimeFormat('en-IN', { month: 'long', year: 'numeric', timeZone: 'UTC' }).format(
    new Date(monthStart(date) + 'T00:00:00Z')
  );
type CalendarProps = {
  date: string;
  onChange: (date: string) => void;
  label?: string;
  disabled?: boolean;
  compact?: boolean;
};
export function CalendarPicker({
  date,
  onChange,
  label = 'Selected date',
  disabled,
  compact,
}: CalendarProps) {
  const today = todayLocal();
  const id = useId();
  const dialog = useRef<HTMLDialogElement>(null);
  const trigger = useRef<HTMLButtonElement>(null);
  const pendingFocus = useRef(false);
  const [open, setOpen] = useState(false);
  const [focus, setFocus] = useState(date),
    [view, setView] = useState(monthStart(date));
  const disabledPrevious = view === '0001-01-01',
    disabledNext = view === monthStart(today);
  const cells = monthGrid(view);
  function openCalendar() {
    const initial = isSelectableCalendarDate(date, today) ? date : today;
    setView(monthStart(initial));
    setFocus(initial);
    pendingFocus.current = true;
    setOpen(true);
  }
  function closeCalendar() {
    setOpen(false);
  }
  function select(value: string) {
    if (!isSelectableCalendarDate(value, today)) return;
    onChange(value);
    closeCalendar();
  }
  function moveMonth(offset: number) {
    const candidate = shiftCalendarMonth(focus, offset, today);
    setView(monthStart(candidate));
    setFocus(candidate);
  }
  function handleKeys(event: KeyboardEvent<HTMLDivElement>) {
    const selected = keyboardCalendarDate(focus, event.key, event.shiftKey, today);
    if (selected === null) return;
    event.preventDefault();
    pendingFocus.current = true;
    setFocus(selected);
    setView(monthStart(selected));
    if (selected === focus) pendingFocus.current = false;
  }
  useLayoutEffect(() => {
    if (!open) return;
    const element = dialog.current,
      anchor = trigger.current;
    if (!element || !anchor) return;
    element.showModal();
    function place() {
      if (!element || !anchor) return;
      const a = anchor.getBoundingClientRect(),
        r = element.getBoundingClientRect();
      const width = r.width,
        height = r.height,
        margin = 12;
      if (window.innerWidth <= 480) {
        element.style.left = `${Math.max(margin, (window.innerWidth - width) / 2)}px`;
        element.style.top = `${Math.max(margin, (window.innerHeight - height) / 2)}px`;
        return;
      }
      const x = Math.max(margin, Math.min(a.left, window.innerWidth - width - margin));
      const y =
        a.bottom + 8 + height <= window.innerHeight - margin
          ? a.bottom + 8
          : Math.max(margin, a.top - height - 8);
      element.style.left = `${x}px`;
      element.style.top = `${y}px`;
    }
    place();
    window.addEventListener('resize', place);
    return () => {
      window.removeEventListener('resize', place);
      if (element.open) element.close();
      trigger.current?.focus({ preventScroll: true });
    };
  }, [open]);
  useLayoutEffect(() => {
    if (!open || !pendingFocus.current) return;
    pendingFocus.current = false;
    dialog.current
      ?.querySelector<HTMLButtonElement>(`[data-date="${focus}"]`)
      ?.focus({ preventScroll: true });
  }, [open, focus, view]);
  return (
    <div className={compact ? 'calendar-control calendar-control--compact' : 'calendar-control'}>
      {!compact && (
        <span className="calendar-label" id={`${id}-label`}>
          {label}
        </span>
      )}
      <button
        ref={trigger}
        className="calendar-trigger glass"
        type="button"
        aria-label={`${label}: ${fullDate(date)}. Open calendar`}
        aria-haspopup="dialog"
        aria-expanded={open}
        aria-controls={`${id}-calendar`}
        disabled={disabled}
        onClick={openCalendar}
      >
        <CalendarDays size={20} aria-hidden="true" />
        <span>
          {compact && date === today && <strong>Today</strong>}
          <span>{formatDate(date)}</span>
        </span>
        <ChevronRight className="calendar-chevron" size={16} aria-hidden="true" />
      </button>
      {open && (
        <dialog
          ref={dialog}
          id={`${id}-calendar`}
          className="sweety-calendar"
          aria-labelledby={`${id}-title`}
          onCancel={(e) => {
            e.preventDefault();
            e.stopPropagation();
            closeCalendar();
          }}
          onClick={(e) => {
            if (e.target === e.currentTarget) closeCalendar();
          }}
        >
          <div className="calendar-inner">
            <div className="calendar-top">
              <span className="eyebrow">Your journal</span>
              <button
                className="icon-button glass calendar-icon"
                aria-label="Close calendar"
                type="button"
                onClick={closeCalendar}
              >
                <X size={18} />
              </button>
            </div>
            <div className="calendar-month">
              <button
                className="icon-button glass calendar-icon"
                type="button"
                aria-label="Previous month"
                disabled={disabledPrevious}
                onClick={() => moveMonth(-1)}
              >
                <ChevronLeft size={18} />
              </button>
              <h2 id={`${id}-title`} aria-live="polite">
                {monthLabel(view)}
              </h2>
              <button
                className="icon-button glass calendar-icon"
                type="button"
                aria-label="Next month"
                disabled={disabledNext}
                onClick={() => moveMonth(1)}
              >
                <ChevronRight size={18} />
              </button>
            </div>
            <div
              role="grid"
              className="calendar-grid"
              aria-label={`Choose a date, ${monthLabel(view)}`}
              onKeyDown={handleKeys}
            >
              <div role="row" className="calendar-grid-row">
                {weekdays.map((day) => (
                  <span role="columnheader" className="calendar-weekday" key={day}>
                    {day}
                  </span>
                ))}
              </div>
              {Array.from({ length: 6 }, (_, row) => (
                <div role="row" className="calendar-grid-row" key={row}>
                  {cells.slice(row * 7, row * 7 + 7).map((value, i) => {
                    if (!value) return <span key={i} role="gridcell" />;
                    const unavailable = !isSelectableCalendarDate(value, today),
                      outside = monthStart(value) !== view,
                      selected = value === date;
                    return (
                      <span role="gridcell" aria-selected={selected} key={value}>
                        <button
                          data-date={value}
                          className={`calendar-day${outside ? ' calendar-day--outside' : ''}${selected ? ' calendar-day--selected' : ''}${value === today ? ' calendar-day--today' : ''}`}
                          type="button"
                          aria-label={fullDate(value)}
                          aria-current={value === today ? 'date' : undefined}
                          disabled={unavailable}
                          tabIndex={value === focus ? 0 : -1}
                          onClick={() => select(value)}
                          onFocus={() => setFocus(value)}
                        >
                          {Number(value.slice(8))}
                        </button>
                      </span>
                    );
                  })}
                </div>
              ))}
            </div>
            <div className="calendar-footer">
              <span className="small muted">Dates through today</span>
              <button
                type="button"
                className="button glass calendar-today"
                onClick={() => select(today)}
              >
                Today
              </button>
            </div>
            <p className="calendar-keyboard small muted">
              Arrow keys to move · Page Up / Down to change month · Shift for year
            </p>
          </div>
        </dialog>
      )}
    </div>
  );
}
