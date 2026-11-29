import { useEffect, useId, useMemo, useRef, useState } from 'react';
import {
  formatDateDigitsToVisible,
  getCalendarDays,
  isoDateToUtcDate,
  parseVisibleDateParts,
  utcDateToVisible,
} from '../utils/date.ts';

interface DateInputProps {
  id: string;
  value: string;
  onChange: (value: string) => void;
  ariaDescribedBy?: string;
  inputClassName: string;
  buttonClassName: string;
}

const WEEKDAY_LABELS = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'];

function getInitialMonth(value: string): { year: number; monthIndex: number } {
  const parsed = parseVisibleDateParts(value);
  if (parsed) return parsed;
  const now = new Date();
  return { year: now.getUTCFullYear(), monthIndex: now.getUTCMonth() };
}

export function DateInput({
  id,
  value,
  onChange,
  ariaDescribedBy,
  inputClassName,
  buttonClassName,
}: DateInputProps) {
  const [open, setOpen] = useState(false);
  const [month, setMonth] = useState(() => getInitialMonth(value));
  const containerRef = useRef<HTMLDivElement | null>(null);
  const buttonRef = useRef<HTMLButtonElement | null>(null);
  const dialogId = useId();

  const selectedDate = useMemo(() => {
    const digits = value.replace(/\D/g, '');
    if (digits.length !== 6) return null;
    const day = Number(digits.slice(0, 2));
    const monthNum = Number(digits.slice(2, 4));
    const year = 2000 + Number(digits.slice(4, 6));
    const iso = `${String(year).padStart(4, '0')}-${String(monthNum).padStart(2, '0')}-${String(day).padStart(2, '0')}`;
    return isoDateToUtcDate(iso);
  }, [value]);

  useEffect(() => {
    if (!open) return;
    const onPointerDown = (event: MouseEvent) => {
      if (!containerRef.current?.contains(event.target as Node)) {
        setOpen(false);
      }
    };
    document.addEventListener('mousedown', onPointerDown);
    return () => document.removeEventListener('mousedown', onPointerDown);
  }, [open]);

  const openCalendar = () => {
    setMonth(getInitialMonth(value));
    setOpen(true);
  };

  const closeCalendar = (focusButton = false) => {
    setOpen(false);
    if (focusButton) buttonRef.current?.focus();
  };

  const monthLabel = new Date(Date.UTC(month.year, month.monthIndex, 1)).toLocaleString('en-US', {
    month: 'long',
    year: 'numeric',
    timeZone: 'UTC',
  });

  const days = useMemo(() => getCalendarDays(month.year, month.monthIndex), [month]);

  return (
    <div ref={containerRef} className="relative">
      <div className="flex gap-2">
        <input
          id={id}
          name="date"
          type="text"
          inputMode="numeric"
          placeholder="DD.MM.YY"
          className={inputClassName}
          value={value}
          onChange={(event) => onChange(formatDateDigitsToVisible(event.target.value))}
          aria-describedby={ariaDescribedBy}
          autoComplete="off"
        />
        <button
          ref={buttonRef}
          type="button"
          className={`${buttonClassName} mt-1 shrink-0 px-3`}
          aria-label="Open calendar"
          aria-haspopup="dialog"
          aria-expanded={open}
          aria-controls={dialogId}
          onClick={() => (open ? closeCalendar(false) : openCalendar())}
          onKeyDown={(event) => {
            if (event.key === 'Escape') {
              event.preventDefault();
              closeCalendar(true);
            }
          }}
        >
          Cal
        </button>
      </div>

      {open && (
        <div
          id={dialogId}
          role="dialog"
          aria-label="Choose date"
          className="aj-popover-in absolute z-20 mt-2 w-72 rounded-xl border border-slate-200 bg-white p-3 shadow-lg"
          onKeyDown={(event) => {
            if (event.key === 'Escape') {
              event.preventDefault();
              closeCalendar(true);
            }
          }}
        >
          <div className="flex items-center justify-between gap-2">
            <button
              type="button"
              className={buttonClassName}
              aria-label="Previous month"
              onClick={() =>
                setMonth((current) => {
                  const prev = new Date(Date.UTC(current.year, current.monthIndex - 1, 1));
                  return { year: prev.getUTCFullYear(), monthIndex: prev.getUTCMonth() };
                })
              }
            >
              Prev
            </button>
            <p className="text-sm font-medium text-slate-800">{monthLabel}</p>
            <button
              type="button"
              className={buttonClassName}
              aria-label="Next month"
              onClick={() =>
                setMonth((current) => {
                  const next = new Date(Date.UTC(current.year, current.monthIndex + 1, 1));
                  return { year: next.getUTCFullYear(), monthIndex: next.getUTCMonth() };
                })
              }
            >
              Next
            </button>
          </div>

          <div className="mt-3 grid grid-cols-7 gap-1 text-center text-xs text-slate-500">
            {WEEKDAY_LABELS.map((label) => (
              <div key={label} className="py-1">
                {label}
              </div>
            ))}
          </div>

          <div className="grid grid-cols-7 gap-1">
            {days.map((day, index) => {
              if (!day) return <div key={`empty-${index}`} className="h-8" />;
              const isSelected =
                selectedDate?.getUTCFullYear() === day.getUTCFullYear() &&
                selectedDate.getUTCMonth() === day.getUTCMonth() &&
                selectedDate.getUTCDate() === day.getUTCDate();
              return (
                <button
                  key={day.toISOString()}
                  type="button"
                  className={`h-8 rounded-md text-sm transition focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-teal-600 ${
                    isSelected ? 'bg-teal-700 text-white' : 'text-slate-700 hover:bg-slate-100'
                  }`}
                  onClick={() => {
                    onChange(utcDateToVisible(day));
                    closeCalendar(true);
                  }}
                >
                  {day.getUTCDate()}
                </button>
              );
            })}
          </div>
        </div>
      )}
    </div>
  );
}
