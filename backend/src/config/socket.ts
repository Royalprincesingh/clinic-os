import type { Server as HttpServer } from 'node:http';
import jwt from 'jsonwebtoken';
import { Server as SocketIOServer, type Socket } from 'socket.io';
import type { UserRole } from '@clinic-os/shared-types';
import { getPermissionsForRole } from '@clinic-os/permissions';
import { config } from './index.js';
import { logger } from '../shared/logger.js';

export interface SocketUserContext {
  userId: string;
  clinicId: string;
  branchIds: string[];
  activeBranchId?: string;
  role: UserRole;
  permissions: string[];
  email?: string;
  name?: string;
}

interface SocketTokenPayload {
  sub?: string;
  userId?: string;
  clinicId?: string;
  tenantId?: string;
  branchIds?: string[];
  branchId?: string;
  role: UserRole;
  permissions?: string[];
  email?: string;
  name?: string;
}

let io: SocketIOServer | null = null;

function parseCookies(cookieHeader?: string): Record<string, string> {
  const cookies: Record<string, string> = {};
  if (!cookieHeader) return cookies;

  for (const part of cookieHeader.split(';')) {
    const idx = part.indexOf('=');
    if (idx === -1) continue;
    const key = part.slice(0, idx).trim();
    const val = part.slice(idx + 1).trim();
    if (key) {
      cookies[key] = decodeURIComponent(val);
    }
  }
  return cookies;
}

function extractSocketToken(socket: Socket): string | undefined {
  const authToken = socket.handshake.auth?.token;
  if (typeof authToken === 'string' && authToken.trim()) {
    return authToken.startsWith('Bearer ') ? authToken.slice(7).trim() : authToken.trim();
  }

  const headerAuth = socket.handshake.headers.authorization;
  if (typeof headerAuth === 'string' && headerAuth.startsWith('Bearer ')) {
    return headerAuth.slice(7).trim();
  }

  const cookies = parseCookies(socket.handshake.headers.cookie);
  if (cookies.accessToken) {
    return cookies.accessToken;
  }

  return undefined;
}

function clinicRoom(clinicId: string): string {
  return `clinic:${clinicId}`;
}

function branchRoom(clinicId: string, branchId: string): string {
  return `clinic:${clinicId}:branch:${branchId}`;
}

function legacyBranchRoom(tenantId: string, branchId: string): string {
  return `tenant:${tenantId}:branch:${branchId}`;
}

function userRoom(userId: string): string {
  return `user:${userId}`;
}

export function initSocketServer(httpServer: HttpServer): SocketIOServer {
  if (io) {
    return io;
  }

  io = new SocketIOServer(httpServer, {
    cors: {
      origin: config.cors.origins,
      credentials: true
    },
    transports: ['websocket', 'polling'],
    pingTimeout: 20_000,
    pingInterval: 25_000,
    connectionStateRecovery: {
      maxDisconnectionDuration: 2 * 60 * 1000,
      skipMiddlewares: false
    }
  });

  // Socket authentication middleware
  io.use((socket, next) => {
    try {
      const token = extractSocketToken(socket);
      if (!token) {
        next(new Error('UNAUTHORIZED: Authentication token required'));
        return;
      }

      const decoded = jwt.verify(token, config.auth.jwtAccessSecret) as SocketTokenPayload;
      const userId = decoded.userId ?? decoded.sub;
      const clinicId = decoded.clinicId ?? decoded.tenantId;

      if (!userId || !clinicId || !decoded.role) {
        next(new Error('UNAUTHORIZED: Invalid token claims'));
        return;
      }

      const branchIds = Array.isArray(decoded.branchIds) && decoded.branchIds.length > 0
        ? decoded.branchIds
        : decoded.branchId
          ? [decoded.branchId]
          : [];

      const requestedBranch =
        (socket.handshake.auth?.branchId as string | undefined)?.trim() ||
        decoded.branchId ||
        branchIds[0];

      if (
        requestedBranch &&
        branchIds.length > 0 &&
        decoded.role !== 'clinic_owner' &&
        !branchIds.includes(requestedBranch)
      ) {
        next(new Error('FORBIDDEN: Branch access denied'));
        return;
      }

      const permissions = decoded.permissions?.length
        ? decoded.permissions
        : [...getPermissionsForRole(decoded.role)];

      const userCtx: SocketUserContext = {
        userId,
        clinicId,
        branchIds,
        activeBranchId: requestedBranch,
        role: decoded.role,
        permissions,
        email: decoded.email,
        name: decoded.name
      };

      socket.data.user = userCtx;
      next();
    } catch (error) {
      logger.warn({ err: error, socketId: socket.id }, 'Socket authentication failed');
      next(new Error('UNAUTHORIZED: Invalid or expired authentication token'));
    }
  });

  io.on('connection', (socket) => {
    const user = socket.data.user as SocketUserContext | undefined;
    if (!user) {
      socket.disconnect(true);
      return;
    }

    // Join tenant-aware rooms
    void socket.join(userRoom(user.userId));
    void socket.join(clinicRoom(user.clinicId));
    void socket.join(`tenant:${user.clinicId}`);

    if (user.activeBranchId) {
      void socket.join(branchRoom(user.clinicId, user.activeBranchId));
      void socket.join(legacyBranchRoom(user.clinicId, user.activeBranchId));
    }

    logger.debug(
      {
        socketId: socket.id,
        userId: user.userId,
        clinicId: user.clinicId,
        branchId: user.activeBranchId,
        recovered: socket.recovered
      },
      'Socket connected'
    );

    socket.emit('connection:ready', {
      socketId: socket.id,
      recovered: socket.recovered,
      clinicId: user.clinicId,
      branchId: user.activeBranchId
    });

    // Allow authenticated user to switch active branch room within permitted branches
    socket.on('branch:switch', (payload: { branchId?: string }, ack?: (res: unknown) => void) => {
      try {
        const nextBranchId = payload?.branchId?.trim();
        if (!nextBranchId) {
          ack?.({ ok: false, error: 'branchId is required' });
          return;
        }

        const hasAccess =
          user.role === 'clinic_owner' ||
          user.branchIds.includes(nextBranchId);

        if (!hasAccess) {
          ack?.({ ok: false, error: 'Branch access denied' });
          return;
        }

        if (user.activeBranchId) {
          void socket.leave(branchRoom(user.clinicId, user.activeBranchId));
          void socket.leave(legacyBranchRoom(user.clinicId, user.activeBranchId));
        }

        user.activeBranchId = nextBranchId;
        void socket.join(branchRoom(user.clinicId, nextBranchId));
        void socket.join(legacyBranchRoom(user.clinicId, nextBranchId));

        ack?.({ ok: true, branchId: nextBranchId });
      } catch (error) {
        logger.error({ err: error, socketId: socket.id }, 'Error handling branch:switch');
        ack?.({ ok: false, error: 'Failed to switch branch' });
      }
    });

    socket.on('disconnect', (reason) => {
      logger.debug(
        { socketId: socket.id, userId: user.userId, clinicId: user.clinicId, reason },
        'Socket disconnected'
      );
    });

    socket.on('error', (error) => {
      logger.error({ err: error, socketId: socket.id, userId: user.userId }, 'Socket error');
    });
  });

  return io;
}

export function getSocketServer(): SocketIOServer | null {
  return io;
}

export async function closeSocketServer(): Promise<void> {
  if (!io) return;
  await new Promise<void>((resolve) => {
    io?.close(() => {
      io = null;
      resolve();
    });
  });
}

export function emitToClinic(clinicId: string, event: string, payload: unknown): void {
  try {
    io?.to(clinicRoom(clinicId)).emit(event, payload);
  } catch (error) {
    logger.error({ err: error, event, clinicId }, 'Failed to emit clinic socket event');
  }
}

export function emitToBranch(
  clinicId: string,
  branchId: string,
  event: string,
  payload: unknown
): void {
  try {
    io?.to(branchRoom(clinicId, branchId)).emit(event, payload);
  } catch (error) {
    logger.error({ err: error, event, clinicId, branchId }, 'Failed to emit branch socket event');
  }
}

export function emitToUser(userId: string, event: string, payload: unknown): void {
  try {
    io?.to(userRoom(userId)).emit(event, payload);
  } catch (error) {
    logger.error({ err: error, event, userId }, 'Failed to emit user socket event');
  }
}
