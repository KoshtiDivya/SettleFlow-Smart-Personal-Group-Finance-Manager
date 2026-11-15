import { useRef } from 'react';
import { Calendar as CalendarIcon, X } from 'lucide-react';
import { cn } from '../../lib/utils';

export default function DatePicker({
  label,
  value,
  onChange,
  onClear,
  placeholder = 'Select date...',
  error,
  min,
  max,
  disabled = false,
  size = 'default',
  className,
}) {
  const inputRef = useRef(null);
  const isSmall = size === 'sm';

  const formatDisplay = (val) => {
    if (!val) return '';
    try {
      const parts = val.split('-');
      if (parts.length === 3) {
        const d = new Date(parts[0], parts[1] - 1, parts[2]);
        return d.toLocaleDateString('en-IN', {
          day: 'numeric',
          month: 'short',
          year: 'numeric',
        });
      }
    } catch {
      // fallback
    }
    return val;
  };

  const handleContainerClick = () => {
    if (disabled || !inputRef.current) return;
    if (typeof inputRef.current.showPicker === 'function') {
      try {
        inputRef.current.showPicker();
      } catch {
        inputRef.current.focus();
      }
    } else {
      inputRef.current.focus();
    }
  };

  return (
    <div className={cn('w-full', className)}>
      {label && (
        <label className="block text-xs font-semibold text-[#94A3B8] uppercase tracking-wider mb-1.5">
          {label}
        </label>
      )}

      <div
        onClick={handleContainerClick}
        className={cn(
          'relative flex items-center justify-between bg-[#0F172A] border border-[#1E293B] rounded-xl text-sm transition-all duration-200 outline-none select-none cursor-pointer group',
          'hover:border-[#334155] focus-within:border-[#10B981] focus-within:ring-2 focus-within:ring-[#10B981]/20',
          isSmall ? 'h-9 px-3 text-xs' : 'h-11 px-3.5',
          disabled && 'opacity-50 cursor-not-allowed',
          error && 'border-[#FB7185] focus-within:border-[#FB7185]'
        )}
      >
        <div className="flex items-center gap-2.5 min-w-0 flex-1">
          <CalendarIcon
            className={cn(
              'shrink-0 text-[#10B981]',
              isSmall ? 'h-3.5 w-3.5' : 'h-4 w-4'
            )}
          />
          {value ? (
            <span className="truncate font-medium text-[#F1F5F9]">
              {formatDisplay(value)}
            </span>
          ) : (
            <span className="truncate text-[#64748B]">{placeholder}</span>
          )}
        </div>

        {/* Hidden native date input that powers the native calendar picker popup */}
        <input
          ref={inputRef}
          type="date"
          value={value || ''}
          onChange={onChange}
          min={min}
          max={max}
          disabled={disabled}
          className="absolute inset-0 opacity-0 cursor-pointer w-full h-full scheme-dark"
          tabIndex={-1}
        />

        {value && onClear && !disabled ? (
          <button
            type="button"
            onClick={(e) => {
              e.stopPropagation();
              onClear();
            }}
            className="p-1 rounded text-[#94A3B8] hover:text-[#FB7185] transition-colors relative z-10"
            title="Clear date"
          >
            <X className="h-3.5 w-3.5" />
          </button>
        ) : (
          <span className="text-[10px] text-[#64748B] uppercase tracking-wider font-semibold pointer-events-none">
            Pick
          </span>
        )}
      </div>

      {error && (
        <p className="mt-1.5 text-xs text-[#FB7185] flex items-center gap-1">
          <span>•</span> {error}
        </p>
      )}
    </div>
  );
}
