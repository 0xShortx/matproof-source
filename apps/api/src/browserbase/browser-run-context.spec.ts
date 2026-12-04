import { classifyBrowserAutomationError } from './browser-automation-errors';
import {
  refuseReasonForProfile,
  resolveRunContextId,
  type RunProfileLike,
} from './browserbase.service';

/**
 * The rules `runBrowserAutomation` applies when picking which browser session a
 * run executes in, and what it records when one fails.
 *
 * These are asserted as pure predicates rather than by driving the service,
 * which needs Browserbase, S3 and a live database. The service is a ~1000-line
 * god-object whose extraction is tracked in plan-w4-browser-auth-profiles.md;
 * until then, encoding the decisions here is what keeps them from drifting
 * silently.
 */

describe('which browser session a run uses', () => {
  const profile: RunProfileLike = {
    id: 'bap_1',
    organizationId: 'org_a',
    contextId: 'ctx_vendor',
    status: 'verified',
    hostname: 'vanta.example.com',
  };

  it('prefers the bound connection over the shared org browser', () => {
    // The whole point of the feature: the connection is signed in, the org
    // context is not.
    expect(resolveRunContextId(profile, 'ctx_org')).toBe('ctx_vendor');
  });

  it('falls back to the org context when no connection is bound', () => {
    // Automations that capture something public are still valid.
    expect(resolveRunContextId(null, 'ctx_org')).toBe('ctx_org');
  });

  it('has nothing to run in when neither exists', () => {
    expect(resolveRunContextId(null, null)).toBeNull();
  });

  it('uses the connection even when the org also has a context', () => {
    expect(
      resolveRunContextId({ ...profile, contextId: 'ctx_x' }, 'ctx_org'),
    ).toBe('ctx_x');
  });
});

describe('failures that should stop a run before it starts', () => {
  const base: RunProfileLike = {
    id: 'bap_1',
    organizationId: 'org_a',
    contextId: 'ctx_vendor',
    status: 'verified',
    hostname: 'vanta.example.com',
  };

  it('refuses a blocked connection rather than burning a session on it', () => {
    const reason = refuseReasonForProfile({ ...base, status: 'blocked' });
    expect(reason).toContain('vanta.example.com');
    expect(reason).toContain('Reconnect');
  });

  it('prefers the stored blockedReason when there is one', () => {
    const reason = refuseReasonForProfile({
      ...base,
      status: 'blocked',
      blockedReason: 'Vendor disabled API access for this account.',
    });
    expect(reason).toBe('Vendor disabled API access for this account.');
  });

  it.each(['verified', 'unverified', 'needs_reauth'])(
    'allows a %s connection to run',
    (status) => {
      // needs_reauth still runs: the session may have been repaired since, and
      // the run is what discovers that. Only `blocked` is a hard stop.
      expect(refuseReasonForProfile({ ...base, status })).toBeNull();
    },
  );

  it('allows a run with no connection at all', () => {
    expect(refuseReasonForProfile(null)).toBeNull();
  });
});

describe('what a failed run records', () => {
  it('classifies an expired session as auth, needing reauth', () => {
    const c = classifyBrowserAutomationError('session expired', 'auth');
    expect(c.needsReauth).toBe(true);
    expect(c.stage).toBe('auth');
  });

  it('classifies a 2FA prompt as needing a human, not a retry', () => {
    const c = classifyBrowserAutomationError(
      'two-factor authentication required',
    );
    expect(c.code).toBe('needs_user_action');
    expect(c.needsReauth).toBe(true);
  });

  // The distinction the connection status depends on: a page that simply did
  // not contain the evidence says nothing about whether the session is alive,
  // so it must not flip the connection to needs_reauth.
  it('does not treat a missing-evidence failure as an auth problem', () => {
    const c = classifyBrowserAutomationError(
      'the page did not show the expected setting',
      'evaluation',
    );
    expect(c.needsReauth).toBe(false);
  });

  it('maps an unknown error to a code rather than leaving it null', () => {
    const c = classifyBrowserAutomationError(new Error('something odd'));
    expect(c.code).toBeTruthy();
    expect(c.stage).toBeTruthy();
  });
});
