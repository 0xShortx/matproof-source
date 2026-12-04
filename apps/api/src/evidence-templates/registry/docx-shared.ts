import {
  AlignmentType,
  HeadingLevel,
  LevelFormat,
  Paragraph,
  TextRun,
} from 'docx';

/**
 * Shared builders for evidence template Word documents. Keep style consistent
 * across templates: dark-nav headings, numbered section lists, and a uniform
 * "fill in below" affordance.
 */

const BRAND_DARK = '0B3B2E';

export function title(text: string): Paragraph {
  return new Paragraph({
    alignment: AlignmentType.CENTER,
    heading: HeadingLevel.TITLE,
    children: [new TextRun({ text, bold: true, color: BRAND_DARK, size: 40 })],
    spacing: { after: 200 },
  });
}

export function subtitle(text: string): Paragraph {
  return new Paragraph({
    alignment: AlignmentType.CENTER,
    children: [new TextRun({ text, italics: true, color: '555555', size: 22 })],
    spacing: { after: 400 },
  });
}

export function h2(text: string): Paragraph {
  return new Paragraph({
    heading: HeadingLevel.HEADING_2,
    children: [new TextRun({ text, bold: true, color: BRAND_DARK, size: 28 })],
    spacing: { before: 300, after: 120 },
  });
}

export function h3(text: string): Paragraph {
  return new Paragraph({
    heading: HeadingLevel.HEADING_3,
    children: [new TextRun({ text, bold: true, color: BRAND_DARK, size: 24 })],
    spacing: { before: 200, after: 100 },
  });
}

export function body(text: string): Paragraph {
  return new Paragraph({
    children: [new TextRun({ text, size: 22 })],
    spacing: { after: 120 },
  });
}

export function field(label: string, placeholder = '[ fill in ]'): Paragraph {
  return new Paragraph({
    children: [
      new TextRun({ text: `${label}: `, bold: true, size: 22 }),
      new TextRun({ text: placeholder, color: '888888', size: 22 }),
    ],
    spacing: { after: 100 },
  });
}

export function bullet(text: string): Paragraph {
  return new Paragraph({
    children: [new TextRun({ text, size: 22 })],
    bullet: { level: 0 },
    spacing: { after: 80 },
  });
}

export const defaultNumbering = {
  config: [
    {
      reference: 'default-numbering',
      levels: [
        {
          level: 0,
          format: LevelFormat.DECIMAL,
          text: '%1.',
          alignment: AlignmentType.LEFT,
        },
      ],
    },
  ],
};
