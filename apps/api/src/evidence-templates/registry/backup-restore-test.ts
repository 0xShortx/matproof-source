import { Document, Packer } from 'docx';
import { body, bullet, field, h2, subtitle, title } from './docx-shared';

/**
 * Backup Restoration Test — log template evidencing that backups are
 * recoverable and meet defined RTO/RPO. ISO 27001 A.8.13, SOC 2 A1.2, DORA
 * Art. 12 (ICT continuity and disaster recovery), NIS2 Art. 21(2)(c).
 */
export async function generateBackupRestoreTestTemplate(): Promise<Buffer> {
  const doc = new Document({
    creator: 'Matproof',
    title: 'Backup Restoration Test',
    sections: [
      {
        children: [
          title('Backup Restoration Test'),
          subtitle('Fill in each test run. Keep one document per test; store in your evidence library.'),

          h2('Test Metadata'),
          field('Test ID'),
          field('Test Date'),
          field('Performed By'),
          field('Witnessed By (optional)'),
          field('Related Control / Framework Requirement'),

          h2('Scope of Test'),
          body('Describe which systems, databases, or object stores were included in this restore test.'),
          bullet('Primary database — Postgres 17 on AWS RDS (eu-central-1)'),
          bullet('Object storage — S3 bucket "prod-uploads" (eu-central-1, replicated to eu-west-1)'),
          bullet('Configuration — Kubernetes cluster manifests from Git'),

          h2('Targets (RTO / RPO)'),
          field('Recovery Time Objective (RTO)', '[ e.g. 4 hours ]'),
          field('Recovery Point Objective (RPO)', '[ e.g. 15 minutes ]'),
          field('Data set size restored'),

          h2('Procedure'),
          body(
            'Provision a fresh staging environment from infrastructure-as-code, then restore from the latest ' +
              'available backup set. Verify application start-up, critical user journeys, and data integrity checks.',
          ),
          bullet('1. Spin up isolated restore environment (staging-restore-[ date ])'),
          bullet('2. Identify latest backup artifacts and note their timestamps'),
          bullet('3. Restore DB snapshot; run schema + row-count integrity checks'),
          bullet('4. Restore object storage; verify random sample of 100 files'),
          bullet('5. Boot application stack pointed at restored data; smoke-test login + core flows'),
          bullet('6. Record timings, compare to RTO / RPO targets, tear down environment'),

          h2('Results'),
          field('Start time'),
          field('DB restore complete'),
          field('Object store restore complete'),
          field('Application online (smoke-test pass)'),
          field('Total elapsed (RTO actual)'),
          field('Data loss measured (RPO actual)'),
          field('Result', '[ Pass / Partial / Fail ]'),

          h2('Integrity Checks'),
          bullet('Row counts match between source snapshot metadata and restored DB: [ Y / N ]'),
          bullet('Sample file hashes match source: [ Y / N ]'),
          bullet('Foreign-key constraints valid, no orphans: [ Y / N ]'),
          bullet('Application can successfully log in as a test user: [ Y / N ]'),

          h2('Issues Identified'),
          field('Issue 1'),
          field('Issue 2'),
          field('Issue 3'),

          h2('Remediation Actions'),
          field('Action 1 — Owner — Due date'),
          field('Action 2 — Owner — Due date'),

          h2('Sign-off'),
          field('Tester signature'),
          field('Reviewer signature'),
          field('Date'),
        ],
      },
    ],
  });

  return await Packer.toBuffer(doc);
}
