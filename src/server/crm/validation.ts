import { WorkspaceError } from '../workspace/error.ts';

export const customFieldTypes = [
  'TEXT',
  'NUMBER',
  'DATE',
  'BOOLEAN',
  'SELECT',
  'MULTI_SELECT',
] as const;
export type CustomFieldType = (typeof customFieldTypes)[number];

export function normalizeEmail(email: string): string {
  return email.trim().toLowerCase();
}

export function normalizePhone(phone: string): string {
  return phone.replace(/\D/g, '');
}

export function extractDomain(urlOrEmail: string): string | null {
  if (!urlOrEmail) return null;
  const str = urlOrEmail.trim().toLowerCase();
  if (str.includes('@')) {
    const parts = str.split('@');
    return parts[1] || null;
  }
  try {
    const url = str.startsWith('http://') || str.startsWith('https://') ? str : `https://${str}`;
    const hostname = new URL(url).hostname;
    return hostname.replace(/^www\./, '') || null;
  } catch {
    return null;
  }
}

/**
 * Prepend a single quote if the value starts with any spreadsheet formula trigger
 * character: '=', '+', '-', '@', tab, or carriage return.
 * This prevents CSV Formula Injection (CWE-1236).
 */
export function sanitizeCsvCell(val: unknown): string {
  if (val === null || val === undefined) return '""';
  let str = String(val);
  if (/^[=+\-@\t\r]/.test(str)) {
    str = "'" + str;
  }
  return `"${str.replace(/"/g, '""')}"`;
}

export function parseDateRange(params?: {
  rangeDays?: number;
  from?: string | null;
  to?: string | null;
}): { from: Date; to: Date } {
  const now = new Date();
  if (params?.from && params?.to) {
    const fromDate = new Date(params.from);
    const toDate = new Date(params.to);
    if (!isNaN(fromDate.getTime()) && !isNaN(toDate.getTime()) && fromDate <= toDate) {
      return { from: fromDate, to: toDate };
    }
  }
  const days = Math.min(Math.max(params?.rangeDays ?? 30, 1), 365);
  const from = new Date(now.getTime() - days * 24 * 60 * 60 * 1000);
  return { from, to: now };
}

export function validateRequiredString(val: unknown, name: string, maxLen = 255): string {
  if (typeof val !== 'string' || !val.trim()) {
    throw new WorkspaceError(400, `${name} is required.`);
  }
  const s = val.trim();
  if (s.length > maxLen) {
    throw new WorkspaceError(400, `${name} exceeds maximum length of ${maxLen} characters.`);
  }
  return s;
}

export function validateOptionalString(val: unknown, maxLen = 500): string | null {
  if (typeof val !== 'string' || !val.trim()) return null;
  const s = val.trim();
  if (s.length > maxLen) return s.slice(0, maxLen);
  return s;
}

export function validateFieldType(val: unknown): CustomFieldType {
  if (typeof val !== 'string' || !customFieldTypes.includes(val as CustomFieldType)) {
    throw new WorkspaceError(400, `Invalid field type. Must be one of: ${customFieldTypes.join(', ')}`);
  }
  return val as CustomFieldType;
}
