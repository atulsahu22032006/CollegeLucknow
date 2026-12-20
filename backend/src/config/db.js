import mongoose from 'mongoose';
import { env } from './env.js';

const READY_STATE_MAP = Object.freeze({
  0: 'disconnected',
  1: 'connected',
  2: 'connecting',
  3: 'disconnecting',
});

export const getDatabaseStatus = () => {
  return READY_STATE_MAP[mongoose.connection.readyState] || 'unknown';
};

export const connectDatabase = async () => {
  if (!env.mongodbUri) {
    throw new Error('MONGODB_URI is not defined in environment variables.');
  }

  const connection = await mongoose.connect(env.mongodbUri, {
    serverSelectionTimeoutMS: 10000,
  });

  const { host, name } = connection.connection;
  console.log(`MongoDB connected: ${host}/${name}`);

  return connection;
};

export const disconnectDatabase = async () => {
  if (mongoose.connection.readyState !== 0) {
    await mongoose.disconnect();
    console.log('MongoDB disconnected.');
  }
};
