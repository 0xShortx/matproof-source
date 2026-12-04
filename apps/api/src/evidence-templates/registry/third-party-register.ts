import ExcelJS from 'exceljs';
import { applyHeaderStyle } from './shared';

/**
 * Third-party and EU Representative Relationships Register — tracks
 * processors, sub-processors, DPAs, and EU representative designations.
 * GDPR Art. 28/30, GDPR Art. 27 (EU rep for non-EU controllers/processors),
 * DORA Art. 28 (register of ICT third-party providers), NIS2 Art. 21(2)(d).
 */
export async function generateThirdPartyRegisterTemplate(): Promise<Buffer> {
  const wb = new ExcelJS.Workbook();
  wb.creator = 'Matproof';
  wb.created = new Date();

  const sheet = wb.addWorksheet('Third-party Register');
  sheet.columns = [
    { header: 'Vendor Name', key: 'vendor', width: 26 },
    { header: 'Service Provided', key: 'service', width: 30 },
    { header: 'Processor Role', key: 'role', width: 18 },
    { header: 'Data Categories Processed', key: 'data', width: 30 },
    { header: 'Processing Location', key: 'location', width: 20 },
    { header: 'Transfer Mechanism', key: 'mechanism', width: 20 },
    { header: 'DPA Signed', key: 'dpa', width: 12 },
    { header: 'DPA Date', key: 'dpaDate', width: 14 },
    { header: 'Sub-processors', key: 'subprocessors', width: 32 },
    { header: 'Security Certifications', key: 'certs', width: 24 },
    { header: 'EU Representative (if non-EU)', key: 'euRep', width: 28 },
    { header: 'Contract End', key: 'contractEnd', width: 14 },
    { header: 'Next Review', key: 'review', width: 14 },
  ];
  applyHeaderStyle(sheet.getRow(1));
  sheet.getRow(1).height = 28;

  const examples = [
    ['AWS', 'Cloud infrastructure', 'Processor', 'Customer PII, application data', 'EU (Frankfurt)', 'SCC + EU hosting', 'Yes', '2026-01-10', 'AWS sub-processors list', 'ISO 27001, SOC 2, C5', 'N/A (EU entity)', '2027-01-10', '2027-01-01'],
    ['Stripe', 'Payment processing', 'Processor', 'Cardholder data, email', 'EU (Ireland) + US', 'SCC', 'Yes', '2026-02-01', 'Plaid, banking partners', 'PCI DSS L1, SOC 2', 'Stripe Technology Europe Ltd (IE)', '2027-02-01', '2027-01-15'],
    ['OpenAI', 'LLM API for product feature', 'Processor', 'Prompt text (no PII per DPA)', 'US', 'SCC + DPA zero-retention addendum', 'Yes', '2026-02-20', 'Microsoft Azure', 'SOC 2 Type 2', 'OpenAI Ireland Ltd', '2027-02-20', '2027-02-01'],
  ];
  for (const row of examples) sheet.addRow(row);

  for (let row = 2; row <= 502; row += 1) {
    sheet.getCell(`C${row}`).dataValidation = { type: 'list', allowBlank: true, formulae: ['"Controller,Processor,Sub-processor,Joint-controller"'] };
    sheet.getCell(`F${row}`).dataValidation = { type: 'list', allowBlank: true, formulae: ['"EU hosting,Adequacy decision,SCC,BCR,Not applicable"'] };
    sheet.getCell(`G${row}`).dataValidation = { type: 'list', allowBlank: true, formulae: ['"Yes,No,N/A,In negotiation"'] };
  }

  sheet.autoFilter = { from: { row: 1, column: 1 }, to: { row: 1, column: 13 } };
  sheet.views = [{ state: 'frozen', ySplit: 1 }];
  return Buffer.from((await wb.xlsx.writeBuffer()) as ArrayBuffer);
}
