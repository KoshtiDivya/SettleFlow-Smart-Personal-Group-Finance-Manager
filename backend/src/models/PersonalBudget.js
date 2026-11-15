import mongoose from 'mongoose';

const personalBudgetSchema = new mongoose.Schema(
  {
    userId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: [true, 'User ID is required'],
      index: true,
    },
    category: {
      type: String,
      required: [true, 'Category is required'],
      trim: true,
    },
    monthlyBudgetPaise: {
      type: Number,
      required: [true, 'Monthly budget amount is required'],
      min: [1, 'Budget must be at least 1 paisa'],
      validate: {
        validator: Number.isInteger,
        message: 'Budget must be an integer in paise/cents',
      },
    },
    month: {
      type: Number,
      required: [true, 'Month is required (1-12)'],
      min: 1,
      max: 12,
    },
    year: {
      type: Number,
      required: [true, 'Year is required'],
      min: 2020,
      max: 2100,
    },
    alertThresholdPercent: {
      type: Number,
      default: 80,
      min: 50,
      max: 100,
    },
  },
  {
    timestamps: true,
  }
);

// One budget per category per month per user
personalBudgetSchema.index(
  { userId: 1, category: 1, month: 1, year: 1 },
  { unique: true }
);

const PersonalBudget = mongoose.model('PersonalBudget', personalBudgetSchema);

export default PersonalBudget;

