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

export const recordSettlementSchema = z.object({
  payerId: objectIdValidator.optional(),
  payeeId: objectIdValidator,
  amountPaise: positivePaiseValidator,
  paymentMethod: z
    .enum(['UPI', 'Cash', 'Bank', 'Bank Transfer', 'Other'])
    .optional()
    .default('UPI'),
  notes: z.string().trim().max(300, 'Notes cannot exceed 300 characters').optional().default(''),
  proofUrl: z.string().url('Invalid proof URL').optional().or(z.literal('')),
  settledAt: z.string().datetime().optional().or(z.string().regex(/^\d{4}-\d{2}-\d{2}/)).optional(),
});

export const reverseSettlementSchema = z.object({
  reason: z.string().trim().max(200, 'Reason cannot exceed 200 characters').optional().default(''),
});

