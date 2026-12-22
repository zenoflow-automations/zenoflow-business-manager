import mongoose, { Schema, Document, Types } from 'mongoose';

export interface ICategory extends Document {
  _id: Types.ObjectId;
  orgId: Types.ObjectId;
  name: string;
  type: 'income' | 'expense';
  isActive: boolean;
  isDefault: boolean;
  createdAt: Date;
  updatedAt: Date;
}

const categorySchema = new Schema<ICategory>(
  {
    orgId: {
      type: Schema.Types.ObjectId,
      ref: 'Organization',
      required: true,
      index: true,
    },
    name: {
      type: String,
      required: [true, 'Category name is required'],
      trim: true,
      maxlength: 200,
    },
    type: {
      type: String,
      required: true,
      enum: {
        values: ['income', 'expense'],
        message: '{VALUE} is not a valid category type',
      },
    },
    isActive: { type: Boolean, default: true },
    isDefault: { type: Boolean, default: false },
  },
  { timestamps: true }
);

categorySchema.index({ orgId: 1, name: 1, type: 1 }, { unique: true });

// Default expense categories
export const DEFAULT_EXPENSE_CATEGORIES = [
  'Developer Payments',
  'Domain & Hosting',
  'Advertising & Marketing',
  'Software & AI Tools',
  'Client Refunds',
  'Travel',
  'Office Expenses',
  'Bank Charges',
  'Equipment',
  'Other',
];

// Default income categories
export const DEFAULT_INCOME_CATEGORIES = [
  'Project Payment',
  'Consulting',
  'Maintenance & Support',
  'Other Income',
];

export const Category = mongoose.model<ICategory>('Category', categorySchema);
