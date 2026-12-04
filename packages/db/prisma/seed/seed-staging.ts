/**
 * Gives the staging organizations enough data to actually test against.
 *
 * Staging deploys carry no data step, so every test cycle starts with an empty
 * vendor list, no incidents and no vendor-control links. On 2026-09-05 that
 * blocked the whole of #347 until vendors were created by hand, and #348's
 * scope panel had nothing to point at.
 *
 * Three rules this script follows, all learned from `seed-demo.ts`:
 *
 *   1. It NEVER deletes. Every write is create-if-missing, matched by name
 *      within the organization. Running it twice changes nothing.
 *   2. It refuses to run without MATPROOF_SEED_STAGING=1. `seed-demo.ts` reads
 *      DIRECT_DATABASE_URL, which in this repo points at PRODUCTION, and
 *      deletes the demo org before recreating it. An accidental `bun
 *      seed-staging.ts` must not be able to touch prod.
 *   3. It seeds organizations that already exist. It does not create one, so it
 *      cannot fork a second "staging" org beside the real one.
 */

import { PrismaPg } from '@prisma/adapter-pg';
import { PrismaClient } from '@prisma/client';
import { stripSslMode } from './db-url';

// The guard runs before anything else, including the client construction. A
// refusal must not depend on a connection string being valid.
if (process.env.MATPROOF_SEED_STAGING !== '1') {
  console.error(
    'Refusing to run.\n\n' +
      'Set MATPROOF_SEED_STAGING=1 to confirm this is a staging database.\n' +
      "This repo's .env points DIRECT_DATABASE_URL at PRODUCTION, so an\n" +
      'unguarded seed run writes to live customer data.',
  );
  process.exit(1);
}

const rawUrl = process.env.DIRECT_DATABASE_URL || process.env.DATABASE_URL;
if (!rawUrl) {
  console.error('DIRECT_DATABASE_URL or DATABASE_URL is required');
  process.exit(1);
}

// Same construction as seed-bsi-only.ts. `datasourceUrl` is NOT valid in
// Prisma 7 — it throws PrismaClientConstructorValidationError before any code
// runs. seed.ts and seed-demo.ts still use it and are broken for that reason;
// see docs/plans/2026-09-05_seed-scripts-broken-on-prisma-7.md.
const isLocalhost = /localhost|127\.0\.0\.1|::1/.test(rawUrl);
const ssl = isLocalhost ? undefined : { rejectUnauthorized: false };
const adapter = new PrismaPg({
  connectionString: ssl !== undefined ? stripSslMode(rawUrl) : rawUrl,
  ssl,
});
const prisma = new PrismaClient({ adapter });

const VENDORS = [
  {
    name: 'Amazon Web Services',
    description: 'Primary cloud hosting for production workloads.',
    category: 'cloud' as const,
    criticality: 'critical' as const,
    providerCountry: 'US',
    servicesProvided: 'Compute, object storage, managed Postgres.',
  },
  {
    name: 'Stripe Payments Europe',
    description: 'Card acquiring and payout rails.',
    category: 'finance' as const,
    criticality: 'critical' as const,
    providerCountry: 'IE',
    servicesProvided: 'Payment processing, payout scheduling.',
  },
  {
    name: 'Datadog',
    description: 'Infrastructure and application monitoring.',
    category: 'software_as_a_service' as const,
    criticality: 'standard' as const,
    providerCountry: 'US',
    servicesProvided: 'Metrics, traces, log retention.',
  },
];

async function seedOrganization(organizationId: string, orgName: string) {
  console.log(`\n${orgName} (${organizationId})`);

  const member = await prisma.member.findFirst({
    where: { organizationId },
    select: { id: true },
  });

  if (!member) {
    console.log('  no member; skipping (incidents need a reporter)');
    return;
  }

  // ── Vendors ──────────────────────────────────────────────────────────
  const vendorIds: string[] = [];
  for (const v of VENDORS) {
    const existing = await prisma.vendor.findFirst({
      where: { organizationId, name: v.name },
      select: { id: true },
    });

    if (existing) {
      vendorIds.push(existing.id);
      console.log(`  vendor exists: ${v.name}`);
      continue;
    }

    const created = await prisma.vendor.create({
      data: { ...v, organizationId },
      select: { id: true },
    });
    vendorIds.push(created.id);
    console.log(`  vendor created: ${v.name}`);
  }

  // ── One incident, linked to a vendor ─────────────────────────────────
  // This is the shape F-006 was about: an incident that names its provider
  // through relatedVendorId rather than in its title.
  const incidentTitle = 'Elevated API error rate at cloud provider';
  const incident = await prisma.iCTIncident.findFirst({
    where: { organizationId, title: incidentTitle },
    select: { id: true },
  });

  if (incident) {
    console.log('  incident exists');
  } else {
    await prisma.iCTIncident.create({
      data: {
        organizationId,
        title: incidentTitle,
        description:
          'Sustained 5xx responses from the hosting provider degraded checkout for 42 minutes.',
        severity: 'high',
        category: 'third_party',
        status: 'open',
        detectedAt: new Date(Date.now() - 36 * 60 * 60 * 1000),
        affectedServices: 'Checkout, payout scheduling',
        serviceDowntimeMinutes: 42,
        reportedById: member.id,
        relatedVendorId: vendorIds[0],
      },
    });
    console.log('  incident created, linked to a vendor');
  }

  // ── Link a few controls to the first vendor ──────────────────────────
  // Gives #347's vendor Controls tab and #348's scope panel something real.
  const controls = await prisma.control.findMany({
    where: { organizationId, deletedAt: null, archivedAt: null },
    select: { id: true },
    orderBy: { name: 'asc' },
    take: 3,
  });

  if (controls.length > 0 && vendorIds[0]) {
    await prisma.vendor.update({
      where: { id: vendorIds[0] },
      data: { controls: { connect: controls.map((c) => ({ id: c.id })) } },
    });
    console.log(`  linked ${controls.length} controls to the first vendor`);
  } else {
    console.log('  no controls to link');
  }
}

async function main() {
  const host = (process.env.DIRECT_DATABASE_URL || process.env.DATABASE_URL || '').replace(
    /^.*@([^/]+)\/.*$/,
    '$1',
  );
  console.log(`Seeding staging data against ${host || 'unknown host'}`);

  const organizations = await prisma.organization.findMany({
    select: { id: true, name: true },
  });

  if (organizations.length === 0) {
    console.log('No organizations found. Nothing to seed.');
    return;
  }

  for (const org of organizations) {
    await seedOrganization(org.id, org.name);
  }

  console.log('\nDone. Nothing was deleted.');
}

main()
  .catch((error) => {
    console.error(error);
    process.exit(1);
  })
  .finally(() => prisma.$disconnect());
