import ExcelJS from 'exceljs';
import { readXlsxSheetRows, xlsxCellText } from '@matproof/utils/xlsx';

async function buildWorkbook(
  build: (workbook: ExcelJS.Workbook) => void,
): Promise<Uint8Array> {
  const workbook = new ExcelJS.Workbook();
  build(workbook);
  const buffer = await workbook.xlsx.writeBuffer();
  return new Uint8Array(buffer as ArrayBuffer);
}

describe('xlsxCellText', () => {
  it('renders empty cells as an empty string', () => {
    expect(xlsxCellText(null)).toBe('');
    expect(xlsxCellText(undefined)).toBe('');
  });

  it('renders primitives the way String() did', () => {
    expect(xlsxCellText('hello')).toBe('hello');
    expect(xlsxCellText(42)).toBe('42');
    expect(xlsxCellText(0)).toBe('0');
    expect(xlsxCellText(false)).toBe('false');
  });

  // Each of these stringifies to "[object Object]" without explicit handling,
  // which would silently poison extracted questionnaire content.
  it('flattens rich text runs into their concatenated text', () => {
    expect(
      xlsxCellText({
        richText: [
          { text: 'Do you ' },
          { text: 'encrypt' },
          { text: ' data?' },
        ],
      } as ExcelJS.CellValue),
    ).toBe('Do you encrypt data?');
  });

  it('uses the cached result of a formula cell', () => {
    expect(
      xlsxCellText({ formula: 'A1&B1', result: 'Yes' } as ExcelJS.CellValue),
    ).toBe('Yes');
  });

  it('uses the display text of a hyperlink cell', () => {
    expect(
      xlsxCellText({
        text: 'Policy',
        hyperlink: 'https://example.com/policy',
      } as ExcelJS.CellValue),
    ).toBe('Policy');
  });

  it('renders a formula error rather than an object', () => {
    expect(
      xlsxCellText({ error: '#DIV/0!' } as unknown as ExcelJS.CellValue),
    ).toBe('#DIV/0!');
  });

  it('renders a formula with no cached result as empty', () => {
    expect(
      xlsxCellText({ formula: 'A1+B1' } as unknown as ExcelJS.CellValue),
    ).toBe('');
  });

  it('never produces [object Object]', () => {
    const awkward: ExcelJS.CellValue[] = [
      { richText: [{ text: 'a' }] } as ExcelJS.CellValue,
      { formula: 'X', result: 1 } as ExcelJS.CellValue,
      { text: 'link', hyperlink: 'https://x.test' } as ExcelJS.CellValue,
    ];

    for (const value of awkward) {
      expect(xlsxCellText(value)).not.toContain('[object Object]');
    }
  });
});

describe('readXlsxSheetRows', () => {
  it('reads every sheet, preserving name and row order', async () => {
    const data = await buildWorkbook((workbook) => {
      const first = workbook.addWorksheet('Questions');
      first.addRow(['Question', 'Answer']);
      first.addRow(['Do you encrypt at rest?', 'Yes']);

      const second = workbook.addWorksheet('Notes');
      second.addRow(['Reviewed by', 'Malte']);
    });

    const sheets = await readXlsxSheetRows(data);

    expect(sheets.map((s) => s.name)).toEqual(['Questions', 'Notes']);
    expect(sheets[0].rows[0]).toEqual(['Question', 'Answer']);
    expect(sheets[0].rows[1]).toEqual(['Do you encrypt at rest?', 'Yes']);
    expect(sheets[1].rows[0]).toEqual(['Reviewed by', 'Malte']);
  });

  it('keeps blank cells as empty strings so column positions stay aligned', async () => {
    const data = await buildWorkbook((workbook) => {
      const sheet = workbook.addWorksheet('Sheet1');
      const row = sheet.addRow([]);
      row.getCell(1).value = 'A';
      row.getCell(3).value = 'C';
    });

    const [sheet] = await readXlsxSheetRows(data);

    expect(sheet.rows[0]).toEqual(['A', '', 'C']);
  });

  it('goes through the sanitizer, so a whole-sheet dataValidations range cannot hang the parse', async () => {
    const data = await buildWorkbook((workbook) => {
      const sheet = workbook.addWorksheet('Sheet1');
      sheet.addRow(['Question', 'Answer']);
      // The HECVAT-class range that blocked upstream's event loop: ExcelJS
      // registers the validation on every cell of the sqref range.
      // `dataValidations` is real at runtime but missing from ExcelJS's type
      // declarations, hence the cast.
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
    const [sheet] = await readXlsxSheetRows(data);

    expect(sheet.rows[0]).toEqual(['Question', 'Answer']);
    expect(Date.now() - started).toBeLessThan(10_000);
  }, 30_000);
});
