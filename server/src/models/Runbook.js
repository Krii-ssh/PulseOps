import mongoose from 'mongoose';

const runbookSchema = new mongoose.Schema(
  {
    title: {
      type: String,
      required: true,
      trim: true,
      maxlength: 200,
    },
    serviceId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Service',
      required: true,
    },
    severityScope: {
      type: String,
      enum: ['P1', 'P2', 'P3', 'P4'],
    },
    summary: {
      type: String,
      default: '',
      trim: true,
    },
    steps: {
      type: String,
      required: true,
      trim: true,
    },
    tags: {
      type: [String],
      default: [],
    },
    createdBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true,
    },
  },
  { timestamps: true }
);

runbookSchema.index({ title: 'text', summary: 'text', tags: 'text' });
runbookSchema.index({ serviceId: 1 });

export const Runbook = mongoose.model('Runbook', runbookSchema);
