import mongoose, { type ClientSession, type ConnectOptions } from 'mongoose';
import { config } from './index.js';
import { logger } from '../shared/logger.js';

export type DatabaseHealthState = 'connected' | 'disconnected' | 'connecting' | 'disconnecting';

let listenersRegistered = false;
let isShuttingDown = false;

function registerConnectionListeners(): void {
  if (listenersRegistered) {
    return;
  }
  listenersRegistered = true;

  mongoose.connection.on('connected', () => {
    logger.info(
      {
        db: mongoose.connection.name,
        host: mongoose.connection.host
      },
      'MongoDB connected'
    );
  });

  mongoose.connection.on('reconnected', () => {
    logger.info({ db: mongoose.connection.name }, 'MongoDB reconnected');
  });

  mongoose.connection.on('disconnected', () => {
    if (!isShuttingDown) {
      logger.warn('MongoDB disconnected unexpectedly');
    } else {
      logger.info('MongoDB disconnected');
    }
  });

  mongoose.connection.on('error', (error) => {
    logger.error({ err: error }, 'MongoDB connection error');
  });

  mongoose.connection.on('close', () => {
    logger.info('MongoDB connection closed');
  });
}

function buildConnectOptions(): ConnectOptions {
  const options: ConnectOptions = {
    maxPoolSize: config.db.maxPoolSize,
    minPoolSize: config.db.minPoolSize,
    serverSelectionTimeoutMS: config.db.connectTimeoutMs,
    socketTimeoutMS: config.db.socketTimeoutMs,
    heartbeatFrequencyMS: 10_000,
    retryWrites: true,
    w: 'majority',
    // Financial transactions and consistent post-write reads require primary.
    readPreference: 'primary'
  };

  if (config.db.replicaSet) {
    options.replicaSet = config.db.replicaSet;
  }

  return options;
}

function delay(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

export async function connectDatabase(): Promise<typeof mongoose> {
  isShuttingDown = false;
  mongoose.set('strictQuery', true);
  registerConnectionListeners();

  if (mongoose.connection.readyState === 1) {
    return mongoose;
  }

  const maxAttempts = config.db.maxRetries + 1;
  const options = buildConnectOptions();

  for (let attempt = 1; attempt <= maxAttempts; attempt += 1) {
    try {
      const connection = await mongoose.connect(config.db.uri, options);
      return connection;
    } catch (error) {
      const isLastAttempt = attempt >= maxAttempts;
      logger.error(
        {
          err: error,
          attempt,
          maxAttempts
        },
        isLastAttempt
          ? 'MongoDB connection failed after maximum retries'
          : 'MongoDB connection attempt failed; retrying'
      );

      if (isLastAttempt) {
        throw error;
      }

      const backoffMs = config.db.retryDelayMs * Math.pow(2, attempt - 1);
      await delay(Math.min(backoffMs, 30_000));
    }
  }

  throw new Error('Failed to connect to MongoDB');
}

export async function disconnectDatabase(): Promise<void> {
  isShuttingDown = true;
  if (mongoose.connection.readyState !== 0) {
    try {
      await mongoose.disconnect();
    } catch (error) {
      logger.error({ err: error }, 'Error during MongoDB disconnection');
    }
  }
}

export function getDatabaseHealth(): DatabaseHealthState {
  const states: Record<number, DatabaseHealthState> = {
    0: 'disconnected',
    1: 'connected',
    2: 'connecting',
    3: 'disconnecting'
  };
  return states[mongoose.connection.readyState] ?? 'disconnected';
}

export async function pingDatabase(): Promise<boolean> {
  try {
    if (mongoose.connection.readyState !== 1 || !mongoose.connection.db) {
      return false;
    }
    await mongoose.connection.db.admin().ping();
    return true;
  } catch (error) {
    logger.warn({ err: error }, 'MongoDB ping failed');
    return false;
  }
}

export async function withTransaction<T>(fn: (session: ClientSession) => Promise<T>): Promise<T> {
  const session = await mongoose.startSession();
  try {
    let result!: T;
    await session.withTransaction(async () => {
      result = await fn(session);
    });
    return result;
  } finally {
    await session.endSession().catch((error) => {
      logger.warn({ err: error }, 'Failed to end MongoDB session');
    });
  }
}
