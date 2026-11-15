import mongoose from 'mongoose';

export const PERSONAL_CATEGORIES = {
  EXPENSE: [
    'Food & Dining',
    'Shopping',
    'Housing & Rent',
    'Transportation',
    'Utilities & Bills',
    'Entertainment',
    'Healthcare & Fitness',
    'Education',
    'Investments',
    'Travel',
    'Personal Care',
    'Other Expense',
  ],
  INCOME: [
    'Salary',
    'Freelance & Consulting',
    'Business',
    'Investments & Dividends',
    'Rental Income',
    'Gift',
    'Refund & Cashback',
    'Other Income',
  ],
};

const personalTransactionSchema = new mongoose.Schema(
  {
    userId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: [true, 'User ID is required'],
      index: true,
    },
    type: {
      type: String,
      enum: {
        values: ['INCOME', 'EXPENSE'],
        message: 'Type must be either INCOME or EXPENSE',
      },
      required: [true, 'Transaction type is required'],
    },
    amountPaise: {
      type: Number,
      required: [true, 'Amount is required'],
      min: [1, 'Amount must be at least 1 paisa / cent'],
      validate: {
        validator: Number.isInteger,
        message: 'Amount must be an integer in paise/cents',
      },
    },
    category: {
      type: String,
      required: [true, 'Category is required'],
      trim: true,
    },
    title: {
      type: String,
      required: [true, 'Title is required'],
      trim: true,
      maxlength: [120, 'Title cannot exceed 120 characters'],
    },
    notes: {
      type: String,
      trim: true,
      maxlength: [500, 'Notes cannot exceed 500 characters'],
      default: '',
    },
    date: {
      type: Date,
      default: Date.now,
      index: true,
    },
    paymentMethod: {
      type: String,
      enum: ['UPI', 'Cash', 'Credit Card', 'Debit Card', 'Net Banking', 'Other'],
      default: 'UPI',
    },
    receiptUrl: {
      type: String,
      default: '',
    },
    isRecurring: {
      type: Boolean,
      default: false,
    },
  },
  {
    timestamps: true,
  }
);

// Compound indexes for high-speed chronological ledger pagination and category analytics
personalTransactionSchema.index({ userId: 1, date: -1 });
personalTransactionSchema.index({ userId: 1, type: 1, category: 1 });
personalTransactionSchema.index({ userId: 1, type: 1, date: -1 });

const PersonalTransaction = mongoose.model(
  'PersonalTransaction',
  personalTransactionSchema
);

export default PersonalTransaction;

