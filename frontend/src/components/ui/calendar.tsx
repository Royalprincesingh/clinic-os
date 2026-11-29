import * as React from 'react';
import dayjs, { type Dayjs } from 'dayjs';
import { Calendar as CalendarIcon, ChevronLeft, ChevronRight } from 'lucide-react';
import { cn } from '@/lib/cn';
import { Popover, PopoverContent, PopoverTrigger } from './popover';

export interface CalendarProps {
  selected?: Date | string | null;
  onSelect?: (date: Date) => void;
  minDate?: Date | string;
  maxDate?: Date | string;
  className?: string;
}

const WEEKDAYS = ['Su', 'Mo', 'Tu', 'We', 'Th', 'Fr', 'Sa'] as const;

export function Calendar({
  selected,
  onSelect,
  minDate,
  maxDate,
  className
}: CalendarProps) {
  const selectedDay = selected ? dayjs(selected) : null;
  const [viewMonth, setViewMonth] = React.useState<Dayjs>(
    selectedDay?.isValid() ? selectedDay.startOf('month') : dayjs().startOf('month')
  );

  const startOfMonth = viewMonth.startOf('month');
  const daysInMonth = viewMonth.daysInMonth();
  const leadingEmpty = startOfMonth.day();

  const cells: Array<Dayjs | null> = [
    ...Array.from({ length: leadingEmpty }, () => null),
    ...Array.from({ length: daysInMonth }, (_, i) => startOfMonth.add(i, 'day'))
  ];

  const isDisabled = (day: Dayjs): boolean => {
    if (minDate && day.isBefore(dayjs(minDate), 'day')) return true;
    if (maxDate && day.isAfter(dayjs(maxDate), 'day')) return true;
    return false;
  };

  return (
    <div className={cn('w-[280px] select-none p-1', className)}>
      <div className="mb-3 flex items-center justify-between">
        <button
          type="button"
          onClick={() => setViewMonth((m) => m.subtract(1, 'month'))}
          aria-label="Previous month"
          className="flex h-7 w-7 items-center justify-center rounded-[8px] text-ink-muted hover:bg-accent hover:text-primary"
        >
          <ChevronLeft className="h-4 w-4" />
        </button>
        <span className="font-heading text-xs font-bold text-oxford-800">
          {viewMonth.format('MMMM YYYY')}
        </span>
        <button
          type="button"
          onClick={() => setViewMonth((m) => m.add(1, 'month'))}
          aria-label="Next month"
          className="flex h-7 w-7 items-center justify-center rounded-[8px] text-ink-muted hover:bg-accent hover:text-primary"
        >
          <ChevronRight className="h-4 w-4" />
        </button>
      </div>

      <div className="mb-1 grid grid-cols-7 text-center">
        {WEEKDAYS.map((day) => (
          <span key={day} className="py-1 text-[10px] font-semibold uppercase text-ink-subtle">
            {day}
          </span>
        ))}
      </div>

      <div className="grid grid-cols-7 gap-1">
        {cells.map((day, idx) => {
          if (!day) {
            return <span key={`empty-${idx}`} className="h-8" />;
          }

          const isSelected = Boolean(selectedDay?.isValid() && day.isSame(selectedDay, 'day'));
          const isToday = day.isSame(dayjs(), 'day');
          const disabled = isDisabled(day);

          return (
            <button
              key={day.format('YYYY-MM-DD')}
              type="button"
              disabled={disabled}
              onClick={() => onSelect?.(day.toDate())}
              className={cn(
                'flex h-8 w-full items-center justify-center rounded-[8px] text-xs font-medium transition-colors',
                isSelected
                  ? 'bg-primary font-semibold text-white shadow-sm'
                  : isToday
                    ? 'bg-accent font-semibold text-primary'
                    : 'text-oxford-800 hover:bg-ice-100',
                disabled ? 'cursor-not-allowed opacity-35 hover:bg-transparent' : ''
              )}
            >
              {day.date()}
            </button>
          );
        })}
      </div>
    </div>
  );
}

export interface DatePickerProps {
  value?: string;
  onChange?: (isoDate: string) => void;
  placeholder?: string;
  label?: string;
  error?: string;
  minDate?: Date | string;
  maxDate?: Date | string;
  className?: string;
}

export function DatePicker({
  value,
  onChange,
  placeholder = 'Select date',
  label,
  error,
  minDate,
  maxDate,
  className
}: DatePickerProps) {
  const [open, setOpen] = React.useState(false);
  const parsed = value ? dayjs(value) : null;

  return (
    <div className={cn('w-full space-y-1.5', className)}>
      {label ? <span className="block text-xs font-semibold text-oxford-800">{label}</span> : null}
      <Popover open={open} onOpenChange={setOpen}>
        <PopoverTrigger asChild>
          <button
            type="button"
            className={cn(
              'flex h-10 w-full items-center justify-between rounded-[10px] border bg-white px-3.5 text-[13px] transition-all',
              error ? 'border-danger' : 'border-border hover:border-oxford-200',
              parsed?.isValid() ? 'text-oxford-800' : 'text-ink-subtle'
            )}
          >
            <span>{parsed?.isValid() ? parsed.format('DD MMM YYYY') : placeholder}</span>
            <CalendarIcon className="h-4 w-4 text-ink-muted" />
          </button>
        </PopoverTrigger>
        <PopoverContent align="left">
          <Calendar
            selected={value}
            minDate={minDate}
            maxDate={maxDate}
            onSelect={(date) => {
              onChange?.(dayjs(date).format('YYYY-MM-DD'));
              setOpen(false);
            }}
          />
        </PopoverContent>
      </Popover>
      {error ? <p className="text-xs font-medium text-danger">{error}</p> : null}
    </div>
  );
}
