import mongoose, { Schema, Document, Types } from 'mongoose';

export type InvoiceStatus = 'draft' | 'sent' | 'partially_paid' | 'paid' | 'overdue' | 'cancelled';

export interface IInvoice extends Document {
  _id: Types.ObjectId;
  orgId: Types.ObjectId;
  invoiceNumber: string;
  clientId: Types.ObjectId;
  projectId?: Types.ObjectId;
  invoiceDate: Date;
  dueDate: Date;
  totalPaise: number;
  status: InvoiceStatus;
  notes?: string;
  createdBy: Types.ObjectId;
  createdAt: Date;
  updatedAt: Date;
}

const invoiceSchema = new Schema<IInvoice>(
  {
    orgId: {
      type: Schema.Types.ObjectId,
      ref: 'Organization',
      required: true,
      index: true,
    },
    invoiceNumber: {
      type: String,
      required: [true, 'Invoice number is required'],
      trim: true,
      maxlength: 50,
    },
    clientId: {
      type: Schema.Types.ObjectId,
      ref: 'Client',
      required: [true, 'Client is required'],
      index: true,
    },
    projectId: {
      type: Schema.Types.ObjectId,
      ref: 'Project',
      index: true,
    },
    invoiceDate: {
      type: Date,
      required: [true, 'Invoice date is required'],
    },
    dueDate: {
      type: Date,
      required: [true, 'Due date is required'],
    },
    totalPaise: {
      type: Number,
      required: true,
      min: [1, 'Invoice total must be at least 1 paisa'],
      validate: {
        validator: Number.isInteger,
        message: 'Total must be an integer (paise)',
      },
    },
    status: {
      type: String,
      required: true,
      enum: {
        values: ['draft', 'sent', 'partially_paid', 'paid', 'overdue', 'cancelled'],
        message: '{VALUE} is not a valid invoice status',
      },
      default: 'draft',
    },
    notes: { type: String, trim: true, maxlength: 2000 },
    createdBy: {
      type: Schema.Types.ObjectId,
      ref: 'User',
      required: true,
    },
  },
  { timestamps: true }
);

invoiceSchema.index({ orgId: 1, invoiceNumber: 1 }, { unique: true });
invoiceSchema.index({ orgId: 1, status: 1, dueDate: 1 });
invoiceSchema.index({ orgId: 1, clientId: 1 });

export const Invoice = mongoose.model<IInvoice>('Invoice', invoiceSchema);
