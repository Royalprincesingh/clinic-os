import { Redis, type RedisOptions } from 'ioredis';
import { config } from './index.js';
import { logger } from '../shared/logger.js';

let redisClient: Redis | null = null;
let publisherClient: Redis | null = null;
let subscriberClient: Redis | null = null;

function createRedisOptions(enablePrefix = true): RedisOptions {
  return {
    ...(enablePrefix ? { keyPrefix: config.redis.keyPrefix } : {}),
    maxRetriesPerRequest: null,
    enableReadyCheck: true,
    lazyConnect: true,
    retryStrategy(times: number): number | null {
      if (times > config.redis.maxRetries) {
        logger.error({ attempts: times }, 'Redis max reconnection attempts reached');
        return null;
      }
      const delay = Math.min(config.redis.retryDelayMs * Math.pow(2, times - 1), 15_000);
      return delay;
    },
    reconnectOnError(err: Error): boolean {
      const targetErrors = ['READONLY', 'ECONNRESET', 'ETIMEDOUT'];
      return targetErrors.some((code) => err.message.includes(code));
    }
  };
}

function attachRedisListeners(client: Redis, role: string): void {
  client.on('connect', () => {
    logger.info({ role }, 'Redis connected');
  });
  client.on('ready', () => {
    logger.info({ role }, 'Redis ready');
  });
  client.on('reconnecting', (delayMs: number) => {
    logger.warn({ role, delayMs }, 'Redis reconnecting');
  });
  client.on('close', () => {
    logger.info({ role }, 'Redis connection closed');
  });
  client.on('error', (error: Error) => {
    logger.error({ err: error, role }, 'Redis connection error');
  });
}

export function getRedisClient(): Redis {
  if (!redisClient) {
    redisClient = new Redis(config.redis.url, createRedisOptions(true));
    attachRedisListeners(redisClient, 'primary');
  }
  return redisClient;
}

export function getRedisPublisher(): Redis {
  if (!publisherClient) {
    publisherClient = new Redis(config.redis.url, createRedisOptions(false));
    attachRedisListeners(publisherClient, 'publisher');
  }
  return publisherClient;
}

export function getRedisSubscriber(): Redis {
  if (!subscriberClient) {
    subscriberClient = new Redis(config.redis.url, createRedisOptions(false));
    attachRedisListeners(subscriberClient, 'subscriber');
  }
  return subscriberClient;
}

export function isRedisReady(): boolean {
  return redisClient?.status === 'ready';
}

export async function connectRedis(): Promise<void> {
  const client = getRedisClient();
  if (client.status === 'wait') {
    await client.connect();
  }
}

export async function disconnectRedis(): Promise<void> {
  const clients = [
    { ref: subscriberClient, clear: () => { subscriberClient = null; } },
    { ref: publisherClient, clear: () => { publisherClient = null; } },
    { ref: redisClient, clear: () => { redisClient = null; } }
  ];

  await Promise.allSettled(
    clients.map(async ({ ref, clear }) => {
      if (!ref) return;
      try {
        if (ref.status !== 'end') {
          await ref.quit();
        }
      } catch {
        ref.disconnect();
      } finally {
        clear();
      }
    })
  );
}

export async function pingRedis(): Promise<boolean> {
  try {
    const client = getRedisClient();
    if (client.status !== 'ready') {
      return false;
    }
    const res = await client.ping();
    return res === 'PONG';
  } catch (error) {
    logger.warn({ err: error }, 'Redis ping failed');
    return false;
  }
}

// ============================================================================
// Pub/Sub Helpers
// ============================================================================

export async function publishEvent(channel: string, payload: unknown): Promise<number> {
  try {
    const pub = getRedisPublisher();
    if (pub.status === 'wait') {
      await pub.connect();
    }
    const message = typeof payload === 'string' ? payload : JSON.stringify(payload);
    return await pub.publish(`${config.redis.keyPrefix}${channel}`, message);
  } catch (error) {
    logger.error({ err: error, channel }, 'Failed to publish Redis event');
    return 0;
  }
}

export async function subscribeChannel<T = unknown>(
  channel: string,
  handler: (payload: T, rawChannel: string) => void | Promise<void>
): Promise<() => Promise<void>> {
  const sub = getRedisSubscriber();
  if (sub.status === 'wait') {
    await sub.connect();
  }

  const fullChannel = `${config.redis.keyPrefix}${channel}`;

  const listener = (incomingChannel: string, message: string): void => {
    if (incomingChannel !== fullChannel) return;
    try {
      const parsed = JSON.parse(message) as T;
      void Promise.resolve(handler(parsed, incomingChannel)).catch((err) => {
        logger.error({ err, channel }, 'Redis subscriber handler failed');
      });
    } catch {
      void Promise.resolve(handler(message as unknown as T, incomingChannel)).catch((err) => {
        logger.error({ err, channel }, 'Redis subscriber handler failed');
      });
    }
  };

  sub.on('message', listener);
  await sub.subscribe(fullChannel);

  return async () => {
    sub.off('message', listener);
    if (sub.status === 'ready') {
      await sub.unsubscribe(fullChannel).catch(() => undefined);
    }
  };
}

// ============================================================================
// Cache Helpers (Defensive: degrade gracefully when Redis is unavailable)
// ============================================================================

export async function cacheGet<T>(key: string): Promise<T | null> {
  try {
    if (!isRedisReady()) return null;
    const raw = await getRedisClient().get(key);
    if (raw === null) return null;
    return JSON.parse(raw) as T;
  } catch (error) {
    logger.warn({ err: error, key }, 'Redis cacheGet failed');
    return null;
  }
}

export async function cacheSet(key: string, value: unknown, ttlSeconds = 300): Promise<boolean> {
  try {
    if (!isRedisReady()) return false;
    const serialized = JSON.stringify(value);
    if (ttlSeconds > 0) {
      await getRedisClient().set(key, serialized, 'EX', ttlSeconds);
    } else {
      await getRedisClient().set(key, serialized);
    }
    return true;
  } catch (error) {
    logger.warn({ err: error, key }, 'Redis cacheSet failed');
    return false;
  }
}

export async function cacheDel(key: string | string[]): Promise<number> {
  try {
    if (!isRedisReady()) return 0;
    const keys = Array.isArray(key) ? key : [key];
    if (keys.length === 0) return 0;
    return await getRedisClient().del(...keys);
  } catch (error) {
    logger.warn({ err: error, key }, 'Redis cacheDel failed');
    return 0;
  }
}

export async function cacheDelPattern(pattern: string): Promise<number> {
  try {
    if (!isRedisReady()) return 0;
    const client = getRedisClient();
    const matchPattern = `${config.redis.keyPrefix}${pattern}`;
    let cursor = '0';
    let deleted = 0;

    do {
      const [nextCursor, keys] = await client.scan(cursor, 'MATCH', matchPattern, 'COUNT', 100);
      cursor = nextCursor;
      if (keys.length > 0) {
        const unprefixed = keys.map((k) =>
          k.startsWith(config.redis.keyPrefix) ? k.slice(config.redis.keyPrefix.length) : k
        );
        deleted += await client.del(...unprefixed);
      }
    } while (cursor !== '0');

    return deleted;
  } catch (error) {
    logger.warn({ err: error, pattern }, 'Redis cacheDelPattern failed');
    return 0;
  }
}

export async function cacheGetOrSet<T>(
  key: string,
  ttlSeconds: number,
  fetcher: () => Promise<T>
): Promise<T> {
  const cached = await cacheGet<T>(key);
  if (cached !== null) {
    return cached;
  }
  const fresh = await fetcher();
  await cacheSet(key, fresh, ttlSeconds);
  return fresh;
}
