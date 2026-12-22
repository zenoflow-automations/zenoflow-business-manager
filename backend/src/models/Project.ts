import mongoose, { Schema, Document, Types } from 'mongoose';

export type ProjectStatus = 'planning' | 'in_progress' | 'on_hold' | 'completed' | 'cancelled';

export interface IProject extends Document {
  _id: Types.ObjectId;
  orgId: Types.ObjectId;
  clientId: Types.ObjectId;
  name: string;
  type?: string;
  agreedPricePaise: number;
  startDate?: Date;
  expectedCompletion?: Date;
  actualCompletion?: Date;
  status: ProjectStatus;
  description?: string;
  notes?: string;
  isActive: boolean;
  createdAt: Date;
  updatedAt: Date;
}

const projectSchema = new Schema<IProject>(
  {
    orgId: {
      type: Schema.Types.ObjectId,
      ref: 'Organization',
      required: true,
      index: true,
    },
    clientId: {
      type: Schema.Types.ObjectId,
      ref: 'Client',
      required: [true, 'Client is required'],
      index: true,
    },
    name: {
      type: String,
      required: [true, 'Project name is required'],
      trim: true,
      maxlength: 300,
    },
    type: { type: String, trim: true, maxlength: 100 },
    agreedPricePaise: {
      type: Number,
      required: true,
      default: 0,
      min: 0,
      validate: {
        validator: Number.isInteger,
        message: 'Agreed price must be an integer (paise)',
      },
    },
    startDate: { type: Date },
    expectedCompletion: { type: Date },
    actualCompletion: { type: Date },
    status: {
      type: String,
      required: true,
      enum: {
        values: ['planning', 'in_progress', 'on_hold', 'completed', 'cancelled'],
        message: '{VALUE} is not a valid project status',
      },
      default: 'planning',
    },
    description: { type: String, trim: true, maxlength: 2000 },
    notes: { type: String, trim: true, maxlength: 2000 },
    isActive: { type: Boolean, default: true },
  },
  { timestamps: true }
);

projectSchema.index({ orgId: 1, clientId: 1 });
projectSchema.index({ orgId: 1, status: 1 });
projectSchema.index({ orgId: 1, name: 1 }, { unique: true });

export const Project = mongoose.model<IProject>('Project', projectSchema);
