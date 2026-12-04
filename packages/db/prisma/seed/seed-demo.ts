
// Use DIRECT_DATABASE_URL to bypass Prisma Accelerate (which limits transactions to 15s)
// This script DELETES the existing demo organization before recreating it, and
// it reads DIRECT_DATABASE_URL — which in this repo points at PRODUCTION. Until
// now the only thing standing between an accidental run and a deleted prod org
// was that the constructor happened to throw. That is not a safety mechanism.
if (process.env.MATPROOF_SEED_DEMO !== '1') {
  console.error(
    'Refusing to run.\n\n' +
      'seed-demo.ts DELETES the existing demo organization before recreating it,\n' +
      "and this repo's .env points DIRECT_DATABASE_URL at PRODUCTION.\n\n" +
      'Set MATPROOF_SEED_DEMO=1 only when you are certain of the target database.',
  );
  process.exit(1);
}

import { PrismaPg } from '@prisma/adapter-pg';
import { PrismaClient } from '@prisma/client';
import { stripSslMode } from './db-url';

// `datasourceUrl` is NOT a valid PrismaClient property in Prisma 7. It throws
// PrismaClientConstructorValidationError before a single line of this script
// runs, which is why this seed has been dead since the v7 upgrade. The adapter
// form below is what seed-bsi-only.ts already uses.
const rawUrl = process.env.DIRECT_DATABASE_URL || process.env.DATABASE_URL;
if (!rawUrl) {
  console.error('DIRECT_DATABASE_URL or DATABASE_URL is required');
  process.exit(1);
}
const isLocalhost = /localhost|127\.0\.0\.1|::1/.test(rawUrl);
const ssl = isLocalhost ? undefined : { rejectUnauthorized: false };
const prisma = new PrismaClient({
  adapter: new PrismaPg({
    connectionString: ssl !== undefined ? stripSslMode(rawUrl) : rawUrl,
    ssl,
  }),
});

// Parse --email flag (defaults to ops@example.com)
const emailArg = process.argv.find((arg) => arg.startsWith('--email='));
const EMAIL = emailArg ? emailArg.split('=')[1]! : 'ops@example.com';

const DEMO_SLUG = 'demo-demo-finanz';
const DORA_FRAMEWORK_ID = 'frk_dora_2022_2554';

// Helper: random date within last N days
function daysAgo(n: number): Date {
  const d = new Date();
  d.setDate(d.getDate() - n);
  return d;
}

function randomDaysAgo(min: number, max: number): Date {
  return daysAgo(Math.floor(Math.random() * (max - min + 1)) + min);
}

// ─── Step 1: Cleanup ──────────────────────────────────────────
async function cleanupDemoOrg() {
  const existing = await prisma.organization.findFirst({
    where: { slug: DEMO_SLUG },
  });
  if (existing) {
    console.log(`Deleting existing demo org: ${existing.id}`);
    await prisma.organization.delete({ where: { id: existing.id } });
    console.log('Cleanup complete.');
  } else {
    console.log('No existing demo org found, starting fresh.');
  }
}

// ─── Step 2: Create Organization + User + Member ──────────────
async function createOrgAndUser() {
  const org = await prisma.organization.create({
    data: {
      name: 'Demo Finanz GmbH',
      slug: DEMO_SLUG,
      website: 'https://demo-finanz.de',
      plan: 'enterprise',
      onboardingCompleted: true,
      hasAccess: true,
    },
  });
  console.log(`Created organization: ${org.name} (${org.id})`);

  const user = await prisma.user.upsert({
    where: { email: EMAIL },
    create: {
      name: 'Malte Wagenbach',
      email: EMAIL,
      emailVerified: true,
      isPlatformAdmin: true,
    },
    update: {
      isPlatformAdmin: true,
    },
  });
  console.log(`Upserted user: ${user.email} (${user.id})`);

  const member = await prisma.member.create({
    data: {
      organizationId: org.id,
      userId: user.id,
      role: 'owner',
      department: 'gov',
    },
  });
  console.log(`Created member: ${member.id} (role: owner)`);

  return { org, user, member };
}

// ─── Step 3: Initialize DORA framework structure ──────────────
async function initializeFramework(organizationId: string) {
  const frameworksAndReqs = await prisma.frameworkEditorFramework.findMany({
    where: { id: DORA_FRAMEWORK_ID },
    include: { requirements: true },
  });

  if (frameworksAndReqs.length === 0) {
    throw new Error(
      `Framework ${DORA_FRAMEWORK_ID} not found. Run 'bun run db:seed' first to seed framework templates.`,
    );
  }

  const result = await prisma.$transaction(
    async (tx) => {
      // --- Get all template entities ---
      const requirementIds = frameworksAndReqs.flatMap((fw) =>
        fw.requirements.map((r) => r.id),
      );

      const controlTemplates = await tx.frameworkEditorControlTemplate.findMany({
        where: { requirements: { some: { id: { in: requirementIds } } } },
      });
      const controlTemplateIds = controlTemplates.map((c) => c.id);

      const policyTemplates = await tx.frameworkEditorPolicyTemplate.findMany({
        where: { controlTemplates: { some: { id: { in: controlTemplateIds } } } },
      });
      const policyTemplateIds = policyTemplates.map((p) => p.id);

      const taskTemplates = await tx.frameworkEditorTaskTemplate.findMany({
        where: { controlTemplates: { some: { id: { in: controlTemplateIds } } } },
      });
      const taskTemplateIds = taskTemplates.map((t) => t.id);

      // --- Get template relations ---
      const controlRelations = await tx.frameworkEditorControlTemplate.findMany({
        where: { id: { in: controlTemplateIds } },
        select: {
          id: true,
          requirements: { where: { id: { in: requirementIds } } },
          policyTemplates: { where: { id: { in: policyTemplateIds } } },
          taskTemplates: { where: { id: { in: taskTemplateIds } } },
        },
      });

      const groupedRelations = controlRelations.map((ct) => ({
        controlTemplateId: ct.id,
        requirementTemplateIds: ct.requirements.map((r) => r.id),
        policyTemplateIds: ct.policyTemplates.map((p) => p.id),
        taskTemplateIds: ct.taskTemplates.map((t) => t.id),
      }));

      // --- Create FrameworkInstance ---
      await tx.frameworkInstance.create({
        data: { organizationId, frameworkId: DORA_FRAMEWORK_ID },
      });

      const frameworkInstance = await tx.frameworkInstance.findFirst({
        where: { organizationId, frameworkId: DORA_FRAMEWORK_ID },
        select: { id: true, frameworkId: true },
      });

      if (!frameworkInstance) throw new Error('Failed to create FrameworkInstance');

      // --- Create Controls ---
      await tx.control.createMany({
        data: controlTemplates.map((ct) => ({
          name: ct.name,
          description: ct.description,
          organizationId,
          controlTemplateId: ct.id,
        })),
      });

      // --- Create Policies ---
      await tx.policy.createMany({
        data: policyTemplates.map((pt) => ({
          name: pt.name,
          description: pt.description,
          department: pt.department as any,
          frequency: pt.frequency as any,
          content: pt.content as any,
          organizationId,
          policyTemplateId: pt.id,
        })),
      });

      // --- Create Tasks ---
      await tx.task.createMany({
        data: taskTemplates.map((tt) => ({
          title: tt.name,
          description: tt.description,
          automationStatus: tt.automationStatus as any,
          organizationId,
          taskTemplateId: tt.id,
        })),
      });

      // --- Establish relations ---
      const allControls = await tx.control.findMany({
        where: { organizationId, controlTemplateId: { in: controlTemplateIds } },
        select: { id: true, controlTemplateId: true },
      });
      const allPolicies = await tx.policy.findMany({
        where: { organizationId, policyTemplateId: { in: policyTemplateIds } },
        select: { id: true, policyTemplateId: true },
      });
      const allTasks = await tx.task.findMany({
        where: { organizationId, taskTemplateId: { in: taskTemplateIds } },
        select: { id: true, taskTemplateId: true },
      });

      const ctMap = new Map(
        allControls
          .filter((c) => c.controlTemplateId)
          .map((c) => [c.controlTemplateId!, c.id]),
      );
      const ptMap = new Map(
        allPolicies
          .filter((p) => p.policyTemplateId)
          .map((p) => [p.policyTemplateId!, p.id]),
      );
      const ttMap = new Map(
        allTasks
          .filter((t) => t.taskTemplateId)
          .map((t) => [t.taskTemplateId!, t.id]),
      );

      const requirementMapEntries: {
        controlId: string;
        requirementId: string;
        frameworkInstanceId: string;
      }[] = [];

      for (const rel of groupedRelations) {
        const controlId = ctMap.get(rel.controlTemplateId);
        if (!controlId) continue;

        // RequirementMap
        for (const reqId of rel.requirementTemplateIds) {
          requirementMapEntries.push({
            controlId,
            requirementId: reqId,
            frameworkInstanceId: frameworkInstance.id,
          });
        }

        // Connect policies
        const policiesToConnect = rel.policyTemplateIds
          .map((pid) => ptMap.get(pid))
          .filter(Boolean)
          .map((id) => ({ id: id! }));

        // Connect tasks
        const tasksToConnect = rel.taskTemplateIds
          .map((tid) => ttMap.get(tid))
          .filter(Boolean)
          .map((id) => ({ id: id! }));

        if (policiesToConnect.length > 0 || tasksToConnect.length > 0) {
          await tx.control.update({
            where: { id: controlId },
            data: {
              ...(policiesToConnect.length > 0 && {
                policies: { connect: policiesToConnect },
              }),
              ...(tasksToConnect.length > 0 && {
                tasks: { connect: tasksToConnect },
              }),
            },
          });
        }
      }

      if (requirementMapEntries.length > 0) {
        await tx.requirementMap.createMany({
          data: requirementMapEntries,
          skipDuplicates: true,
        });
      }

      return {
        controls: allControls.length,
        policies: allPolicies.length,
        tasks: allTasks.length,
        requirementMaps: requirementMapEntries.length,
      };
    },
    { timeout: 30000 },
  );

  console.log(
    `Framework initialized: ${result.controls} controls, ${result.policies} policies, ${result.tasks} tasks, ${result.requirementMaps} requirement maps`,
  );
  return result;
}

// ─── Step 4: Customize policies ───────────────────────────────
async function customizePolicies(organizationId: string, memberId: string) {
  const policies = await prisma.policy.findMany({
    where: { organizationId },
    select: { id: true },
  });

  // Set 6 to published with staggered dates
  const toPublish = policies.slice(0, 6);
  for (let i = 0; i < toPublish.length; i++) {
    await prisma.policy.update({
      where: { id: toPublish[i]!.id },
      data: {
        status: 'published',
        lastPublishedAt: daysAgo(30 - i * 5),
        assigneeId: memberId,
      },
    });
  }

  // Set 2 to needs_review
  const toReview = policies.slice(6, 8);
  for (const p of toReview) {
    await prisma.policy.update({
      where: { id: p.id },
      data: {
        status: 'needs_review',
        assigneeId: memberId,
      },
    });
  }

  // Assign remaining to member
  const remaining = policies.slice(8);
  if (remaining.length > 0) {
    await prisma.policy.updateMany({
      where: { id: { in: remaining.map((p) => p.id) } },
      data: { assigneeId: memberId },
    });
  }

  console.log(
    `Policies customized: ${toPublish.length} published, ${toReview.length} needs_review, ${remaining.length} draft`,
  );
}

// ─── Step 5: Customize tasks ──────────────────────────────────
async function customizeTasks(organizationId: string, memberId: string) {
  const tasks = await prisma.task.findMany({
    where: { organizationId },
    select: { id: true },
  });

  const total = tasks.length;
  const doneCount = Math.floor(total * 0.3);
  const inProgressCount = Math.floor(total * 0.2);
  const notRelevantCount = Math.floor(total * 0.05);

  // Shuffle for realism
  const shuffled = tasks.sort(() => Math.random() - 0.5);

  let idx = 0;

  // 30% done
  for (let i = 0; i < doneCount && idx < total; i++, idx++) {
    await prisma.task.update({
      where: { id: shuffled[idx]!.id },
      data: {
        status: 'done',
        frequency: 'quarterly',
        assigneeId: memberId,
        lastCompletedAt: randomDaysAgo(1, 30),
      },
    });
  }

  // 20% in_progress
  for (let i = 0; i < inProgressCount && idx < total; i++, idx++) {
    await prisma.task.update({
      where: { id: shuffled[idx]!.id },
      data: {
        status: 'in_progress',
        frequency: 'quarterly',
        assigneeId: memberId,
      },
    });
  }

  // 5% not_relevant
  for (let i = 0; i < notRelevantCount && idx < total; i++, idx++) {
    await prisma.task.update({
      where: { id: shuffled[idx]!.id },
      data: {
        status: 'not_relevant',
        frequency: 'quarterly',
        assigneeId: memberId,
      },
    });
  }

  // Rest stay as todo but get assigned
  for (; idx < total; idx++) {
    await prisma.task.update({
      where: { id: shuffled[idx]!.id },
      data: {
        frequency: 'quarterly',
        assigneeId: memberId,
      },
    });
  }

  console.log(
    `Tasks customized: ${doneCount} done, ${inProgressCount} in_progress, ${notRelevantCount} not_relevant, ${total - doneCount - inProgressCount - notRelevantCount} todo`,
  );
}

// ─── Step 6: Create risks ─────────────────────────────────────
async function createRisks(organizationId: string, memberId: string) {
  const risks = [
    {
      title: 'Ransomware-Angriff auf Kernbanksysteme',
      description:
        'Risiko eines Ransomware-Angriffs, der kritische ICT-Systeme verschlüsselt und den Geschäftsbetrieb unterbricht. Relevant für DORA Art. 5-7 (ICT-Risikomanagement).',
      category: 'technology' as const,
      status: 'open' as const,
      likelihood: 'possible' as const,
      impact: 'severe' as const,
      residualLikelihood: 'unlikely' as const,
      residualImpact: 'major' as const,
      treatmentStrategy: 'mitigate' as const,
      treatmentStrategyDescription:
        'Endpoint Detection & Response (EDR), Network Segmentation, Offline-Backups, Incident Response Plan. Regelmäßige Penetrationstests gem. DORA Art. 26.',
    },
    {
      title: 'Cloud-Konzentrationsrisiko (AWS)',
      description:
        'Abhängigkeit von einem einzelnen Cloud-Provider (AWS) für >80% der Infrastruktur. DORA Art. 28-29 fordert Konzentrationsrisiko-Bewertung für ICT-Drittanbieter.',
      category: 'vendor_management' as const,
      status: 'open' as const,
      likelihood: 'likely' as const,
      impact: 'major' as const,
      residualLikelihood: 'possible' as const,
      residualImpact: 'moderate' as const,
      treatmentStrategy: 'mitigate' as const,
      treatmentStrategyDescription:
        'Multi-Cloud-Strategie evaluieren, Exit-Plan für AWS dokumentieren, kritische Workloads identifizieren. Backup-Provider für Kernfunktionen bereithalten.',
    },
    {
      title: 'Vendor Lock-in bei Zahlungsabwicklung (Stripe)',
      description:
        'Starke Abhängigkeit von Stripe für die gesamte Zahlungsabwicklung. Gemäß DORA Art. 28 Abs. 2 muss eine Exit-Strategie dokumentiert sein.',
      category: 'vendor_management' as const,
      status: 'open' as const,
      likelihood: 'possible' as const,
      impact: 'major' as const,
      residualLikelihood: 'unlikely' as const,
      residualImpact: 'moderate' as const,
      treatmentStrategy: 'mitigate' as const,
      treatmentStrategyDescription:
        'Payment Abstraction Layer implementieren, Alternative PSPs evaluieren (Adyen, Mollie), Migrationsdokumentation erstellen.',
    },
    {
      title: 'BaFin-Meldepflichten nicht fristgerecht erfüllt',
      description:
        'Risiko, dass ICT-Vorfälle nicht innerhalb der DORA Art. 19 Meldefristen (4h Initial (max 24h nach Erkennung), 72h Intermediate) an BaFin gemeldet werden.',
      category: 'regulatory' as const,
      status: 'open' as const,
      likelihood: 'possible' as const,
      impact: 'major' as const,
      residualLikelihood: 'very_unlikely' as const,
      residualImpact: 'moderate' as const,
      treatmentStrategy: 'mitigate' as const,
      treatmentStrategyDescription:
        'Automatisierte Incident-Erkennung und -Klassifizierung, vordefinierte BaFin-Meldevorlagen, Eskalationsprozess mit klaren Verantwortlichkeiten und Fristen.',
    },
    {
      title: 'Insider-Bedrohung und Datenverlust',
      description:
        'Risiko des unbefugten Zugriffs oder Datenexfiltration durch Mitarbeiter oder Auftragnehmer. DORA Art. 9 fordert Zugriffskontrollen und Überwachung.',
      category: 'people' as const,
      status: 'open' as const,
      likelihood: 'unlikely' as const,
      impact: 'major' as const,
      residualLikelihood: 'very_unlikely' as const,
      residualImpact: 'moderate' as const,
      treatmentStrategy: 'mitigate' as const,
      treatmentStrategyDescription:
        'Least-Privilege-Prinzip, DLP-Lösung, Security Awareness Training, Background Checks, regelmäßige Zugriffsüberprüfungen.',
    },
    {
      title: 'DDoS-Angriff auf Kundenportal',
      description:
        'Distributed Denial-of-Service Angriff könnte Kundenportal und APIs lahmlegen. Relevant für DORA Art. 11 (Business Continuity).',
      category: 'resilience' as const,
      status: 'open' as const,
      likelihood: 'likely' as const,
      impact: 'moderate' as const,
      residualLikelihood: 'possible' as const,
      residualImpact: 'minor' as const,
      treatmentStrategy: 'mitigate' as const,
      treatmentStrategyDescription:
        'CDN-basierter DDoS-Schutz (Cloudflare), Rate Limiting, Auto-Scaling, Notfallprozeduren für Degradation.',
    },
    {
      title: 'Unzureichende Disaster-Recovery-Fähigkeit',
      description:
        'RTO/RPO-Ziele könnten bei einem schwerwiegenden ICT-Vorfall nicht eingehalten werden. DORA Art. 11-12 fordert regelmäßige DR-Tests.',
      category: 'resilience' as const,
      status: 'open' as const,
      likelihood: 'possible' as const,
      impact: 'severe' as const,
      residualLikelihood: 'unlikely' as const,
      residualImpact: 'major' as const,
      treatmentStrategy: 'mitigate' as const,
      treatmentStrategyDescription:
        'Halbjährliche DR-Tests durchführen, RTO < 4h / RPO < 1h validieren, Runbooks aktualisieren, Cross-Region-Failover implementieren.',
    },
    {
      title: 'Veraltete Software-Abhängigkeiten',
      description:
        'Risiko durch nicht gepatchte Schwachstellen in Drittbibliotheken. DORA Art. 7 fordert Patch- und Schwachstellenmanagement.',
      category: 'technology' as const,
      status: 'pending' as const,
      likelihood: 'likely' as const,
      impact: 'moderate' as const,
      residualLikelihood: 'unlikely' as const,
      residualImpact: 'minor' as const,
      treatmentStrategy: 'mitigate' as const,
      treatmentStrategyDescription:
        'Dependabot aktiviert, wöchentlicher Patch-Zyklus, SCA-Tool (Snyk) integriert. Kritische CVEs innerhalb von 24h patchen.',
    },
    {
      title: 'Unzureichendes Change Management',
      description:
        'Änderungen an Produktionssystemen ohne ausreichende Kontrollen. DORA Art. 8 fordert formale Change-Management-Prozesse für ICT-Systeme.',
      category: 'governance' as const,
      status: 'pending' as const,
      likelihood: 'possible' as const,
      impact: 'moderate' as const,
      residualLikelihood: 'unlikely' as const,
      residualImpact: 'minor' as const,
      treatmentStrategy: 'mitigate' as const,
      treatmentStrategyDescription:
        'Change Advisory Board eingerichtet, automatisierte CI/CD-Pipeline mit Approval-Gates, Rollback-Prozeduren dokumentiert.',
    },
    {
      title: 'API-Sicherheitslücken',
      description:
        'Unzureichend geschützte API-Endpunkte könnten zu Datenverlust oder unbefugtem Zugriff führen. DORA Art. 9 Abs. 4 fordert Netzwerksicherheit.',
      category: 'technology' as const,
      status: 'closed' as const,
      likelihood: 'possible' as const,
      impact: 'major' as const,
      residualLikelihood: 'very_unlikely' as const,
      residualImpact: 'minor' as const,
      treatmentStrategy: 'mitigate' as const,
      treatmentStrategyDescription:
        'API Gateway mit Rate Limiting, OAuth 2.0 + PKCE, Input Validation, OWASP API Security Top 10 Audit durchgeführt und bestanden.',
    },
    {
      title: 'Fehlende Verschlüsselung ruhender Daten',
      description:
        'Einige Legacy-Datenbanken verwenden keine Verschlüsselung at rest. DORA Art. 9 Abs. 3 fordert Kryptographie-Maßnahmen.',
      category: 'technology' as const,
      status: 'closed' as const,
      likelihood: 'unlikely' as const,
      impact: 'major' as const,
      residualLikelihood: 'very_unlikely' as const,
      residualImpact: 'insignificant' as const,
      treatmentStrategy: 'mitigate' as const,
      treatmentStrategyDescription:
        'Migration zu verschlüsselten Datenbanken abgeschlossen. AES-256 Encryption at Rest für alle Datenbanken und S3 Buckets aktiviert.',
    },
  ];

  for (const risk of risks) {
    await prisma.risk.create({
      data: {
        ...risk,
        organizationId,
        assigneeId: memberId,
      },
    });
  }

  console.log(`Created ${risks.length} risks`);
}

// ─── Step 7: Create vendors ───────────────────────────────────
async function createVendors(organizationId: string, memberId: string) {
  const vendors = [
    {
      name: 'Amazon Web Services (AWS)',
      description:
        'Cloud Infrastructure Provider – Hosting, Compute (EC2, Lambda), Storage (S3), Database (RDS, DynamoDB), CDN (CloudFront).',
      category: 'cloud' as const,
      status: 'assessed' as const,
      criticality: 'critical' as const,
      website: 'https://aws.amazon.com',
      servicesProvided:
        'IaaS, PaaS – Compute, Storage, Networking, Database, Monitoring, Container Services',
      dataProcessingCountry: 'DE (Frankfurt eu-central-1)',
      providerCountry: 'US',
      contractStartDate: new Date('2024-03-01'),
      contractEndDate: new Date('2027-02-28'),
      hasSubOutsourcing: true,
      subOutsourcingDetails:
        'AWS nutzt Sub-Auftragnehmer für Rechenzentrum-Wartung und physische Sicherheit. Liste unter AWS Subprocessor Page verfügbar.',
      exitStrategyStatus: 'documented' as const,
      hasAuditRights: true,
      inherentProbability: 'possible' as const,
      inherentImpact: 'severe' as const,
      residualProbability: 'unlikely' as const,
      residualImpact: 'major' as const,
      contact: { name: 'Thomas Müller', email: 'enterprise-dach@amazon.com', phone: '+49 69 153 258 0' },
    },
    {
      name: 'Stripe',
      description:
        'Payment Service Provider – Zahlungsabwicklung, Kartenverarbeitung, Recurring Billing, PCI DSS Level 1 zertifiziert.',
      category: 'finance' as const,
      status: 'assessed' as const,
      criticality: 'critical' as const,
      website: 'https://stripe.com',
      servicesProvided:
        'Payment Processing, Fraud Detection (Radar), Billing & Invoicing, Financial Reporting',
      dataProcessingCountry: 'IE (Dublin)',
      providerCountry: 'US',
      contractStartDate: new Date('2024-06-01'),
      contractEndDate: new Date('2026-05-31'),
      hasSubOutsourcing: true,
      subOutsourcingDetails:
        'Stripe nutzt Visa/Mastercard Netzwerke, Banking Partner für Settlement. Subprocessor-Liste: stripe.com/legal/subprocessors.',
      exitStrategyStatus: 'in_progress' as const,
      hasAuditRights: true,
      inherentProbability: 'possible' as const,
      inherentImpact: 'major' as const,
      residualProbability: 'very_unlikely' as const,
      residualImpact: 'moderate' as const,
      contact: { name: 'Sarah Fischer', email: 'enterprise-eu@stripe.com', phone: '+353 1 566 7890' },
    },
    {
      name: 'Google Workspace',
      description:
        'Produktivitätssuite – E-Mail (Gmail), Dokumentenmanagement (Drive), Kalender, Video-Konferenzen (Meet).',
      category: 'software_as_a_service' as const,
      status: 'assessed' as const,
      criticality: 'important' as const,
      website: 'https://workspace.google.com',
      servicesProvided:
        'E-Mail, Cloud Storage, Document Collaboration, Video Conferencing, Identity Management',
      dataProcessingCountry: 'EU (Multi-Region)',
      providerCountry: 'US',
      contractStartDate: new Date('2024-01-01'),
      contractEndDate: new Date('2026-12-31'),
      hasSubOutsourcing: true,
      subOutsourcingDetails: 'Google nutzt eigene Rechenzentren. Subprocessor-Liste unter workspace.google.com/terms/subprocessors.',
      exitStrategyStatus: 'documented' as const,
      hasAuditRights: false,
      inherentProbability: 'unlikely' as const,
      inherentImpact: 'moderate' as const,
      residualProbability: 'very_unlikely' as const,
      residualImpact: 'minor' as const,
      contact: { name: 'Lisa Schmidt', email: 'workspace-sales@google.com', phone: '+49 30 303 986 0' },
    },
    {
      name: 'Slack',
      description:
        'Team-Kommunikationsplattform – Messaging, Channels, Integrationen, Workflow-Automatisierung.',
      category: 'software_as_a_service' as const,
      status: 'assessed' as const,
      criticality: 'standard' as const,
      website: 'https://slack.com',
      servicesProvided: 'Team Messaging, File Sharing, Workflow Builder, Third-Party Integrations',
      dataProcessingCountry: 'US',
      providerCountry: 'US',
      contractStartDate: new Date('2024-04-01'),
      contractEndDate: new Date('2026-03-31'),
      hasSubOutsourcing: false,
      exitStrategyStatus: 'not_started' as const,
      hasAuditRights: false,
      inherentProbability: 'unlikely' as const,
      inherentImpact: 'minor' as const,
      residualProbability: 'very_unlikely' as const,
      residualImpact: 'insignificant' as const,
      contact: { name: 'Michael Weber', email: 'enterprise@slack.com', phone: '+1 415 630 7700' },
    },
    {
      name: 'GitHub',
      description:
        'Source Code Management & DevOps – Versionskontrolle, CI/CD (Actions), Code Review, Dependency Management.',
      category: 'software_as_a_service' as const,
      status: 'assessed' as const,
      criticality: 'important' as const,
      website: 'https://github.com',
      servicesProvided:
        'Source Code Hosting, CI/CD Pipelines, Package Registry, Security Scanning (Dependabot, CodeQL)',
      dataProcessingCountry: 'US',
      providerCountry: 'US',
      contractStartDate: new Date('2024-02-01'),
      contractEndDate: new Date('2026-01-31'),
      hasSubOutsourcing: true,
      subOutsourcingDetails:
        'GitHub nutzt Azure (Microsoft) für Hosting. Actions Runner auf Azure-Infrastruktur.',
      exitStrategyStatus: 'documented' as const,
      hasAuditRights: false,
      inherentProbability: 'unlikely' as const,
      inherentImpact: 'moderate' as const,
      residualProbability: 'very_unlikely' as const,
      residualImpact: 'minor' as const,
      contact: { name: 'Jan Becker', email: 'enterprise@github.com', phone: '+1 877 448 4820' },
    },
    {
      name: 'Personio',
      description:
        'HR-Management-System – Personalverwaltung, Gehaltsabrechnung, Zeiterfassung, Recruiting, Onboarding.',
      category: 'hr' as const,
      status: 'in_progress' as const,
      criticality: 'important' as const,
      website: 'https://personio.de',
      servicesProvided:
        'HR Administration, Payroll Processing, Time Tracking, Recruiting, Employee Self-Service',
      dataProcessingCountry: 'DE (Frankfurt)',
      providerCountry: 'DE',
      contractStartDate: new Date('2024-07-01'),
      contractEndDate: new Date('2026-06-30'),
      hasSubOutsourcing: true,
      subOutsourcingDetails: 'Personio nutzt AWS (Frankfurt) für Hosting, Stripe für Zahlungen.',
      exitStrategyStatus: 'in_progress' as const,
      hasAuditRights: true,
      inherentProbability: 'unlikely' as const,
      inherentImpact: 'moderate' as const,
      residualProbability: 'very_unlikely' as const,
      residualImpact: 'minor' as const,
      contact: { name: 'Anna Hoffmann', email: 'enterprise@personio.de', phone: '+49 89 125 0940' },
    },
    {
      name: 'Datadog',
      description:
        'Monitoring & Observability – Application Performance Monitoring, Log Management, Infrastructure Monitoring, Alerting.',
      category: 'software_as_a_service' as const,
      status: 'assessed' as const,
      criticality: 'standard' as const,
      website: 'https://datadoghq.com',
      servicesProvided:
        'APM, Log Management, Infrastructure Monitoring, Synthetics, Security Monitoring',
      dataProcessingCountry: 'EU (Frankfurt)',
      providerCountry: 'US',
      contractStartDate: new Date('2024-05-01'),
      contractEndDate: new Date('2026-04-30'),
      hasSubOutsourcing: false,
      exitStrategyStatus: 'not_started' as const,
      hasAuditRights: false,
      inherentProbability: 'very_unlikely' as const,
      inherentImpact: 'minor' as const,
      residualProbability: 'very_unlikely' as const,
      residualImpact: 'insignificant' as const,
      contact: { name: 'Peter Klein', email: 'sales-dach@datadoghq.com', phone: '+1 866 329 4466' },
    },
    {
      name: '1Password Business',
      description:
        'Enterprise Password Management – Credential Vault, SSO Integration, Secrets Automation, Access Policies.',
      category: 'software_as_a_service' as const,
      status: 'assessed' as const,
      criticality: 'standard' as const,
      website: 'https://1password.com',
      servicesProvided:
        'Password Management, Secrets Automation, SSO/SCIM Integration, Compliance Reporting',
      dataProcessingCountry: 'CA',
      providerCountry: 'CA',
      contractStartDate: new Date('2024-08-01'),
      contractEndDate: new Date('2026-07-31'),
      hasSubOutsourcing: false,
      exitStrategyStatus: 'documented' as const,
      hasAuditRights: false,
      inherentProbability: 'very_unlikely' as const,
      inherentImpact: 'moderate' as const,
      residualProbability: 'very_unlikely' as const,
      residualImpact: 'minor' as const,
      contact: { name: 'Claudia Braun', email: 'business@1password.com', phone: '+1 844 532 0100' },
    },
    {
      name: 'Notion',
      description:
        'Knowledge Management & Dokumentation – Wiki, Projektmanagement, Dokumentation, Team Collaboration.',
      category: 'software_as_a_service' as const,
      status: 'not_assessed' as const,
      criticality: 'standard' as const,
      website: 'https://notion.so',
      servicesProvided:
        'Knowledge Base, Project Management, Documentation, Team Wikis, Database Views',
      dataProcessingCountry: 'US',
      providerCountry: 'US',
      contractStartDate: new Date('2025-01-01'),
      contractEndDate: new Date('2026-12-31'),
      hasSubOutsourcing: false,
      exitStrategyStatus: 'not_started' as const,
      hasAuditRights: false,
      inherentProbability: 'very_unlikely' as const,
      inherentImpact: 'minor' as const,
      residualProbability: 'very_unlikely' as const,
      residualImpact: 'insignificant' as const,
      contact: { name: 'Max Schulz', email: 'team-sales@makenotion.com', phone: '+1 415 555 0199' },
    },
    {
      name: 'Atlassian Jira',
      description:
        'Project Tracking & Issue Management – Agile Boards, Sprint Planning, Bug Tracking, Roadmap Planning.',
      category: 'software_as_a_service' as const,
      status: 'not_assessed' as const,
      criticality: 'standard' as const,
      website: 'https://atlassian.com/jira',
      servicesProvided:
        'Issue Tracking, Sprint Management, Agile Boards, Confluence (Documentation), Automation',
      dataProcessingCountry: 'EU (Frankfurt)',
      providerCountry: 'AU',
      contractStartDate: new Date('2024-09-01'),
      contractEndDate: new Date('2026-08-31'),
      hasSubOutsourcing: true,
      subOutsourcingDetails: 'Atlassian nutzt AWS für Cloud-Hosting. Data Residency in EU verfügbar.',
      exitStrategyStatus: 'not_started' as const,
      hasAuditRights: false,
      inherentProbability: 'very_unlikely' as const,
      inherentImpact: 'minor' as const,
      residualProbability: 'very_unlikely' as const,
      residualImpact: 'insignificant' as const,
      contact: { name: 'Julia Wagner', email: 'enterprise-emea@atlassian.com', phone: '+49 89 2154 7890' },
    },
  ];

  for (const { contact, ...vendorData } of vendors) {
    const vendor = await prisma.vendor.create({
      data: {
        ...vendorData,
        organizationId,
        assigneeId: memberId,
      },
    });

    await prisma.vendorContact.create({
      data: {
        vendorId: vendor.id,
        name: contact.name,
        email: contact.email,
        phone: contact.phone,
      },
    });
  }

  console.log(`Created ${vendors.length} vendors with contacts`);
}

// ─── Step 8: Create findings ──────────────────────────────────
async function createFindings(organizationId: string, memberId: string) {
  const tasks = await prisma.task.findMany({
    where: { organizationId },
    select: { id: true },
    take: 6,
  });

  if (tasks.length < 6) {
    console.log(`Only ${tasks.length} tasks available for findings, creating ${tasks.length} findings`);
  }

  const findings = [
    {
      content:
        'ICT-Risikomanagement-Rahmenwerk unvollständig – fehlende Dokumentation der Risikotoleranzgrenzen gemäß DORA Art. 6 Abs. 1.',
      status: 'open' as const,
      type: 'iso27001' as const,
    },
    {
      content:
        'Incident Response Playbook veraltet – letzte Aktualisierung vor 14 Monaten. DORA Art. 17 fordert regelmäßige Überprüfung.',
      status: 'open' as const,
      type: 'iso27001' as const,
    },
    {
      content:
        'Penetrationstest-Ergebnisse nicht in Risikobewertung eingeflossen. DORA Art. 26 verlangt TLPT-Ergebnisse in Risikorahmenwerk.',
      status: 'ready_for_review' as const,
      type: 'iso27001' as const,
    },
    {
      content:
        'ICT-Drittanbieter-Register unvollständig – 3 von 10 Anbietern fehlen Exit-Strategie-Dokumentation gem. DORA Art. 28 Abs. 8.',
      status: 'needs_revision' as const,
      type: 'iso27001' as const,
      revisionNote:
        'Bitte Exit-Strategien für Slack, Notion und Jira ergänzen. Mindestanforderungen: Datenmigrationspfad, Zeitrahmen, alternative Anbieter.',
    },
    {
      content:
        'Business Continuity Plan erfolgreich getestet. RTO von 3,5h erreicht (Ziel: 4h). Failover-Prozess dokumentiert und validiert.',
      status: 'closed' as const,
      type: 'iso27001' as const,
    },
    {
      content:
        'Zugriffsrechte-Überprüfung abgeschlossen. 12 inaktive Accounts deaktiviert, Least-Privilege-Prinzip für alle Admin-Zugänge umgesetzt.',
      status: 'closed' as const,
      type: 'iso27001' as const,
    },
  ];

  const count = Math.min(findings.length, tasks.length);
  for (let i = 0; i < count; i++) {
    await prisma.finding.create({
      data: {
        ...findings[i]!,
        taskId: tasks[i]!.id,
        createdById: memberId,
        organizationId,
      },
    });
  }

  console.log(`Created ${count} findings`);
}

// ─── Step 9: Create audit log + onboarding ────────────────────
async function createAuditLogAndOnboarding(
  organizationId: string,
  userId: string,
  memberId: string,
) {
  const auditEntries: { description: string; entityType: string; daysAgo: number }[] = [
    { description: 'Organisation "Demo Finanz GmbH" erstellt', entityType: 'organization', daysAgo: 30 },
    { description: 'DORA-Framework aktiviert', entityType: 'framework', daysAgo: 29 },
    { description: 'ICT-Risikomanagement-Richtlinie veröffentlicht', entityType: 'policy', daysAgo: 27 },
    { description: 'AWS als kritischen ICT-Anbieter hinzugefügt', entityType: 'vendor', daysAgo: 25 },
    { description: 'Stripe als kritischen ICT-Anbieter hinzugefügt', entityType: 'vendor', daysAgo: 25 },
    { description: 'Risikobewertung: Ransomware-Angriff erstellt', entityType: 'risk', daysAgo: 22 },
    { description: 'Incident Response Richtlinie veröffentlicht', entityType: 'policy', daysAgo: 18 },
    { description: 'Penetrationstest-Aufgabe abgeschlossen', entityType: 'task', daysAgo: 14 },
    { description: 'BCP-Test durchgeführt und dokumentiert', entityType: 'task', daysAgo: 10 },
    { description: 'ICT-Drittanbieter-Register aktualisiert', entityType: 'vendor', daysAgo: 7 },
    { description: 'Audit Finding: BCP-Test bestanden', entityType: 'finding', daysAgo: 5 },
    { description: 'Zugriffsrechte-Überprüfung abgeschlossen', entityType: 'task', daysAgo: 2 },
  ];

  for (const entry of auditEntries) {
    await prisma.auditLog.create({
      data: {
        organizationId,
        userId,
        memberId,
        description: entry.description,
        entityType: entry.entityType as any,
        data: { action: entry.description },
        timestamp: daysAgo(entry.daysAgo),
      },
    });
  }
  console.log(`Created ${auditEntries.length} audit log entries`);

  await prisma.onboarding.create({
    data: {
      organizationId,
      policies: true,
      employees: true,
      vendors: true,
      integrations: true,
      risk: true,
      team: true,
      tasks: true,
      callBooked: true,
    },
  });
  console.log('Created onboarding record (all steps completed)');
}

// ─── Main ─────────────────────────────────────────────────────
async function main() {
  console.log('=== Matproof Demo Seed ===');
  console.log(`Email: ${EMAIL}`);
  console.log('');

  try {
    await cleanupDemoOrg();

    const { org, user, member } = await createOrgAndUser();

    const frameworkResult = await initializeFramework(org.id);

    await customizePolicies(org.id, member.id);
    await customizeTasks(org.id, member.id);
    await createRisks(org.id, member.id);
    await createVendors(org.id, member.id);
    await createFindings(org.id, member.id);
    await createAuditLogAndOnboarding(org.id, user.id, member.id);

    console.log('');
    console.log('=== Summary ===');
    console.log(`Organization: ${org.name} (${org.id})`);
    console.log(`User: ${EMAIL}`);
    console.log(`Controls: ${frameworkResult.controls}`);
    console.log(`Policies: ${frameworkResult.policies}`);
    console.log(`Tasks: ${frameworkResult.tasks}`);
    console.log(`Risks: 11`);
    console.log(`Vendors: 10`);
    console.log(`Findings: 6`);
    console.log(`Audit Logs: 12`);
    console.log('');
    console.log('Demo org seeded successfully!');
  } catch (error) {
    console.error('Seed failed:', error);
    process.exit(1);
  } finally {
    await prisma.$disconnect();
  }
}

main();
