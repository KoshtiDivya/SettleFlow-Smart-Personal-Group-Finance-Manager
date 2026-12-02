import { useState, useRef, useEffect, useCallback, useId } from 'react';
import { createPortal } from 'react-dom';
import {
  Calendar as CalendarIcon,
  ChevronLeft,
  ChevronRight,
  ChevronDown,
  X,
} from 'lucide-react';
import { cn } from '../../lib/utils';
import {
  parseISODate,
  getLocalTodayISO,
  getLocalYesterdayISO,
  formatCalendarDisplay,
  addDaysToISO,
  isDateWithinBounds,
  buildMonthGrid,
} from '../../lib/dateUtils';

const WEEKDAYS = ['Su', 'Mo', 'Tu', 'We', 'Th', 'Fr', 'Sa'];
const MONTHS_SHORT = [
  'Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun',
  'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec',
];
const MONTHS_FULL = [
  'January', 'February', 'March', 'April', 'May', 'June',
  'July', 'August', 'September', 'October', 'November', 'December',
];

export default function DatePicker({
  label,
  name,
  value = '',
  onChange,
  onClear,
  placeholder = 'Select date...',
  error,
  min,
  max,
  required = false,
  disabled = false,
  size = 'default', // 'sm' | 'default'
  compactDisplay = false,
  className,
  triggerClassName,
}) {
  const triggerId = useId();
  const dialogId = useId();

  const [isOpen, setIsOpen] = useState(false);
  const [viewMode, setViewMode] = useState('days'); // 'days' | 'months' | 'years'
  const [coords, setCoords] = useState({ top: 0, left: 0, width: 304, openUp: false });

  const todayISO = getLocalTodayISO();
  const yesterdayISO = getLocalYesterdayISO();
  const parsedValue = parseISODate(value);
  const normalizedValue = parsedValue?.iso || '';

  const initialParsed = parsedValue || parseISODate(todayISO);
  const [viewYear, setViewYear] = useState(initialParsed.year);
  const [viewMonth, setViewMonth] = useState(initialParsed.month);
  const [focusedISO, setFocusedISO] = useState(normalizedValue || todayISO);

  const triggerRef = useRef(null);
  const popoverRef = useRef(null);
  const dayButtonRefs = useRef({});

  const isSmall = size === 'sm';

  // Sync viewed month/year whenever value changes externally
  useEffect(() => {
    const p = parseISODate(value);
    if (p) {
      setViewYear(p.year);
      setViewMonth(p.month);
      setFocusedISO(p.iso);
    }
  }, [value]);

  const emitChange = useCallback(
    (nextISO) => {
      if (!onChange) return;
      onChange({
        target: { value: nextISO, name },
        currentTarget: { value: nextISO, name },
        value: nextISO,
      });
    },
    [onChange, name]
  );

  const updatePosition = useCallback(() => {
    if (!triggerRef.current) return;
    const rect = triggerRef.current.getBoundingClientRect();
    const popoverWidth = Math.min(308, window.innerWidth - 20);
    const estimatedHeight = 352;
    const spaceBelow = window.innerHeight - rect.bottom;
    const spaceAbove = rect.top;
    const openUp = spaceBelow < estimatedHeight && spaceAbove > spaceBelow;

    const clampedLeft = Math.max(
      10,
      Math.min(rect.left, window.innerWidth - popoverWidth - 10)
    );

    setCoords({
      top: openUp ? rect.top - 6 : rect.bottom + 6,
      left: clampedLeft,
      width: popoverWidth,
      openUp,
    });
  }, []);

  const openPicker = () => {
    if (disabled) return;
    const p = parseISODate(value) || parseISODate(todayISO);
    setViewYear(p.year);
    setViewMonth(p.month);
    setFocusedISO(p.iso);
    setViewMode('days');
    updatePosition();
    setIsOpen(true);
  };

  const closePicker = useCallback((restoreFocus = false) => {
    setIsOpen(false);
    setViewMode('days');
    if (restoreFocus) {
      requestAnimationFrame(() => triggerRef.current?.focus());
    }
  }, []);

  const handleToggle = () => {
    if (disabled) return;
    if (isOpen) {
      closePicker(false);
    } else {
      openPicker();
    }
  };

  // Focus active day button when opening or changing focusedISO via keyboard
  useEffect(() => {
    if (!isOpen || viewMode !== 'days') return;
    const targetBtn = dayButtonRefs.current[focusedISO];
    if (targetBtn && popoverRef.current?.contains(document.activeElement)) {
      targetBtn.focus();
    }
  }, [focusedISO, isOpen, viewMode]);

  // Move focus into calendar grid on initial open
  useEffect(() => {
    if (!isOpen) return;
    const timer = requestAnimationFrame(() => {
      const targetBtn =
        dayButtonRefs.current[normalizedValue || todayISO] ||
        popoverRef.current?.querySelector('button[data-day-cell="true"]:not(:disabled)');
      targetBtn?.focus();
    });
    return () => cancelAnimationFrame(timer);
  }, [isOpen]); // eslint-disable-line react-hooks/exhaustive-deps

  // Outside click, scroll/resize repositioning, and Escape handling
  useEffect(() => {
    if (!isOpen) return;

    const handlePointerDown = (event) => {
      if (
        triggerRef.current?.contains(event.target) ||
        popoverRef.current?.contains(event.target)
      ) {
        return;
      }
      closePicker(false);
    };

    const handleScrollOrResize = () => {
      updatePosition();
    };

    const handleEscape = (event) => {
      if (event.key === 'Escape') {
        event.stopPropagation();
        closePicker(true);
      }
    };

    document.addEventListener('mousedown', handlePointerDown);
    document.addEventListener('keydown', handleEscape, true);
    window.addEventListener('resize', handleScrollOrResize);
    window.addEventListener('scroll', handleScrollOrResize, true);

    return () => {
      document.removeEventListener('mousedown', handlePointerDown);
      document.removeEventListener('keydown', handleEscape, true);
      window.removeEventListener('resize', handleScrollOrResize);
      window.removeEventListener('scroll', handleScrollOrResize, true);
    };
  }, [isOpen, updatePosition, closePicker]);

  const handleSelectDate = (isoStr) => {
    if (!isDateWithinBounds(isoStr, min, max)) return;
    emitChange(isoStr);
    closePicker(true);
  };

  const handleClear = (e) => {
    e?.stopPropagation?.();
    if (disabled) return;
    if (onClear) {
      onClear();
    } else {
      emitChange('');
    }
    if (isOpen) {
      closePicker(true);
    }
  };

  const stepMonth = (delta) => {
    const nextDate = new Date(viewYear, viewMonth - 1 + delta, 1);
    setViewYear(nextDate.getFullYear());
    setViewMonth(nextDate.getMonth() + 1);
  };

  const handleDayKeyDown = (e, cellISO) => {
    let delta = 0;
    if (e.key === 'ArrowLeft') delta = -1;
    else if (e.key === 'ArrowRight') delta = 1;
    else if (e.key === 'ArrowUp') delta = -7;
    else if (e.key === 'ArrowDown') delta = 7;
    else if (e.key === 'PageUp') {
      e.preventDefault();
      stepMonth(-1);
      return;
    } else if (e.key === 'PageDown') {
      e.preventDefault();
      stepMonth(1);
      return;
    } else {
      return;
    }

    e.preventDefault();
    const nextISO = addDaysToISO(cellISO, delta);
    const nextParsed = parseISODate(nextISO);
    if (!nextParsed) return;

    if (nextParsed.year !== viewYear || nextParsed.month !== viewMonth) {
      setViewYear(nextParsed.year);
      setViewMonth(nextParsed.month);
    }
    setFocusedISO(nextISO);
  };

  const daysGrid = buildMonthGrid(viewYear, viewMonth);
  const yearStart = Math.floor(viewYear / 12) * 12;
  const yearsList = Array.from({ length: 12 }, (_, idx) => yearStart + idx);

  const canClear = Boolean(normalizedValue && !disabled && (onClear || !required));
  const isTodayAllowed = isDateWithinBounds(todayISO, min, max);
  const isYesterdayAllowed = isDateWithinBounds(yesterdayISO, min, max);

  const displayLabel = normalizedValue
    ? formatCalendarDisplay(normalizedValue, {
        includeRelative: !compactDisplay,
        compact: false,
      })
    : '';

  return (
    <div className={cn('w-full', className)}>
      {label && (
        <label
          htmlFor={triggerId}
          className="block text-xs font-semibold text-[#94A3B8] uppercase tracking-wider mb-1.5"
        >
          {label}
          {required && <span className="text-[#FB7185] ml-1">*</span>}
        </label>
      )}

      {/* Trigger Container */}
      <div className="relative flex items-center">
        <button
          id={triggerId}
          ref={triggerRef}
          type="button"
          disabled={disabled}
          onClick={handleToggle}
          aria-haspopup="dialog"
          aria-expanded={isOpen}
          aria-controls={isOpen ? dialogId : undefined}
          className={cn(
            'w-full flex items-center justify-between gap-2 bg-[#0F172A] border border-[#1E293B] rounded-xl text-left transition-all duration-200 outline-none select-none cursor-pointer',
            'hover:border-[#334155] focus-visible:border-[#10B981] focus-visible:ring-2 focus-visible:ring-[#10B981]/20',
            isSmall ? 'h-9 px-2.5 text-xs' : 'h-11 px-3.5 text-sm',
            isOpen && 'border-[#10B981] ring-2 ring-[#10B981]/20',
            disabled && 'opacity-50 cursor-not-allowed',
            error && 'border-[#FB7185] focus-visible:border-[#FB7185] focus-visible:ring-[#FB7185]/20',
            canClear && (isSmall ? 'pr-8' : 'pr-9'),
            triggerClassName
          )}
        >
          <span className="flex items-center gap-2 min-w-0 flex-1">
            <CalendarIcon
              className={cn(
                'shrink-0 text-[#10B981]',
                isSmall ? 'h-3.5 w-3.5' : 'h-4 w-4'
              )}
              aria-hidden="true"
            />
            {displayLabel ? (
              <span className="truncate font-medium text-[#F1F5F9] tabular-nums">
                {displayLabel}
              </span>
            ) : (
              <span className="truncate text-[#64748B]">{placeholder}</span>
            )}
          </span>

          {!canClear && (
            <ChevronDown
              className={cn(
                'shrink-0 text-[#64748B] transition-transform duration-200',
                isSmall ? 'h-3.5 w-3.5' : 'h-4 w-4',
                isOpen && 'rotate-180 text-[#10B981]'
              )}
              aria-hidden="true"
            />
          )}
        </button>

        {canClear && (
          <button
            type="button"
            onClick={handleClear}
            className={cn(
              'absolute right-2 p-1 rounded-lg text-[#94A3B8] hover:text-[#FB7185] hover:bg-[#1E293B]/70 transition-colors cursor-pointer',
              isSmall ? 'right-1.5' : 'right-2'
            )}
            aria-label="Clear selected date"
            title="Clear date"
          >
            <X className="h-3.5 w-3.5" aria-hidden="true" />
          </button>
        )}
      </div>

      {error && (
        <p className="mt-1.5 text-xs text-[#FB7185] flex items-center gap-1">
          <span>•</span> {error}
        </p>
      )}

      {/* Calendar Popover Portal */}
      {isOpen &&
        createPortal(
          <div
            id={dialogId}
            ref={popoverRef}
            role="dialog"
            aria-modal="false"
            aria-label="Choose date"
            data-datepicker-portal="true"
            style={{
              position: 'fixed',
              left: `${coords.left}px`,
              top: coords.openUp ? 'auto' : `${coords.top}px`,
              bottom: coords.openUp ? `${window.innerHeight - coords.top}px` : 'auto',
              width: `${coords.width}px`,
              zIndex: 100000,
            }}
            className="bg-[#0F172A] border border-[#1E293B] rounded-2xl shadow-2xl shadow-black/90 p-3.5 space-y-3 animate-in fade-in zoom-in-95 duration-150 select-none"
          >
            {/* Header Navigation */}
            <div className="flex items-center justify-between gap-1">
              <button
                type="button"
                onClick={() => {
                  if (viewMode === 'years') setViewYear((y) => y - 12);
                  else if (viewMode === 'months') setViewYear((y) => y - 1);
                  else stepMonth(-1);
                }}
                className="h-8 w-8 flex items-center justify-center rounded-lg text-[#94A3B8] hover:text-[#F1F5F9] hover:bg-[#1E293B] transition-colors cursor-pointer"
                aria-label={
                  viewMode === 'years'
                    ? 'Previous 12 years'
                    : viewMode === 'months'
                    ? 'Previous year'
                    : 'Previous month'
                }
              >
                <ChevronLeft className="h-4 w-4" aria-hidden="true" />
              </button>

              <div className="flex items-center gap-1">
                <button
                  type="button"
                  onClick={() => setViewMode((m) => (m === 'months' ? 'days' : 'months'))}
                  className={cn(
                    'px-2.5 py-1 rounded-lg text-xs font-bold transition-colors cursor-pointer',
                    viewMode === 'months'
                      ? 'bg-[#10B981]/20 text-[#10B981]'
                      : 'text-[#F1F5F9] hover:bg-[#1E293B]'
                  )}
                  aria-label="Select month"
                >
                  {MONTHS_FULL[viewMonth - 1]}
                </button>

                <button
                  type="button"
                  onClick={() => setViewMode((m) => (m === 'years' ? 'days' : 'years'))}
                  className={cn(
                    'px-2 py-1 rounded-lg text-xs font-bold tabular-nums transition-colors cursor-pointer',
                    viewMode === 'years'
                      ? 'bg-[#10B981]/20 text-[#10B981]'
                      : 'text-[#94A3B8] hover:text-[#F1F5F9] hover:bg-[#1E293B]'
                  )}
                  aria-label="Select year"
                >
                  {viewYear}
                </button>
              </div>

              <button
                type="button"
                onClick={() => {
                  if (viewMode === 'years') setViewYear((y) => y + 12);
                  else if (viewMode === 'months') setViewYear((y) => y + 1);
                  else stepMonth(1);
                }}
                className="h-8 w-8 flex items-center justify-center rounded-lg text-[#94A3B8] hover:text-[#F1F5F9] hover:bg-[#1E293B] transition-colors cursor-pointer"
                aria-label={
                  viewMode === 'years'
                    ? 'Next 12 years'
                    : viewMode === 'months'
                    ? 'Next year'
                    : 'Next month'
                }
              >
                <ChevronRight className="h-4 w-4" aria-hidden="true" />
              </button>
            </div>

            {/* Body View: Days / Months / Years */}
            {viewMode === 'months' && (
              <div className="grid grid-cols-3 gap-1.5 py-1">
                {MONTHS_SHORT.map((mName, idx) => {
                  const mNum = idx + 1;
                  const isActiveMonth = mNum === viewMonth;
                  return (
                    <button
                      key={mName}
                      type="button"
                      onClick={() => {
                        setViewMonth(mNum);
                        setViewMode('days');
                      }}
                      className={cn(
                        'h-10 rounded-xl text-xs font-semibold transition-colors cursor-pointer',
                        isActiveMonth
                          ? 'bg-[#10B981] text-[#0B1120] font-bold shadow-sm shadow-[#10B981]/30'
                          : 'bg-[#151F32] text-[#F1F5F9] hover:bg-[#1E293B] hover:text-[#10B981]'
                      )}
                    >
                      {mName}
                    </button>
                  );
                })}
              </div>
            )}

            {viewMode === 'years' && (
              <div className="grid grid-cols-3 gap-1.5 py-1">
                {yearsList.map((yr) => {
                  const isActiveYear = yr === viewYear;
                  return (
                    <button
                      key={yr}
                      type="button"
                      onClick={() => {
                        setViewYear(yr);
                        setViewMode('days');
                      }}
                      className={cn(
                        'h-10 rounded-xl text-xs font-semibold tabular-nums transition-colors cursor-pointer',
                        isActiveYear
                          ? 'bg-[#10B981] text-[#0B1120] font-bold shadow-sm shadow-[#10B981]/30'
                          : 'bg-[#151F32] text-[#F1F5F9] hover:bg-[#1E293B] hover:text-[#10B981]'
                      )}
                    >
                      {yr}
                    </button>
                  );
                })}
              </div>
            )}

            {viewMode === 'days' && (
              <div role="grid" aria-label={`${MONTHS_FULL[viewMonth - 1]} ${viewYear}`}>
                {/* Weekday Header */}
                <div className="grid grid-cols-7 mb-1" role="row">
                  {WEEKDAYS.map((dayName) => (
                    <div
                      key={dayName}
                      role="columnheader"
                      className="h-7 flex items-center justify-center text-[10px] font-bold uppercase tracking-wider text-[#64748B]"
                    >
                      {dayName}
                    </div>
                  ))}
                </div>

                {/* 42-Day Grid */}
                <div className="grid grid-cols-7 gap-0.5">
                  {daysGrid.map((cell) => {
                    const isSelected = cell.iso === normalizedValue;
                    const isToday = cell.iso === todayISO;
                    const isAllowed = isDateWithinBounds(cell.iso, min, max);
                    const isTabTarget = cell.iso === focusedISO;

                    return (
                      <button
                        key={cell.iso}
                        ref={(el) => {
                          if (el) dayButtonRefs.current[cell.iso] = el;
                          else delete dayButtonRefs.current[cell.iso];
                        }}
                        type="button"
                        data-day-cell="true"
                        disabled={!isAllowed}
                        tabIndex={isTabTarget ? 0 : -1}
                        aria-selected={isSelected}
                        aria-current={isToday ? 'date' : undefined}
                        aria-label={`${cell.day} ${MONTHS_FULL[cell.month - 1]} ${cell.year}`}
                        onClick={() => handleSelectDate(cell.iso)}
                        onKeyDown={(e) => handleDayKeyDown(e, cell.iso)}
                        className={cn(
                          'relative h-9 w-full rounded-lg text-xs tabular-nums flex items-center justify-center transition-all outline-none',
                          'focus-visible:ring-2 focus-visible:ring-[#2DD4BF]',
                          isAllowed ? 'cursor-pointer' : 'opacity-25 cursor-not-allowed',
                          isSelected
                            ? 'bg-[#10B981] text-[#0B1120] font-bold shadow-md shadow-[#10B981]/30'
                            : isToday
                            ? 'bg-[#2DD4BF]/10 text-[#2DD4BF] font-bold ring-1 ring-[#2DD4BF]/50 hover:bg-[#2DD4BF]/20'
                            : cell.isCurrentMonth
                            ? 'text-[#F1F5F9] font-medium hover:bg-[#1E293B] hover:text-[#10B981]'
                            : 'text-[#475569] hover:bg-[#151F32] hover:text-[#94A3B8]'
                        )}
                      >
                        <span>{cell.day}</span>
                        {isToday && !isSelected && (
                          <span
                            className="absolute bottom-1 w-1 h-1 rounded-full bg-[#2DD4BF]"
                            aria-hidden="true"
                          />
                        )}
                      </button>
                    );
                  })}
                </div>
              </div>
            )}

            {/* Quick Shortcuts Footer */}
            <div className="flex items-center justify-between gap-2 pt-2.5 border-t border-[#1E293B]">
              <div className="flex items-center gap-1.5">
                <button
                  type="button"
                  disabled={!isTodayAllowed}
                  onClick={() => handleSelectDate(todayISO)}
                  className={cn(
                    'px-2.5 py-1 rounded-lg text-[11px] font-semibold border transition-colors',
                    normalizedValue === todayISO
                      ? 'bg-[#10B981]/20 border-[#10B981]/50 text-[#10B981]'
                      : 'bg-[#151F32] border-[#1E293B] text-[#94A3B8] hover:text-[#F1F5F9] hover:border-[#334155]',
                    isTodayAllowed ? 'cursor-pointer' : 'opacity-35 cursor-not-allowed'
                  )}
                >
                  Today
                </button>

                <button
                  type="button"
                  disabled={!isYesterdayAllowed}
                  onClick={() => handleSelectDate(yesterdayISO)}
                  className={cn(
                    'px-2.5 py-1 rounded-lg text-[11px] font-semibold border transition-colors',
                    normalizedValue === yesterdayISO
                      ? 'bg-[#10B981]/20 border-[#10B981]/50 text-[#10B981]'
                      : 'bg-[#151F32] border-[#1E293B] text-[#94A3B8] hover:text-[#F1F5F9] hover:border-[#334155]',
                    isYesterdayAllowed ? 'cursor-pointer' : 'opacity-35 cursor-not-allowed'
                  )}
                >
                  Yesterday
                </button>
              </div>

              {(!required || onClear) && normalizedValue && (
                <button
                  type="button"
                  onClick={handleClear}
                  className="px-2 py-1 rounded-lg text-[11px] font-semibold text-[#FB7185] hover:bg-[#FB7185]/10 transition-colors cursor-pointer"
                >
                  Clear
                </button>
              )}
            </div>
          </div>,
          document.body
        )}
    </div>
  );
}
