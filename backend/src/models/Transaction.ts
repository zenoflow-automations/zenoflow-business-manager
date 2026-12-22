import mongoose, { Schema, Document, Types } from 'mongoose';

export type TransactionType = 'income' | 'expense' | 'transfer' | 'reversal';

export interface ITransaction extends Document {
  _id: Types.ObjectId;
  orgId: Types.ObjectId;
  txnDate: Date;
  type: TransactionType;
  amountPaise: number;
  categoryId?: Types.ObjectId;
  accountId: Types.ObjectId;
  destAccountId?: Types.ObjectId; // only for transfers
  clientId?: Types.ObjectId;
  projectId?: Types.ObjectId;
  paymentMethod?: string;
  referenceNumber?: string;
  description?: string;
  notes?: string;
  isVoided: boolean;
  voidedByTxnId?: Types.ObjectId;
  reversesTransactionId?: Types.ObjectId; // for reversal type
  idempotencyKey?: string;
  createdBy: Types.ObjectId;
  createdAt: Date;
  updatedAt: Date;
}

const transactionSchema = new Schema<ITransaction>(
  {
    orgId: {
      type: Schema.Types.ObjectId,
      ref: 'Organization',
      required: true,
      index: true,
    },
    txnDate: {
      type: Date,
      required: [true, 'Transaction date is required'],
    },
    type: {
      type: String,
      required: true,
      enum: {
        values: ['income', 'expense', 'transfer', 'reversal'],
        message: '{VALUE} is not a valid transaction type',
      },
    },
    amountPaise: {
      type: Number,
      required: true,
      min: [1, 'Amount must be at least 1 paisa'],
      validate: {
        validator: Number.isInteger,
        message: 'Amount must be an integer (paise)',
      },
    },
    categoryId: {
      type: Schema.Types.ObjectId,
      ref: 'Category',
    },
    accountId: {
      type: Schema.Types.ObjectId,
      ref: 'Account',
      required: [true, 'Account is required'],
      index: true,
    },
    destAccountId: {
      type: Schema.Types.ObjectId,
      ref: 'Account',
    },
    clientId: {
      type: Schema.Types.ObjectId,
      ref: 'Client',
      index: true,
    },
    projectId: {
      type: Schema.Types.ObjectId,
      ref: 'Project',
      index: true,
    },
    paymentMethod: {
      type: String,
      trim: true,
      maxlength: 100,
    },
    referenceNumber: {
      type: String,
      trim: true,
      maxlength: 100,
    },
    description: {
      type: String,
      trim: true,
      maxlength: 500,
    },
    notes: {
      type: String,
      trim: true,
      maxlength: 2000,
    },
    isVoided: { type: Boolean, default: false },
    voidedByTxnId: {
      type: Schema.Types.ObjectId,
      ref: 'Transaction',
    },
    reversesTransactionId: {
      type: Schema.Types.ObjectId,
      ref: 'Transaction',
    },
    idempotencyKey: {
      type: String,
      trim: true,
    },
    createdBy: {
      type: Schema.Types.ObjectId,
      ref: 'User',
      required: true,
    },
  },
  { timestamps: true }
);

// Prevent duplicate submissions
transactionSchema.index(
  { orgId: 1, idempotencyKey: 1 },
  { unique: true, partialFilterExpression: { idempotencyKey: { $type: 'string' } } }
);

// Common query indexes
transactionSchema.index({ orgId: 1, txnDate: -1 });
transactionSchema.index({ orgId: 1, type: 1, txnDate: -1 });
transactionSchema.index({ orgId: 1, accountId: 1, txnDate: -1 });
transactionSchema.index({ orgId: 1, categoryId: 1, txnDate: -1 });
transactionSchema.index({ orgId: 1, projectId: 1 });
transactionSchema.index({ orgId: 1, clientId: 1 });

export const Transaction = mongoose.model<ITransaction>('Transaction', transactionSchema);
