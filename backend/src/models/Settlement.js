import mongoose from 'mongoose';

const settlementSchema = new mongoose.Schema(
  {
    groupId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Group',
      required: [true, 'Group ID is required'],
      index: true,
    },
    payerId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: [true, 'Payer is required'],
    },
    payeeId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: [true, 'Payee is required'],
      validate: {
        validator: function (val) {
          return !this.payerId || this.payerId.toString() !== val.toString();
        },
        message: 'Payer and payee cannot be the same user',
      },
    },
    amountPaise: {
      type: Number,
      required: [true, 'Settlement amount is required'],
      min: [1, 'Settlement must be at least 1 paisa'],
      validate: {
        validator: Number.isInteger,
        message: 'Settlement amount must be an integer in paise/cents',
      },
    },
    paymentMethod: {
      type: String,
      enum: ['UPI', 'Cash', 'Bank', 'Bank Transfer', 'Other'],
      default: 'UPI',
    },
    proofUrl: {
      type: String,
      default: '',
    },
    notes: {
      type: String,
      trim: true,
      maxlength: [300, 'Notes cannot exceed 300 characters'],
      default: '',
    },
    settledAt: {
      type: Date,
      default: Date.now,
    },
    isReversed: {
      type: Boolean,
      default: false,
    },
    reversedAt: {
      type: Date,
    },
    reversedBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
    },
    reversalReason: {
      type: String,
      default: '',
    },
  },
  {
    timestamps: true,
  }
);

settlementSchema.index({ groupId: 1, settledAt: -1 });
settlementSchema.index({ groupId: 1, isReversed: 1 });

const Settlement = mongoose.model('Settlement', settlementSchema);

export default Settlement;
