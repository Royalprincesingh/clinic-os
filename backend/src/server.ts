import './config/loadEnv.js';
import http from 'node:http';
import { createApp } from './app.js';
import { connectDatabase, disconnectDatabase } from './config/database.js';
import { config } from './config/index.js';
import { connectRedis, disconnectRedis } from './config/redis.js';
import { closeSocketServer, initSocketServer } from './config/socket.js';
import { startBackgroundWorkers, stopBackgroundWorkers } from './jobs/index.js';
import { logger } from './shared/logger.js';

const app = createApp();
const server = http.createServer(app);

let isShuttingDown = false;

async function bootstrap(): Promise<void> {
  await connectDatabase();

  try {
    await connectRedis();
    startBackgroundWorkers();
  } catch (error) {
    logger.warn({ err: error }, 'Redis unavailable at startup; background workers deferred');
  }

  initSocketServer(server);

  await new Promise<void>((resolve) => {
    server.listen(config.app.port, () => {
      logger.info(
        {
          port: config.app.port,
          env: config.app.nodeEnv,
          apiPrefix: config.app.apiPrefix
        },
        `${config.app.name} API listening`
      );
      resolve();
    });
  });
}

async function shutdown(signal: string, exitCode = 0): Promise<void> {
  if (isShuttingDown) {
    return;
  }
  isShuttingDown = true;

  logger.info({ signal }, 'Shutting down Clinic OS API gracefully');

  const forceExitTimer = setTimeout(() => {
    logger.error('Graceful shutdown timed out; forcing exit');
    process.exit(1);
  }, 15_000);
  forceExitTimer.unref();

  try {
    await closeSocketServer();

    if (server.listening) {
      await new Promise<void>((resolve, reject) => {
        server.close((err) => {
          if (err) {
            reject(err);
            return;
          }
          resolve();
        });
      });
    }

    await Promise.allSettled([stopBackgroundWorkers(), disconnectRedis(), disconnectDatabase()]);
    clearTimeout(forceExitTimer);
    logger.info('Clinic OS API shutdown complete');
    process.exit(exitCode);
  } catch (error) {
    clearTimeout(forceExitTimer);
    logger.error({ err: error }, 'Error during graceful shutdown');
    process.exit(1);
  }
}

process.on('SIGINT', () => {
  void shutdown('SIGINT', 0);
});

process.on('SIGTERM', () => {
  void shutdown('SIGTERM', 0);
});

process.on('unhandledRejection', (reason) => {
  logger.error({ err: reason }, 'Unhandled promise rejection');
  if (config.app.isProduction && !isShuttingDown) {
    void shutdown('unhandledRejection', 1);
  }
});

process.on('uncaughtException', (error) => {
  logger.fatal({ err: error }, 'Uncaught exception');
  if (!isShuttingDown) {
    void shutdown('uncaughtException', 1);
  }
});

if (!config.app.isTest) {
  bootstrap().catch((error) => {
    logger.fatal({ err: error }, 'Failed to start Clinic OS API');
    process.exit(1);
  });
}

export { app, server, bootstrap, shutdown };
