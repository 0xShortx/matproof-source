import ExcelJS from 'exceljs';
import { applyHeaderStyle } from './shared';

/**
 * Infrastructure Inventory — complete asset register of production systems.
 * ISO 27001 A.5.9, SOC 2 CC6.1, DORA Art. 8 (ICT asset inventory), NIS2
 * Art. 21(2)(a) (asset management).
 */
export async function generateInfrastructureInventoryTemplate(): Promise<Buffer> {
  const wb = new ExcelJS.Workbook();
  wb.creator = 'Matproof';
  wb.created = new Date();

  const sheet = wb.addWorksheet('Infrastructure Inventory');
  sheet.columns = [
    { header: 'Asset ID', key: 'id', width: 14 },
    { header: 'Asset Name', key: 'name', width: 28 },
    { header: 'Type', key: 'type', width: 18 },
    { header: 'Provider / Location', key: 'location', width: 26 },
    { header: 'Environment', key: 'env', width: 14 },
    { header: 'Owner', key: 'owner', width: 26 },
    { header: 'Criticality', key: 'criticality', width: 14 },
    { header: 'Data Classification', key: 'classification', width: 18 },
    { header: 'Last Reviewed', key: 'reviewed', width: 14 },
    { header: 'Notes', key: 'notes', width: 40 },
  ];
  applyHeaderStyle(sheet.getRow(1));
  sheet.getRow(1).height = 22;

  const examples = [
    ['INF-001', 'Production API Cluster', 'Compute', 'AWS eu-central-1', 'Production', 'cto@company.com', 'High', 'Confidential', '2026-03-15', 'Primary application backend'],
    ['INF-002', 'Primary Customer DB', 'Database', 'AWS RDS eu-central-1', 'Production', 'cto@company.com', 'Critical', 'PII / GDPR', '2026-03-15', 'Encrypted at rest, PITR enabled'],
    ['INF-003', 'Backups Bucket', 'Object storage', 'AWS S3 eu-central-1', 'Production', 'cto@company.com', 'Critical', 'Confidential', '2026-03-15', 'Cross-region replication to eu-west-1'],
    ['INF-004', 'Staging API Cluster', 'Compute', 'AWS eu-central-1', 'Staging', 'cto@company.com', 'Medium', 'Internal', '2026-03-15', 'Smoke-test environment'],
    ['INF-005', 'Office Firewall', 'Network', 'HQ Berlin', 'Corporate', 'itops@company.com', 'High', 'Internal', '2026-03-01', 'Unifi UDM Pro'],
  ];
  for (const row of examples) sheet.addRow(row);

  const dropdowns: Array<[string, string]> = [
    ['C', '"Compute,Database,Object storage,Network,Endpoint,SaaS,IAM,Other"'],
    ['E', '"Production,Staging,Development,Corporate,DR"'],
    ['G', '"Low,Medium,High,Critical"'],
    ['H', '"Public,Internal,Confidential,Restricted,PII / GDPR"'],
  ];
  for (const [col, list] of dropdowns) {
    for (let row = 2; row <= 502; row += 1) {
      sheet.getCell(`${col}${row}`).dataValidation = { type: 'list', allowBlank: true, formulae: [list] };
    }
  }

  sheet.autoFilter = { from: { row: 1, column: 1 }, to: { row: 1, column: 10 } };
  sheet.views = [{ state: 'frozen', ySplit: 1 }];
  return Buffer.from((await wb.xlsx.writeBuffer()) as ArrayBuffer);
}
