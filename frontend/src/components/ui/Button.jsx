import { forwardRef } from 'react';
import { cn } from '../../lib/utils';
import { Loader2 } from 'lucide-react';

const Button = forwardRef(
  (
    {
      className,
      variant = 'primary',
      size = 'default',
      isLoading = false,
      disabled = false,
      children,
      type = 'button',
      ...props
    },
    ref
  ) => {
    const baseStyles =
      'inline-flex items-center justify-center font-medium transition-all duration-200 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-offset-2 disabled:opacity-50 disabled:pointer-events-none rounded-xl active:scale-[0.98] select-none';

    const variants = {
      primary:
        'bg-[#10B981] hover:bg-[#059669] text-slate-950 font-semibold shadow-lg shadow-[#10B981]/20 hover:shadow-[#10B981]/30 focus-visible:ring-[#10B981] focus-visible:ring-offset-[#0B1120]',
      secondary:
        'bg-[#151F32] hover:bg-[#1E293B] text-[#F1F5F9] border border-[#1E293B] hover:border-[#334155] focus-visible:ring-[#2DD4BF] focus-visible:ring-offset-[#0B1120]',
      outline:
        'border border-[#10B981]/40 text-[#10B981] hover:bg-[#10B981]/10 focus-visible:ring-[#10B981] focus-visible:ring-offset-[#0B1120]',
      ghost:
        'text-[#94A3B8] hover:text-[#F1F5F9] hover:bg-[#151F32] focus-visible:ring-[#2DD4BF] focus-visible:ring-offset-[#0B1120]',
      danger:
        'bg-[#FB7185]/15 hover:bg-[#FB7185]/25 text-[#FB7185] border border-[#FB7185]/30 focus-visible:ring-[#FB7185] focus-visible:ring-offset-[#0B1120]',
    };

    const sizes = {
      sm: 'h-9 px-3 text-xs gap-1.5',
      default: 'h-11 px-4 py-2 text-sm gap-2',
      lg: 'h-12 px-6 text-base gap-2.5',
      icon: 'h-10 w-10 p-0',
    };

    return (
      <button
        ref={ref}
        type={type}
        disabled={disabled || isLoading}
        className={cn(baseStyles, variants[variant], sizes[size], className)}
        {...props}
      >
        {isLoading && <Loader2 className="h-4 w-4 animate-spin shrink-0" />}
        {children}
      </button>
    );
  }
);

Button.displayName = 'Button';
export default Button;

