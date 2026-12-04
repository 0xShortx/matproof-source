import { withBillingReturnParam } from './billing-return-url';

describe('withBillingReturnParam', () => {
  it('adds billing=return to a plain URL', () => {
    expect(withBillingReturnParam('https://app.matproof.com/en/org_1/settings/billing')).toBe(
      'https://app.matproof.com/en/org_1/settings/billing?billing=return',
    );
  });

  it('keeps existing params and does not duplicate', () => {
    const once = withBillingReturnParam('https://app.matproof.com/en/org_1?tab=plan');
    expect(once).toBe('https://app.matproof.com/en/org_1?tab=plan&billing=return');
    expect(withBillingReturnParam(once)).toBe(once);
  });
});
