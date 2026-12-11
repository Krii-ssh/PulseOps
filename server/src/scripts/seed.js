import bcrypt from 'bcryptjs';
import mongoose from 'mongoose';
import { connectDB } from '../config/db.js';
import { Service } from '../models/Service.js';
import { User } from '../models/User.js';

const SEED_USERS = [
  {
    name: 'PulseOps Admin',
    email: 'admin@pulseops.dev',
    role: 'admin',
    password: 'Password123!',
  },
  {
    name: 'On-Call Responder',
    email: 'responder@pulseops.dev',
    role: 'responder',
    password: 'Password123!',
  },
];

const SEED_SERVICES = [
  {
    name: 'Auth Gateway',
    slug: 'auth-gateway',
    ownerTeam: 'Platform Identity',
    tier: 'tier-0',
    repoUrl: 'https://github.com/pulseops/auth-gateway',
    onCallEmail: 'identity-oncall@pulseops.dev',
    status: 'healthy',
  },
  {
    name: 'Billing Worker',
    slug: 'billing-worker',
    ownerTeam: 'Revenue Core',
    tier: 'tier-1',
    repoUrl: 'https://github.com/pulseops/billing-worker',
    onCallEmail: 'billing-oncall@pulseops.dev',
    status: 'degraded',
  },
  {
    name: 'Telemetry Ingestor',
    slug: 'telemetry-ingestor',
    ownerTeam: 'Observability',
    tier: 'tier-2',
    repoUrl: 'https://github.com/pulseops/telemetry-ingestor',
    onCallEmail: 'obs-oncall@pulseops.dev',
    status: 'healthy',
  },
];

async function seed() {
  try {
    await connectDB();

    for (const userData of SEED_USERS) {
      const passwordHash = await bcrypt.hash(userData.password, 12);
      await User.findOneAndUpdate(
        { email: userData.email },
        {
          $setOnInsert: {
            name: userData.name,
            email: userData.email,
            role: userData.role,
            passwordHash,
          },
        },
        { upsert: true, new: true }
      );
    }

    for (const serviceData of SEED_SERVICES) {
      await Service.findOneAndUpdate(
        { slug: serviceData.slug },
        { $setOnInsert: serviceData },
        { upsert: true, new: true }
      );
    }

    console.log('Seed completed: 2 users and 3 services ensured.');
  } catch (err) {
    console.error('Seed failed:', err);
    process.exitCode = 1;
  } finally {
    await mongoose.connection.close();
  }
}

seed();
