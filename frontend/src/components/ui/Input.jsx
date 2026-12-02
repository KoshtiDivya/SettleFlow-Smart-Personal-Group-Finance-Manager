import { forwardRef, useId } from 'react';
import { cn } from '../../lib/utils';

const Input = forwardRef(
  (
    {
      label,
      id,
      className,
      type = 'text',
      error,
      icon: Icon,
      rightIcon,
      onKeyDown,
      onWheel,
      onPaste,
      onInput,
      min,
      ...props
    },
    ref
  ) => {
    const generatedId = useId();
    const inputId = id || generatedId;
    const isNumber = type === 'number';

    const handleKeyDown = (e) => {
      if (isNumber) {
        // Disallow negative sign, plus sign, and exponent 'e' / 'E'
        if (e.key === '-' || e.key === '+' || e.key === 'e' || e.key === 'E') {
          e.preventDefault();
        }
      }
      onKeyDown?.(e);
    };

    const handleWheel = (e) => {
      if (isNumber) {
        // Prevent mouse wheel from accidentally incrementing/decrementing numbers
        e.currentTarget.blur();
      }
      onWheel?.(e);
    };

    const handlePaste = (e) => {
      if (isNumber) {
        const pasteData = e.clipboardData?.getData('text') || '';
        // If pasted text contains negative sign or invalid non-numeric/non-decimal characters
        if (pasteData.includes('-') || !/^\d*\.?\d*$/.test(pasteData.trim())) {
          e.preventDefault();
          const cleaned = pasteData.replace(/[^0-9.]/g, '');
          if (cleaned) {
            document.execCommand('insertText', false, cleaned);
          }
        }
      }
      onPaste?.(e);
    };

    const handleInput = (e) => {
      if (isNumber && e.target.value) {
        // Strip out any negative signs or invalid characters
        if (e.target.value.includes('-')) {
          e.target.value = e.target.value.replace(/-/g, '');
        }
      }
      onInput?.(e);
    };

    return (
      <div className="w-full">
        {label && (
          <label
            htmlFor={inputId}
            className="block text-xs font-semibold text-[#94A3B8] uppercase tracking-wider mb-1.5"
          >
            {label}
          </label>
        )}
        <div className="relative flex items-center">
          {Icon && (
            <div className="absolute left-3.5 flex items-center pointer-events-none text-[#64748B]">
              <Icon className="h-4 w-4" />
            </div>
          )}
          <input
            id={inputId}
            type={type}
            ref={ref}
            min={isNumber && min === undefined ? '0' : min}
            onKeyDown={handleKeyDown}
            onWheel={handleWheel}
            onPaste={handlePaste}
            onInput={handleInput}
            className={cn(
              'w-full h-11 px-3.5 bg-[#0F172A] border border-[#1E293B] rounded-xl text-sm text-[#F1F5F9] placeholder:text-[#64748B] transition-all duration-200 outline-none focus:border-[#10B981] focus:ring-2 focus:ring-[#10B981]/20 disabled:opacity-50 disabled:cursor-not-allowed',
              Icon && 'pl-10',
              rightIcon && 'pr-10',
              error && 'border-[#FB7185] focus:border-[#FB7185] focus:ring-[#FB7185]/20',
              className
            )}
            {...props}
          />
          {rightIcon && (
            <div className="absolute right-3.5 flex items-center">{rightIcon}</div>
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
);

Input.displayName = 'Input';
export default Input;

