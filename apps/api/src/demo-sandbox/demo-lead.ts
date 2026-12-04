import { Logger } from '@nestjs/common';

const logger = new Logger('DemoSandboxLead');

/**
 * Send a demo-sandbox lead to matproof-crm (crm.matproof.com) as a contact:
 * project MATPROOF, outreach stage 0, source `demo_sandbox`.
 *
 * Only runs when MATPROOF_CRM_URL and MATPROOF_CRM_TOKEN are both set. There
 * is no CRM client in this repo, so this is a single fetch with a 3s timeout.
 * Every error is swallowed: lead capture must never break the demo.
 */
export async function captureDemoLead(email: string, extra: { organizationId: string; locale?: string }): Promise<void> {
  const baseUrl = process.env.MATPROOF_CRM_URL;
  const token = process.env.MATPROOF_CRM_TOKEN;
  if (!baseUrl || !token) {
    logger.log(`[demo-lead] CRM not configured; lead ${maskEmail(email)} (org ${extra.organizationId})`);
    return;
  }
  const base = baseUrl.replace(/\/+$/, '');
  const headers = { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` };
  try {
    // Same payload as compai_crm.create_person (cron-jobs repo). The /v1 API
    // has no lead-source column, so the source is recorded as a note.
    const res = await postWithTimeout(`${base}/v1/contacts`, headers, {
      firstName: email.split('@')[0] || email,
      email,
      project: 'MATPROOF',
      leadStatus: 'NEW',
      outreachStage: 0,
    });
    if (!res.ok) {
      logger.warn(`[demo-lead] CRM responded ${res.status} for ${maskEmail(email)}`);
      return;
    }
    const contactId = ((await res.json()) as { data?: { id?: string } })?.data?.id;
    if (contactId) {
      await postWithTimeout(`${base}/v1/notes`, headers, {
        subject: 'Source',
        body: `Lead source: demo_sandbox. Started the self-serve demo (${extra.organizationId}, locale ${extra.locale ?? 'en'}).`,
        contactId,
      });
    }
  } catch (err) {
    logger.warn(`[demo-lead] CRM request failed for ${maskEmail(email)}: ${String(err)}`);
  }
}

async function postWithTimeout(url: string, headers: Record<string, string>, body: unknown): Promise<Response> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 3000);
  try {
    return await fetch(url, { method: 'POST', headers, body: JSON.stringify(body), signal: controller.signal });
  } finally {
    clearTimeout(timer);
  }
}

export function maskEmail(email: string): string {
  const [local = '', domain = ''] = email.split('@');
  return `${local.slice(0, 2)}***@${domain}`;
}
