import { randomUUID } from 'node:crypto';
import { isDemoOnlyRecipientList } from './demo-recipient';
import { Resend } from 'resend';
import { getOneClickUnsubscribeUrl } from './unsubscribe';

export const resend = process.env.RESEND_API_KEY ? new Resend(process.env.RESEND_API_KEY) : null;

function maskEmail(value: string): string {
  const [name = '', domain = ''] = value.toLowerCase().split('@');
  if (!domain) return 'invalid-email';
  const safeName = name.length <= 2 ? name[0] ?? '' : `${name[0]}${'*'.repeat(name.length - 2)}${name.at(-1)}`;
  return `${safeName}@${domain}`;
}

function maskEmailList(value: string): string {
  return value
    .split(',')
    .map((email) => maskEmail(email.trim()))
    .join(', ');
}

export interface EmailAttachment {
  filename: string;
  content: Buffer | string;
  contentType?: string;
}

export const sendEmail = async ({
  to,
  subject,
  react,
  marketing,
  system,
  test,
  cc,
  replyTo: replyToOverride,
  scheduledAt,
  attachments,
}: {
  to: string;
  subject: string;
  react: React.ReactNode;
  marketing?: boolean;
  system?: boolean;
  test?: boolean;
  cc?: string | string[];
  replyTo?: string;
  scheduledAt?: string;
  attachments?: EmailAttachment[];
}) => {
  // Demo sandbox addresses (RFC 2606 `.invalid`) never receive mail.
  if (isDemoOnlyRecipientList(to, cc)) {
    console.info('[email] suppressed: demo sandbox recipient', { subject });
    return { message: 'Suppressed (demo sandbox recipient)', id: undefined };
  }

  if (!resend) {
    throw new Error('Resend not initialized - missing API key');
  }

  // 1) Pull each env var into its own constant
  const fromMarketing = process.env.RESEND_FROM_MARKETING;
  const fromSystem = process.env.RESEND_FROM_SYSTEM;
  const fromDefault = process.env.RESEND_FROM_DEFAULT;
  const toTest = process.env.RESEND_TO_TEST;
  const replyMarketing = process.env.RESEND_REPLY_TO_MARKETING;

  // 2) Decide which one you need for this email
  const fromAddress = marketing ? fromMarketing : system ? fromSystem : fromDefault;

  const toAddress = test ? toTest : to;

  // Explicit override wins; otherwise marketing pulls from env; otherwise undefined.
  const replyTo = replyToOverride ?? (marketing ? replyMarketing : undefined);

  // 3) Guard against undefined
  if (!fromAddress) {
    throw new Error('Missing FROM address in environment variables');
  }
  if (!toAddress) {
    throw new Error('Missing TO address in environment variables');
  }

  const requestId = randomUUID();
  const startTime = Date.now();

  try {
    console.info('[email] send start', {
      requestId,
      provider: 'resend',
      from: fromAddress,
      to: maskEmailList(toAddress),
      subject,
      scheduledAt,
      flags: {
        marketing: Boolean(marketing),
        system: Boolean(system),
        test: Boolean(test),
      },
    });

    // RFC 8058 one-click unsubscribe headers — point at the real recipient
    // (params `to`), NOT toAddress, because RESEND_TO_TEST overrides that for
    // staging. The token has to validate against the actual user's email.
    const oneClickUrl = getOneClickUnsubscribeUrl(to);
    const headers: Record<string, string> = {
      'List-Unsubscribe': `<${oneClickUrl}>`,
      'List-Unsubscribe-Post': 'List-Unsubscribe=One-Click',
    };

    const { data, error } = await resend.emails.send({
      from: fromAddress, // now always a string
      to: toAddress, // now always a string
      cc,
      replyTo,
      subject,
      // @ts-ignore – React node allowed by the SDK
      react,
      headers,
      scheduledAt,
      attachments: attachments?.map((att) => ({
        filename: att.filename,
        content: att.content,
        contentType: att.contentType,
      })),
    });

    if (error) {
      console.error('Resend API error:', error);
      throw new Error(`Failed to send email: ${error.message}`);
    }

    console.info('[email] send success', {
      requestId,
      provider: 'resend',
      to: maskEmailList(toAddress),
      messageId: data?.id,
      durationMs: Date.now() - startTime,
    });

    return {
      message: 'Email sent successfully',
      id: data?.id,
    };
  } catch (error) {
    console.error('[email] send failure', {
      requestId,
      provider: 'resend',
      to: maskEmailList(toAddress),
      durationMs: Date.now() - startTime,
      error: error instanceof Error ? error.message : String(error),
    });
    throw error instanceof Error ? error : new Error('Failed to send email');
  }
};
