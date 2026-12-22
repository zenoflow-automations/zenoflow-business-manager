import mongoose, { Schema, Document, Types } from 'mongoose';

export interface IPaymentAllocation extends Document {
  _id: Types.ObjectId;
  orgId: Types.ObjectId;
  invoiceId: Types.ObjectId;
  transactionId: Types.ObjectId;
  amountPaise: number;
  createdBy: Types.ObjectId;
  createdAt: Date;
  updatedAt: Date;
}

const paymentAllocationSchema = new Schema<IPaymentAllocation>(
  {
    orgId: {
      type: Schema.Types.ObjectId,
      ref: 'Organization',
      required: true,
      index: true,
    },
    invoiceId: {
      type: Schema.Types.ObjectId,
      ref: 'Invoice',
      required: [true, 'Invoice is required'],
      index: true,
    },
    transactionId: {
      type: Schema.Types.ObjectId,
      ref: 'Transaction',
      required: [true, 'Transaction is required'],
      index: true,
    },
    amountPaise: {
      type: Number,
      required: true,
      min: [1, 'Allocation must be at least 1 paisa'],
      validate: {
        validator: Number.isInteger,
        message: 'Allocation must be an integer (paise)',
      },
    },
    createdBy: {
      type: Schema.Types.ObjectId,
      ref: 'User',
      required: true,
    },
  },
  { timestamps: true }
);

paymentAllocationSchema.index({ orgId: 1, invoiceId: 1 });
paymentAllocationSchema.index({ orgId: 1, transactionId: 1 });

export const PaymentAllocation = mongoose.model<IPaymentAllocation>(
  'PaymentAllocation',
  paymentAllocationSchema
);
