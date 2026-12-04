'use server';

import { authActionClient } from '@/actions/safe-action';
import { db } from '@db/server';
import * as XLSX from 'xlsx';
import { z } from 'zod';

/**
 * Build a BaFin-Anfrage-style audit export as a multi-sheet XLSX.
 * Returns the file as base64 so the client can trigger a download
 * without a separate download endpoint.
 *
 * Sheets:
 *   - "Informationsverbünde" — scope units
 *   - "Assets" — full Strukturanalyse with V/I/V + Begründungen
 *   - "STRIDE" — per-asset threat analysis
 *   - "BSI Bausteine" — the curated 80+ controls (Kompendium subset)
 *   - "Elementare Gefährdungen" — 47 BSI threats
 *   - "Metadata" — export timestamp, org name, counts
 */
export const buildAuditExportXlsxAction = authActionClient
  .inputSchema(z.object({}))
  .metadata({
    name: 'build-audit-export-xlsx',
    track: { event: 'build-audit-export-xlsx', channel: 'server' },
  })
  .action(async ({ ctx }) => {
    const { session } = ctx;
    if (!session?.activeOrganizationId) {
      throw new Error('No active organization');
    }
    const orgId = session.activeOrganizationId;

    const [org, domains, assets, bausteine, threats] = await Promise.all([
      db.organization.findUnique({ where: { id: orgId }, select: { name: true } }),
      db.informationDomain.findMany({
        where: { organizationId: orgId },
        orderBy: { code: 'asc' },
        include: { _count: { select: { assets: true } } },
      }),
      db.asset.findMany({
        where: { organizationId: orgId },
        orderBy: [{ type: 'asc' }, { code: 'asc' }],
        include: {
          informationDomain: { select: { code: true, name: true } },
          strideAnalysis: true,
          dependsOn: { select: { code: true } },
        },
      }),
      db.bsiBaustein.findMany({ orderBy: [{ layer: 'asc' }, { code: 'asc' }] }),
      db.bsiThreatCatalog.findMany({ orderBy: { code: 'asc' } }),
    ]);

    const workbook = XLSX.utils.book_new();
    const now = new Date();
    const dateStr = now.toISOString().slice(0, 10);

    // Sheet 1 — Metadata cover
    const meta = [
      { Feld: 'Organisation', Wert: org?.name ?? orgId },
      { Feld: 'Export-Datum', Wert: now.toLocaleString('de-DE') },
      { Feld: 'Generiert durch', Wert: 'Matproof (app.matproof.com)' },
      { Feld: 'Methodik', Wert: 'BSI-Standard 200-2 / 200-3, BSI IT-Grundschutz Kompendium 2023' },
      { Feld: '', Wert: '' },
      { Feld: 'Informationsverbünde', Wert: domains.length },
      { Feld: 'Assets', Wert: assets.length },
      { Feld: 'STRIDE-Analysen', Wert: assets.filter((a) => a.strideAnalysis).length },
      { Feld: 'BSI Bausteine (Katalog)', Wert: bausteine.length },
      { Feld: 'Elementare Gefährdungen (Katalog)', Wert: threats.length },
    ];
    XLSX.utils.book_append_sheet(workbook, XLSX.utils.json_to_sheet(meta), 'Metadata');

    // Sheet 2 — Informationsverbünde
    const domainRows = domains.map((d) => ({
      Code: d.code,
      Name: d.name,
      Beschreibung: d.description ?? '',
      'Anzahl Assets': d._count.assets,
    }));
    XLSX.utils.book_append_sheet(
      workbook,
      XLSX.utils.json_to_sheet(domainRows.length > 0 ? domainRows : [{ Hinweis: 'Keine Informationsverbünde definiert' }]),
      'Informationsverbuende',
    );

    // Sheet 3 — Assets / Schutzbedarfsanalyse
    const ratingDe = (r: string) =>
      r === 'normal' ? 'Normal' : r === 'hoch' ? 'Hoch' : r === 'sehr_hoch' ? 'Sehr Hoch' : r;
    const derivationDe = (d: string) =>
      d === 'maximum'
        ? 'Maximumprinzip'
        : d === 'verteilung'
          ? 'Verteilungseffekt'
          : d === 'kumulation'
            ? 'Kumulationseffekt'
            : 'keine';
    const typeDe = (t: string) =>
      ({
        BUSINESS_PROCESS: 'Geschäftsprozess',
        APPLICATION: 'Anwendung',
        IT_SYSTEM: 'IT-System',
        INFORMATION: 'Information',
        ROOM: 'Raum',
        PERSONNEL: 'Personal',
        COMMUNICATION: 'Kommunikationsverbindung',
        OTHER: 'Sonstiges',
      })[t] ?? t;

    const assetRows = assets.map((a) => ({
      Kürzel: a.code,
      Titel: a.name,
      Typ: typeDe(a.type),
      'CIF (DORA Art. 6/11/16)': a.isCriticalOrImportantFunction ? 'Ja' : 'Nein',
      'RTO (Minuten)': a.recoveryTimeObjectiveMinutes ?? '',
      'RPO (Minuten)': a.recoveryPointObjectiveMinutes ?? '',
      'CIF-Begründung': a.cifJustification ?? '',
      Informationsverbund: a.informationDomain ? `${a.informationDomain.code} · ${a.informationDomain.name}` : '',
      Beschreibung: a.description ?? '',
      'Schutzbedarf Vertraulichkeit': ratingDe(a.confidentialityRating),
      'Begründung Vertraulichkeit': a.confidentialityJustification ?? '',
      'Ableitung Vertraulichkeit': derivationDe(a.confidentialityDerivation),
      'Schutzbedarf Integrität': ratingDe(a.integrityRating),
      'Begründung Integrität': a.integrityJustification ?? '',
      'Ableitung Integrität': derivationDe(a.integrityDerivation),
      'Schutzbedarf Verfügbarkeit': ratingDe(a.availabilityRating),
      'Begründung Verfügbarkeit': a.availabilityJustification ?? '',
      'Ableitung Verfügbarkeit': derivationDe(a.availabilityDerivation),
      'Abhängig von': a.dependsOn.map((d) => d.code).join(', '),
    }));
    XLSX.utils.book_append_sheet(
      workbook,
      XLSX.utils.json_to_sheet(assetRows.length > 0 ? assetRows : [{ Hinweis: 'Keine Assets erfasst' }]),
      'Schutzbedarfsanalyse',
    );

    // Sheet 4 — STRIDE
    const strideRows = assets
      .filter((a) => a.strideAnalysis)
      .map((a) => {
        const s = a.strideAnalysis!;
        return {
          Asset: a.code,
          'Asset-Name': a.name,
          'Geprüft am': s.reviewedAt ? s.reviewedAt.toISOString().slice(0, 10) : '',
          Spoofing: s.spoofing ? 'Ja' : 'Nein',
          'Begründung Spoofing': s.spoofingNotes ?? '',
          Tampering: s.tampering ? 'Ja' : 'Nein',
          'Begründung Tampering': s.tamperingNotes ?? '',
          Repudiation: s.repudiation ? 'Ja' : 'Nein',
          'Begründung Repudiation': s.repudiationNotes ?? '',
          'Information Disclosure': s.informationDisclosure ? 'Ja' : 'Nein',
          'Begründung Information Disclosure': s.informationDisclosureNotes ?? '',
          'Denial of Service': s.denialOfService ? 'Ja' : 'Nein',
          'Begründung DoS': s.denialOfServiceNotes ?? '',
          'Elevation of Privilege': s.elevationOfPrivilege ? 'Ja' : 'Nein',
          'Begründung EoP': s.elevationOfPrivilegeNotes ?? '',
        };
      });
    XLSX.utils.book_append_sheet(
      workbook,
      XLSX.utils.json_to_sheet(
        strideRows.length > 0 ? strideRows : [{ Hinweis: 'Keine STRIDE-Analysen erfasst' }],
      ),
      'STRIDE',
    );

    // Sheet 5 — BSI Bausteine
    const bausteinRows = bausteine.map((b) => ({
      Code: b.code,
      'Titel (DE)': b.titleDe,
      'Titel (EN)': b.titleEn,
      Schicht: b.layer,
      Scope: b.scope,
      'Basis-Anforderungen': b.anforderungenBasis.join(', '),
      'Standard-Anforderungen': b.anforderungenStandard.join(', '),
      'Hoch-Anforderungen': b.anforderungenHoch.join(', '),
    }));
    XLSX.utils.book_append_sheet(
      workbook,
      XLSX.utils.json_to_sheet(bausteinRows),
      'BSI Bausteine',
    );

    // Sheet 6 — Elementare Gefährdungen
    const threatRows = threats.map((t) => ({
      Code: t.code,
      'Titel (DE)': t.titleDe,
      'Titel (EN)': t.titleEn,
      Kategorie: t.category,
      CIA: t.cia.join(', '),
      Beschreibung: t.descriptionDe,
    }));
    XLSX.utils.book_append_sheet(
      workbook,
      XLSX.utils.json_to_sheet(threatRows),
      'Elementare Gefährdungen',
    );

    const buffer = XLSX.write(workbook, { type: 'buffer', bookType: 'xlsx' }) as Buffer;
    const base64 = buffer.toString('base64');
    const safeOrgName = (org?.name ?? 'matproof')
      .replace(/[^a-zA-Z0-9_-]+/g, '_')
      .slice(0, 40);
    const fileName = `BSI-Audit-${safeOrgName}-${dateStr}.xlsx`;

    return {
      success: true,
      fileName,
      fileData: base64,
      mimeType: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
      counts: {
        domains: domains.length,
        assets: assets.length,
        strideAnalyses: strideRows.length,
        bausteine: bausteine.length,
        threats: threats.length,
      },
    };
  });
