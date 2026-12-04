import {
  BadRequestException,
  Body,
  Controller,
  Get,
  Header,
  HttpCode,
  Post,
  Query,
} from '@nestjs/common';
import { ApiOperation, ApiTags } from '@nestjs/swagger';
import { db } from '@matproof/db';
import { verifyUnsubscribeToken } from '@matproof/email';
import { Public } from '../auth/public.decorator';

@ApiTags('Email - Unsubscribe')
/**
 * Unsubscribe links are followed from an email client with no session, and must
 * keep working — an unsubscribe that 401s is a compliance problem, not a
 * security win. Marked @Public deliberately.
 */
@Public()
@Controller({ path: 'email/unsubscribe', version: '1' })
export class UnsubscribeController {
  /**
   * RFC 8058 one-click unsubscribe endpoint.
   * Gmail/Yahoo POST to this URL with `List-Unsubscribe=One-Click` in the body.
   * The HMAC token in the query string IS the auth — no session required.
   */
  @Post()
  @HttpCode(200)
  @ApiOperation({ summary: 'One-click unsubscribe (RFC 8058)' })
  async unsubscribe(
    @Query('email') queryEmail?: string,
    @Query('token') queryToken?: string,
    @Body() body?: { email?: string; token?: string },
  ) {
    // Coerce to string — query params may arrive as arrays if repeated.
    const rawEmail = queryEmail ?? body?.email;
    const rawToken = queryToken ?? body?.token;
    const email = typeof rawEmail === 'string' ? rawEmail : undefined;
    const token = typeof rawToken === 'string' ? rawToken : undefined;

    if (!email || !token) {
      throw new BadRequestException('email and token are required');
    }

    if (!verifyUnsubscribeToken(email, token)) {
      throw new BadRequestException('Invalid token');
    }

    // Trial leads may have no account (stopped-signup nudge). Same token.
    await unsubscribeLeads(email);

    const user = await db.user.findUnique({
      where: { email },
      select: { id: true },
    });

    // Don't reveal whether the address has an account; always 200.
    if (!user) return { success: true };

    await db.user.update({
      where: { id: user.id },
      data: {
        emailNotificationsUnsubscribed: true,
        emailPreferences: {
          policyNotifications: false,
          taskReminders: false,
          weeklyTaskDigest: false,
          unassignedItemsNotifications: false,
        },
      },
    });

    return { success: true };
  }

  /**
   * Visible "Unsubscribe" link in the stopped-signup nudge. The recipient may
   * have no account, so this only marks their lead rows. A link prefetcher
   * hitting it would unsubscribe a lead from a one-time note, which is an
   * acceptable failure.
   */
  @Get('lead')
  @Header('Content-Type', 'text/html; charset=utf-8')
  @ApiOperation({ summary: 'Unsubscribe a trial lead (link in email)' })
  async unsubscribeLead(@Query('email') email?: string, @Query('token') token?: string) {
    if (typeof email !== 'string' || typeof token !== 'string' || !verifyUnsubscribeToken(email, token)) {
      throw new BadRequestException('Invalid link');
    }
    await unsubscribeLeads(email);
    return LEAD_UNSUBSCRIBED_HTML;
  }
}

export async function unsubscribeLeads(email: string): Promise<void> {
  await db.lead.updateMany({
    where: { email: email.toLowerCase() },
    data: { status: 'unsubscribed' },
  });
}

const LEAD_UNSUBSCRIBED_HTML = `<!doctype html><html><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>Unsubscribed</title></head><body style="font-family:-apple-system,Segoe UI,Helvetica,Arial,sans-serif;max-width:480px;margin:80px auto;padding:0 16px;color:#121212"><h1 style="font-size:20px">You are unsubscribed</h1><p>We will not email this address about the Matproof trial again.</p></body></html>`;
