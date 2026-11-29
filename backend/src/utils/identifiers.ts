import slugifyLib from 'slugify';
import { v4 as uuidv4 } from 'uuid';

export function createSlug(input: string): string {
  return slugifyLib(input, { lower: true, strict: true, trim: true });
}

export function generateReferenceId(prefix: string): string {
  return `${prefix}-${uuidv4().slice(0, 8).toUpperCase()}`;
}

export function formatUhid(sequence: number, prefix = 'UHID'): string {
  return `${prefix}-${String(sequence).padStart(6, '0')}`;
}
