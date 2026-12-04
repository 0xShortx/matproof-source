import { Document, Packer } from 'docx';
import { body, bullet, field, h2, h3, subtitle, title } from './docx-shared';

/**
 * Incident Response Tabletop Exercise — pre-filled scenario walkthrough with
 * inject schedule, discussion points, and observations capture. ISO 27001
 * A.5.24, SOC 2 CC7.3, DORA Art. 26 (digital operational resilience testing),
 * NIS2 Art. 21(2)(b) (incident handling).
 */
export async function generateIncidentTabletopTemplate(): Promise<Buffer> {
  const doc = new Document({
    creator: 'Matproof',
    title: 'Incident Response Tabletop Exercise',
    sections: [
      {
        children: [
          title('Incident Response Tabletop Exercise'),
          subtitle('Template — adapt scenario and inject schedule to your environment'),

          h2('Exercise Metadata'),
          field('Exercise ID'),
          field('Date'),
          field('Facilitator'),
          field('Scribe'),
          field('Location / Platform (in-person / video)'),

          h2('Scenario'),
          body(
            'At 02:14 on a Saturday, the on-call engineer receives a PagerDuty alert: ' +
              '"Unusual outbound traffic from production API host to an unknown IP in a non-standard region." ' +
              'Within 10 minutes, the customer-success team reports two customers asking why they received ' +
              'password-reset emails they did not request. The security team suspects a credential-stuffing ' +
              'attack combined with lateral movement from a compromised service account.',
          ),
          body(
            'Teams will walk through the incident end-to-end: detection, triage, containment, eradication, ' +
              'recovery, external communications, and regulator notification timelines.',
          ),

          h2('Participants'),
          bullet('Incident Commander — [ role / name ]'),
          bullet('Engineering on-call — [ role / name ]'),
          bullet('Security lead — [ role / name ]'),
          bullet('DPO / Legal — [ role / name ]'),
          bullet('Comms / Customer success — [ role / name ]'),
          bullet('Executive sponsor (observer) — [ role / name ]'),

          h2('Exercise Objectives'),
          bullet('Validate that the incident response plan covers credential-stuffing + service-account compromise scenarios'),
          bullet('Measure time-to-detect, time-to-contain, and time-to-communicate against agreed RTOs'),
          bullet('Test the DORA 24-hour early-warning notification + GDPR 72-hour breach notification timers'),
          bullet('Identify tooling gaps (observability, log retention, secret rotation, runbook clarity)'),

          h2('Inject Schedule'),
          h3('Inject 1 (T+0) — Initial alert'),
          body('Facilitator reads the scenario above. Team discusses: who gets paged, how is the IC selected, where do comms happen?'),
          h3('Inject 2 (T+15 min) — Evidence from logs'),
          body('Facilitator shares: service account "svc-deploy" has been logging into production DB from new IP. Team discusses containment (revoke credentials, rotate secrets, isolate host).'),
          h3('Inject 3 (T+30 min) — Customer data exposure question'),
          body('A customer tweets: "Why did @YourCompany email me my invoice from another customer?" Team discusses: breach assessment, GDPR Art. 33 clock starting, communications plan.'),
          h3('Inject 4 (T+60 min) — Regulator enquiry'),
          body('A regulator sends an informal email asking for scope and timeline. Team drafts a response and decides on formal notification.'),

          h2('Discussion Points'),
          bullet('Who has authority to take prod offline? Is that decision documented?'),
          bullet('What is the team\'s confidence in the audit log integrity / retention duration?'),
          bullet('Are service-account credentials rotated on a schedule? What triggers ad-hoc rotation?'),
          bullet('How are customers notified, and who approves external comms?'),
          bullet('Is DORA Art. 19 early-warning required? Which regulator, which template?'),

          h2('Observations'),
          field('Time to detect'),
          field('Time to contain'),
          field('Time to external communication'),
          field('Strengths demonstrated'),
          field('Gaps identified'),

          h2('Action Items'),
          field('Action 1 — Owner — Due date'),
          field('Action 2 — Owner — Due date'),
          field('Action 3 — Owner — Due date'),

          h2('Sign-off'),
          field('Facilitator signature'),
          field('Executive sponsor signature'),
          field('Date'),
        ],
      },
    ],
  });

  return await Packer.toBuffer(doc);
}
