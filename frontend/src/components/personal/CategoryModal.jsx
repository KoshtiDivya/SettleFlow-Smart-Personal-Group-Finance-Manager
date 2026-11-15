import { useState } from 'react';
import { X, Tag, Sparkles } from 'lucide-react';
import { toast } from 'sonner';
import { personalApi } from '../../api/personalApi';
import Button from '../ui/Button';
import Input from '../ui/Input';

const PRESET_COLORS = [
  '#10B981', // Emerald
  '#2DD4BF', // Teal
  '#3B82F6', // Blue
  '#8B5CF6', // Purple
  '#EC4899', // Pink
  '#F59E0B', // Amber
  '#FB7185', // Rose
  '#06B6D4', // Cyan
];

export default function CategoryModal({
  isOpen,
  initialType = 'EXPENSE',
  onClose,
  onCategoryCreated,
}) {
  const [name, setName] = useState('');
  const [type, setType] = useState(initialType);
  const [color, setColor] = useState('#10B981');
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState('');

  if (!isOpen) return null;

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!name.trim()) {
      setError('Category name is required.');
      return;
    }

    try {
      setIsLoading(true);
      setError('');
      const response = await personalApi.createCategory({
        name: name.trim(),
        type,
        color,
        icon: 'Tag',
      });

      toast.success(`Category "${name.trim()}" created successfully!`);
      setName('');
      if (onCategoryCreated) {
        onCategoryCreated(response?.data?.category || { name: name.trim(), type, color });
      }
      onClose();
    } catch (err) {
      const msg = err.response?.data?.message || 'Failed to create category.';
      setError(msg);
      toast.error(msg);
    } finally {
      setIsLoading(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/80 backdrop-blur-xs animate-in fade-in duration-200">
      <div className="bg-[#151F32] border border-[#1E293B] rounded-2xl max-w-md w-full p-6 shadow-2xl relative">
        <button
          onClick={onClose}
          className="absolute top-4 right-4 p-1.5 rounded-lg text-[#94A3B8] hover:text-[#F1F5F9] hover:bg-[#1E293B]"
        >
          <X className="h-4 w-4" />
        </button>

        <div className="flex items-center gap-2.5 mb-5">
          <div className="p-2 rounded-xl bg-[#10B981]/15 text-[#10B981] border border-[#10B981]/30">
            <Tag className="h-5 w-5" />
          </div>
          <div>
            <h3 className="text-base font-bold text-[#F1F5F9]">New Custom Category</h3>
            <p className="text-xs text-[#94A3B8]">Add a custom tag to organize transactions</p>
          </div>
        </div>

        {error && (
          <div className="mb-4 p-3 rounded-xl bg-[#FB7185]/15 border border-[#FB7185]/30 text-xs text-[#FB7185]">
            {error}
          </div>
        )}

        <form onSubmit={handleSubmit} className="space-y-4">
          {/* Type selector */}
          <div>
            <label className="block text-xs font-semibold text-[#94A3B8] uppercase tracking-wider mb-1.5">
              Type
            </label>
            <div className="grid grid-cols-2 gap-2">
              <button
                type="button"
                onClick={() => setType('EXPENSE')}
                className={`py-2 px-3 rounded-xl text-xs font-semibold border transition-all ${
                  type === 'EXPENSE'
                    ? 'bg-[#FB7185]/15 border-[#FB7185]/40 text-[#FB7185]'
                    : 'bg-[#0B1120] border-[#1E293B] text-[#94A3B8] hover:text-[#F1F5F9]'
                }`}
              >
                Expense Category
              </button>
              <button
                type="button"
                onClick={() => setType('INCOME')}
                className={`py-2 px-3 rounded-xl text-xs font-semibold border transition-all ${
                  type === 'INCOME'
                    ? 'bg-[#10B981]/15 border-[#10B981]/40 text-[#10B981]'
                    : 'bg-[#0B1120] border-[#1E293B] text-[#94A3B8] hover:text-[#F1F5F9]'
                }`}
              >
                Income Category
              </button>
            </div>
          </div>

          {/* Name input */}
          <div>
            <Input
              label="Category Name"
              placeholder="e.g. Freelancing, Pet Care, Fitness"
              value={name}
              onChange={(e) => setName(e.target.value)}
              required
            />
          </div>

          {/* Color picker presets */}
          <div>
            <label className="block text-xs font-semibold text-[#94A3B8] uppercase tracking-wider mb-2">
              Color Accent
            </label>
            <div className="flex items-center gap-2.5">
              {PRESET_COLORS.map((c) => (
                <button
                  key={c}
                  type="button"
                  onClick={() => setColor(c)}
                  className={`h-7 w-7 rounded-full transition-transform ${
                    color === c ? 'ring-2 ring-white ring-offset-2 ring-offset-[#151F32] scale-110' : 'opacity-70 hover:opacity-100'
                  }`}
                  style={{ backgroundColor: c }}
                  aria-label={`Select color ${c}`}
                />
              ))}
            </div>
          </div>

          <div className="flex items-center justify-end gap-2.5 pt-4 border-t border-[#1E293B]">
            <Button type="button" variant="ghost" size="sm" onClick={onClose}>
              Cancel
            </Button>
            <Button type="submit" variant="primary" size="sm" isLoading={isLoading}>
              Create Category
            </Button>
          </div>
        </form>
      </div>
    </div>
  );
}

