import { cn } from '../../lib/utils';

export default function Badge({
  children,
  variant = 'default',
  className,
  ...props
}) {
  const variants = {
    default: 'bg-[#1E293B] text-[#F1F5F9] border-[#334155]',
    emerald: 'bg-[#10B981]/15 text-[#10B981] border-[#10B981]/30',
    teal: 'bg-[#2DD4BF]/15 text-[#2DD4BF] border-[#2DD4BF]/30',
    rose: 'bg-[#FB7185]/15 text-[#FB7185] border-[#FB7185]/30',
    amber: 'bg-[#FBBF24]/15 text-[#FBBF24] border-[#FBBF24]/30',
  };

  return (
    <span
      className={cn(
        'inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-xs font-semibold border select-none',
        variants[variant],
        className
      )}
      {...props}
    >
      {children}
    </span>
  );
}

