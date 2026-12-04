import { auth } from '@/utils/auth';
import { db } from '@db/server';
import type { Metadata } from 'next';
import { headers } from 'next/headers';
import { redirect } from 'next/navigation';

import { PrintToolbar } from './print-toolbar';

export const dynamic = 'force-dynamic';

interface PageProps {
  params: Promise<{ locale: string; orgId: string }>;
}

const RATING_DE: Record<string, string> = {
  normal: 'Normal',
  hoch: 'Hoch',
  sehr_hoch: 'Sehr Hoch',
};

const DERIVATION_DE: Record<string, string> = {
  maximum: 'Maximumprinzip',
  verteilung: 'Verteilungseffekt',
  kumulation: 'Kumulationseffekt',
  keine: 'keine Ableitung',
};

const TYPE_DE: Record<string, string> = {
  BUSINESS_PROCESS: 'Geschäftsprozess',
  APPLICATION: 'Anwendung',
  IT_SYSTEM: 'IT-System',
  INFORMATION: 'Information',
  ROOM: 'Raum',
  PERSONNEL: 'Personal',
  COMMUNICATION: 'Kommunikationsverbindung',
  OTHER: 'Sonstiges',
};

const STRIDE_LABELS: Record<string, string> = {
  spoofing: 'Spoofing',
  tampering: 'Tampering',
  repudiation: 'Repudiation',
  informationDisclosure: 'Information Disclosure',
  denialOfService: 'Denial of Service',
  elevationOfPrivilege: 'Elevation of Privilege',
};

const RATING_PILL: Record<string, string> = {
  normal: 'bg-slate-100 text-slate-800 border-slate-300',
  hoch: 'bg-amber-100 text-amber-900 border-amber-300',
  sehr_hoch: 'bg-rose-100 text-rose-900 border-rose-400',
};

export default async function AuditReportPage({ params }: PageProps) {
  const { orgId } = await params;
  const session = await auth.api.getSession({ headers: await headers() });
  if (!session?.user.id) redirect('/auth');
  const member = await db.member.findFirst({
    where: { organizationId: orgId, userId: session.user.id, deactivated: false },
  });
  if (!member) redirect('/');

  const [org, domains, assets] = await Promise.all([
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
        dependsOn: { select: { code: true, name: true } },
      },
    }),
  ]);

  const now = new Date();

  return (
    <main className="audit-report mx-auto max-w-5xl bg-white p-8 text-sm text-slate-900">
      <style>{`
        @media print {
          .no-print { display: none !important; }
          .page-break { page-break-after: always; }
          body { -webkit-print-color-adjust: exact; print-color-adjust: exact; }
          .audit-report { padding: 0 !important; max-width: none !important; }
        }
        .audit-report h1 { font-size: 24px; font-weight: 700; margin-top: 0; }
        .audit-report h2 { font-size: 18px; font-weight: 600; margin-top: 24px; margin-bottom: 8px; padding-bottom: 4px; border-bottom: 2px solid #1e293b; }
        .audit-report h3 { font-size: 14px; font-weight: 600; margin-top: 16px; margin-bottom: 4px; color: #334155; }
        .audit-report table { width: 100%; border-collapse: collapse; font-size: 11px; margin: 8px 0; }
        .audit-report th, .audit-report td { border: 1px solid #cbd5e1; padding: 4px 6px; text-align: left; vertical-align: top; }
        .audit-report th { background-color: #f1f5f9; font-weight: 600; }
        .audit-report .rating { display: inline-block; padding: 1px 6px; border: 1px solid; border-radius: 3px; font-size: 10px; font-weight: 500; }
      `}</style>

      <PrintToolbar />

      {/* Cover */}
      <section className="page-break">
        <h1>BSI IT-Grundschutz Audit Report</h1>
        <table className="mt-4">
          <tbody>
            <tr><th style={{ width: '30%' }}>Organisation</th><td>{org?.name ?? orgId}</td></tr>
            <tr><th>Berichtsdatum</th><td>{now.toLocaleString('de-DE')}</td></tr>
            <tr><th>Methodik</th><td>BSI-Standard 200-2 (Vorgehensweise), 200-3 (Risikoanalyse), IT-Grundschutz-Kompendium 2023</td></tr>
            <tr><th>Generiert durch</th><td>Matproof (app.matproof.com)</td></tr>
            <tr><th>Informationsverbünde</th><td>{domains.length}</td></tr>
            <tr><th>Assets gesamt</th><td>{assets.length}</td></tr>
            <tr><th>STRIDE-Analysen durchgeführt</th><td>{assets.filter((a) => a.strideAnalysis).length} von {assets.length}</td></tr>
          </tbody>
        </table>
        <p className="mt-6 text-xs text-slate-600">
          Dieser Bericht dokumentiert die Schutzbedarfsanalyse, den Informationsverbund, die
          Strukturanalyse-Abhängigkeiten und die STRIDE-Bedrohungsanalyse je Asset gemäß
          BSI IT-Grundschutz-Methodik. Er kann als Grundlage für eine BaFin-Anfrage oder ein
          ISMS-Audit verwendet werden.
        </p>
      </section>

      {/* Informationsverbünde */}
      <section>
        <h2>1. Informationsverbünde</h2>
        {domains.length === 0 ? (
          <p className="text-slate-500">Keine Informationsverbünde definiert.</p>
        ) : (
          <table>
            <thead>
              <tr>
                <th style={{ width: '15%' }}>Code</th>
                <th style={{ width: '25%' }}>Name</th>
                <th>Beschreibung</th>
                <th style={{ width: '10%' }} className="text-right">Anzahl Assets</th>
              </tr>
            </thead>
            <tbody>
              {domains.map((d) => (
                <tr key={d.id}>
                  <td className="font-mono">{d.code}</td>
                  <td>{d.name}</td>
                  <td>{d.description ?? '—'}</td>
                  <td className="text-right">{d._count.assets}</td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </section>

      {/* Schutzbedarfsanalyse */}
      <section>
        <h2>2. Schutzbedarfsanalyse je Asset</h2>
        {assets.length === 0 ? (
          <p className="text-slate-500">Keine Assets erfasst.</p>
        ) : (
          <table>
            <thead>
              <tr>
                <th>Kürzel</th>
                <th>Titel</th>
                <th>Typ</th>
                <th>Informationsverbund</th>
                <th>V</th>
                <th>I</th>
                <th>A</th>
                <th>CIF</th>
                <th>Abhängigkeiten</th>
              </tr>
            </thead>
            <tbody>
              {assets.map((a) => (
                <tr key={a.id}>
                  <td className="font-mono">{a.code}</td>
                  <td>{a.name}</td>
                  <td>{TYPE_DE[a.type] ?? a.type}</td>
                  <td>{a.informationDomain ? a.informationDomain.code : '—'}</td>
                  <td><span className={`rating ${RATING_PILL[a.confidentialityRating]}`}>{RATING_DE[a.confidentialityRating]}</span></td>
                  <td><span className={`rating ${RATING_PILL[a.integrityRating]}`}>{RATING_DE[a.integrityRating]}</span></td>
                  <td><span className={`rating ${RATING_PILL[a.availabilityRating]}`}>{RATING_DE[a.availabilityRating]}</span></td>
                  <td className="text-center">
                    {a.isCriticalOrImportantFunction ? (
                      <span className="rating bg-red-100 text-red-900 border-red-400">Ja</span>
                    ) : '—'}
                  </td>
                  <td className="text-xs">{a.dependsOn.map((d) => d.code).join(', ') || '—'}</td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </section>

      {/* Per-Asset Detail with Begründung + STRIDE */}
      <section className="page-break">
        <h2>3. Detail-Begründungen je Asset</h2>
        {assets.map((a) => (
          <div key={a.id} className="mt-4 rounded border border-slate-300 p-3">
            <h3>
              {a.code} · {a.name}{' '}
              <span className="text-slate-500 font-normal">({TYPE_DE[a.type] ?? a.type})</span>
              {a.isCriticalOrImportantFunction && (
                <span className="rating bg-red-100 text-red-900 border-red-400 ml-2 font-semibold">
                  CIF (DORA Art. 6/11/16)
                </span>
              )}
            </h3>
            {a.description && <p className="text-xs text-slate-600">{a.description}</p>}
            {a.isCriticalOrImportantFunction && (
              <div className="mt-2 rounded border border-red-200 bg-red-50 p-2 text-xs">
                <p>
                  <strong>Kritische oder wichtige Funktion (DORA Art. 6(8), 11(1), 16).</strong>
                  {a.recoveryTimeObjectiveMinutes != null && (
                    <> RTO: {a.recoveryTimeObjectiveMinutes} min.</>
                  )}
                  {a.recoveryPointObjectiveMinutes != null && (
                    <> RPO: {a.recoveryPointObjectiveMinutes} min.</>
                  )}
                </p>
                {a.cifJustification && (
                  <p className="mt-1 text-slate-700 whitespace-pre-line">{a.cifJustification}</p>
                )}
              </div>
            )}

            <table className="mt-2">
              <thead>
                <tr>
                  <th>Schutzziel</th>
                  <th>Schutzbedarf</th>
                  <th>Ableitung</th>
                  <th>Begründung</th>
                </tr>
              </thead>
              <tbody>
                <tr>
                  <td className="font-medium">Vertraulichkeit (V)</td>
                  <td><span className={`rating ${RATING_PILL[a.confidentialityRating]}`}>{RATING_DE[a.confidentialityRating]}</span></td>
                  <td>{DERIVATION_DE[a.confidentialityDerivation]}</td>
                  <td className="whitespace-pre-line">{a.confidentialityJustification ?? '—'}</td>
                </tr>
                <tr>
                  <td className="font-medium">Integrität (I)</td>
                  <td><span className={`rating ${RATING_PILL[a.integrityRating]}`}>{RATING_DE[a.integrityRating]}</span></td>
                  <td>{DERIVATION_DE[a.integrityDerivation]}</td>
                  <td className="whitespace-pre-line">{a.integrityJustification ?? '—'}</td>
                </tr>
                <tr>
                  <td className="font-medium">Verfügbarkeit (A)</td>
                  <td><span className={`rating ${RATING_PILL[a.availabilityRating]}`}>{RATING_DE[a.availabilityRating]}</span></td>
                  <td>{DERIVATION_DE[a.availabilityDerivation]}</td>
                  <td className="whitespace-pre-line">{a.availabilityJustification ?? '—'}</td>
                </tr>
              </tbody>
            </table>

            {a.strideAnalysis ? (
              <>
                <h3 className="mt-3">STRIDE-Bedrohungsanalyse · zuletzt geprüft {a.strideAnalysis.reviewedAt?.toLocaleDateString('de-DE') ?? '—'}</h3>
                <table>
                  <thead>
                    <tr><th>Kategorie</th><th style={{ width: '8%' }}>Zutreffend</th><th>Begründung</th></tr>
                  </thead>
                  <tbody>
                    {(['spoofing', 'tampering', 'repudiation', 'informationDisclosure', 'denialOfService', 'elevationOfPrivilege'] as const).map((cat) => {
                      const applies = a.strideAnalysis![cat];
                      const notes = a.strideAnalysis![`${cat}Notes` as 'spoofingNotes'];
                      return (
                        <tr key={cat}>
                          <td className="font-medium">{STRIDE_LABELS[cat]}</td>
                          <td>{applies ? 'Ja' : 'Nein'}</td>
                          <td className="whitespace-pre-line text-xs">{notes ?? (applies ? '(keine Begründung erfasst)' : '—')}</td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </>
            ) : (
              <p className="mt-2 text-xs italic text-slate-500">Keine STRIDE-Analyse erfasst.</p>
            )}
          </div>
        ))}
      </section>

      {/* Footer */}
      <section className="mt-8 border-t border-slate-200 pt-4 text-xs text-slate-500">
        <p>
          Bericht generiert von Matproof am {now.toLocaleString('de-DE')}.
          Methodische Grundlage: BSI-Standard 200-2 / 200-3, IT-Grundschutz-Kompendium 2023.
          Bei Rückfragen kontaktieren Sie Ihren Compliance-Verantwortlichen.
        </p>
      </section>
    </main>
  );
}

export async function generateMetadata(): Promise<Metadata> {
  return { title: 'BSI Audit Report' };
}
