// Narrow auth-context helpers for platform-admin controllers. Matproof's
// broader auth helpers live in `../auth/` (see `auth-context.decorator.ts`
// and `platform-admin.guard.ts`).

export interface AdminRequest {
  userId: string;
}
