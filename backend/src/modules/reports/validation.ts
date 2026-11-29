import { z } from 'zod';

export const generateReportSchema = z.object({
  reportType: z.enum(['revenue', 'appointments', 'pharmacy', 'expenses', 'attendance']),
  title: z.string().trim().min(2).max(160),
  dateFrom: z.string().datetime(),
  dateTo: z.string().datetime()
});
