import { Document, Packer } from 'docx';
import { body, bullet, field, h2, h3, subtitle, title } from './docx-shared';

/**
 * Employee Performance Evaluation — structured review template that doubles
 * as HR evidence for compliance controls on workforce competency.
 * ISO 27001 A.6.2, A.7.2, SOC 2 CC1.4, NIS2 Art. 20(2) (training and
 * awareness of management body).
 */
export async function generatePerformanceEvaluationTemplate(): Promise<Buffer> {
  const doc = new Document({
    creator: 'Matproof',
    title: 'Employee Performance Evaluation',
    sections: [
      {
        children: [
          title('Employee Performance Evaluation'),
          subtitle('For annual or mid-year reviews. Complete one document per employee per period.'),

          h2('Employee Information'),
          field('Employee Name'),
          field('Role / Title'),
          field('Department'),
          field('Manager'),
          field('Review Period'),
          field('Review Date'),

          h2('Goals Review'),
          body('For each goal set at the previous review, record status and evidence of achievement.'),
          h3('Goal 1'),
          field('Goal description'),
          field('Target metric'),
          field('Actual outcome'),
          field('Status', '[ Exceeded / Met / Partially met / Not met ]'),
          h3('Goal 2'),
          field('Goal description'),
          field('Target metric'),
          field('Actual outcome'),
          field('Status'),
          h3('Goal 3'),
          field('Goal description'),
          field('Target metric'),
          field('Actual outcome'),
          field('Status'),

          h2('Competencies Assessment'),
          body('Rate each competency on a 1–5 scale (1 = below expectations, 5 = consistently exceeds).'),
          bullet('Technical / functional excellence: [ 1–5 ] — [ commentary ]'),
          bullet('Communication and collaboration: [ 1–5 ] — [ commentary ]'),
          bullet('Ownership and accountability: [ 1–5 ] — [ commentary ]'),
          bullet('Customer focus: [ 1–5 ] — [ commentary ]'),
          bullet('Security and compliance awareness: [ 1–5 ] — [ commentary ]'),
          bullet('Leadership and mentorship (if applicable): [ 1–5 ] — [ commentary ]'),

          h2('Strengths'),
          field('Primary strength 1'),
          field('Primary strength 2'),
          field('Primary strength 3'),

          h2('Development Areas'),
          field('Development area 1'),
          field('Development area 2'),
          field('Development area 3'),

          h2('Training and Awareness (compliance evidence)'),
          bullet('Annual security awareness training completed: [ Y / N / N/A ] — [ date ]'),
          bullet('Role-specific training completed (if required): [ Y / N / N/A ] — [ details ]'),
          bullet('Acknowledged Code of Conduct / Acceptable Use Policy: [ Y / N ] — [ date ]'),

          h2('Overall Rating'),
          field('Overall performance rating', '[ Outstanding / Exceeds / Meets / Needs improvement / Unsatisfactory ]'),
          field('Rationale'),

          h2('Goals for Next Period'),
          field('Goal 1 — Success metric'),
          field('Goal 2 — Success metric'),
          field('Goal 3 — Success metric'),

          h2('Employee Comments'),
          field('Employee reflection / disagreement (optional)'),

          h2('Sign-off'),
          field('Employee signature'),
          field('Manager signature'),
          field('HR reviewer signature'),
          field('Date'),
        ],
      },
    ],
  });

  return await Packer.toBuffer(doc);
}
