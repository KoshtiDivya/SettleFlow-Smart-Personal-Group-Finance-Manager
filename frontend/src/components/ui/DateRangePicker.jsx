import { useState, useRef, useEffect, useCallback, useId } from 'react';
import { createPortal } from 'react-dom';
import { Calendar, ChevronDown, X, Check } from 'lucide-react';
import { cn } from '../../lib/utils';
import DatePicker from './DatePicker';
import {
  toLocalISODate,
  getLocalTodayISO,
  formatCalendarDisplay,
} from '../../lib/dateUtils';

export default function DateRangePicker({
  startDate = '',
  endDate = '',
  onChange,
  onReset,
  className,
  triggerClassName,
}) {
  const dialogId = useId();
  const [isOpen, setIsOpen] = useState(false);
  const [coords, setCoords] = useState({ top: 0, left: 0, width: 336, openUp: false });
  const [tempStart, setTempStart] = useState(startDate);
  const [tempEnd, setTempEnd] = useState(endDate);
  const [activePreset, setActivePreset] = useState(startDate || endDate ? 'custom' : 'all');

  const triggerRef = useRef(null);
  const popoverRef = useRef(null);

  // Sync internal state when external props change
  useEffect(() => {
    setTempStart(startDate);
    setTempEnd(endDate);
    if (!startDate && !endDate) {
      setActivePreset('all');
    }
  }, [startDate, endDate]);

  const updatePosition = useCallback(() => {
    if (!triggerRef.current) return;
    const rect = triggerRef.current.getBoundingClientRect();
    const popoverWidth = Math.min(344, window.innerWidth - 20);
    const popoverHeight = 360;
    const spaceBelow = window.innerHeight - rect.bottom;
    const spaceAbove = rect.top;
    const openUp = spaceBelow < popoverHeight && spaceAbove > spaceBelow;

    setCoords({
      top: openUp ? rect.top - 6 : rect.bottom + 6,
      left: Math.max(10, Math.min(rect.left, window.innerWidth - popoverWidth - 10)),
      width: popoverWidth,
      openUp,
    });
  }, []);

  const handleToggle = () => {
    if (!isOpen) {
      setTempStart(startDate);
      setTempEnd(endDate);
      updatePosition();
    }
    setIsOpen((prev) => !prev);
  };

  useEffect(() => {
    if (!isOpen) return;

    const handleClickOutside = (event) => {
      // Do not close if clicking inside nested DatePicker portals
      if (event.target?.closest?.('[data-datepicker-portal="true"]')) {
        return;
      }
      if (
        triggerRef.current &&
        !triggerRef.current.contains(event.target) &&
        popoverRef.current &&
        !popoverRef.current.contains(event.target)
      ) {
        setIsOpen(false);
      }
    };

    const handleEscape = (event) => {
      if (event.key === 'Escape') {
        // If a nested DatePicker portal is open, let that close first
        if (document.querySelector('[data-datepicker-portal="true"]')) {
          return;
        }
        setIsOpen(false);
        triggerRef.current?.focus();
      }
    };

    const handleScrollOrResize = () => {
      updatePosition();
    };

    document.addEventListener('mousedown', handleClickOutside);
    document.addEventListener('keydown', handleEscape);
    window.addEventListener('resize', handleScrollOrResize);
    window.addEventListener('scroll', handleScrollOrResize, true);

    return () => {
      document.removeEventListener('mousedown', handleClickOutside);
      document.removeEventListener('keydown', handleEscape);
      window.removeEventListener('resize', handleScrollOrResize);
      window.removeEventListener('scroll', handleScrollOrResize, true);
    };
  }, [isOpen, updatePosition]);

  // Preset calculation helpers (strictly local calendar arithmetic)
  const applyPreset = (presetKey) => {
    setActivePreset(presetKey);
    const today = new Date();
    const todayISO = getLocalTodayISO();

    let start = '';
    let end = '';

    if (presetKey === 'all') {
      start = '';
      end = '';
    } else if (presetKey === 'today') {
      start = todayISO;
      end = todayISO;
    } else if (presetKey === 'this_month') {
      const firstDay = new Date(today.getFullYear(), today.getMonth(), 1);
      const lastDay = new Date(today.getFullYear(), today.getMonth() + 1, 0);
      start = toLocalISODate(firstDay);
      end = toLocalISODate(lastDay);
    } else if (presetKey === 'last_month') {
      const firstDay = new Date(today.getFullYear(), today.getMonth() - 1, 1);
      const lastDay = new Date(today.getFullYear(), today.getMonth(), 0);
      start = toLocalISODate(firstDay);
      end = toLocalISODate(lastDay);
    } else if (presetKey === 'last_30') {
      const past = new Date(today.getFullYear(), today.getMonth(), today.getDate() - 29);
      start = toLocalISODate(past);
      end = todayISO;
    } else if (presetKey === 'last_7') {
      const past = new Date(today.getFullYear(), today.getMonth(), today.getDate() - 6);
      start = toLocalISODate(past);
      end = todayISO;
    }

    setTempStart(start);
    setTempEnd(end);
    onChange({ startDate: start, endDate: end });
    setIsOpen(false);
  };

  const handleApplyCustom = () => {
    // Auto-normalize if start > end
    let nextStart = tempStart;
    let nextEnd = tempEnd;
    if (nextStart && nextEnd && nextStart > nextEnd) {
      [nextStart, nextEnd] = [nextEnd, nextStart];
    }
    setActivePreset(nextStart || nextEnd ? 'custom' : 'all');
    onChange({ startDate: nextStart, endDate: nextEnd });
    setIsOpen(false);
  };

  const handleClear = (e) => {
    e?.stopPropagation?.();
    setActivePreset('all');
    setTempStart('');
    setTempEnd('');
    if (onReset) onReset();
    else onChange({ startDate: '', endDate: '' });
  };

  const formatFriendlyShort = (dateStr) =>
    formatCalendarDisplay(dateStr, { includeRelative: false, compact: true });

  let triggerLabel = 'All Dates';
  if (startDate && endDate) {
    triggerLabel =
      startDate === endDate
        ? formatCalendarDisplay(startDate, { includeRelative: true })
        : `${formatFriendlyShort(startDate)} – ${formatFriendlyShort(endDate)}`;
  } else if (startDate) {
    triggerLabel = `From ${formatFriendlyShort(startDate)}`;
  } else if (endDate) {
    triggerLabel = `Until ${formatFriendlyShort(endDate)}`;
  }

  const hasFilter = Boolean(startDate || endDate);

  return (
    <div className={cn('relative inline-flex items-center', className)}>
      {/* Trigger Container */}
      <div className="relative flex items-center w-full">
        <button
          ref={triggerRef}
          type="button"
          onClick={handleToggle}
          aria-haspopup="dialog"
          aria-expanded={isOpen}
          aria-controls={isOpen ? dialogId : undefined}
          className={cn(
            'h-10 px-3.5 w-full flex items-center justify-between gap-2 rounded-xl text-xs font-medium transition-all duration-150 border outline-none select-none cursor-pointer',
            hasFilter
              ? 'bg-[#10B981]/15 border-[#10B981]/40 text-[#10B981] font-semibold shadow-xs pr-8'
              : 'bg-[#0B1120] border-[#1E293B] text-[#94A3B8] hover:text-[#F1F5F9] hover:border-[#334155]',
            isOpen && 'border-[#10B981] ring-2 ring-[#10B981]/20',
            triggerClassName
          )}
        >
          <span className="flex items-center gap-2 min-w-0">
            <Calendar className="h-3.5 w-3.5 shrink-0 text-[#10B981]" aria-hidden="true" />
            <span className="truncate max-w-[180px]">{triggerLabel}</span>
          </span>

          {!hasFilter && (
            <ChevronDown
              className={cn(
                'h-3.5 w-3.5 shrink-0 text-[#64748B] transition-transform duration-200 ml-1',
                isOpen && 'rotate-180 text-[#10B981]'
              )}
              aria-hidden="true"
            />
          )}
        </button>

        {hasFilter && (
          <button
            type="button"
            onClick={handleClear}
            className="absolute right-2 p-1 rounded-full text-[#10B981] hover:bg-[#10B981]/25 transition-colors cursor-pointer"
            title="Clear date filter"
            aria-label="Clear date filter"
          >
            <X className="h-3 w-3" aria-hidden="true" />
          </button>
        )}
      </div>

      {/* Floating Popover via Portal */}
      {isOpen &&
        createPortal(
          <div
            id={dialogId}
            ref={popoverRef}
            role="dialog"
            aria-modal="false"
            aria-label="Filter by date range"
            style={{
              position: 'fixed',
              left: `${coords.left}px`,
              top: coords.openUp ? 'auto' : `${coords.top}px`,
              bottom: coords.openUp ? `${window.innerHeight - coords.top}px` : 'auto',
              width: `${coords.width}px`,
              zIndex: 99999,
            }}
            className="bg-[#0F172A] border border-[#1E293B] rounded-2xl shadow-2xl shadow-black p-4 space-y-4 backdrop-blur-xl animate-in fade-in zoom-in-95 duration-150"
          >
            {/* Header */}
            <div className="flex items-center justify-between pb-2 border-b border-[#1E293B]">
              <span className="text-xs font-bold text-[#F1F5F9] flex items-center gap-1.5">
                <Calendar className="h-3.5 w-3.5 text-[#10B981]" aria-hidden="true" /> Filter By Date Range
              </span>
              <button
                type="button"
                onClick={() => setIsOpen(false)}
                aria-label="Close date range filter"
                className="p-1 rounded-lg text-[#94A3B8] hover:text-[#F1F5F9] hover:bg-[#151F32] cursor-pointer"
              >
                <X className="h-3.5 w-3.5" aria-hidden="true" />
              </button>
            </div>

            {/* Quick Presets Grid */}
            <div>
              <span className="text-[10px] uppercase font-bold text-[#64748B] tracking-wider mb-2 block">
                Quick Presets
              </span>
              <div className="grid grid-cols-2 gap-1.5">
                {[
                  { id: 'all', label: 'All Time' },
                  { id: 'today', label: 'Today' },
                  { id: 'last_7', label: 'Last 7 Days' },
                  { id: 'last_30', label: 'Last 30 Days' },
                  { id: 'this_month', label: 'This Month' },
                  { id: 'last_month', label: 'Last Month' },
                ].map((preset) => {
                  const isActive = activePreset === preset.id;
                  return (
                    <button
                      key={preset.id}
                      type="button"
                      onClick={() => applyPreset(preset.id)}
                      className={cn(
                        'py-1.5 px-2.5 rounded-lg text-xs font-medium border text-left transition-colors flex items-center justify-between cursor-pointer',
                        isActive
                          ? 'bg-[#10B981]/15 border-[#10B981]/40 text-[#10B981]'
                          : 'bg-[#151F32] border-[#1E293B] text-[#94A3B8] hover:text-[#F1F5F9] hover:border-[#334155]'
                      )}
                    >
                      <span>{preset.label}</span>
                      {isActive && (
                        <Check className="h-3 w-3 text-[#10B981]" aria-hidden="true" />
                      )}
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Custom Range Pickers (powered by common DatePicker) */}
            <div className="space-y-2.5 pt-2 border-t border-[#1E293B]">
              <span className="text-[10px] uppercase font-bold text-[#64748B] tracking-wider block">
                Custom Range
              </span>

              <div className="grid grid-cols-2 gap-2">
                <div>
                  <span className="text-[10px] text-[#94A3B8] mb-1 block">From</span>
                  <DatePicker
                    size="sm"
                    compactDisplay
                    placeholder="Start date"
                    value={tempStart}
                    max={tempEnd || undefined}
                    onChange={(e) => {
                      setTempStart(e.target.value);
                      setActivePreset('custom');
                    }}
                    onClear={() => {
                      setTempStart('');
                      setActivePreset('custom');
                    }}
                    triggerClassName="bg-[#0B1120]"
                  />
                </div>

                <div>
                  <span className="text-[10px] text-[#94A3B8] mb-1 block">To</span>
                  <DatePicker
                    size="sm"
                    compactDisplay
                    placeholder="End date"
                    value={tempEnd}
                    min={tempStart || undefined}
                    onChange={(e) => {
                      setTempEnd(e.target.value);
                      setActivePreset('custom');
                    }}
                    onClear={() => {
                      setTempEnd('');
                      setActivePreset('custom');
                    }}
                    triggerClassName="bg-[#0B1120]"
                  />
                </div>
              </div>
            </div>

            {/* Footer Actions */}
            <div className="flex items-center justify-between pt-2 border-t border-[#1E293B]">
              <button
                type="button"
                onClick={handleClear}
                className="text-xs text-[#FB7185] hover:underline cursor-pointer"
              >
                Reset Filter
              </button>

              <button
                type="button"
                onClick={handleApplyCustom}
                className="px-3.5 py-1.5 rounded-lg bg-[#10B981] hover:bg-[#059669] text-slate-950 text-xs font-bold transition-colors cursor-pointer"
              >
                Apply Range
              </button>
            </div>
          </div>,
          document.body
        )}
    </div>
  );
}
