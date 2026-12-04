import ExcelJS from 'exceljs';
import { applyHeaderStyle } from './shared';

/**
 * International Data Transfers Review — Transfer Impact Assessments (TIAs)
 * for cross-border personal data transfers. GDPR Ch. V, Schrems II, EDPB
 * Recommendations 01/2020 on supplementary measures.
 */
export async function generateInternationalDataTransfersTemplate(): Promise<Buffer> {
  const wb = new ExcelJS.Workbook();
  wb.creator = 'Matproof';
  wb.created = new Date();

  const sheet = wb.addWorksheet('Data Transfer TIAs');
  sheet.columns = [
    { header: 'Transfer ID', key: 'id', width: 14 },
    { header: 'Data Exporter', key: 'exporter', width: 26 },
    { header: 'Data Importer', key: 'importer', width: 26 },
    { header: 'Destination Country', key: 'country', width: 20 },
    { header: 'Data Categories', key: 'data', width: 28 },
    { header: 'Data Subject Categories', key: 'subjects', width: 22 },
    { header: 'Purpose of Transfer', key: 'purpose', width: 30 },
    { header: 'Transfer Mechanism', key: 'mechanism', width: 20 },
    { header: 'Supplementary Measures', key: 'measures', width: 34 },
    { header: 'Local Law Review', key: 'law', width: 24 },
    { header: 'Residual Risk', key: 'risk', width: 14 },
    { header: 'Assessment Date', key: 'date', width: 14 },
    { header: 'Next Review', key: 'review', width: 14 },
    { header: 'Signed Off By', key: 'signoff', width: 26 },
  ];
  applyHeaderStyle(sheet.getRow(1));
  sheet.getRow(1).height = 28;

  const examples = [
    ['TIA-2026-001', 'Company EU GmbH', 'OpenAI LLC', 'United States', 'Prompt text, email addresses', 'Customers, employees', 'Generative AI feature', 'SCC (2021/914, Module 2)', 'Zero-retention addendum, no training on data, EU data residency where available', 'Reviewed FISA 702 risk; OpenAI not an electronic communications service provider', 'Low', '2026-03-01', '2027-03-01', 'dpo@company.com'],
    ['TIA-2026-002', 'Company EU GmbH', 'Stripe Inc', 'United States', 'Cardholder data, billing email', 'Customers', 'Payment processing', 'SCC (2021/914, Module 2) via Stripe Technology Europe', 'Tokenization of cardholder data before US transfer; EU-hosted ledger', 'Schrems II analysis on file; PCI DSS provides strong technical guarantees', 'Low', '2026-02-15', '2027-02-15', 'dpo@company.com'],
    ['TIA-2026-003', 'Company EU GmbH', 'Zoom Video Communications', 'United States', 'Meeting audio/video/chat', 'Employees, candidates', 'Internal meetings, interviews', 'SCC + adequacy (DPF)', 'E2EE enabled where supported; EU-region routing', 'DPF participant as of 2026-Q1', 'Medium', '2026-03-10', '2027-03-10', 'dpo@company.com'],
  ];
  for (const row of examples) sheet.addRow(row);

  for (let row = 2; row <= 502; row += 1) {
    sheet.getCell(`H${row}`).dataValidation = { type: 'list', allowBlank: true, formulae: ['"Adequacy decision,SCC,BCR,Art. 49 derogation,Not applicable"'] };
    sheet.getCell(`K${row}`).dataValidation = { type: 'list', allowBlank: true, formulae: ['"Low,Medium,High,Unacceptable"'] };
  }

  sheet.autoFilter = { from: { row: 1, column: 1 }, to: { row: 1, column: 14 } };
  sheet.views = [{ state: 'frozen', ySplit: 1 }];
  return Buffer.from((await wb.xlsx.writeBuffer()) as ArrayBuffer);
}
