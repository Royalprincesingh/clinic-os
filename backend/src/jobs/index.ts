import { Queue, Worker, type Job } from 'bullmq';
import { env } from '../config/env.js';
import { logger } from '../shared/logger.js';

export const QUEUE_NAMES = {
  NOTIFICATIONS: 'notifications',
  FOLLOWUP_REMINDERS: 'followup-reminders',
  REPORTS: 'reports'
} as const;

export interface NotificationJobPayload {
  tenantId: string;
  branchId: string;
  recipientId: string;
  channel: 'email' | 'sms' | 'whatsapp' | 'in_app';
  template: string;
  data: Record<string, unknown>;
}

const connection = {
  url: env.REDIS_URL
};

let notificationsQueue: Queue<NotificationJobPayload> | null = null;
let notificationsWorker: Worker<NotificationJobPayload> | null = null;

export function getNotificationsQueue(): Queue<NotificationJobPayload> {
  if (!notificationsQueue) {
    notificationsQueue = new Queue<NotificationJobPayload>(QUEUE_NAMES.NOTIFICATIONS, {
      connection,
      prefix: env.REDIS_KEY_PREFIX
    });
  }
  return notificationsQueue;
}

export function startBackgroundWorkers(): void {
  if (notificationsWorker) {
    return;
  }

  notificationsWorker = new Worker<NotificationJobPayload>(
    QUEUE_NAMES.NOTIFICATIONS,
    async (job: Job<NotificationJobPayload>) => {
      logger.info(
        { jobId: job.id, channel: job.data.channel, tenantId: job.data.tenantId },
        'Processing notification job'
      );
    },
    {
      connection,
      prefix: env.REDIS_KEY_PREFIX,
      concurrency: env.BULLMQ_CONCURRENCY
    }
  );

  notificationsWorker.on('failed', (job, error) => {
    logger.error({ jobId: job?.id, err: error }, 'Notification worker job failed');
  });
}

export async function stopBackgroundWorkers(): Promise<void> {
  await Promise.allSettled([
    notificationsWorker?.close(),
    notificationsQueue?.close()
  ]);
  notificationsWorker = null;
  notificationsQueue = null;
}
