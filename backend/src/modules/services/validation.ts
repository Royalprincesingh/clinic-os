import {z} from 'zod';
const fields=z.object({
 code:z.string().trim().min(2).max(40).toUpperCase(),
 name:z.string().trim().min(2).max(160),
 category:z.enum(['consultation','procedure','therapy','vaccination','dressing','physiotherapy','dental','dermatology','package','other']),
 description:z.string().trim().max(1000).optional(),
 sacHsnCode:z.string().trim().max(20).optional(),
 basePricePaise:z.number().int().min(0).max(100000000),
 taxRateBps:z.number().int().min(0).max(10000).optional(),
 isTaxInclusive:z.boolean().optional(),
 defaultDurationMinutes:z.number().int().min(5).max(480).optional()
});
export const createServiceSchema=fields;
export const updateServiceSchema=fields.partial().extend({isActive:z.boolean().optional()});
