import { z } from 'zod';
import mongoose from 'mongoose';

const objectIdValidator = z.string().refine((val) => mongoose.Types.ObjectId.isValid(val), {
  message: 'Invalid ObjectId format',
});

// Validates integer paise precision
const positivePaiseValidator = z.preprocess((val) => {
  if (val === undefined || val === null || val === '') return undefined;
  if (typeof val === 'string') {
    if (val.includes('.')) return NaN;
    return Number(val);
  }
  return val;
}, z.number().int('Amount must be an integer in paise/cents').min(1, 'Amount must be at least 1 paisa'));

const participantsSchema = z.preprocess(
  (val) => {
    if (typeof val === 'string') {
      try {
        return JSON.parse(val);
      } catch {
        return val;
      }
    }
    return val;
  },
  z
    .array(
      z.union([
        objectIdValidator,
        z.object({
          user: objectIdValidator,
          owedPaise: z.number().int().min(0).optional(),
          percent: z.number().min(0).max(100).optional(),
        }),
      ])
    )
    .min(1, 'At least one participant must be included in the split')
);

export const createExpenseSchema = z.object({
  title: z
    .string({ required_error: 'Expense title is required' })
    .trim()
    .min(1, 'Expense title cannot be empty')
    .max(120, 'Expense title cannot exceed 120 characters'),
  amountPaise: positivePaiseValidator,
  category: z
    .enum([
      'Food & Dining',
      'Travel & Transport',
      'Rent & Stay',
      'Utilities',
      'Entertainment',
      'Groceries',
      'Shopping',
      'Other',
    ])
    .optional()
    .default('Food & Dining'),
  paidBy: objectIdValidator.optional(),
  splitType: z.enum(['EQUAL', 'EXACT', 'PERCENT']).default('EQUAL'),
  participants: participantsSchema,
  notes: z.string().trim().max(500, 'Notes cannot exceed 500 characters').optional().default(''),
  receiptUrl: z.string().url('Invalid receipt URL').optional().or(z.literal('')),
  expenseDate: z.string().datetime().optional().or(z.string().regex(/^\d{4}-\d{2}-\d{2}/)).optional(),
});

export const updateExpenseSchema = z.object({
  title: z.string().trim().min(1).max(120).optional(),
  amountPaise: positivePaiseValidator.optional(),
  category: z
    .enum([
      'Food & Dining',
      'Travel & Transport',
      'Rent & Stay',
      'Utilities',
      'Entertainment',
      'Groceries',
      'Shopping',
      'Other',
    ])
    .optional(),
  paidBy: objectIdValidator.optional(),
  splitType: z.enum(['EQUAL', 'EXACT', 'PERCENT']).optional(),
  participants: participantsSchema.optional(),
  notes: z.string().trim().max(500).optional(),
  receiptUrl: z.string().url('Invalid receipt URL').optional().or(z.literal('')),
  expenseDate: z.string().datetime().optional().or(z.string().regex(/^\d{4}-\d{2}-\d{2}/)).optional(),
});

