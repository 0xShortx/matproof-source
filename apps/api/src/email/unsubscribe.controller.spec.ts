import { BadRequestException } from '@nestjs/common';
import { UnsubscribeController } from './unsubscribe.controller';

const updateMany = jest.fn();
const findUnique = jest.fn();
jest.mock('@matproof/db', () => ({
  db: {
    lead: { updateMany: (...a: unknown[]) => updateMany(...a) },
    user: { findUnique: (...a: unknown[]) => findUnique(...a), update: jest.fn() },
  },
}));
jest.mock('@matproof/email', () => ({
  verifyUnsubscribeToken: (email: string, token: string) => token === `ok:${email}`,
}));

/**
 * Trial leads can be mailed before they have an account, so the unsubscribe
 * paths must reach db.lead, not only db.user.
 */
describe('UnsubscribeController leads', () => {
  const controller = new UnsubscribeController();
  beforeEach(() => {
    updateMany.mockReset();
    findUnique.mockReset().mockResolvedValue(null);
  });

  it('marks the lead unsubscribed from the email link', async () => {
    const html = await controller.unsubscribeLead('A@x.de', 'ok:A@x.de');
    expect(updateMany).toHaveBeenCalledWith({ where: { email: 'a@x.de' }, data: { status: 'unsubscribed' } });
    expect(html).toContain('You are unsubscribed');
  });

  it('rejects a bad token', async () => {
    await expect(controller.unsubscribeLead('a@x.de', 'nope')).rejects.toBeInstanceOf(BadRequestException);
    expect(updateMany).not.toHaveBeenCalled();
  });

  it('one-click unsubscribe also covers leads without an account', async () => {
    await expect(controller.unsubscribe('a@x.de', 'ok:a@x.de')).resolves.toEqual({ success: true });
    expect(updateMany).toHaveBeenCalledWith({ where: { email: 'a@x.de' }, data: { status: 'unsubscribed' } });
  });
});
