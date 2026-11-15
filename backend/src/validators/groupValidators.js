import { z } from 'zod';
import mongoose from 'mongoose';

// Validates integer paise precision
const paiseValidator = z.preprocess((val) => {
  if (val === undefined || val === null || val === '') return undefined;
  if (typeof val === 'string') {
    if (val.includes('.')) return NaN;
    return Number(val);
  }
  return val;
}, z.number().int('Budget must be an integer in paise/cents').min(0, 'Budget cannot be negative').optional());

// Validates MongoDB ObjectId
const objectIdValidator = z.string().refine((val) => mongoose.Types.ObjectId.isValid(val), {
  message: 'Invalid user or group ID format',
});

export const createGroupSchema = z.object({
  name: z
    .string({ required_error: 'Group name is required' })
    .trim()
    .min(2, 'Group name must be at least 2 characters')
    .max(60, 'Group name cannot exceed 60 characters'),
  description: z
    .string()
    .trim()
    .max(250, 'Description cannot exceed 250 characters')
    .optional()
    .or(z.literal('')),
  category: z
    .enum(['Trip', 'Home', 'Office', 'Event', 'Couple', 'Other'])
    .optional()
    .default('Trip'),
  monthlyBudgetPaise: paiseValidator,
  avatarUrl: z.string().url('Invalid avatar URL').optional().or(z.literal('')),
});

export const updateGroupSchema = z.object({
  name: z
    .string()
    .trim()
    .min(2, 'Group name must be at least 2 characters')
    .max(60, 'Group name cannot exceed 60 characters')
    .optional(),
  description: z
    .string()
    .trim()
    .max(250, 'Description cannot exceed 250 characters')
    .optional()
    .or(z.literal('')),
  category: z
    .enum(['Trip', 'Home', 'Office', 'Event', 'Couple', 'Other'])
    .optional(),
  monthlyBudgetPaise: paiseValidator,
  avatarUrl: z.string().url('Invalid avatar URL').optional().or(z.literal('')),
});

export const joinGroupSchema = z.object({
  inviteCode: z
    .string({ required_error: 'Invitation code is required' })
    .trim()
    .length(8, 'Invitation code must be exactly 8 characters'),
});

export const updateMemberRoleSchema = z.object({
  role: z.enum(['admin', 'member', 'ADMIN', 'MEMBER'], {
    required_error: 'Role must be either admin or member',
  }),
});

export const transferOwnershipSchema = z.object({
  newOwnerId: objectIdValidator,
});

