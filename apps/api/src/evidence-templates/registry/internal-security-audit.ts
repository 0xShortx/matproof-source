import ExcelJS from 'exceljs';
import { applyHeaderStyle } from './shared';

/**
 * Internal Security Audit — findings log with severity, owner, due date, and
 * remediation status. ISO 27001 A.5.35, SOC 2 CC4.1, DORA Art. 6(1) (ICT
 * risk management framework review), NIS2 Art. 21(2)(j).
 */
export async function generateInternalSecurityAuditTemplate(): Promise<Buffer> {
  const wb = new ExcelJS.Workbook();
  wb.creator = 'Matproof';
  wb.created = new Date();

  const sheet = wb.addWorksheet('Audit Findings');
  sheet.columns = [
    { header: 'Finding ID', key: 'id', width: 14 },
    { header: 'Audit Date', key: 'date', width: 14 },
    { header: 'Area Audited', key: 'area', width: 22 },
    { header: 'Control Reference', key: 'control', width: 20 },
    { header: 'Finding', key: 'finding', width: 50 },
    { header: 'Severity', key: 'severity', width: 12 },
    { header: 'Recommendation', key: 'recommendation', width: 50 },
    { header: 'Owner', key: 'owner', width: 26 },
    { header: 'Due Date', key: 'dueDate', width: 14 },
    { header: 'Status', key: 'status', width: 16 },
    { header: 'Resolution Date', key: 'resolution', width: 14 },
  ];
  applyHeaderStyle(sheet.getRow(1));
  sheet.getRow(1).height = 22;

  const examples = [
    ['FIND-2026-001', '2026-03-15', 'Access Control', 'ISO 27001 A.9.2.5', 'Two former employees still have GitHub access 45 days after departure', 'High', 'Implement automated offboarding tied to HRIS event', 'itops@company.com', '2026-04-30', 'In Progress', ''],
    ['FIND-2026-002', '2026-03-15', 'Logging', 'SOC 2 CC7.2', 'API access logs not forwarded to SIEM for staging environment', 'Medium', 'Enable CloudWatch → SIEM forwarding for staging', 'cto@company.com', '2026-05-15', 'Open', ''],
    ['FIND-2026-003', '2026-03-15', 'Backup', 'DORA Art. 12', 'Last successful backup restore test > 12 months ago', 'High', 'Schedule quarterly restore tests; see backup-restore-test template', 'cto@company.com', '2026-04-30', 'Closed', '2026-04-10'],
  ];
  for (const row of examples) sheet.addRow(row);

  for (let row = 2; row <= 502; row += 1) {
    sheet.getCell(`F${row}`).dataValidation = { type: 'list', allowBlank: true, formulae: ['"Low,Medium,High,Critical"'] };
    sheet.getCell(`J${row}`).dataValidation = { type: 'list', allowBlank: true, formulae: ['"Open,In Progress,Closed,Accepted Risk"'] };
  }

  sheet.autoFilter = { from: { row: 1, column: 1 }, to: { row: 1, column: 11 } };
  sheet.views = [{ state: 'frozen', ySplit: 1 }];
  return Buffer.from((await wb.xlsx.writeBuffer()) as ArrayBuffer);
}
