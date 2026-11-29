import type { AuthenticatedActor } from '@clinic-os/shared-types';

declare global {
  namespace Express {
    interface Request {
      requestId?: string;
      tenantId?: string;
      branchId?: string;
      actor?: AuthenticatedActor;
    }
  }
}

export {};
