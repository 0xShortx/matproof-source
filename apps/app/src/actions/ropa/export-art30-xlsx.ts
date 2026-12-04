'use server';

import { authActionClient } from '@/actions/safe-action';
import { db } from '@db/server';
import * as XLSX from 'xlsx';
import { z } from 'zod';

/**
 * Export the GDPR Article 30 Record of Processing Activities (RoPA) as a
 * two-sheet XLSX:
 *   - "Art. 30(1) Controller" — controller records (Art. 30(1)(a)–(g))
 *   - "Art. 30(2) Processor"  — processor records (Art. 30(2)(a)–(d))
 * This is the format a DPO hands to the supervisory authority on request
 * under Art. 30(4).
 */
export const exportRopaArt30Action = authActionClient
  .inputSchema(z.object({}))
  .metadata({
    name: 'export-ropa-art30',
    track: { event: 'export-ropa-art30', channel: 'server' },
  })
  .action(async ({ ctx }) => {
    const { session } = ctx;
    if (!session?.activeOrganizationId) {
      throw new Error('No active organization');
    }
    const orgId = session.activeOrganizationId;

    const [org, records] = await Promise.all([
      db.organization.findUnique({ where: { id: orgId }, select: { name: true } }),
      db.ropaRecord.findMany({
        where: { organizationId: orgId },
        orderBy: [{ role: 'asc' }, { activityName: 'asc' }],
      }),
    ]);

    const join = (arr: string[]) => arr.join('; ');
    const yesNo = (v: boolean) => (v ? 'Yes' : 'No');

    const workbook = XLSX.utils.book_new();
    const now = new Date();
    const dateStr = now.toISOString().slice(0, 10);

    const controllerRecords = records.filter((r) => r.role === 'CONTROLLER');
    const processorRecords = records.filter((r) => r.role === 'PROCESSOR');

    // Sheet 1 — Art. 30(1) Controller records
    const controllerRows = controllerRecords.map((r) => ({
      'Activity': r.activityName,
      'Purpose': r.purpose ?? '',
      'Legal basis': r.legalBasis ?? '',
      'Data subject categories': join(r.dataSubjectCategories),
      'Data categories': join(r.dataCategories),
      'Special categories': yesNo(r.specialCategories),
      'Recipients': join(r.recipientCategories),
      'Transfers outside EEA': yesNo(r.transfersOutsideEea),
      'Transfer destinations': join(r.transferDestinations),
      'Transfer mechanism': r.transferMechanism ?? '',
      'Transfer safeguards': r.transferSafeguards ?? '',
      'Retention': r.retentionPeriod ?? '',
      'Technical measures': join(r.technicalMeasures),
      'Organisational measures': join(r.organizationalMeasures),
      'Status': r.status,
    }));
    XLSX.utils.book_append_sheet(
      workbook,
      XLSX.utils.json_to_sheet(
        controllerRows.length > 0
          ? controllerRows
          : [{ Note: 'No controller (Art. 30(1)) records recorded' }],
      ),
      'Art. 30(1) Controller',
    );

    // Sheet 2 — Art. 30(2) Processor records
    const processorRows = processorRecords.map((r) => ({
      'Activity': r.activityName,
      'Controller on whose behalf': r.controllerName ?? '',
      'Categories of processing': join(r.processingCategories),
      'Transfers': yesNo(r.transfersOutsideEea),
      'Transfer safeguards': r.transferSafeguards ?? '',
      'Technical measures': join(r.technicalMeasures),
      'Organisational measures': join(r.organizationalMeasures),
      'Status': r.status,
    }));
    XLSX.utils.book_append_sheet(
      workbook,
      XLSX.utils.json_to_sheet(
        processorRows.length > 0
          ? processorRows
          : [{ Note: 'No processor (Art. 30(2)) records recorded' }],
      ),
      'Art. 30(2) Processor',
    );

    const buffer = XLSX.write(workbook, { type: 'buffer', bookType: 'xlsx' }) as Buffer;
    const safeOrgName = (org?.name ?? 'matproof')
      .replace(/[^a-zA-Z0-9_-]+/g, '_')
      .slice(0, 40);

    return {
      success: true,
      fileName: `GDPR-Art30-RoPA-${safeOrgName}-${dateStr}.xlsx`,
      fileData: buffer.toString('base64'),
      mimeType: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
      counts: {
        total: records.length,
        controller: controllerRecords.length,
        processor: processorRecords.length,
      },
    };
  });
