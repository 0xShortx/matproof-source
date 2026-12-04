// @vitest-environment node
//
// These importers are Next.js server actions — they only ever run in Node.
// Under the project-default jsdom environment ExcelJS resolves to its browser
// build, where loading a workbook with a whole-sheet dataValidations range
// blocks the event loop hard enough that vitest's own test timeout cannot fire.
// Running the suite in the environment the code actually ships to avoids
// testing a configuration that does not exist in production.
import ExcelJS from 'exceljs';
import { describe, expect, it } from 'vitest';
import * as XLSX from 'xlsx';
import { readXlsxFirstSheetRecords, xlsxCellText } from '@matproof/utils/xlsx';

async function buildWorkbook(build: (workbook: ExcelJS.Workbook) => void): Promise<Buffer> {
  const workbook = new ExcelJS.Workbook();
  build(workbook);
  const buffer = await workbook.xlsx.writeBuffer();
  return Buffer.from(buffer as ArrayBuffer);
}

/**
 * The exact call the importers used before this module existed. Parity against
 * it is the acceptance criterion for the migration — if these disagree, a real
 * customer import changes shape.
 */
function readWithLegacyXlsx(buffer: Buffer): Record<string, unknown>[] {
  const workbook = XLSX.read(buffer, { type: 'buffer' });
  const sheet = workbook.Sheets[workbook.SheetNames[0]];
  return XLSX.utils.sheet_to_json<Record<string, unknown>>(sheet, {
    defval: null,
    raw: false,
  });
}

describe('readXlsxFirstSheetRecords — parity with the legacy xlsx reader', () => {
  it('matches on a typical import sheet', async () => {
    const buffer = await buildWorkbook((workbook) => {
      const sheet = workbook.addWorksheet('Risks');
      sheet.addRow(['Title', 'Category', 'Likelihood']);
      sheet.addRow(['Data loss', 'Operational', 'High']);
      sheet.addRow(['Outage', 'Availability', 'Medium']);
    });

    const actual = await readXlsxFirstSheetRecords(buffer);

    expect(actual).toEqual(readWithLegacyXlsx(buffer));
    expect(actual).toEqual([
      { Title: 'Data loss', Category: 'Operational', Likelihood: 'High' },
      { Title: 'Outage', Category: 'Availability', Likelihood: 'Medium' },
    ]);
  });

  it('matches when cells are blank (defval: null)', async () => {
    const buffer = await buildWorkbook((workbook) => {
      const sheet = workbook.addWorksheet('Assets');
      sheet.addRow(['Name', 'Owner', 'Notes']);
      const row = sheet.addRow([]);
      row.getCell(1).value = 'Laptop';
      row.getCell(3).value = 'Encrypted';
    });

    const actual = await readXlsxFirstSheetRecords(buffer);

    expect(actual).toEqual(readWithLegacyXlsx(buffer));
    expect(actual[0]).toEqual({
      Name: 'Laptop',
      Owner: null,
      Notes: 'Encrypted',
    });
  });

  it('matches on numeric and boolean cells, which raw:false renders as strings', async () => {
    const buffer = await buildWorkbook((workbook) => {
      const sheet = workbook.addWorksheet('Domains');
      sheet.addRow(['Name', 'Count', 'Critical']);
      sheet.addRow(['Finance', 42, true]);
    });

    const actual = await readXlsxFirstSheetRecords(buffer);

    expect(actual).toEqual(readWithLegacyXlsx(buffer));
  });

  it('matches on rich text cells', async () => {
    const buffer = await buildWorkbook((workbook) => {
      const sheet = workbook.addWorksheet('RoI');
      sheet.addRow(['Provider', 'Service']);
      const row = sheet.addRow([]);
      row.getCell(1).value = 'AWS';
      row.getCell(2).value = {
        richText: [{ text: 'Hosting ' }, { text: '(critical)' }],
      };
    });

    const actual = await readXlsxFirstSheetRecords(buffer);

    expect(actual).toEqual(readWithLegacyXlsx(buffer));
    expect(actual[0].Service).toBe('Hosting (critical)');
  });

  it('drops fully-empty rows, as sheet_to_json did', async () => {
    const buffer = await buildWorkbook((workbook) => {
      const sheet = workbook.addWorksheet('Sheet1');
      sheet.addRow(['Name']);
      sheet.addRow(['First']);
      sheet.addRow([]);
      sheet.addRow(['Second']);
    });

    const actual = await readXlsxFirstSheetRecords(buffer);

    expect(actual).toEqual(readWithLegacyXlsx(buffer));
    expect(actual).toHaveLength(2);
  });

  it('suffixes duplicate headers the same way', async () => {
    const buffer = await buildWorkbook((workbook) => {
      const sheet = workbook.addWorksheet('Sheet1');
      sheet.addRow(['Name', 'Name', 'Name']);
      sheet.addRow(['a', 'b', 'c']);
    });

    const actual = await readXlsxFirstSheetRecords(buffer);

    expect(actual).toEqual(readWithLegacyXlsx(buffer));
    expect(Object.keys(actual[0])).toEqual(['Name', 'Name_1', 'Name_2']);
  });

  it('returns an empty array for a header-only sheet', async () => {
    const buffer = await buildWorkbook((workbook) => {
      workbook.addWorksheet('Sheet1').addRow(['Name', 'Owner']);
    });

    expect(await readXlsxFirstSheetRecords(buffer)).toEqual([]);
  });

  it('throws the importers’ existing error when the workbook has no sheets', async () => {
    const workbook = new ExcelJS.Workbook();
    const buffer = Buffer.from((await workbook.xlsx.writeBuffer()) as ArrayBuffer);

    await expect(readXlsxFirstSheetRecords(buffer)).rejects.toThrow('XLSX file has no sheets');
  });
});

describe('readXlsxFirstSheetRecords — hardening', () => {
  it('parses a sheet whose dataValidations span the whole grid without hanging', async () => {
    const buffer = await buildWorkbook((workbook) => {
      const sheet = workbook.addWorksheet('Sheet1');
      sheet.addRow(['Name']);
      sheet.addRow(['Only row']);
      // ~17 billion cells if registered individually — this is the shape that
      // blocked the event loop before the sanitizer.
      (
        sheet as unknown as {
          dataValidations: { add: (range: string, rule: unknown) => void };
        }
      ).dataValidations.add('N1:XFD1048576', {
        type: 'list',
        allowBlank: true,
        formulae: ['"Yes,No"'],
      });
    });

    const started = Date.now();
    const actual = await readXlsxFirstSheetRecords(buffer);

    expect(actual).toEqual([{ Name: 'Only row' }]);
    expect(Date.now() - started).toBeLessThan(10_000);
  }, 30_000);

  it('rejects a non-xlsx payload rather than importing nonsense', async () => {
    await expect(
      readXlsxFirstSheetRecords(Buffer.from('this is not a spreadsheet')),
    ).rejects.toThrow();
  });
});

describe('xlsxCellText', () => {
  it('never produces [object Object]', () => {
    const awkward: ExcelJS.CellValue[] = [
      { richText: [{ text: 'a' }] } as ExcelJS.CellValue,
      { formula: 'X', result: 1 } as ExcelJS.CellValue,
      { text: 'link', hyperlink: 'https://x.test' } as ExcelJS.CellValue,
      { error: '#REF!' } as unknown as ExcelJS.CellValue,
    ];

    for (const value of awkward) {
      expect(xlsxCellText(value)).not.toContain('[object Object]');
    }
  });
});
