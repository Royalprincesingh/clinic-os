import type { TenantScopedDocumentFields } from '../../shared/baseSchema.js';

export interface SavedReportDocument extends TenantScopedDocumentFields {
  reportType: 'revenue' | 'appointments' | 'pharmacy' | 'expenses' | 'attendance';
  title: string;
  dateFrom: Date;
  dateTo: Date;
  status: 'queued' | 'ready' | 'failed';
  fileUrl?: string;
}

export interface GenerateReportDto {
  reportType: SavedReportDocument['reportType'];
  title: string;
  dateFrom: string;
  dateTo: string;
}
