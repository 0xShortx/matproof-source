'use client';

// Reusable grey-box (authenticated) credential fields. Used by the schedules
// create form; the one-off scan form has its own inline copy for now. Credentials
// are write-only — this collects them, never displays stored ones.

import { Input } from '@matproof/ui/input';
import { Label } from '@matproof/ui/label';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@matproof/ui/select';
import type { GreyboxAuthConfig } from '@/lib/security/penetration-tests-client';

export interface GreyboxFormState {
  enabled: boolean;
  consent: boolean;
  activeMode: boolean;
  type: 'form' | 'basic' | 'api-login';
  loginUrl: string;
  username: string;
  password: string;
  totp: string;
  usernameField: string;
  passwordField: string;
  originHeader: string;
  cfId: string;
  cfSecret: string;
  scUrl: string;
  scSel: string;
  scCookie: string;
  secEnabled: boolean;
  secUser: string;
  secPass: string;
  secTotp: string;
}

export const emptyGreyboxState: GreyboxFormState = {
  enabled: false, consent: false, activeMode: false, type: 'api-login',
  loginUrl: '', username: '', password: '', totp: '', usernameField: '', passwordField: '',
  originHeader: '', cfId: '', cfSecret: '', scUrl: '', scSel: '', scCookie: '',
  secEnabled: false, secUser: '', secPass: '', secTotp: '',
};

/** Validate + assemble the grey-box payload. Returns an error string when invalid. */
export function buildGreyboxAuth(
  s: GreyboxFormState,
): { ok: true; consent: boolean; activeMode: boolean; auth?: GreyboxAuthConfig } | { ok: false; error: string } {
  if (!s.enabled) return { ok: true, consent: false, activeMode: false };
  if (!s.consent) return { ok: false, error: 'Please confirm you are authorized to run authenticated testing on this target.' };
  if (!s.username.trim() || !s.password) return { ok: false, error: 'Username and password are required for authenticated testing.' };
  if ((s.type === 'form' || s.type === 'api-login') && !s.loginUrl.trim()) {
    return { ok: false, error: 'A login URL is required for form / api-login authentication.' };
  }
  const hasSC = !!(s.scUrl.trim() || s.scSel.trim() || s.scCookie.trim());
  const auth: GreyboxAuthConfig = {
    type: s.type,
    loginUrl: s.loginUrl.trim() || undefined,
    usernameField: s.usernameField.trim() || undefined,
    passwordField: s.passwordField.trim() || undefined,
    username: s.username.trim(),
    password: s.password,
    totpSecret: s.totp.trim() || undefined,
    originHeader: s.originHeader.trim() || undefined,
    cfAccessClientId: s.cfId.trim() || undefined,
    cfAccessClientSecret: s.cfSecret.trim() || undefined,
    successCheck: hasSC
      ? { urlIncludes: s.scUrl.trim() || undefined, selector: s.scSel.trim() || undefined, cookieName: s.scCookie.trim() || undefined }
      : undefined,
    secondaryAccount:
      s.secEnabled && s.secUser.trim() && s.secPass
        ? { username: s.secUser.trim(), password: s.secPass, totpSecret: s.secTotp.trim() || undefined }
        : undefined,
  };
  return { ok: true, consent: true, activeMode: s.activeMode, auth };
}

export function GreyboxAuthFields({
  value,
  onChange,
  allowActiveMode = false,
  showAdvanced = false,
  readOnlyNote = 'Recurring scans always run read-only — state-changing requests are blocked.',
}: {
  value: GreyboxFormState;
  onChange: (next: GreyboxFormState) => void;
  allowActiveMode?: boolean;
  /** Show the optional advanced fields (field mappings, origin header, login success check). */
  showAdvanced?: boolean;
  /** Context-specific copy shown when active mode is unavailable. */
  readOnlyNote?: string;
}) {
  const set = (patch: Partial<GreyboxFormState>) => onChange({ ...value, ...patch });

  return (
    <div className="rounded-md border border-input">
      <label className="flex items-start gap-2 p-3 text-sm">
        <input type="checkbox" className="mt-1" checked={value.enabled} onChange={(e) => set({ enabled: e.target.checked })} />
        <span>
          Authenticated (grey-box) testing
          <span className="ml-1 text-xs text-muted-foreground">
            Provide a login so Sentinel tests the post-login surface (IDOR/BOLA, privilege escalation,
            broken access control). Credentials are encrypted, used only during the scan, and never shown again.
          </span>
        </span>
      </label>

      {value.enabled ? (
        <div className="space-y-4 border-t border-input p-3">
          <label className="flex items-start gap-2 rounded-md border border-amber-300 bg-amber-50 p-2 text-xs text-amber-900">
            <input type="checkbox" className="mt-0.5" checked={value.consent} onChange={(e) => set({ consent: e.target.checked })} />
            <span>I confirm I am authorized to perform authenticated security testing against this target with these credentials.</span>
          </label>

          {allowActiveMode ? (
            <label className="flex items-start gap-2 text-sm">
              <input type="checkbox" className="mt-1" checked={value.activeMode} onChange={(e) => set({ activeMode: e.target.checked })} />
              <span>
                Active mode (allow state-changing requests)
                <span className="ml-1 text-xs text-muted-foreground">Off by default = read-only. Only enable on a disposable target.</span>
              </span>
            </label>
          ) : (
            <p className="text-xs text-muted-foreground">{readOnlyNote}</p>
          )}

          <div>
            <Label htmlFor="gbType">Login method</Label>
            <Select value={value.type} onValueChange={(v) => set({ type: v as GreyboxFormState['type'] })}>
              <SelectTrigger id="gbType"><SelectValue /></SelectTrigger>
              <SelectContent>
                <SelectItem value="api-login">API login (POST email + password → session)</SelectItem>
                <SelectItem value="form">Form login (drive the HTML login form)</SelectItem>
                <SelectItem value="basic">HTTP Basic auth</SelectItem>
              </SelectContent>
            </Select>
          </div>

          {value.type !== 'basic' ? (
            <div>
              <Label htmlFor="gbLoginUrl">Login URL</Label>
              <Input id="gbLoginUrl" value={value.loginUrl} placeholder="https://app.example.com/api/auth/sign-in/email" onChange={(e) => set({ loginUrl: e.target.value })} />
              <p className="mt-1 text-xs text-muted-foreground">Must be on the same domain as the target.</p>
            </div>
          ) : null}

          {showAdvanced && value.type === 'form' ? (
            <div className="grid grid-cols-2 gap-3">
              <div>
                <Label htmlFor="gbUserField">Username field <span className="text-xs text-muted-foreground">(CSS selector, optional)</span></Label>
                <Input id="gbUserField" value={value.usernameField} placeholder='input[name="email"]' onChange={(e) => set({ usernameField: e.target.value })} />
              </div>
              <div>
                <Label htmlFor="gbPassField">Password field <span className="text-xs text-muted-foreground">(CSS selector, optional)</span></Label>
                <Input id="gbPassField" value={value.passwordField} placeholder='input[type="password"]' onChange={(e) => set({ passwordField: e.target.value })} />
              </div>
            </div>
          ) : null}

          {showAdvanced && value.type === 'api-login' ? (
            <div className="grid grid-cols-2 gap-3">
              <div>
                <Label htmlFor="gbUserKey">Username JSON key <span className="text-xs text-muted-foreground">(optional, default &quot;email&quot;)</span></Label>
                <Input id="gbUserKey" value={value.usernameField} placeholder="email" onChange={(e) => set({ usernameField: e.target.value })} />
              </div>
              <div>
                <Label htmlFor="gbPassKey">Password JSON key <span className="text-xs text-muted-foreground">(optional, default &quot;password&quot;)</span></Label>
                <Input id="gbPassKey" value={value.passwordField} placeholder="password" onChange={(e) => set({ passwordField: e.target.value })} />
              </div>
            </div>
          ) : null}

          <div className="grid grid-cols-2 gap-3">
            <div>
              <Label htmlFor="gbUser">Username / email</Label>
              <Input id="gbUser" autoComplete="off" value={value.username} onChange={(e) => set({ username: e.target.value })} />
            </div>
            <div>
              <Label htmlFor="gbPass">Password</Label>
              <Input id="gbPass" type="password" autoComplete="new-password" value={value.password} onChange={(e) => set({ password: e.target.value })} />
            </div>
          </div>

          <div>
            <Label htmlFor="gbTotp">TOTP secret <span className="text-xs text-muted-foreground">(optional, for 2FA)</span></Label>
            <Input id="gbTotp" type="password" autoComplete="off" value={value.totp} placeholder="base32 secret" onChange={(e) => set({ totp: e.target.value })} />
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <Label htmlFor="gbCfId">CF Access Client ID <span className="text-xs text-muted-foreground">(optional)</span></Label>
              <Input id="gbCfId" value={value.cfId} placeholder="….access" onChange={(e) => set({ cfId: e.target.value })} />
            </div>
            <div>
              <Label htmlFor="gbCfSecret">CF Access Client Secret <span className="text-xs text-muted-foreground">(optional)</span></Label>
              <Input id="gbCfSecret" type="password" autoComplete="off" value={value.cfSecret} onChange={(e) => set({ cfSecret: e.target.value })} />
            </div>
          </div>
          <p className="-mt-2 text-xs text-muted-foreground">Set these only if the target sits behind Cloudflare Access.</p>

          {showAdvanced && value.type === 'api-login' ? (
            <div>
              <Label htmlFor="gbOrigin">Origin header <span className="text-xs text-muted-foreground">(optional)</span></Label>
              <Input id="gbOrigin" value={value.originHeader} placeholder="https://app.example.com" onChange={(e) => set({ originHeader: e.target.value })} />
            </div>
          ) : null}

          {showAdvanced ? (
            <div className="rounded-md border border-input p-3">
              <p className="text-xs font-medium">Login success check <span className="font-normal text-muted-foreground">(optional — how we confirm login worked)</span></p>
              <div className="mt-2 grid grid-cols-3 gap-3">
                <div>
                  <Label htmlFor="gbScUrl" className="text-xs">URL includes</Label>
                  <Input id="gbScUrl" value={value.scUrl} placeholder="/dashboard" onChange={(e) => set({ scUrl: e.target.value })} />
                </div>
                <div>
                  <Label htmlFor="gbScSel" className="text-xs">Element selector</Label>
                  <Input id="gbScSel" value={value.scSel} placeholder="[data-user]" onChange={(e) => set({ scSel: e.target.value })} />
                </div>
                <div>
                  <Label htmlFor="gbScCookie" className="text-xs">Cookie name</Label>
                  <Input id="gbScCookie" value={value.scCookie} placeholder="session" onChange={(e) => set({ scCookie: e.target.value })} />
                </div>
              </div>
            </div>
          ) : null}

          <div className="rounded-md border border-input">
            <label className="flex items-start gap-2 p-3 text-sm">
              <input type="checkbox" className="mt-1" checked={value.secEnabled} onChange={(e) => set({ secEnabled: e.target.checked })} />
              <span>
                Second account (for IDOR / BOLA testing)
                <span className="ml-1 text-xs text-muted-foreground">A different low-privilege user — Sentinel checks whether one can reach the other&apos;s objects.</span>
              </span>
            </label>
            {value.secEnabled ? (
              <div className="grid grid-cols-2 gap-3 border-t border-input p-3">
                <div>
                  <Label htmlFor="gbSecUser">Username / email</Label>
                  <Input id="gbSecUser" autoComplete="off" value={value.secUser} onChange={(e) => set({ secUser: e.target.value })} />
                </div>
                <div>
                  <Label htmlFor="gbSecPass">Password</Label>
                  <Input id="gbSecPass" type="password" autoComplete="new-password" value={value.secPass} onChange={(e) => set({ secPass: e.target.value })} />
                </div>
                <div className="col-span-2">
                  <Label htmlFor="gbSecTotp">TOTP secret <span className="text-xs text-muted-foreground">(optional)</span></Label>
                  <Input id="gbSecTotp" type="password" autoComplete="off" value={value.secTotp} placeholder="base32 secret" onChange={(e) => set({ secTotp: e.target.value })} />
                </div>
              </div>
            ) : null}
          </div>
        </div>
      ) : null}
    </div>
  );
}
