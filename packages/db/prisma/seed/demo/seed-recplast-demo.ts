/**
 * RECPLAST-style demo data for the BSI/BaFin Compliance Layer.
 *
 * Populates a target org with sample Informationsverbünde + Assets +
 * Schutzbedarf ratings modeled on the BSI's RECPLAST GmbH reference
 * (the canonical example from BSI Hilfsmittel). Useful for sales
 * demos and end-to-end testing.
 *
 * Usage:
 *   ORG_ID=org_abc123 bun packages/db/prisma/seed/demo/seed-recplast-demo.ts
 *
 * Idempotent: existing assets matched by code are updated.
 * Safe to re-run.
 */
import { PrismaClient, AssetType, SchutzbedarfLevel, SchutzbedarfDerivation } from '@prisma/client';

const prisma = new PrismaClient({
  datasourceUrl: process.env.DATABASE_URL,
});

type InformationDomainSeed = {
  code: string;
  name: string;
  description: string;
};

type AssetSeed = {
  code: string;
  name: string;
  description: string;
  type: AssetType;
  informationDomainCode?: string;
  parentCode?: string; // for sub-processes
  confidentialityRating: SchutzbedarfLevel;
  integrityRating: SchutzbedarfLevel;
  availabilityRating: SchutzbedarfLevel;
  confidentialityJustification?: string;
  integrityJustification?: string;
  availabilityJustification?: string;
  confidentialityDerivation?: SchutzbedarfDerivation;
  integrityDerivation?: SchutzbedarfDerivation;
  availabilityDerivation?: SchutzbedarfDerivation;
  dependsOnCodes?: string[];
};

const INFORMATION_DOMAINS: InformationDomainSeed[] = [
  {
    code: 'IV-01',
    name: 'Kerngeschäft',
    description:
      'ISMS-Geltungsbereich für die produktiven Geschäftsprozesse — Produktion, Auftragsabwicklung, Disposition, IT-Betrieb.',
  },
  {
    code: 'IV-02',
    name: 'Verwaltung',
    description: 'Unterstützende Prozesse — Personalverwaltung, Einkauf, Angebotswesen.',
  },
];

const ASSETS: AssetSeed[] = [
  // ── Geschäftsprozesse (RECPLAST canonical) ─────────────────────────────
  {
    code: 'GP001',
    name: 'Produktion',
    description:
      'Produktion der Kunststoffartikel — Materialbereitstellung bis Einlagerung, Transportwege, Fertigung, Verpackung.',
    type: AssetType.BUSINESS_PROCESS,
    informationDomainCode: 'IV-01',
    confidentialityRating: SchutzbedarfLevel.hoch,
    integrityRating: SchutzbedarfLevel.sehr_hoch,
    availabilityRating: SchutzbedarfLevel.sehr_hoch,
    confidentialityJustification:
      'Durch die Entwicklung von Software, welche für die Produktion benötigt wird, ist die Vertraulichkeit hoch.',
    integrityJustification:
      'Gefälschte oder falsche Daten können die Produktion verändern und so zu finanziellen Schäden zwischen 50.000 und 500.000 Euro führen.',
    availabilityJustification:
      'Ein Ausfall kann bis zu 2 Stunden akzeptiert werden. Längere Ausfälle hätten finanzielle Auswirkungen oberhalb von 500.000 Euro und einen hohen Imageschaden.',
  },
  {
    code: 'GP002',
    name: 'Angebotswesen',
    description:
      'Kundenanfragen für Produkte verarbeiten. Anfragen formlos per E-Mail oder Fax; Angebote schriftlich.',
    type: AssetType.BUSINESS_PROCESS,
    informationDomainCode: 'IV-02',
    confidentialityRating: SchutzbedarfLevel.normal,
    integrityRating: SchutzbedarfLevel.normal,
    availabilityRating: SchutzbedarfLevel.normal,
    confidentialityJustification: 'Es werden personenbezogene Daten verarbeitet (Kundendaten).',
    integrityJustification: 'Fehlerhafte Daten werden schnell erkannt und behoben.',
    availabilityJustification:
      'Ein Ausfall von mehr als 24 Stunden kann akzeptiert werden; manuelle Überbrückung möglich.',
  },
  {
    code: 'GP003',
    name: 'Auftragsabwicklung',
    description:
      'Bestellungen per Fax, E-Mail oder Webshop. Auftragsbestätigung optional.',
    type: AssetType.BUSINESS_PROCESS,
    informationDomainCode: 'IV-01',
    confidentialityRating: SchutzbedarfLevel.normal,
    integrityRating: SchutzbedarfLevel.hoch,
    availabilityRating: SchutzbedarfLevel.normal,
    confidentialityJustification: 'Personenbezogene Daten — besonderer Schutz erforderlich.',
    integrityJustification:
      'Fehlerhafte oder manipulierte Daten können zu finanziellen Schäden zwischen 50.000 und 500.000 Euro führen.',
    availabilityJustification: 'Ausfall bis zu 24 Stunden akzeptabel (manuelle Übergangsphase).',
  },
  {
    code: 'GP004',
    name: 'Einkauf',
    description:
      'Bestellung erforderlicher Artikel außerhalb des Produktionsprozesses. Vertragsverhandlung, IT-Verträge, Verbrauchsmaterial.',
    type: AssetType.BUSINESS_PROCESS,
    informationDomainCode: 'IV-02',
    confidentialityRating: SchutzbedarfLevel.hoch,
    integrityRating: SchutzbedarfLevel.normal,
    availabilityRating: SchutzbedarfLevel.normal,
    confidentialityJustification:
      'Vertragsverhandlungen + Projekte, die nur befugten Mitarbeitern zugänglich sein sollen.',
    integrityJustification: 'Fehler werden in der Regel schnell erkannt.',
    availabilityJustification: 'Ausfall länger als 24 Stunden akzeptabel.',
  },
  {
    code: 'GP005',
    name: 'Disposition',
    description: 'Beschaffung aller für die Produktion benötigten Materialien. Rahmenverträge + Planmengen.',
    type: AssetType.BUSINESS_PROCESS,
    informationDomainCode: 'IV-01',
    confidentialityRating: SchutzbedarfLevel.normal,
    integrityRating: SchutzbedarfLevel.hoch,
    availabilityRating: SchutzbedarfLevel.hoch,
    confidentialityJustification: 'Keine vertraulichen Daten verarbeitet.',
    integrityJustification:
      'Fehlerhafte Daten können zu finanziellen Schäden 50.000–500.000 € führen (Materialengpässe in Produktion).',
    availabilityJustification: 'Ein Ausfall der Disposition kann Produktionsstillstand verursachen.',
  },
  {
    code: 'GP006',
    name: 'Personalverwaltung',
    description: 'Administrative Abwicklung des Personalwesens. Personenbezogene Daten.',
    type: AssetType.BUSINESS_PROCESS,
    informationDomainCode: 'IV-02',
    confidentialityRating: SchutzbedarfLevel.hoch,
    integrityRating: SchutzbedarfLevel.normal,
    availabilityRating: SchutzbedarfLevel.normal,
    confidentialityJustification: 'Verarbeitung personenbezogener Daten.',
    integrityJustification: 'Fehlerhafte Daten könnten zu Verstößen gegen Gesetze führen; werden aber schnell erkannt.',
    availabilityJustification: 'Ausfall von mehr als 24 Stunden tolerierbar.',
  },
  {
    code: 'GP007',
    name: 'IT-Betrieb',
    description: 'IT-Abteilung für störungsfreien Betrieb der IT-Infrastruktur (Server, Clients, Netze).',
    type: AssetType.BUSINESS_PROCESS,
    informationDomainCode: 'IV-01',
    confidentialityRating: SchutzbedarfLevel.hoch,
    integrityRating: SchutzbedarfLevel.hoch,
    availabilityRating: SchutzbedarfLevel.hoch,
    confidentialityJustification:
      'Verarbeitung vertraulicher Daten (personenbezogene + kritische firmeninterne Daten).',
    integrityJustification: 'Fehler in Konfigurationsdaten können alle Systeme betreffen.',
    availabilityJustification: 'Viele Anwendungen abhängig — max. 24 Stunden Ausfall tolerierbar.',
  },

  // ── IT-Systeme ─────────────────────────────────────────────────────────
  {
    code: 'SRV-CRM-01',
    name: 'CRM-Server',
    description: 'CRM-Server für Auftragsabwicklung und Angebotswesen.',
    type: AssetType.IT_SYSTEM,
    informationDomainCode: 'IV-01',
    confidentialityRating: SchutzbedarfLevel.hoch,
    integrityRating: SchutzbedarfLevel.hoch,
    availabilityRating: SchutzbedarfLevel.normal,
    confidentialityDerivation: SchutzbedarfDerivation.maximum,
    integrityDerivation: SchutzbedarfDerivation.maximum,
    availabilityDerivation: SchutzbedarfDerivation.maximum,
    dependsOnCodes: [],
  },
  {
    code: 'SRV-ERP-01',
    name: 'ERP-Server',
    description: 'ERP-Server für Produktionsplanung, Disposition, Auftragsabwicklung.',
    type: AssetType.IT_SYSTEM,
    informationDomainCode: 'IV-01',
    confidentialityRating: SchutzbedarfLevel.hoch,
    integrityRating: SchutzbedarfLevel.sehr_hoch,
    availabilityRating: SchutzbedarfLevel.sehr_hoch,
    confidentialityDerivation: SchutzbedarfDerivation.maximum,
    integrityDerivation: SchutzbedarfDerivation.maximum,
    availabilityDerivation: SchutzbedarfDerivation.maximum,
  },
  {
    code: 'SRV-AD-01',
    name: 'Active Directory Server',
    description: 'Domain Controller — zentrale Authentifizierung + Autorisierung.',
    type: AssetType.IT_SYSTEM,
    informationDomainCode: 'IV-01',
    confidentialityRating: SchutzbedarfLevel.sehr_hoch,
    integrityRating: SchutzbedarfLevel.sehr_hoch,
    availabilityRating: SchutzbedarfLevel.hoch,
    confidentialityJustification:
      'Zentrale Identitäten + Berechtigungen — Kompromittierung würde alle anderen Systeme betreffen.',
    integrityJustification: 'Manipulierte Berechtigungen → Vertraulichkeitsbruch in allen verbundenen Systemen.',
    availabilityJustification: 'Ausfall verhindert Logins in alle abhängigen Systeme.',
  },
  {
    code: 'FW-01',
    name: 'Firewall (Perimeter)',
    description: 'Hauptfirewall zwischen Internet und internem Netz.',
    type: AssetType.IT_SYSTEM,
    informationDomainCode: 'IV-01',
    confidentialityRating: SchutzbedarfLevel.hoch,
    integrityRating: SchutzbedarfLevel.sehr_hoch,
    availabilityRating: SchutzbedarfLevel.hoch,
  },

  // ── Anwendungen ────────────────────────────────────────────────────────
  {
    code: 'APP-CRM',
    name: 'CRM-Anwendung',
    description: 'CRM für Vertrieb + Auftragsabwicklung.',
    type: AssetType.APPLICATION,
    informationDomainCode: 'IV-01',
    confidentialityRating: SchutzbedarfLevel.hoch,
    integrityRating: SchutzbedarfLevel.hoch,
    availabilityRating: SchutzbedarfLevel.normal,
    dependsOnCodes: ['SRV-CRM-01', 'SRV-AD-01'],
  },
  {
    code: 'APP-ERP',
    name: 'ERP-Anwendung',
    description: 'ERP für Produktion + Disposition + Auftragsabwicklung.',
    type: AssetType.APPLICATION,
    informationDomainCode: 'IV-01',
    confidentialityRating: SchutzbedarfLevel.hoch,
    integrityRating: SchutzbedarfLevel.sehr_hoch,
    availabilityRating: SchutzbedarfLevel.sehr_hoch,
    dependsOnCodes: ['SRV-ERP-01', 'SRV-AD-01'],
  },
  {
    code: 'APP-MAIL',
    name: 'E-Mail-System',
    description: 'Microsoft 365 / Exchange Online für betriebliche Kommunikation.',
    type: AssetType.APPLICATION,
    informationDomainCode: 'IV-02',
    confidentialityRating: SchutzbedarfLevel.hoch,
    integrityRating: SchutzbedarfLevel.normal,
    availabilityRating: SchutzbedarfLevel.hoch,
  },

  // ── Räume ──────────────────────────────────────────────────────────────
  {
    code: 'RAUM-RZ-01',
    name: 'Rechenzentrum',
    description: 'Serverraum mit USV, Klima, Brandmeldung.',
    type: AssetType.ROOM,
    informationDomainCode: 'IV-01',
    confidentialityRating: SchutzbedarfLevel.hoch,
    integrityRating: SchutzbedarfLevel.normal,
    availabilityRating: SchutzbedarfLevel.sehr_hoch,
  },
];

async function main() {
  const orgId = process.env.ORG_ID;
  if (!orgId) {
    console.error('Set ORG_ID=<organization-id> env var');
    process.exit(1);
  }

  // Verify the org exists
  const org = await prisma.organization.findUnique({ where: { id: orgId }, select: { id: true, name: true } });
  if (!org) {
    console.error(`Organization ${orgId} not found`);
    process.exit(1);
  }
  console.log(`Seeding RECPLAST demo data into org "${org.name}" (${org.id})`);

  // Pass 1: Informationsverbünde
  const domainByCode = new Map<string, string>();
  for (const d of INFORMATION_DOMAINS) {
    const existing = await prisma.informationDomain.findFirst({
      where: { organizationId: orgId, code: d.code },
      select: { id: true },
    });
    const row = existing
      ? await prisma.informationDomain.update({
          where: { id: existing.id },
          data: { name: d.name, description: d.description },
        })
      : await prisma.informationDomain.create({
          data: { ...d, organizationId: orgId },
        });
    domainByCode.set(d.code, row.id);
  }
  console.log(`  Informationsverbünde: ${domainByCode.size}`);

  // Pass 2: Assets (without dependencies)
  const assetByCode = new Map<string, string>();
  for (const a of ASSETS) {
    const data = {
      code: a.code,
      name: a.name,
      description: a.description,
      type: a.type,
      informationDomainId: a.informationDomainCode
        ? domainByCode.get(a.informationDomainCode) ?? null
        : null,
      confidentialityRating: a.confidentialityRating,
      integrityRating: a.integrityRating,
      availabilityRating: a.availabilityRating,
      confidentialityJustification: a.confidentialityJustification ?? null,
      integrityJustification: a.integrityJustification ?? null,
      availabilityJustification: a.availabilityJustification ?? null,
      confidentialityDerivation: a.confidentialityDerivation ?? SchutzbedarfDerivation.keine,
      integrityDerivation: a.integrityDerivation ?? SchutzbedarfDerivation.keine,
      availabilityDerivation: a.availabilityDerivation ?? SchutzbedarfDerivation.keine,
    };

    const existing = await prisma.asset.findFirst({
      where: { organizationId: orgId, code: a.code },
      select: { id: true },
    });
    const row = existing
      ? await prisma.asset.update({ where: { id: existing.id }, data })
      : await prisma.asset.create({ data: { ...data, organizationId: orgId } });
    assetByCode.set(a.code, row.id);
  }
  console.log(`  Assets: ${assetByCode.size}`);

  // Pass 3: dependsOn edges (now that all assets exist)
  let edgeCount = 0;
  for (const a of ASSETS) {
    if (!a.dependsOnCodes || a.dependsOnCodes.length === 0) continue;
    const assetId = assetByCode.get(a.code);
    if (!assetId) continue;
    const dependsOnIds = a.dependsOnCodes
      .map((c) => assetByCode.get(c))
      .filter((id): id is string => !!id);
    await prisma.asset.update({
      where: { id: assetId },
      data: { dependsOn: { set: dependsOnIds.map((id) => ({ id })) } },
    });
    edgeCount += dependsOnIds.length;
  }
  console.log(`  Dependency edges: ${edgeCount}`);

  console.log('Done.');
}

main()
  .catch((e) => {
    console.error(e);
    process.exit(1);
  })
  .finally(() => prisma.$disconnect());
