import { z } from 'zod';

export const auditLogFilterSchema = z.object({
  resource: z.string().trim().max(80).optional(),
  actorId: z.string().trim().max(80).optional()
});
