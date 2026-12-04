import type Stripe from 'stripe';
import {
  createMatproofPortalSession,
  getMatproofPortalConfigurationId,
  MATPROOF_PORTAL_CONFIGURATION_PARAMS,
  matproofPortalConfigurationParam,
  resetMatproofPortalConfigurationCache,
} from './stripe-portal-configuration';

function mockStripe(pages: Array<{ data: Array<{ id: string; metadata?: Record<string, string> }>; has_more: boolean }>) {
  const list = jest.fn();
  pages.forEach((page) => list.mockResolvedValueOnce(page));
  const create = jest.fn().mockResolvedValue({ id: 'bpc_created' });
  const sessionsCreate = jest.fn().mockResolvedValue({ url: 'https://billing.stripe.com/s' });
  const stripe = {
    billingPortal: {
      configurations: { list, create },
      sessions: { create: sessionsCreate },
    },
  } as unknown as Stripe;
  return { stripe, list, create, sessionsCreate };
}

describe('getMatproofPortalConfigurationId', () => {
  const originalEnv = process.env.STRIPE_PORTAL_CONFIGURATION_ID;
  beforeEach(() => {
    resetMatproofPortalConfigurationCache();
    delete process.env.STRIPE_PORTAL_CONFIGURATION_ID;
  });
  afterAll(() => {
    if (originalEnv === undefined) delete process.env.STRIPE_PORTAL_CONFIGURATION_ID;
    else process.env.STRIPE_PORTAL_CONFIGURATION_ID = originalEnv;
  });

  it('uses the env id without calling Stripe', async () => {
    process.env.STRIPE_PORTAL_CONFIGURATION_ID = 'bpc_env';
    const { stripe, list } = mockStripe([]);
    await expect(getMatproofPortalConfigurationId(stripe)).resolves.toBe('bpc_env');
    expect(list).not.toHaveBeenCalled();
  });

  it('finds the tagged configuration across pages and never picks the shared default', async () => {
    const { stripe, list, create } = mockStripe([
      { data: [{ id: 'bpc_1TPKfrCWrEFyGofj0mA9vJBM', metadata: {} }], has_more: true },
      { data: [{ id: 'bpc_other', metadata: { product: 'other-product' } }, { id: 'bpc_mp', metadata: { product: 'matproof' } }], has_more: false },
    ]);
    await expect(getMatproofPortalConfigurationId(stripe)).resolves.toBe('bpc_mp');
    expect(list).toHaveBeenNthCalledWith(2, expect.objectContaining({ starting_after: 'bpc_1TPKfrCWrEFyGofj0mA9vJBM' }));
    expect(create).not.toHaveBeenCalled();
  });

  it('creates the configuration once and caches it', async () => {
    const { stripe, list, create } = mockStripe([{ data: [{ id: 'bpc_default' }], has_more: false }]);
    const [a, b] = await Promise.all([
      getMatproofPortalConfigurationId(stripe),
      getMatproofPortalConfigurationId(stripe),
    ]);
    expect(a).toBe('bpc_created');
    expect(b).toBe('bpc_created');
    await expect(getMatproofPortalConfigurationId(stripe)).resolves.toBe('bpc_created');
    expect(list).toHaveBeenCalledTimes(1);
    expect(create).toHaveBeenCalledTimes(1);
    expect(create).toHaveBeenCalledWith(MATPROOF_PORTAL_CONFIGURATION_PARAMS);
    expect(MATPROOF_PORTAL_CONFIGURATION_PARAMS.metadata).toEqual({ product: 'matproof' });
    expect(MATPROOF_PORTAL_CONFIGURATION_PARAMS.business_profile?.headline).toBe('Matproof billing');
    expect(MATPROOF_PORTAL_CONFIGURATION_PARAMS.features.subscription_cancel?.enabled).toBe(true);
  });

  it('falls back to no configuration when Stripe fails', async () => {
    const { stripe, list } = mockStripe([]);
    list.mockRejectedValueOnce(new Error('stripe down'));
    await expect(matproofPortalConfigurationParam(stripe)).resolves.toEqual({});
  });
});

describe('createMatproofPortalSession', () => {
  beforeEach(() => {
    resetMatproofPortalConfigurationCache();
    process.env.STRIPE_PORTAL_CONFIGURATION_ID = 'bpc_env';
  });
  afterEach(() => {
    delete process.env.STRIPE_PORTAL_CONFIGURATION_ID;
  });

  it('passes the configuration', async () => {
    const { stripe, sessionsCreate } = mockStripe([]);
    await createMatproofPortalSession(stripe, { customer: 'cus_1', return_url: 'https://app.matproof.com' });
    expect(sessionsCreate).toHaveBeenCalledWith({
      customer: 'cus_1',
      return_url: 'https://app.matproof.com',
      configuration: 'bpc_env',
    });
  });

  it('retries without the configuration when Stripe rejects it', async () => {
    const { stripe, sessionsCreate } = mockStripe([]);
    sessionsCreate.mockRejectedValueOnce(new Error('No such configuration'));
    await expect(
      createMatproofPortalSession(stripe, { customer: 'cus_1', return_url: 'https://app.matproof.com' }),
    ).resolves.toEqual({ url: 'https://billing.stripe.com/s' });
    expect(sessionsCreate).toHaveBeenLastCalledWith({ customer: 'cus_1', return_url: 'https://app.matproof.com' });
  });

  it('forgets a cached configuration id after a failed session', async () => {
    delete process.env.STRIPE_PORTAL_CONFIGURATION_ID;
    const { stripe, list, sessionsCreate } = mockStripe([
      { data: [{ id: 'bpc_mp', metadata: { product: 'matproof' } }], has_more: false },
      { data: [{ id: 'bpc_mp2', metadata: { product: 'matproof' } }], has_more: false },
    ]);
    sessionsCreate.mockRejectedValueOnce(new Error('configuration inactive'));
    await createMatproofPortalSession(stripe, { customer: 'cus_1' });
    await createMatproofPortalSession(stripe, { customer: 'cus_1' });
    expect(list).toHaveBeenCalledTimes(2);
    expect(sessionsCreate).toHaveBeenLastCalledWith({ customer: 'cus_1', configuration: 'bpc_mp2' });
  });
});
