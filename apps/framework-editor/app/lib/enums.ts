/**
 * Enums mirrored from Prisma schema for use in client components.
 * Client components cannot import from @matproof/db (Prisma) directly.
 */

export enum Departments {
  none = 'none',
  admin = 'admin',
  gov = 'gov',
  hr = 'hr',
  it = 'it',
  itsm = 'itsm',
  qms = 'qms',
}

export enum Frequency {
  monthly = 'monthly',
  quarterly = 'quarterly',
  yearly = 'yearly',
}

export enum TaskAutomationStatus {
  AUTOMATED = 'AUTOMATED',
  MANUAL = 'MANUAL',
}
