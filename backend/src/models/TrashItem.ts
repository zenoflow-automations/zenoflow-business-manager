import mongoose, { Schema, Document, Types } from 'mongoose';

export type TrashEntityType = 'account' | 'client' | 'project' | 'invoice' | 'transaction';

export interface ITrashItem extends Document {
  orgId: Types.ObjectId;
  entityType: TrashEntityType;
  entityId: string;
  label: string;
  data: Record<string, any>;
  deletedBy: Types.ObjectId;
  deletedByName?: string;
  expiresAt: Date;
  createdAt: Date;
}

const trashItemSchema = new Schema<ITrashItem>(
  {
    orgId: {
      type: Schema.Types.ObjectId,
      ref: 'Organization',
      required: true,
      index: true,
    },
    entityType: {
      type: String,
      enum: ['account', 'client', 'project', 'invoice', 'transaction'],
      required: true,
      index: true,
    },
    entityId: {
      type: String,
      required: true,
    },
    label: {
      type: String,
      required: true,
      trim: true,
    },
    data: {
      type: Schema.Types.Mixed,
      required: true,
    },
    deletedBy: {
      type: Schema.Types.ObjectId,
      ref: 'User',
      required: true,
    },
    deletedByName: {
      type: String,
    },
    expiresAt: {
      type: Date,
      required: true,
      default: () => new Date(Date.now() + 7 * 24 * 60 * 60 * 1000), // 7 days
      index: { expires: 0 }, // MongoDB TTL auto-delete when expiresAt is reached
    },
  },
  {
    timestamps: { createdAt: true, updatedAt: false },
  }
);

export const TrashItem = mongoose.model<ITrashItem>('TrashItem', trashItemSchema);
