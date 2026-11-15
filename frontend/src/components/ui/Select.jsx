import { useState, useRef, useEffect, useCallback } from 'react';
import { createPortal } from 'react-dom';
import { ChevronDown, Check } from 'lucide-react';
import { cn } from '../../lib/utils';

export default function Select({
  label,
  value,
  onChange,
  options = [],
  placeholder = 'Select an option...',
  error,
  icon: Icon,
  disabled = false,
  className,
  triggerClassName,
  size = 'default', // 'sm' | 'default'
}) {
  const [isOpen, setIsOpen] = useState(false);
  const [coords, setCoords] = useState({ top: 0, left: 0, width: 0, openUp: false });
  const triggerRef = useRef(null);
  const dropdownRef = useRef(null);

  // Normalize options array
  const normalizedOptions = options.map((opt) => {
    if (typeof opt === 'object' && opt !== null) {
      return {
        value: opt.value ?? opt.id ?? opt.name,
        label: opt.label ?? opt.name ?? String(opt.value),
        icon: opt.icon,
        isCustom: opt.isCustom,
      };
    }
    return {
      value: opt,
      label: String(opt),
    };
  });

  const selectedOption = normalizedOptions.find(
    (opt) => String(opt.value) === String(value)
  );

  // Calculate coordinates and determine whether to open upwards or downwards
  const updatePosition = useCallback(() => {
    if (!triggerRef.current) return;
    const rect = triggerRef.current.getBoundingClientRect();
    const dropdownHeight = Math.min(240, normalizedOptions.length * 36 + 20);
    const spaceBelow = window.innerHeight - rect.bottom;
    const spaceAbove = rect.top;

    // Open upwards if not enough space below AND more space above
    const openUp = spaceBelow < dropdownHeight && spaceAbove > spaceBelow;

    setCoords({
      top: openUp ? rect.top - 6 : rect.bottom + 6,
      left: rect.left,
      width: rect.width,
      openUp,
    });
  }, [normalizedOptions.length]);

  // Open & recalculate position
  const handleToggle = () => {
    if (disabled) return;
    if (!isOpen) {
      updatePosition();
    }
    setIsOpen((prev) => !prev);
  };

  // Close when clicking outside
  useEffect(() => {
    if (!isOpen) return;

    const handleClickOutside = (event) => {
      if (
        triggerRef.current &&
        !triggerRef.current.contains(event.target) &&
        dropdownRef.current &&
        !dropdownRef.current.contains(event.target)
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

  // Handle keyboard escape
  useEffect(() => {
    const handleKeyDown = (e) => {
      if (e.key === 'Escape' && isOpen) {
        setIsOpen(false);
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [isOpen]);

  const handleSelect = (optionValue) => {
    if (onChange) {
      try {
        onChange(optionValue);
      } catch (err) {
        if (
          err instanceof TypeError &&
          (err.message.includes('target') || err.message.includes('value'))
        ) {
          onChange({
            target: { value: optionValue },
            currentTarget: { value: optionValue },
            value: optionValue,
          });
        } else {
          throw err;
        }
      }
    }
    setIsOpen(false);
  };

  const isSmall = size === 'sm';

  return (
    <div className={cn('relative w-full', className)}>
      {label && (
        <label className="block text-xs font-semibold text-[#94A3B8] uppercase tracking-wider mb-1.5">
          {label}
        </label>
      )}

      {/* Trigger Button */}
      <button
        ref={triggerRef}
        type="button"
        disabled={disabled}
        onClick={handleToggle}
        className={cn(
          'w-full flex items-center justify-between bg-[#0F172A] border border-[#1E293B] rounded-xl text-left text-sm text-[#F1F5F9] transition-all duration-200 outline-none select-none',
          'focus:border-[#10B981] focus:ring-2 focus:ring-[#10B981]/20 hover:border-[#334155]',
          isSmall ? 'h-9 px-3 text-xs' : 'h-11 px-3.5',
          disabled && 'opacity-50 cursor-not-allowed',
          isOpen && 'border-[#10B981] ring-2 ring-[#10B981]/20',
          error && 'border-[#FB7185] focus:border-[#FB7185] focus:ring-[#FB7185]/20',
          triggerClassName
        )}
      >
        <div className="flex items-center gap-2.5 min-w-0 flex-1 mr-2">
          {Icon && (
            <Icon
              className={cn(
                'shrink-0 text-[#64748B]',
                isSmall ? 'h-3.5 w-3.5' : 'h-4 w-4'
              )}
            />
          )}
          {selectedOption ? (
            <span className="truncate font-medium text-[#F1F5F9]">
              {selectedOption.label}
              {selectedOption.isCustom && (
                <span className="ml-1.5 text-[10px] text-[#10B981] font-semibold">
                  ★ Custom
                </span>
              )}
            </span>
          ) : (
            <span className="truncate text-[#64748B]">{placeholder}</span>
          )}
        </div>

        <ChevronDown
          className={cn(
            'shrink-0 text-[#64748B] transition-transform duration-200',
            isSmall ? 'h-3.5 w-3.5' : 'h-4 w-4',
            isOpen && 'rotate-180 text-[#10B981]'
          )}
        />
      </button>

      {/* Portal Dropdown Menu: Appended to document.body with z-[9999] so it is NEVER clipped by any container */}
      {isOpen &&
        createPortal(
          <div
            ref={dropdownRef}
            style={{
              position: 'fixed',
              left: `${coords.left}px`,
              top: coords.openUp ? 'auto' : `${coords.top}px`,
              bottom: coords.openUp ? `${window.innerHeight - coords.top}px` : 'auto',
              width: `${Math.max(160, coords.width)}px`,
              zIndex: 99999,
            }}
            className="max-h-60 overflow-y-auto bg-[#0F172A] border border-[#1E293B] rounded-xl shadow-2xl shadow-black p-1.5 animate-in fade-in zoom-in-95 duration-150"
          >
            {normalizedOptions.length === 0 ? (
              <div className="p-3 text-center text-xs text-[#64748B]">
                No options available
              </div>
            ) : (
              <div className="space-y-0.5">
                {normalizedOptions.map((opt) => {
                  const isSelected = String(opt.value) === String(value);
                  return (
                    <button
                      key={String(opt.value)}
                      type="button"
                      onClick={() => handleSelect(opt.value)}
                      className={cn(
                        'w-full flex items-center justify-between px-3 py-2 rounded-lg text-left text-xs transition-colors cursor-pointer',
                        isSelected
                          ? 'bg-[#10B981]/15 text-[#10B981] font-semibold border border-[#10B981]/30'
                          : 'text-[#F1F5F9] hover:bg-[#151F32] hover:text-[#10B981]'
                      )}
                    >
                      <div className="flex items-center gap-2 truncate mr-2">
                        <span className="truncate">{opt.label}</span>
                        {opt.isCustom && (
                          <span className="text-[10px] text-[#10B981] font-bold">
                            ★ Custom
                          </span>
                        )}
                      </div>
                      {isSelected && (
                        <Check className="h-3.5 w-3.5 text-[#10B981] shrink-0 ml-1" />
                      )}
                    </button>
                  );
                })}
              </div>
            )}
          </div>,
          document.body
        )}

      {error && (
        <p className="mt-1.5 text-xs text-[#FB7185] flex items-center gap-1">
          <span>•</span> {error}
        </p>
      )}
    </div>
  );
}
