import { ChevronLeft, ChevronRight } from 'lucide-react';
import { stepDate, todayLocal } from '../utils/dates';
import { MIN_DATE } from '../utils/calendar';
import { Button } from './Button';
import { CalendarPicker } from './CalendarPicker';
export function DateNavigator({
  date,
  onChange,
}: {
  date: string;
  onChange: (value: string) => void;
}) {
  const today = todayLocal();
  return (
    <div className="date-nav">
      <Button
        variant="secondary"
        type="button"
        disabled={date <= MIN_DATE}
        aria-label="Previous day"
        onClick={() => onChange(stepDate(date, -1))}
      >
        <ChevronLeft size={19} />
      </Button>
      <CalendarPicker date={date} onChange={onChange} compact />
      <Button
        variant="secondary"
        type="button"
        disabled={date >= today}
        aria-label="Next day"
        onClick={() => onChange(stepDate(date, 1))}
      >
        <ChevronRight size={19} />
      </Button>
    </div>
  );
}
