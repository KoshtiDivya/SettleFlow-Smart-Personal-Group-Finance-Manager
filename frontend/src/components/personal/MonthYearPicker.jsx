import { ChevronLeft, ChevronRight, Calendar } from 'lucide-react';
import Select from '../ui/Select';

const MONTH_OPTIONS = [
  { value: 1, label: 'January' },
  { value: 2, label: 'February' },
  { value: 3, label: 'March' },
  { value: 4, label: 'April' },
  { value: 5, label: 'May' },
  { value: 6, label: 'June' },
  { value: 7, label: 'July' },
  { value: 8, label: 'August' },
  { value: 9, label: 'September' },
  { value: 10, label: 'October' },
  { value: 11, label: 'November' },
  { value: 12, label: 'December' },
];

export default function MonthYearPicker({ month, year, onChange }) {
  const handlePrev = () => {
    if (month === 1) {
      onChange({ month: 12, year: year - 1 });
    } else {
      onChange({ month: month - 1, year });
    }
  };

  const handleNext = () => {
    if (month === 12) {
      onChange({ month: 1, year: year + 1 });
    } else {
      onChange({ month: month + 1, year });
    }
  };

  const currentYear = new Date().getFullYear();
  const yearOptions = [];
  for (let y = currentYear - 3; y <= currentYear + 2; y++) {
    yearOptions.push({ value: y, label: String(y) });
  }

  return (
    <div className="flex items-center gap-1.5 bg-[#151F32] border border-[#1E293B] rounded-xl p-1 shadow-sm">
      <button
        type="button"
        onClick={handlePrev}
        className="p-1.5 rounded-lg text-[#94A3B8] hover:text-[#F1F5F9] hover:bg-[#1E293B] transition-colors shrink-0"
        aria-label="Previous month"
        title="Previous month"
      >
        <ChevronLeft className="h-4 w-4" />
      </button>

      <div className="flex items-center gap-1.5">
        <div className="w-32">
          <Select
            size="sm"
            value={month}
            onChange={(val) => onChange({ month: Number(val), year })}
            options={MONTH_OPTIONS}
            triggerClassName="h-8 py-0 px-2.5 text-xs bg-[#0B1120] border-[#1E293B]"
          />
        </div>

        <div className="w-22">
          <Select
            size="sm"
            value={year}
            onChange={(val) => onChange({ month, year: Number(val) })}
            options={yearOptions}
            triggerClassName="h-8 py-0 px-2 text-xs bg-[#0B1120] border-[#1E293B]"
          />
        </div>
      </div>

      <button
        type="button"
        onClick={handleNext}
        className="p-1.5 rounded-lg text-[#94A3B8] hover:text-[#F1F5F9] hover:bg-[#1E293B] transition-colors shrink-0"
        aria-label="Next month"
        title="Next month"
      >
        <ChevronRight className="h-4 w-4" />
      </button>
    </div>
  );
}
