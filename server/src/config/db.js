import mongoose from 'mongoose';
import { env } from './env.js';

let shutdownRegistered = false;

/**
 * Connect to MongoDB and register graceful shutdown hooks once.
 */
export async function connectDB() {
  await mongoose.connect(env.MONGODB_URI);
  console.log(`MongoDB connected: ${mongoose.connection.host}`);

  if (!shutdownRegistered) {
    shutdownRegistered = true;

    const shutdown = async (signal) => {
      console.log(`Received ${signal}. Closing MongoDB connection...`);
      await mongoose.connection.close();
      process.exit(0);
    };

    process.once('SIGINT', () => shutdown('SIGINT'));
    process.once('SIGTERM', () => shutdown('SIGTERM'));
  }
}

export function getDbConnectionState() {
  const states = {
    0: 'disconnected',
    1: 'connected',
    2: 'connecting',
    3: 'disconnecting',
  };
  return states[mongoose.connection.readyState] ?? 'unknown';
}
