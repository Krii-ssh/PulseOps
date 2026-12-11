import mongoose from 'mongoose';

const serviceSchema = new mongoose.Schema(
  {
    name: {
      type: String,
      required: true,
      trim: true,
      maxlength: 100,
    },
    slug: {
      type: String,
      required: true,
      unique: true,
      lowercase: true,
      trim: true,
    },
    ownerTeam: {
      type: String,
      required: true,
      trim: true,
    },
    tier: {
      type: String,
      enum: ['tier-0', 'tier-1', 'tier-2', 'tier-3'],
      default: 'tier-2',
    },
    repoUrl: {
      type: String,
      trim: true,
      default: '',
    },
    onCallEmail: {
      type: String,
      lowercase: true,
      trim: true,
      default: '',
    },
    status: {
      type: String,
      enum: ['healthy', 'degraded', 'down'],
      default: 'healthy',
    },
  },
  {
    timestamps: true,
  }
);

serviceSchema.index({ tier: 1, status: 1 });
serviceSchema.index({ ownerTeam: 1 });

export const Service = mongoose.model('Service', serviceSchema);
