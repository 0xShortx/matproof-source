import { Injectable, Logger } from "@nestjs/common";
import { db } from "@matproof/db";
import { resend } from "../email/resend";

interface CreateLeadInput {
  email: string;
  source?: string;
  metadata?: Record<string, unknown>;
}

// Email to notify when new leads come in
const LEAD_NOTIFICATION_EMAIL = "ops@example.com";

@Injectable()
export class LeadsService {
  private readonly logger = new Logger(LeadsService.name);

  async create(input: CreateLeadInput) {
    const { email, source = "landing_page", metadata } = input;

    // Check if lead already exists
    const existing = await db.lead.findFirst({
      where: { email: email.toLowerCase() },
    });

    if (existing) {
      // Update metadata if lead exists (they might be coming from a different source)
      return db.lead.update({
        where: { id: existing.id },
        data: {
          metadata: {
            ...(existing.metadata as Record<string, unknown> || {}),
            ...metadata,
            lastVisit: new Date().toISOString(),
          },
        },
      });
    }

    // Create new lead
    const lead = await db.lead.create({
      data: {
        email: email.toLowerCase(),
        source,
        metadata,
      },
    });

    // Send notification email (non-blocking)
    this.sendLeadNotification(lead.email, source, metadata).catch((err) => {
      this.logger.error(`Failed to send lead notification: ${err.message}`);
    });

    // NOTE: This service deliberately does NOT write to the CRM. The landing
    // site (matproof-landing `captureLeadToCRM`) is the SOLE CRM writer — having
    // both write the same contact-form lead created DUPLICATE opportunities
    // (one "<co> - Contact Form Lead" + one "<co> – Matproof Inquiry"). Persist
    // to db.lead + notify only. Do NOT re-add a CRM sync here.
    return lead;
  }

  private async sendLeadNotification(
    leadEmail: string,
    source: string,
    metadata?: Record<string, unknown>
  ) {
    if (!resend) {
      this.logger.warn("Resend not configured - skipping lead notification");
      return;
    }

    const fromEmail = process.env.RESEND_FROM_SYSTEM || process.env.RESEND_FROM_DEFAULT;
    if (!fromEmail) {
      this.logger.warn("No FROM email configured - skipping lead notification");
      return;
    }

    try {
      // Check if this is a contact form submission
      const isContactForm = source === "contact_form";
      const name = metadata?.name as string || "Unknown";
      const company = metadata?.company as string || "Unknown";
      const message = metadata?.message as string || "";

      const subject = isContactForm
        ? `📩 Matproof Contact: ${name} (${company})`
        : `🎯 New Matproof Lead: ${leadEmail}`;

      const html = isContactForm
        ? `
          <!DOCTYPE html>
          <html>
          <head>
            <meta charset="utf-8">
            <meta name="viewport" content="width=device-width, initial-scale=1.0">
          </head>
          <body style="margin: 0; padding: 0; background-color: #f5f5f5; font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, 'Helvetica Neue', Arial, sans-serif;">
            <table width="100%" cellpadding="0" cellspacing="0" style="background-color: #f5f5f5; padding: 40px 20px;">
              <tr>
                <td align="center">
                  <table width="600" cellpadding="0" cellspacing="0" style="background-color: #ffffff; border-radius: 12px; overflow: hidden; box-shadow: 0 4px 6px rgba(0, 0, 0, 0.05);">
                    <!-- Header -->
                    <tr>
                      <td style="background: linear-gradient(135deg, #006644 0%, #006b52 100%); padding: 32px 40px;">
                        <table width="100%" cellpadding="0" cellspacing="0">
                          <tr>
                            <td>
                              <h1 style="margin: 0; color: #ffffff; font-size: 24px; font-weight: 600;">Matproof</h1>
                            </td>
                            <td align="right">
                              <span style="color: rgba(255,255,255,0.8); font-size: 14px;">New Contact</span>
                            </td>
                          </tr>
                        </table>
                      </td>
                    </tr>
                    <!-- Content -->
                    <tr>
                      <td style="padding: 40px;">
                        <h2 style="margin: 0 0 24px 0; color: #1a1a1a; font-size: 20px; font-weight: 600;">📩 Contact Form Submission</h2>

                        <table width="100%" cellpadding="0" cellspacing="0" style="background-color: #f9fafb; border-radius: 8px; overflow: hidden;">
                          <tr>
                            <td style="padding: 16px 20px; border-bottom: 1px solid #e5e7eb;">
                              <span style="color: #6b7280; font-size: 12px; text-transform: uppercase; letter-spacing: 0.5px;">Name</span>
                              <p style="margin: 4px 0 0 0; color: #1a1a1a; font-size: 16px; font-weight: 500;">${name}</p>
                            </td>
                          </tr>
                          <tr>
                            <td style="padding: 16px 20px; border-bottom: 1px solid #e5e7eb;">
                              <span style="color: #6b7280; font-size: 12px; text-transform: uppercase; letter-spacing: 0.5px;">Email</span>
                              <p style="margin: 4px 0 0 0;"><a href="mailto:${leadEmail}" style="color: #006644; font-size: 16px; font-weight: 500; text-decoration: none;">${leadEmail}</a></p>
                            </td>
                          </tr>
                          <tr>
                            <td style="padding: 16px 20px; border-bottom: 1px solid #e5e7eb;">
                              <span style="color: #6b7280; font-size: 12px; text-transform: uppercase; letter-spacing: 0.5px;">Company</span>
                              <p style="margin: 4px 0 0 0; color: #1a1a1a; font-size: 16px; font-weight: 500;">${company}</p>
                            </td>
                          </tr>
                          <tr>
                            <td style="padding: 16px 20px;">
                              <span style="color: #6b7280; font-size: 12px; text-transform: uppercase; letter-spacing: 0.5px;">Message</span>
                              <p style="margin: 8px 0 0 0; color: #374151; font-size: 15px; line-height: 1.6;">${message.replace(/\n/g, "<br>")}</p>
                            </td>
                          </tr>
                        </table>

                        <!-- CTA Button -->
                        <table width="100%" cellpadding="0" cellspacing="0" style="margin-top: 32px;">
                          <tr>
                            <td align="center">
                              <a href="mailto:${leadEmail}?subject=Re: Your Matproof Inquiry" style="display: inline-block; background-color: #006644; color: #ffffff; padding: 14px 32px; border-radius: 8px; text-decoration: none; font-weight: 500; font-size: 15px;">Reply to ${name}</a>
                            </td>
                          </tr>
                        </table>
                      </td>
                    </tr>
                    <!-- Footer -->
                    <tr>
                      <td style="background-color: #f9fafb; padding: 24px 40px; border-top: 1px solid #e5e7eb;">
                        <table width="100%" cellpadding="0" cellspacing="0">
                          <tr>
                            <td>
                              <span style="color: #6b7280; font-size: 13px;">Submitted ${new Date().toLocaleString("de-DE", { timeZone: "Europe/Berlin" })}</span>
                            </td>
                            <td align="right">
                              <a href="https://app.matproof.com" style="color: #006644; font-size: 13px; text-decoration: none;">Open Dashboard →</a>
                            </td>
                          </tr>
                        </table>
                      </td>
                    </tr>
                  </table>
                  <!-- Sub-footer -->
                  <p style="margin: 24px 0 0 0; color: #9ca3af; font-size: 12px;">Matproof – Compliance Automation Platform</p>
                </td>
              </tr>
            </table>
          </body>
          </html>
        `
        : `
          <!DOCTYPE html>
          <html>
          <head>
            <meta charset="utf-8">
            <meta name="viewport" content="width=device-width, initial-scale=1.0">
          </head>
          <body style="margin: 0; padding: 0; background-color: #f5f5f5; font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, 'Helvetica Neue', Arial, sans-serif;">
            <table width="100%" cellpadding="0" cellspacing="0" style="background-color: #f5f5f5; padding: 40px 20px;">
              <tr>
                <td align="center">
                  <table width="600" cellpadding="0" cellspacing="0" style="background-color: #ffffff; border-radius: 12px; overflow: hidden; box-shadow: 0 4px 6px rgba(0, 0, 0, 0.05);">
                    <!-- Header -->
                    <tr>
                      <td style="background: linear-gradient(135deg, #006644 0%, #006b52 100%); padding: 32px 40px;">
                        <table width="100%" cellpadding="0" cellspacing="0">
                          <tr>
                            <td>
                              <h1 style="margin: 0; color: #ffffff; font-size: 24px; font-weight: 600;">Matproof</h1>
                            </td>
                            <td align="right">
                              <span style="color: rgba(255,255,255,0.8); font-size: 14px;">New Lead</span>
                            </td>
                          </tr>
                        </table>
                      </td>
                    </tr>
                    <!-- Content -->
                    <tr>
                      <td style="padding: 40px;">
                        <h2 style="margin: 0 0 24px 0; color: #1a1a1a; font-size: 20px; font-weight: 600;">🎯 New Lead Captured</h2>

                        <table width="100%" cellpadding="0" cellspacing="0" style="background-color: #f9fafb; border-radius: 8px; overflow: hidden;">
                          <tr>
                            <td style="padding: 16px 20px; border-bottom: 1px solid #e5e7eb;">
                              <span style="color: #6b7280; font-size: 12px; text-transform: uppercase; letter-spacing: 0.5px;">Email</span>
                              <p style="margin: 4px 0 0 0;"><a href="mailto:${leadEmail}" style="color: #006644; font-size: 16px; font-weight: 500; text-decoration: none;">${leadEmail}</a></p>
                            </td>
                          </tr>
                          <tr>
                            <td style="padding: 16px 20px; border-bottom: 1px solid #e5e7eb;">
                              <span style="color: #6b7280; font-size: 12px; text-transform: uppercase; letter-spacing: 0.5px;">Source</span>
                              <p style="margin: 4px 0 0 0; color: #1a1a1a; font-size: 16px; font-weight: 500;">${source}</p>
                            </td>
                          </tr>
                          ${metadata ? `
                          <tr>
                            <td style="padding: 16px 20px;">
                              <span style="color: #6b7280; font-size: 12px; text-transform: uppercase; letter-spacing: 0.5px;">Details</span>
                              <pre style="margin: 8px 0 0 0; color: #374151; font-size: 13px; line-height: 1.5; white-space: pre-wrap; word-break: break-word;">${JSON.stringify(metadata, null, 2)}</pre>
                            </td>
                          </tr>
                          ` : ""}
                        </table>

                        <!-- CTA Button -->
                        <table width="100%" cellpadding="0" cellspacing="0" style="margin-top: 32px;">
                          <tr>
                            <td align="center">
                              <a href="https://app.matproof.com" style="display: inline-block; background-color: #006644; color: #ffffff; padding: 14px 32px; border-radius: 8px; text-decoration: none; font-weight: 500; font-size: 15px;">View in Dashboard</a>
                            </td>
                          </tr>
                        </table>
                      </td>
                    </tr>
                    <!-- Footer -->
                    <tr>
                      <td style="background-color: #f9fafb; padding: 24px 40px; border-top: 1px solid #e5e7eb;">
                        <span style="color: #6b7280; font-size: 13px;">Captured ${new Date().toLocaleString("de-DE", { timeZone: "Europe/Berlin" })}</span>
                      </td>
                    </tr>
                  </table>
                  <!-- Sub-footer -->
                  <p style="margin: 24px 0 0 0; color: #9ca3af; font-size: 12px;">Matproof – Compliance Automation Platform</p>
                </td>
              </tr>
            </table>
          </body>
          </html>
        `;

      await resend.emails.send({
        from: fromEmail,
        to: LEAD_NOTIFICATION_EMAIL,
        subject,
        html,
      });
      this.logger.log(`Lead notification sent for: ${leadEmail}`);
    } catch (error) {
      this.logger.error(`Failed to send lead notification: ${error}`);
    }
  }
}
