/**
 * Translation strings for PDF report generation.
 * Supports 'en' (English) and 'de' (German).
 */

export type PdfLocale = 'en' | 'de';

interface PdfTranslations {
  // Audit report structure
  tableOfContents: string;
  executiveSummary: string;
  scope: string;
  methodology: string;
  systemDescription: string;
  controlEnvironment: string;
  findingsSummary: string;
  detailedFindings: string;
  recommendations: string;
  conclusion: string;
  appendices: string;
  finding: string;
  severity: string;
  status: string;
  auditorNote: string;
  pageOf: (page: number, total: number) => string;
  generated: string;

  // DORA sections
  ictRiskManagement: string;
  ictIncidentSummary: string;
  digitalResilienceTesting: string;
  ictThirdPartyRisk: string;
  bafinComplianceStatus: string;

  // DORA risk section
  orgMaintainsRiskRegister: (total: number) => string;
  riskDistribution: string;
  high: string;
  medium: string;
  low: string;
  riskStatusBreakdown: string;
  doraArt6to9: string;

  // DORA incident section
  incidentsRecorded: (total: number) => string;
  incidentsBySeverity: string;
  incidentsByStatus: string;
  averageResolutionTime: string;
  hours: string;
  bafinReportsRequired: string;
  bafinDeadlinesMissed: string;
  doraArt17to23: string;

  // DORA resilience testing
  doraArt24to27: string;
  testingItems: string[];
  resilienceTestingNote: string;

  // DORA third-party
  orgManagesProviders: (total: number) => string;
  providerClassification: string;
  critical: string;
  important: string;
  standard: string;
  exitStrategiesDocumented: string;
  of: string;
  doraArt28to30: string;

  // BaFin compliance
  bafinComplianceIntro: string;
  reportingRequirements: string;
  totalIncidentsRequiringBafin: string;
  reportingDeadlinesMissed: string;
  bafinReportingDeadlines: string;
  initialReport4h: string;
  intermediateReport72h: string;
  finalReport1m: string;
  allDeadlinesMet: string;
  deadlinesMissedMsg: (count: number) => string;

  // BaFin report PDF
  bafinIctIncidentReport: string;
  bafinInitialNotification: string;
  bafinIntermediateReport: string;
  bafinFinalReport: string;
  reference: string;
  entity: string;
  lei: string;
  incidentClassification: string;
  title: string;
  category: string;
  impactAssessment: string;
  affectedServices: string;
  clientsAffected: string;
  geographicSpread: string;
  dataLossOccurred: string;
  economicImpact: string;
  yes: string;
  no: string;
  incidentTimeline: string;
  detected: string;
  classified: string;
  contained: string;
  resolved: string;
  pending: string;
  actionsTaken: string;
  containmentActions: string;
  resolution: string;
  rootCause: string;
  lessonsLearned: string;
}

const en: PdfTranslations = {
  tableOfContents: 'Table of Contents',
  executiveSummary: '1. Executive Summary',
  scope: '2. Scope',
  methodology: '3. Methodology',
  systemDescription: '4. System Description',
  controlEnvironment: '5. Control Environment',
  findingsSummary: '6. Findings Summary',
  detailedFindings: '7. Detailed Findings',
  recommendations: '8. Recommendations',
  conclusion: '9. Conclusion',
  appendices: 'Appendices',
  finding: 'Finding',
  severity: 'Severity',
  status: 'Status',
  auditorNote: 'Auditor Note:',
  pageOf: (page, total) => `Page ${page} of ${total}`,
  generated: 'Generated',

  ictRiskManagement: '10. ICT Risk Management Framework',
  ictIncidentSummary: '11. ICT Incident Management Summary',
  digitalResilienceTesting: '12. Digital Operational Resilience Testing',
  ictThirdPartyRisk: '13. ICT Third-Party Risk Assessment',
  bafinComplianceStatus: '14. BaFin Compliance Status',

  orgMaintainsRiskRegister: (total) =>
    `The organization maintains an ICT risk register with ${total} identified risks.`,
  riskDistribution: 'Risk Distribution:',
  high: 'High',
  medium: 'Medium',
  low: 'Low',
  riskStatusBreakdown: 'Risk Status Breakdown:',
  doraArt6to9:
    'Per DORA Art. 6-9, the organization is required to maintain an ICT risk management framework ' +
    'that includes identification, protection, detection, response, and recovery capabilities.',

  incidentsRecorded: (total) =>
    `During the audit period, ${total} ICT incidents were recorded.`,
  incidentsBySeverity: 'Incidents by Severity:',
  incidentsByStatus: 'Incidents by Status:',
  averageResolutionTime: 'Average Resolution Time:',
  hours: 'hours',
  bafinReportsRequired: 'BaFin Reports Required:',
  bafinDeadlinesMissed: 'BaFin Report Deadlines Missed:',
  doraArt17to23:
    'Per DORA Art. 17-23, the organization must classify, report, and manage ICT-related incidents, ' +
    'including mandatory reporting to BaFin for major incidents within prescribed timelines.',

  doraArt24to27:
    'Per DORA Art. 24-27, the organization is required to conduct digital operational resilience testing ' +
    'as part of the ICT risk management framework. This includes:',
  testingItems: [
    'Vulnerability assessments and network security scans',
    'Open source software analysis',
    'Gap analyses and scenario-based testing',
    'Compatibility and performance testing',
    'End-to-end testing of ICT services',
    'Threat-Led Penetration Testing (TLPT) where applicable',
  ],
  resilienceTestingNote:
    'Note: Detailed resilience testing results should be documented separately and referenced in the appendices. ' +
    'TLPT results are required for significant financial entities under Art. 26.',

  orgManagesProviders: (total) =>
    `The organization manages ${total} ICT third-party service providers.`,
  providerClassification: 'Provider Classification:',
  critical: 'Critical',
  important: 'Important',
  standard: 'Standard',
  exitStrategiesDocumented: 'Exit Strategies Documented:',
  of: 'of',
  doraArt28to30:
    'Per DORA Art. 28-44, the organization must maintain a register of ICT third-party arrangements, ' +
    'conduct risk assessments, and ensure exit strategies are in place for critical providers.',

  bafinComplianceIntro:
    "This section summarizes the organization's compliance with BaFin incident reporting requirements " +
    'under DORA and the German IT Security Act (IT-Sicherheitsgesetz).',
  reportingRequirements: 'Reporting Requirements:',
  totalIncidentsRequiringBafin: 'Total incidents requiring BaFin reporting:',
  reportingDeadlinesMissed: 'Reporting deadlines missed:',
  bafinReportingDeadlines: 'BaFin Reporting Deadlines:',
  initialReport4h: 'Initial report: within 4 hours of classification as major (max 24 hours from detection)',
  intermediateReport72h: 'Intermediate report: within 72 hours of submitting initial notification',
  finalReport1m: 'Final report: within 1 month of submitting latest intermediate report',
  allDeadlinesMet:
    'The organization met all BaFin reporting deadlines during the audit period.',
  deadlinesMissedMsg: (count) =>
    `The organization missed ${count} BaFin reporting deadline(s) during the audit period. ` +
    'Corrective actions should be implemented to ensure timely reporting.',

  bafinIctIncidentReport: 'BaFin ICT Incident Report',
  bafinInitialNotification: 'Initial Notification (within 4 hours)',
  bafinIntermediateReport: 'Intermediate Report (within 72 hours)',
  bafinFinalReport: 'Final Report (within 1 month of latest intermediate report)',
  reference: 'Reference',
  entity: 'Entity',
  lei: 'LEI',
  incidentClassification: '1. Incident Classification',
  title: 'Title',
  category: 'Category',
  impactAssessment: '2. Impact Assessment',
  affectedServices: 'Affected Services',
  clientsAffected: 'Clients Affected',
  geographicSpread: 'Geographic Spread',
  dataLossOccurred: 'Data Loss Occurred',
  economicImpact: 'Economic Impact',
  yes: 'Yes',
  no: 'No',
  incidentTimeline: '3. Incident Timeline',
  detected: 'Detected',
  classified: 'Classified',
  contained: 'Contained',
  resolved: 'Resolved',
  pending: 'Pending',
  actionsTaken: '4. Actions Taken',
  containmentActions: 'Containment Actions:',
  resolution: 'Resolution:',
  rootCause: 'Root Cause:',
  lessonsLearned: '5. Lessons Learned',
};

const de: PdfTranslations = {
  tableOfContents: 'Inhaltsverzeichnis',
  executiveSummary: '1. Zusammenfassung',
  scope: '2. Prüfungsumfang',
  methodology: '3. Methodik',
  systemDescription: '4. Systembeschreibung',
  controlEnvironment: '5. Kontrollumgebung',
  findingsSummary: '6. Feststellungsübersicht',
  detailedFindings: '7. Detaillierte Feststellungen',
  recommendations: '8. Empfehlungen',
  conclusion: '9. Fazit',
  appendices: 'Anhänge',
  finding: 'Feststellung',
  severity: 'Schweregrad',
  status: 'Status',
  auditorNote: 'Prüfervermerk:',
  pageOf: (page, total) => `Seite ${page} von ${total}`,
  generated: 'Erstellt',

  ictRiskManagement: '10. IKT-Risikomanagementrahmen',
  ictIncidentSummary: '11. IKT-Vorfallmanagement - Zusammenfassung',
  digitalResilienceTesting: '12. Prüfung der digitalen operationalen Resilienz',
  ictThirdPartyRisk: '13. IKT-Drittparteien-Risikobewertung',
  bafinComplianceStatus: '14. BaFin-Compliance-Status',

  orgMaintainsRiskRegister: (total) =>
    `Die Organisation führt ein IKT-Risikoregister mit ${total} identifizierten Risiken.`,
  riskDistribution: 'Risikoverteilung:',
  high: 'Hoch',
  medium: 'Mittel',
  low: 'Niedrig',
  riskStatusBreakdown: 'Risikostatus-Aufschlüsselung:',
  doraArt6to9:
    'Gemäß DORA Art. 6-9 ist die Organisation verpflichtet, einen IKT-Risikomanagementrahmen aufrechtzuerhalten, ' +
    'der Identifikation, Schutz, Erkennung, Reaktion und Wiederherstellung umfasst.',

  incidentsRecorded: (total) =>
    `Im Prüfungszeitraum wurden ${total} IKT-Vorfälle erfasst.`,
  incidentsBySeverity: 'Vorfälle nach Schweregrad:',
  incidentsByStatus: 'Vorfälle nach Status:',
  averageResolutionTime: 'Durchschnittliche Behebungszeit:',
  hours: 'Stunden',
  bafinReportsRequired: 'BaFin-Meldungen erforderlich:',
  bafinDeadlinesMissed: 'BaFin-Meldefristen versäumt:',
  doraArt17to23:
    'Gemäß DORA Art. 17-23 muss die Organisation IKT-bezogene Vorfälle klassifizieren, melden und managen, ' +
    'einschließlich der Pflichtmeldung an die BaFin bei schwerwiegenden Vorfällen innerhalb vorgeschriebener Fristen.',

  doraArt24to27:
    'Gemäß DORA Art. 24-27 ist die Organisation verpflichtet, Prüfungen der digitalen operationalen Resilienz ' +
    'im Rahmen des IKT-Risikomanagements durchzuführen. Dies umfasst:',
  testingItems: [
    'Schwachstellenbewertungen und Netzwerksicherheitsscans',
    'Open-Source-Software-Analyse',
    'Gap-Analysen und szenariobasierte Tests',
    'Kompatibilitäts- und Leistungstests',
    'End-to-End-Tests von IKT-Diensten',
    'Bedrohungsgesteuertes Penetrationstesting (TLPT) wo zutreffend',
  ],
  resilienceTestingNote:
    'Hinweis: Detaillierte Ergebnisse der Resilienztests sollten separat dokumentiert und in den Anhängen referenziert werden. ' +
    'TLPT-Ergebnisse sind für bedeutende Finanzunternehmen gemäß Art. 26 erforderlich.',

  orgManagesProviders: (total) =>
    `Die Organisation verwaltet ${total} IKT-Drittanbieter.`,
  providerClassification: 'Anbieterklassifizierung:',
  critical: 'Kritisch',
  important: 'Wichtig',
  standard: 'Standard',
  exitStrategiesDocumented: 'Exit-Strategien dokumentiert:',
  of: 'von',
  doraArt28to30:
    'Gemäß DORA Art. 28-44 muss die Organisation ein Register der IKT-Drittanbietervereinbarungen führen, ' +
    'Risikobewertungen durchführen und Exit-Strategien für kritische Anbieter sicherstellen.',

  bafinComplianceIntro:
    'Dieser Abschnitt fasst die Compliance der Organisation mit den BaFin-Vorfallmeldepflichten ' +
    'gemäß DORA und dem IT-Sicherheitsgesetz zusammen.',
  reportingRequirements: 'Meldepflichten:',
  totalIncidentsRequiringBafin: 'Vorfälle mit BaFin-Meldepflicht:',
  reportingDeadlinesMissed: 'Versäumte Meldefristen:',
  bafinReportingDeadlines: 'BaFin-Meldefristen:',
  initialReport4h: 'Erstmeldung: innerhalb von 4 Stunden nach Klassifizierung als schwerwiegend (max. 24 Stunden nach Erkennung)',
  intermediateReport72h: 'Zwischenmeldung: innerhalb von 72 Stunden nach Erstmeldung',
  finalReport1m: 'Abschlussmeldung: innerhalb von 1 Monat nach letzter Zwischenmeldung',
  allDeadlinesMet:
    'Die Organisation hat alle BaFin-Meldefristen im Prüfungszeitraum eingehalten.',
  deadlinesMissedMsg: (count) =>
    `Die Organisation hat ${count} BaFin-Meldefrist(en) im Prüfungszeitraum versäumt. ` +
    'Korrekturmaßnahmen sollten implementiert werden, um fristgerechte Meldungen sicherzustellen.',

  bafinIctIncidentReport: 'BaFin IKT-Vorfallmeldung',
  bafinInitialNotification: 'Erstmeldung (innerhalb von 4 Stunden)',
  bafinIntermediateReport: 'Zwischenmeldung (innerhalb von 72 Stunden)',
  bafinFinalReport: 'Abschlussmeldung (innerhalb von 1 Monat nach letzter Zwischenmeldung)',
  reference: 'Referenznummer',
  entity: 'Unternehmen',
  lei: 'LEI',
  incidentClassification: '1. Vorfallklassifizierung',
  title: 'Titel',
  category: 'Kategorie',
  impactAssessment: '2. Auswirkungsbewertung',
  affectedServices: 'Betroffene Dienste',
  clientsAffected: 'Betroffene Kunden',
  geographicSpread: 'Geografische Verbreitung',
  dataLossOccurred: 'Datenverlust eingetreten',
  economicImpact: 'Wirtschaftliche Auswirkung',
  yes: 'Ja',
  no: 'Nein',
  incidentTimeline: '3. Vorfallzeitstrahl',
  detected: 'Erkannt',
  classified: 'Klassifiziert',
  contained: 'Eingedämmt',
  resolved: 'Behoben',
  pending: 'Ausstehend',
  actionsTaken: '4. Ergriffene Maßnahmen',
  containmentActions: 'Eindämmungsmaßnahmen:',
  resolution: 'Behebung:',
  rootCause: 'Ursachenanalyse:',
  lessonsLearned: '5. Erkenntnisse',
};

const translations: Record<PdfLocale, PdfTranslations> = { en, de };

export function getPdfTranslations(locale: PdfLocale = 'en'): PdfTranslations {
  return translations[locale] || translations.en;
}
