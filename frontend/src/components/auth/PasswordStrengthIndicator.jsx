export default function PasswordStrengthIndicator({ password = '' }) {
  if (!password) return null;

  const getStrength = (pass) => {
    let score = 0;
    if (pass.length >= 6) score++;
    if (pass.length >= 8) score++;
    if (/[A-Z]/.test(pass) && /[a-z]/.test(pass)) score++;
    if (/[0-9]/.test(pass)) score++;
    if (/[^A-Za-z0-9]/.test(pass)) score++;
    return Math.min(score, 4);
  };

  const score = getStrength(password);

  const labels = ['Too Short', 'Weak', 'Fair', 'Good', 'Strong'];
  const colors = [
    'bg-[#FB7185]',
    'bg-[#FB7185]',
    'bg-[#FBBF24]',
    'bg-[#2DD4BF]',
    'bg-[#10B981]',
  ];

  return (
    <div className="mt-2 space-y-1.5">
      <div className="flex items-center justify-between text-xs">
        <span className="text-[#94A3B8]">Password strength</span>
        <span
          className={
            score >= 3
              ? 'text-[#10B981] font-medium'
              : score === 2
              ? 'text-[#FBBF24] font-medium'
              : 'text-[#FB7185] font-medium'
          }
        >
          {labels[score]}
        </span>
      </div>
      <div className="grid grid-cols-4 gap-1.5">
        {[0, 1, 2, 3].map((index) => (
          <div
            key={index}
            className={`h-1.5 rounded-full transition-all duration-300 ${
              index < score ? colors[score] : 'bg-[#1E293B]'
            }`}
          />
        ))}
      </div>
    </div>
  );
}

