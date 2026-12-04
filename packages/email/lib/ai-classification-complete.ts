import { AiClassificationCompleteEmail } from '../emails/ai-classification-complete';
import { sendEmail } from './resend';

interface ClassificationItem {
  label: string;
  result: string;
  confidence: string;
}

export const sendAiClassificationCompleteEmail = async (params: {
  name: string;
  email: string;
  organizationName: string;
  classifications: ClassificationItem[];
  dashboardUrl: string;
}) => {
  const { name, email, organizationName, classifications, dashboardUrl } = params;

  try {
    const sent = await sendEmail({
      to: email,
      subject: `AI compliance analysis complete for ${organizationName}`,
      react: AiClassificationCompleteEmail({
        name,
        organizationName,
        classifications,
        dashboardUrl,
      }),
    });

    if (!sent) {
      console.error('[ai-classification-email] Failed to send');
      return { success: false };
    }

    console.info('[ai-classification-email] Sent to', email);
    return { success: true };
  } catch (error) {
    console.error('[ai-classification-email] Error:', error);
    return { success: false };
  }
};
