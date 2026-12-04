import ExcelJS from 'exceljs';
import { applyHeaderStyle } from './shared';

/**
 * Role-based Access Controls (RBAC) Matrix — maps organizational roles to
 * systems and permission levels with approval trail. Referenced by ISO 27001
 * A.9.2.3, SOC 2 CC6.1, DORA Art. 9(3), NIS2 Art. 21(2)(i).
 */
export async function generateRbacMatrixTemplate(): Promise<Buffer> {
  const wb = new ExcelJS.Workbook();
  wb.creator = 'Matproof';
  wb.created = new Date();

  const sheet = wb.addWorksheet('RBAC Matrix');
  sheet.columns = [
    { header: 'Role', key: 'role', width: 24 },
    { header: 'System / Application', key: 'system', width: 28 },
    { header: 'Permission Level', key: 'permission', width: 22 },
    { header: 'Business Justification', key: 'justification', width: 40 },
    { header: 'Approved By', key: 'approver', width: 26 },
    { header: 'Approval Date', key: 'approvalDate', width: 14 },
    { header: 'Next Review Date', key: 'reviewDate', width: 16 },
  ];
  applyHeaderStyle(sheet.getRow(1));
  sheet.getRow(1).height = 22;

  const examples = [
    ['Engineering Manager', 'GitHub', 'Admin (org-level)', 'Repo + team administration', 'cto@company.com', '2026-01-15', '2027-01-15'],
    ['Engineer', 'GitHub', 'Write (assigned repos)', 'Day-to-day development', 'cto@company.com', '2026-01-15', '2027-01-15'],
    ['Engineer', 'AWS Production', 'Read-only', 'Debugging + logs only — writes via CI', 'cto@company.com', '2026-01-15', '2027-01-15'],
    ['Finance', 'QuickBooks', 'Full access', 'Bookkeeping + reporting', 'cfo@company.com', '2026-02-01', '2027-02-01'],
    ['Support', 'Customer App Admin Panel', 'Read-only customer data', 'Tier-2 troubleshooting', 'coo@company.com', '2026-02-10', '2027-02-10'],
  ];
  for (const row of examples) sheet.addRow(row);

  for (let row = 2; row <= 502; row += 1) {
    sheet.getCell(`C${row}`).dataValidation = {
      type: 'list',
      allowBlank: true,
      formulae: ['"None,Read-only,Write,Admin,Full access,Custom"'],
    };
  }

  sheet.autoFilter = { from: { row: 1, column: 1 }, to: { row: 1, column: 7 } };
  sheet.views = [{ state: 'frozen', ySplit: 1 }];
  return Buffer.from((await wb.xlsx.writeBuffer()) as ArrayBuffer);
}
