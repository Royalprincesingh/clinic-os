import type { PaginationMeta } from '@clinic-os/shared-types';

export interface PaginationParams {
  page: number;
  limit: number;
  skip: number;
  sortBy: string;
  sortOrder: 'asc' | 'desc';
  search?: string;
}

export interface CursorPaginationParams {
  cursor?: string;
  limit: number;
  direction: 'next' | 'prev';
  sortOrder: 'asc' | 'desc';
  search?: string;
}

export interface CursorPaginationMeta {
  limit: number;
  nextCursor: string | null;
  prevCursor: string | null;
  hasNextPage: boolean;
  hasPrevPage: boolean;
}

export function parsePagination(
  query: Record<string, unknown>,
  defaults: { page?: number; limit?: number; maxLimit?: number; sortBy?: string } = {}
): PaginationParams {
  const defaultPage = defaults.page ?? 1;
  const defaultLimit = defaults.limit ?? 20;
  const maxLimit = defaults.maxLimit ?? 100;
  const defaultSortBy = defaults.sortBy ?? 'createdAt';

  const rawPage = Number(query.page ?? defaultPage);
  const rawLimit = Number(query.limit ?? defaultLimit);
  const page = Number.isFinite(rawPage) && rawPage > 0 ? Math.floor(rawPage) : defaultPage;
  const limit =
    Number.isFinite(rawLimit) && rawLimit > 0
      ? Math.min(Math.floor(rawLimit), maxLimit)
      : defaultLimit;

  const sortBy =
    typeof query.sortBy === 'string' && query.sortBy.trim() ? query.sortBy.trim() : defaultSortBy;
  const sortOrder = query.sortOrder === 'asc' ? 'asc' : 'desc';
  const search =
    typeof query.search === 'string' && query.search.trim() ? query.search.trim() : undefined;

  return {
    page,
    limit,
    skip: (page - 1) * limit,
    sortBy,
    sortOrder,
    search
  };
}

export function buildPaginationMeta(page: number, limit: number, total: number): PaginationMeta {
  const totalPages = Math.max(1, Math.ceil(total / limit));
  return {
    page,
    limit,
    total,
    totalPages,
    hasNextPage: page < totalPages,
    hasPrevPage: page > 1
  };
}

export function getSortOption(
  sortBy: string,
  sortOrder: 'asc' | 'desc',
  allowedFields?: readonly string[],
  fallbackField = 'createdAt'
): Record<string, 1 | -1> {
  const safeField =
    allowedFields && allowedFields.length > 0
      ? allowedFields.includes(sortBy)
        ? sortBy
        : fallbackField
      : sortBy;
  return { [safeField]: sortOrder === 'asc' ? 1 : -1 };
}

export function encodeCursor(value: string | Date | number): string {
  const raw = value instanceof Date ? value.toISOString() : String(value);
  return Buffer.from(raw, 'utf8').toString('base64url');
}

export function decodeCursor(cursor: string): string | null {
  try {
    if (!cursor || !cursor.trim()) return null;
    const decoded = Buffer.from(cursor.trim(), 'base64url').toString('utf8');
    return decoded || null;
  } catch {
    return null;
  }
}

export function parseCursorPagination(
  query: Record<string, unknown>,
  defaults: { limit?: number; maxLimit?: number } = {}
): CursorPaginationParams {
  const defaultLimit = defaults.limit ?? 20;
  const maxLimit = defaults.maxLimit ?? 100;
  const rawLimit = Number(query.limit ?? defaultLimit);
  const limit =
    Number.isFinite(rawLimit) && rawLimit > 0
      ? Math.min(Math.floor(rawLimit), maxLimit)
      : defaultLimit;

  const cursor =
    typeof query.cursor === 'string' && query.cursor.trim() ? query.cursor.trim() : undefined;
  const direction = query.direction === 'prev' ? 'prev' : 'next';
  const sortOrder = query.sortOrder === 'asc' ? 'asc' : 'desc';
  const search =
    typeof query.search === 'string' && query.search.trim() ? query.search.trim() : undefined;

  return {
    cursor,
    limit,
    direction,
    sortOrder,
    search
  };
}

export function buildCursorPaginationMeta<T>(
  recordsWithExtra: T[],
  limit: number,
  getCursorValue: (item: T) => string | Date | number,
  hasPreviousCursor = false
): { items: T[]; meta: CursorPaginationMeta } {
  const hasMore = recordsWithExtra.length > limit;
  const items = hasMore ? recordsWithExtra.slice(0, limit) : recordsWithExtra;

  const firstItem = items[0];
  const lastItem = items[items.length - 1];

  return {
    items,
    meta: {
      limit,
      nextCursor: hasMore && lastItem ? encodeCursor(getCursorValue(lastItem)) : null,
      prevCursor: hasPreviousCursor && firstItem ? encodeCursor(getCursorValue(firstItem)) : null,
      hasNextPage: hasMore,
      hasPrevPage: hasPreviousCursor
    }
  };
}
