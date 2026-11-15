import { Loader2 } from 'lucide-react';
import { cn } from '../../lib/utils';

export default function LoadingSpinner({
  size = 'md',
  message,
  fullScreen = false,
  className,
}) {
  const sizes = {
    sm: 'h-4 w-4',
    md: 'h-8 w-8',
    lg: 'h-12 w-12',
  };

  const content = (
    <div className={cn('flex flex-col items-center justify-center gap-3', className)}>
      <div className="relative flex items-center justify-center">
        <div className="absolute h-12 w-12 rounded-full bg-[#10B981]/10 blur-md animate-pulse" />
        <Loader2 className={cn('text-[#10B981] animate-spin', sizes[size])} />
      </div>
      {message && <p className="text-sm text-[#94A3B8] font-medium animate-pulse">{message}</p>}
    </div>
  );

  if (fullScreen) {
    return (
      <div className="min-h-screen w-full bg-[#0B1120] flex items-center justify-center p-4">
        {content}
      </div>
    );
  }

  return content;
}

