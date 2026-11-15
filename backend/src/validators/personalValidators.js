import { z } from 'zod';

// Strict integer paise validator that rejects floating-point/decimal numbers
export const integerPaiseValidator = z.preprocess(
  (val) => {
    if (typeof val === 'string') {
      // If client attempts to send floating decimal e.g. "150.50", reject it
      if (val.includes('.')) return NaN;
      return Number(val);
    }
    return val;
  },
  z
    .number({ required_error: 'Amount is required' })
    .int('Amount must be an exact integer in paise (smallest currency unit)')
    .positive('Amount must be a positive number greater than 0')
);

export const createTransactionSchema = z.object({
  type: z.enum(['INCOME', 'EXPENSE'], {
    required_error: 'Type must be either INCOME or EXPENSE',
  }),
  title: z
    .string({ required_error: 'Title is required' })
    .trim()
    .min(1, 'Title is required')
    .max(120, 'Title cannot exceed 120 characters'),
  amountPaise: integerPaiseValidator,
  category: z
    .string({ required_error: 'Category is required' })
    .trim()
    .min(1, 'Category is required'),
  notes: z
    .string()
    .trim()
    .max(500, 'Notes cannot exceed 500 characters')
    .optional()
    .or(z.literal('')),
  date: z
    .string()
    .datetime({ offset: true })
    .or(z.string().regex(/^\d{4}-\d{2}-\d{2}/))
    .optional(),
  paymentMethod: z
    .enum(['UPI', 'Cash', 'Credit Card', 'Debit Card', 'Net Banking', 'Other'])
    .optional(),
  receiptUrl: z.string().url().optional().or(z.literal('')),
  isRecurring: z.preprocess((val) => val === true || val === 'true', z.boolean()).optional(),
});

export const updateTransactionSchema = z.object({
  type: z.enum(['INCOME', 'EXPENSE']).optional(),
  title: z.string().trim().min(1).max(120).optional(),
  amountPaise: integerPaiseValidator.optional(),
  category: z.string().trim().min(1).optional(),
  notes: z.string().trim().max(500).optional().or(z.literal('')),
  date: z
    .string()
    .datetime({ offset: true })
    .or(z.string().regex(/^\d{4}-\d{2}-\d{2}/))
    .optional(),
  paymentMethod: z
    .enum(['UPI', 'Cash', 'Credit Card', 'Debit Card', 'Net Banking', 'Other'])
    .optional(),
  receiptUrl: z.string().url().optional().or(z.literal('')),
  isRecurring: z.preprocess((val) => val === true || val === 'true', z.boolean()).optional(),
});

export const transactionQuerySchema = z.object({
  search: z.string().trim().optional(),
  type: z.enum(['INCOME', 'EXPENSE']).optional(),
  category: z.string().trim().optional(),
  paymentMethod: z.string().trim().optional(),
  startDate: z.string().optional(),
  endDate: z.string().optional(),
  sortBy: z.enum(['date', 'amountPaise', 'title', 'createdAt']).optional(),
  sortOrder: z.enum(['asc', 'desc']).optional(),
  page: z.preprocess((val) => (val ? Number(val) : 1), z.number().int().min(1)).optional(),
  limit: z
    .preprocess((val) => (val ? Number(val) : 20), z.number().int().min(1).max(100))
    .optional(),
});

export const createBudgetSchema = z.object({
  category: z
    .string({ required_error: 'Category is required' })
    .trim()
    .min(1, 'Category is required'),
  monthlyBudgetPaise: integerPaiseValidator,
  month: z.preprocess(
    (val) => Number(val),
    z.number().int().min(1, 'Month must be between 1 and 12').max(12)
  ),
  year: z.preprocess(
    (val) => Number(val),
    z.number().int().min(2020, 'Year must be between 2020 and 2100').max(2100)
  ),
  alertThresholdPercent: z.preprocess(
    (val) => (val !== undefined && val !== '' ? Number(val) : 80),
    z.number().min(1).max(100).optional()
  ),
});

export const updateBudgetSchema = z.object({
  monthlyBudgetPaise: integerPaiseValidator.optional(),
  alertThresholdPercent: z.preprocess(
    (val) => (val !== undefined ? Number(val) : undefined),
    z.number().min(1).max(100).optional()
  ),
});

export const createCategorySchema = z.object({
  name: z
    .string({ required_error: 'Category name is required' })
    .trim()
    .min(2, 'Name must be at least 2 characters')
    .max(40, 'Name cannot exceed 40 characters'),
  type: z.enum(['INCOME', 'EXPENSE'], {
    required_error: 'Category type must be either INCOME or EXPENSE',
  }),
  icon: z.string().trim().optional(),
  color: z.string().trim().optional(),
});

