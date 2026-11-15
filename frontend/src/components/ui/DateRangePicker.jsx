import { useState, useRef, useEffect, useCallback } from 'react';
import { createPortal } from 'react-dom';
import { Calendar, ChevronDown, X, Check } from 'lucide-react';
import { cn } from '../../lib/utils';

export default function DateRangePicker({
  startDate = '',
  endDate = '',
  onChange,
  onReset,
  className,
}) {
  const [isOpen, setIsOpen] = useState(false);
  const [coords, setCoords] = useState({ top: 0, left: 0, width: 0, openUp: false });
  const [tempStart, setTempStart] = useState(startDate);
  const [tempEnd, setTempEnd] = useState(endDate);
  const [activePreset, setActivePreset] = useState('all');

  const triggerRef = useRef(null);
  const popoverRef = useRef(null);

  // Sync internal state when external props change
  useEffect(() => {
    setTempStart(startDate);
    setTempEnd(endDate);
  }, [startDate, endDate]);

  const updatePosition = useCallback(() => {
    if (!triggerRef.current) return;
    const rect = triggerRef.current.getBoundingClientRect();
    const popoverHeight = 320;
    const spaceBelow = window.innerHeight - rect.bottom;
    const spaceAbove = rect.top;
    const openUp = spaceBelow < popoverHeight && spaceAbove > spaceBelow;

    setCoords({
      top: openUp ? rect.top - 6 : rect.bottom + 6,
      left: Math.max(10, Math.min(rect.left, window.innerWidth - 330)),
      width: rect.width,
      openUp,
    });
  }, []);

  const handleToggle = () => {
    if (!isOpen) {
      updatePosition();
    }
    setIsOpen((prev) => !prev);
  };

  useEffect(() => {
    if (!isOpen) return;

    const handleClickOutside = (event) => {
      if (
        triggerRef.current &&
        !triggerRef.current.contains(event.target) &&
        popoverRef.current &&
        !popoverRef.current.contains(event.target)
      ) {
        setIsOpen(false);
      }
    };

    const handleScrollOrResize = () => {
      updatePosition();
    };

    document.addEventListener('mousedown', handleClickOutside);
    window.addEventListener('resize', handleScrollOrResize);
    window.addEventListener('scroll', handleScrollOrResize, true);

    return () => {
      document.removeEventListener('mousedown', handleClickOutside);
      window.removeEventListener('resize', handleScrollOrResize);
      window.removeEventListener('scroll', handleScrollOrResize, true);
    };
  }, [isOpen, updatePosition]);

  // Preset calculation helpers
  const applyPreset = (presetKey) => {
    setActivePreset(presetKey);
    const today = new Date();
    const pad = (n) => String(n).padStart(2, '0');
    const fmt = (d) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;

    let start = '';
    let end = '';

    if (presetKey === 'all') {
      start = '';
      end = '';
    } else if (presetKey === 'this_month') {
      const firstDay = new Date(today.getFullYear(), today.getMonth(), 1);
      const lastDay = new Date(today.getFullYear(), today.getMonth() + 1, 0);
      start = fmt(firstDay);
      end = fmt(lastDay);
    } else if (presetKey === 'last_month') {
      const firstDay = new Date(today.getFullYear(), today.getMonth() - 1, 1);
      const lastDay = new Date(today.getFullYear(), today.getMonth(), 0);
      start = fmt(firstDay);
      end = fmt(lastDay);
    } else if (presetKey === 'last_30') {
      const past = new Date();
      past.setDate(today.getDate() - 30);
      start = fmt(past);
      end = fmt(today);
    } else if (presetKey === 'last_7') {
      const past = new Date();
      past.setDate(today.getDate() - 7);
      start = fmt(past);
      end = fmt(today);
    }

    setTempStart(start);
    setTempEnd(end);
    onChange({ startDate: start, endDate: end });
    setIsOpen(false);
  };

  const handleApplyCustom = () => {
    setActivePreset('custom');
    onChange({ startDate: tempStart, endDate: tempEnd });
    setIsOpen(false);
  };

  const handleClear = (e) => {
    e.stopPropagation();
    setActivePreset('all');
    setTempStart('');
    setTempEnd('');
    if (onReset) onReset();
    else onChange({ startDate: '', endDate: '' });
  };

  // User-friendly label for the trigger button
  const formatFriendlyDate = (dateStr) => {
    if (!dateStr) return '';
    try {
      const parts = dateStr.split('-');
      if (parts.length === 3) {
        const d = new Date(parts[0], parts[1] - 1, parts[2]);
        return d.toLocaleDateString('en-IN', { day: 'numeric', month: 'short' });
      }
    } catch {
      // fallback
    }
    return dateStr;
  };

  let triggerLabel = 'All Dates';
  if (startDate && endDate) {
    triggerLabel = `${formatFriendlyDate(startDate)} – ${formatFriendlyDate(endDate)}`;
  } else if (startDate) {
    triggerLabel = `From ${formatFriendlyDate(startDate)}`;
  } else if (endDate) {
    triggerLabel = `Until ${formatFriendlyDate(endDate)}`;
  }

  const hasFilter = Boolean(startDate || endDate);

  return (
    <div className={cn('relative', className)}>
      {/* Trigger Button */}
      <button
        ref={triggerRef}
        type="button"
        onClick={handleToggle}
        className={cn(
          'h-10 px-3.5 flex items-center gap-2 rounded-xl text-xs font-medium transition-all duration-150 border outline-none select-none cursor-pointer',
          hasFilter
            ? 'bg-[#10B981]/15 border-[#10B981]/40 text-[#10B981] font-semibold shadow-xs'
            : 'bg-[#0B1120] border-[#1E293B] text-[#94A3B8] hover:text-[#F1F5F9] hover:border-[#334155]',
          isOpen && 'border-[#10B981] ring-2 ring-[#10B981]/20'
        )}
      >
        <Calendar className="h-3.5 w-3.5 shrink-0 text-[#10B981]" />
        <span className="truncate max-w-[170px]">{triggerLabel}</span>

        {hasFilter ? (
          <span
            onClick={handleClear}
            className="p-0.5 rounded-full hover:bg-[#10B981]/25 transition-colors ml-1"
            title="Clear date filter"
          >
            <X className="h-3 w-3" />
          </span>
        ) : (
          <ChevronDown
            className={cn(
              'h-3.5 w-3.5 shrink-0 text-[#64748B] transition-transform duration-200 ml-1',
              isOpen && 'rotate-180 text-[#10B981]'
            )}
          />
        )}
      </button>

      {/* Floating Popover via Portal */}
      {isOpen &&
        createPortal(
          <div
            ref={popoverRef}
            style={{
              position: 'fixed',
              left: `${coords.left}px`,
              top: coords.openUp ? 'auto' : `${coords.top}px`,
              bottom: coords.openUp ? `${window.innerHeight - coords.top}px` : 'auto',
              width: '320px',
              zIndex: 99999,
            }}
            className="bg-[#0F172A] border border-[#1E293B] rounded-2xl shadow-2xl shadow-black p-4 space-y-4 backdrop-blur-xl animate-in fade-in zoom-in-95 duration-150"
          >
            {/* Header */}
            <div className="flex items-center justify-between pb-2 border-b border-[#1E293B]">
              <span className="text-xs font-bold text-[#F1F5F9] flex items-center gap-1.5">
                <Calendar className="h-3.5 w-3.5 text-[#10B981]" /> Filter By Date Range
              </span>
              <button
                type="button"
                onClick={() => setIsOpen(false)}
                className="p-1 rounded-lg text-[#94A3B8] hover:text-[#F1F5F9] hover:bg-[#151F32]"
              >
                <X className="h-3.5 w-3.5" />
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
                  { id: 'this_month', label: 'This Month' },
                  { id: 'last_month', label: 'Last Month' },
                  { id: 'last_30', label: 'Last 30 Days' },
                  { id: 'last_7', label: 'Last 7 Days' },
                ].map((preset) => (
                  <button
                    key={preset.id}
                    type="button"
                    onClick={() => applyPreset(preset.id)}
                    className={cn(
                      'py-1.5 px-2.5 rounded-lg text-xs font-medium border text-left transition-colors flex items-center justify-between',
                      activePreset === preset.id && !hasFilter && preset.id === 'all'
                        ? 'bg-[#10B981]/15 border-[#10B981]/40 text-[#10B981]'
                        : activePreset === preset.id
                        ? 'bg-[#10B981]/15 border-[#10B981]/40 text-[#10B981]'
                        : 'bg-[#151F32] border-[#1E293B] text-[#94A3B8] hover:text-[#F1F5F9] hover:border-[#334155]'
                    )}
                  >
                    <span>{preset.label}</span>
                    {activePreset === preset.id && (
                      <Check className="h-3 w-3 text-[#10B981]" />
                    )}
                  </button>
                ))}
              </div>
            </div>

            {/* Custom Range Inputs */}
            <div className="space-y-2 pt-2 border-t border-[#1E293B]">
              <span className="text-[10px] uppercase font-bold text-[#64748B] tracking-wider block">
                Custom Range
              </span>

              <div className="grid grid-cols-2 gap-2">
                <div>
                  <label className="text-[10px] text-[#94A3B8] mb-1 block">From</label>
                  <input
                    type="date"
                    value={tempStart}
                    onChange={(e) => {
                      setTempStart(e.target.value);
                      setActivePreset('custom');
                    }}
                    className="w-full h-9 px-2.5 bg-[#0B1120] border border-[#1E293B] rounded-lg text-xs text-[#F1F5F9] outline-none focus:border-[#10B981] scheme-dark"
                  />
                </div>

                <div>
                  <label className="text-[10px] text-[#94A3B8] mb-1 block">To</label>
                  <input
                    type="date"
                    value={tempEnd}
                    onChange={(e) => {
                      setTempEnd(e.target.value);
                      setActivePreset('custom');
                    }}
                    className="w-full h-9 px-2.5 bg-[#0B1120] border border-[#1E293B] rounded-lg text-xs text-[#F1F5F9] outline-none focus:border-[#10B981] scheme-dark"
                  />
                </div>
              </div>
            </div>

            {/* Footer Actions */}
            <div className="flex items-center justify-between pt-2 border-t border-[#1E293B]">
              <button
                type="button"
                onClick={handleClear}
                className="text-xs text-[#FB7185] hover:underline"
              >
                Reset Filter
              </button>

              <button
                type="button"
                onClick={handleApplyCustom}
                className="px-3.5 py-1.5 rounded-lg bg-[#10B981] hover:bg-[#059669] text-slate-950 text-xs font-bold transition-colors"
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

