import mongoose from 'mongoose';

const personalCategorySchema = new mongoose.Schema(
  {
    userId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: [true, 'User ID is required'],
      index: true,
    },
    name: {
      type: String,
      required: [true, 'Category name is required'],
      trim: true,
      minlength: [2, 'Category name must be at least 2 characters'],
      maxlength: [40, 'Category name cannot exceed 40 characters'],
    },
    type: {
      type: String,
      enum: {
        values: ['INCOME', 'EXPENSE'],
        message: 'Type must be either INCOME or EXPENSE',
      },
      required: [true, 'Category type is required'],
    },
    icon: {
      type: String,
      trim: true,
      default: 'Tag',
    },
    color: {
      type: String,
      trim: true,
      default: '#10B981',
    },
  },
  {
    timestamps: true,
  }
);

// Prevent duplicate category names for the same user and type
personalCategorySchema.index({ userId: 1, type: 1, name: 1 }, { unique: true });

const PersonalCategory = mongoose.model('PersonalCategory', personalCategorySchema);

export default PersonalCategory;

