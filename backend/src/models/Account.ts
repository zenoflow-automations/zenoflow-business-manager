import mongoose, { Schema, Document, Types } from 'mongoose';

export interface IAccount extends Document {
  _id: Types.ObjectId;
  orgId: Types.ObjectId;
  name: string;
  type: 'cash' | 'bank' | 'upi' | 'payment_gateway';
  openingBalancePaise: number;
  openingBalanceDate: Date;
  isActive: boolean;
  description?: string;
  createdAt: Date;
  updatedAt: Date;
}

const accountSchema = new Schema<IAccount>(
  {
    orgId: {
      type: Schema.Types.ObjectId,
      ref: 'Organization',
      required: true,
      index: true,
    },
    name: {
      type: String,
      required: [true, 'Account name is required'],
      trim: true,
      maxlength: 200,
    },
    type: {
      type: String,
      required: true,
      enum: {
        values: ['cash', 'bank', 'upi', 'payment_gateway'],
        message: '{VALUE} is not a valid account type',
      },
    },
    openingBalancePaise: {
      type: Number,
      required: true,
      default: 0,
      validate: {
        validator: Number.isInteger,
        message: 'Opening balance must be an integer (paise)',
      },
    },
    openingBalanceDate: {
      type: Date,
      required: true,
    },
    isActive: { type: Boolean, default: true },
    description: { type: String, trim: true, maxlength: 500 },
  },
  { timestamps: true }
);

accountSchema.index({ orgId: 1, name: 1 }, { unique: true });

export const Account = mongoose.model<IAccount>('Account', accountSchema);
