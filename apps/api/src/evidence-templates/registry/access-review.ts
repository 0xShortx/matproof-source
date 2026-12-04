import ExcelJS from 'exceljs';

/**
 * Access Review Log — template for periodic user access certification.
 * Framework references: ISO 27001 A.9.2.5, SOC 2 CC6.3, DORA Art. 9(4).
 *
 * Replaces the legacy Google Sheet link that was tied to a Matproof internal
 * account. Now generated fresh per download so there's no shared-doc problem.
 */
export async function generateAccessReviewTemplate(): Promise<Buffer> {
  const wb = new ExcelJS.Workbook();
  wb.creator = 'Matproof';
  wb.created = new Date();

  const sheet = wb.addWorksheet('Access Review Log');

  sheet.columns = [
    { header: 'Review ID', key: 'id', width: 16 },
    { header: 'Reviewed By', key: 'reviewer', width: 28 },
    { header: 'Review Date', key: 'date', width: 14 },
    { header: 'User Reviewed', key: 'user', width: 28 },
    { header: 'System Access Reviewed', key: 'system', width: 28 },
    { header: 'Role at Time of Review', key: 'role', width: 24 },
    { header: 'Decision', key: 'decision', width: 14 },
    { header: 'Comments', key: 'comments', width: 40 },
  ];

  const headerRow = sheet.getRow(1);
  headerRow.font = { bold: true, color: { argb: 'FFFFFFFF' } };
  headerRow.fill = {
    type: 'pattern',
    pattern: 'solid',
    fgColor: { argb: 'FF0B3B2E' }, // matproof dark nav
  };
  headerRow.alignment = { vertical: 'middle' };
  headerRow.height = 22;

  // Example rows so the user understands the expected format.
  sheet.addRow({
    id: 'AR-2026-001',
    reviewer: 'info.security@company.com',
    date: '2026-06-30',
    user: 'alice@example.com',
    system: 'AWS Console',
    role: 'Developer',
    decision: 'Retain',
    comments: 'Access still needed',
  });
  sheet.addRow({
    id: 'AR-2026-002',
    reviewer: 'ciso@company.com',
    date: '2026-07-15',
    user: 'bob@example.com',
    system: 'Finance App',
    role: 'Finance Analyst',
    decision: 'Revoke',
    comments: 'Left team — access removed',
  });
  sheet.addRow({
    id: 'AR-2026-003',
    reviewer: 'it.head@company.com',
    date: '2026-07-31',
    user: 'carol@example.com',
    system: 'Database Server',
    role: 'Admin',
    decision: 'Modify',
    comments: 'Changed to read-only',
  });

  // Data-validation dropdown for Decision column (Retain/Revoke/Modify).
  // Applies to the first 500 data rows so users can fill in freely.
  for (let row = 2; row <= 502; row += 1) {
    sheet.getCell(`G${row}`).dataValidation = {
      type: 'list',
      allowBlank: true,
      formulae: ['"Retain,Revoke,Modify"'],
      showErrorMessage: true,
      errorTitle: 'Invalid decision',
      error: 'Decision must be one of: Retain, Revoke, Modify',
    };
  }

  sheet.autoFilter = {
    from: { row: 1, column: 1 },
    to: { row: 1, column: 8 },
  };
  sheet.views = [{ state: 'frozen', xSplit: 0, ySplit: 1 }];

  const arrayBuffer = await wb.xlsx.writeBuffer();
  return Buffer.from(arrayBuffer as ArrayBuffer);
}
