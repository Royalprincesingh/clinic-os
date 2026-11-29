import type { Server as HttpServer } from 'node:http';
import { Server as SocketIOServer } from 'socket.io';
import { env } from '../config/env.js';
import { logger } from './logger.js';

let io: SocketIOServer | null = null;

export function initSocketServer(httpServer: HttpServer): SocketIOServer {
  io = new SocketIOServer(httpServer, {
    cors: {
      origin: env.corsOrigins,
      credentials: true
    },
    transports: ['websocket', 'polling']
  });

  io.on('connection', (socket) => {
    const tenantId = socket.handshake.auth?.tenantId as string | undefined;
    const branchId = socket.handshake.auth?.branchId as string | undefined;

    if (tenantId && branchId) {
      void socket.join(`tenant:${tenantId}:branch:${branchId}`);
    }

    logger.debug({ socketId: socket.id, tenantId, branchId }, 'Socket connected');

    socket.on('disconnect', (reason) => {
      logger.debug({ socketId: socket.id, reason }, 'Socket disconnected');
    });
  });

  return io;
}

export function getSocketServer(): SocketIOServer | null {
  return io;
}

export function emitToBranch(
  tenantId: string,
  branchId: string,
  event: string,
  payload: unknown
): void {
  try {
    io?.to(`tenant:${tenantId}:branch:${branchId}`).emit(event, payload);
  } catch (error) {
    logger.error({ err: error, event, tenantId, branchId }, 'Failed to emit socket event');
  }
}
