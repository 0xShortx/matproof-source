// Types for API authentication - supports API keys and session-based auth

import { Departments } from '@prisma/client';

export type SupportedLocale = 'en' | 'de' | 'fr' | 'es' | 'nl' | 'it';

export interface AuthenticatedRequest extends Request {
  organizationId: string;
  authType: 'api-key' | 'session' | 'service';
  isApiKey: boolean;
  isServiceToken?: boolean;
  serviceName?: string;
  isPlatformAdmin: boolean;
  userId?: string;
  userEmail?: string;
  userRoles: string[] | null;
  memberId?: string; // Member ID for assignment filtering (only available for session auth)
  memberDepartment?: Departments; // Member department for visibility filtering (only available for session auth)
  apiKeyScopes?: string[]; // Scopes for API key auth (empty = legacy full access)
  locale: SupportedLocale;
  impersonatedBy?: string; // Admin user ID when session is impersonated. NOT YET POPULATED — see device-agent migration follow-up.
  sessionId?: string; // Better Auth session ID. NOT YET POPULATED — see device-agent migration follow-up.
  sessionDeviceAgent?: boolean; // True if the session was issued by the device-agent flow. NOT YET POPULATED — see device-agent migration follow-up.
}

export interface AuthContext {
  organizationId: string;
  authType: 'api-key' | 'session' | 'service';
  isApiKey: boolean;
  isServiceToken?: boolean;
  serviceName?: string;
  isPlatformAdmin: boolean;
  userId?: string; // Only available for session auth
  userEmail?: string; // Only available for session auth
  userRoles: string[] | null;
  memberId?: string; // Member ID for assignment filtering (only available for session auth)
  memberDepartment?: Departments; // Member department for visibility filtering (only available for session auth)
  apiKeyScopes?: string[]; // Scopes for API key auth (empty = legacy full access)
  locale: SupportedLocale;
  impersonatedBy?: string;
}
