import mongoose from 'mongoose';

const splitItemSchema = new mongoose.Schema(
  {
    user: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true,
    },
    owedPaise: {
      type: Number,
      required: true,
      min: 0,
      validate: {
        validator: Number.isInteger,
        message: 'Owed amount must be an integer in paise/cents',
      },
    },
    percent: {
      type: Number,
      default: 0,
      min: 0,
      max: 100,
    },
  },
  { _id: false }
);

const expenseSchema = new mongoose.Schema(
  {
    groupId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Group',
      required: [true, 'Group ID is required'],
      index: true,
    },
    title: {
      type: String,
      required: [true, 'Expense title is required'],
      trim: true,
      maxlength: [120, 'Title cannot exceed 120 characters'],
    },
    amountPaise: {
      type: Number,
      required: [true, 'Expense amount is required'],
      min: [1, 'Amount must be at least 1 paisa'],
      validate: {
        validator: Number.isInteger,
        message: 'Amount must be an integer in paise/cents',
      },
    },
    category: {
      type: String,
      enum: [
        'Food & Dining',
        'Travel & Transport',
        'Rent & Stay',
        'Utilities',
        'Entertainment',
        'Groceries',
        'Shopping',
        'Other',
      ],
      default: 'Food & Dining',
    },
    paidBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: [true, 'Payer is required'],
    },
    splitType: {
      type: String,
      enum: ['EQUAL', 'EXACT', 'PERCENT'],
      default: 'EQUAL',
      required: true,
    },
    splits: {
      type: [splitItemSchema],
      required: true,
      validate: {
        validator: (splits) => splits && splits.length > 0,
        message: 'At least one participant must be included in the split',
      },
    },
    receiptUrl: {
      type: String,
      default: '',
    },
    notes: {
      type: String,
      trim: true,
      maxlength: [500, 'Notes cannot exceed 500 characters'],
      default: '',
    },
    expenseDate: {
      type: Date,
      default: Date.now,
    },
    isDeleted: {
      type: Boolean,
      default: false,
    },
    createdBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true,
    },
  },
  {
    timestamps: true,
  }
);

// Compound indexes for pagination, category breakdowns, and audit queries
expenseSchema.index({ groupId: 1, expenseDate: -1 });
expenseSchema.index({ groupId: 1, category: 1 });
expenseSchema.index({ groupId: 1, isDeleted: 1 });

const Expense = mongoose.model('Expense', expenseSchema);

export default Expense;

