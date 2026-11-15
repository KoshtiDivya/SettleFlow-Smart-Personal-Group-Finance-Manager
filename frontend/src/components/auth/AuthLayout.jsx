import { Scale, ShieldCheck, Sparkles } from 'lucide-react';
import { Card } from '../ui/Card';

export default function AuthLayout({
  title,
  subtitle,
  children,
  footer,
}) {
  return (
    <div className="min-h-[100dvh] w-full bg-[#0B1120] flex flex-col justify-center items-center px-4 py-8 sm:py-12 relative overflow-hidden safe-bottom safe-top">
      {/* Subtle background ambient glows */}
      <div className="absolute top-[-15%] left-[20%] w-[500px] h-[500px] bg-[#10B981]/8 rounded-full blur-[120px] pointer-events-none" />
      <div className="absolute bottom-[-15%] right-[20%] w-[500px] h-[500px] bg-[#2DD4BF]/6 rounded-full blur-[140px] pointer-events-none" />

      {/* Brand Header */}
      <div className="flex flex-col items-center mb-8 z-10 text-center">
        <div className="flex items-center gap-3">
          <div className="h-11 w-11 rounded-xl bg-gradient-to-tr from-[#10B981] to-[#2DD4BF] p-0.5 shadow-lg shadow-[#10B981]/20">
            <div className="h-full w-full bg-[#0B1120] rounded-[10px] flex items-center justify-center">
              <Scale className="h-5 w-5 text-[#10B981]" />
            </div>
          </div>
          <span className="text-2xl font-bold tracking-tight text-[#F1F5F9]">
            Settle<span className="text-[#10B981]">Flow</span>
          </span>
        </div>
        <p className="mt-2 text-xs font-medium text-[#94A3B8] flex items-center gap-1.5">
          <ShieldCheck className="h-3.5 w-3.5 text-[#10B981]" />
          Personal Finance & Group Expense Ledger
        </p>
      </div>

      {/* Main Card */}
      <Card className="w-full max-w-md p-6 sm:p-8 z-10 border-[#1E293B] shadow-2xl shadow-black/40">
        <div className="mb-6">
          <h1 className="text-xl sm:text-2xl font-bold tracking-tight text-[#F1F5F9]">
            {title}
          </h1>
          {subtitle && (
            <p className="mt-1.5 text-xs sm:text-sm text-[#94A3B8] leading-relaxed">
              {subtitle}
            </p>
          )}
        </div>

        {children}

        {footer && <div className="mt-6 pt-5 border-t border-[#1E293B]/80">{footer}</div>}
      </Card>

      {/* Bottom Trust Badge */}
      <div className="mt-8 text-center z-10">
        <p className="text-xs text-[#64748B] flex items-center justify-center gap-1.5">
          <Sparkles className="h-3.5 w-3.5 text-[#2DD4BF]" />
          Bank-Grade 256-Bit Encryption • Certified Data Protection
        </p>
      </div>
    </div>
  );
}

