import { logger } from '../../../vector-store/logger';
import { openai } from '@ai-sdk/openai';
import { anthropic } from '@ai-sdk/anthropic';
import { generateText } from 'ai';
import * as XLSX from 'xlsx';
import mammoth from 'mammoth';
import { parseWithUnstructuredTransform } from './unstructured-transform';

const htmlEntityMap = {
  '&nbsp;': ' ',
  '&amp;': '&',
  '&lt;': '<',
  '&gt;': '>',
  '&quot;': '"',
} as const;

const decodeBasicHtmlEntities = (input: string) => {
  const entityPattern = /&(nbsp|amp|lt|gt|quot);/g;
  let decoded = input;
  let previousValue: string;

  do {
    previousValue = decoded;
    decoded = decoded.replace(
      entityPattern,
      (entity) => htmlEntityMap[entity as keyof typeof htmlEntityMap] ?? entity,
    );
  } while (decoded !== previousValue);

  return decoded;
};

/**
 * Extract text from a PDF using the Unstructured Transform API v2 (primary).
 * Returns Markdown (keeps headings, lists and tables for chunking).
 */
async function extractPdfWithUnstructured(
  fileBuffer: Buffer,
): Promise<string | null> {
  const apiKey = process.env.UNSTRUCTURED_API_KEY;
  if (!apiKey) {
    logger.warn('UNSTRUCTURED_API_KEY not set, skipping Unstructured extraction');
    return null;
  }

  try {
    const result = await parseWithUnstructuredTransform({ apiKey, fileBuffer });

    if (!result.ok) {
      logger.warn('Unstructured API error', {
        status: result.status,
        jobId: result.jobId,
        error: result.reason,
      });
      return null;
    }

    if (result.markdown.trim().length > 50) {
      logger.info('Unstructured extraction successful', {
        jobId: result.jobId,
        textLength: result.markdown.length,
        warnings: result.warnings.length,
      });
      return result.markdown;
    }

    logger.warn('Unstructured returned minimal text, falling back');
    return null;
  } catch (error) {
    logger.warn('Unstructured extraction failed', {
      error: error instanceof Error ? error.message : 'Unknown error',
    });
    return null;
  }
}

/**
 * Extract text from a PDF using Claude's native document support (fallback)
 * Uses the AI SDK with file content part for direct PDF processing
 */
async function extractPdfWithClaude(
  fileBuffer: Buffer,
): Promise<string | null> {
  if (!process.env.ANTHROPIC_API_KEY) {
    logger.warn('ANTHROPIC_API_KEY not set, skipping Claude extraction');
    return null;
  }

  try {
    const { text } = await generateText({
      model: anthropic('claude-haiku-4-5-20251001'),
      messages: [
        {
          role: 'user',
          content: [
            {
              type: 'file',
              data: new Uint8Array(fileBuffer),
              mediaType: 'application/pdf',
            },
            {
              type: 'text',
              text: 'Extract all text content from this document verbatim. Preserve the structure, formatting, headings, lists, and tables. Return only the extracted text.',
            },
          ],
        },
      ],
    });

    if (text.trim().length > 50) {
      logger.info('Claude PDF extraction successful', {
        textLength: text.length,
      });
      return text;
    }

    logger.warn('Claude returned minimal text, falling back');
    return null;
  } catch (error) {
    logger.warn('Claude PDF extraction failed', {
      error: error instanceof Error ? error.message : 'Unknown error',
    });
    return null;
  }
}

/**
 * Extract text from a PDF/image using OpenAI vision API (final fallback)
 */
async function extractWithOpenAIVision(
  base64Data: string,
  mimeType: string,
): Promise<string> {
  const { text } = await generateText({
    model: openai('gpt-4o-mini'),
    messages: [
      {
        role: 'user',
        content: [
          {
            type: 'text',
            text: 'Extract all text content from this document. Preserve the structure, formatting, and order of the content. Include all paragraphs, headings, lists, tables, and any other text elements. Return the extracted text in a clear, readable format.',
          },
          {
            type: 'image',
            image: `data:${mimeType};base64,${base64Data}`,
          },
        ],
      },
    ],
  });

  return text;
}

/**
 * Extracts content from a file using various methods based on file type
 * Supports: PDF, Excel (.xlsx, .xls), CSV, text files (.txt, .md), Word documents (.doc, .docx), images
 *
 * PDF extraction uses a 3-tier approach:
 * 1. Unstructured.io (best for tables/forms, structured output)
 * 2. Claude Haiku (native PDF support, good for scanned docs)
 * 3. OpenAI gpt-4o-mini vision (final fallback)
 */
export async function extractContentFromFile(
  fileData: string,
  fileType: string,
): Promise<string> {
  const fileBuffer = Buffer.from(fileData, 'base64');

  // Handle Excel files (.xlsx, .xls)
  if (
    fileType === 'application/vnd.ms-excel' ||
    fileType ===
      'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet' ||
    fileType === 'application/vnd.ms-excel.sheet.macroEnabled.12'
  ) {
    try {
      const excelStartTime = Date.now();
      const fileSizeMB = (fileBuffer.length / (1024 * 1024)).toFixed(2);

      logger.info('Processing Excel file', {
        fileType,
        fileSizeMB,
      });

      const workbook = XLSX.read(fileBuffer, { type: 'buffer' });

      const sheets: string[] = [];

      for (const sheetName of workbook.SheetNames) {
        const worksheet = workbook.Sheets[sheetName];
        const jsonData = XLSX.utils.sheet_to_json(worksheet, {
          header: 1,
          defval: '',
        });

        const sheetText = jsonData
          .map((row: any) => {
            if (Array.isArray(row)) {
              return row
                .filter(
                  (cell) => cell !== null && cell !== undefined && cell !== '',
                )
                .join(' | ');
            }
            return String(row);
          })
          .filter((line: string) => line.trim() !== '')
          .join('\n');

        if (sheetText.trim()) {
          sheets.push(`Sheet: ${sheetName}\n${sheetText}`);
        }
      }

      const extractionTime = ((Date.now() - excelStartTime) / 1000).toFixed(2);
      logger.info('Excel file processed', {
        fileSizeMB,
        totalSheets: workbook.SheetNames.length,
        extractedLength: sheets.join('\n\n').length,
        extractionTimeSeconds: extractionTime,
      });

      return sheets.join('\n\n');
    } catch (error) {
      throw new Error(
        `Failed to parse Excel file: ${error instanceof Error ? error.message : 'Unknown error'}`,
      );
    }
  }

  // Handle CSV files
  if (fileType === 'text/csv' || fileType === 'text/comma-separated-values') {
    try {
      const text = fileBuffer.toString('utf-8');
      const lines = text.split('\n').filter((line) => line.trim() !== '');
      return lines.join('\n');
    } catch (error) {
      throw new Error(
        `Failed to parse CSV file: ${error instanceof Error ? error.message : 'Unknown error'}`,
      );
    }
  }

  // Handle plain text files
  if (fileType === 'text/plain' || fileType.startsWith('text/')) {
    try {
      return fileBuffer.toString('utf-8');
    } catch (error) {
      throw new Error(
        `Failed to read text file: ${error instanceof Error ? error.message : 'Unknown error'}`,
      );
    }
  }

  // Handle Word documents (.docx)
  if (
    fileType ===
    'application/vnd.openxmlformats-officedocument.wordprocessingml.document'
  ) {
    try {
      const docxStartTime = Date.now();
      const fileSizeMB = (fileBuffer.length / (1024 * 1024)).toFixed(2);

      logger.info('Processing DOCX file', { fileType, fileSizeMB });

      const result = await mammoth.extractRawText({ buffer: fileBuffer });
      const text = result.value;

      const formattedResult = await mammoth.convertToHtml({
        buffer: fileBuffer,
      });

      const extractedText = formattedResult.value || text;

      const extractionTime = ((Date.now() - docxStartTime) / 1000).toFixed(2);
      logger.info('DOCX file processed', {
        fileSizeMB,
        extractedLength: extractedText.length,
        extractionTimeSeconds: extractionTime,
      });

      if (formattedResult.value) {
        const plainText = decodeBasicHtmlEntities(
          extractedText.replace(/<[^>]*>/g, ' '),
        )
          .replace(/\s+/g, ' ')
          .trim();

        return plainText || text;
      }

      return text;
    } catch (error) {
      logger.error('Failed to parse DOCX file', {
        fileType,
        error: error instanceof Error ? error.message : 'Unknown error',
      });
      throw new Error(
        `Failed to parse DOCX file: ${error instanceof Error ? error.message : 'Unknown error'}`,
      );
    }
  }

  // Handle legacy Word documents (.doc)
  if (fileType === 'application/msword') {
    throw new Error(
      'Legacy Word documents (.doc) are not supported. Please convert to .docx or PDF format before uploading.',
    );
  }

  // Handle PDFs - 3-tier extraction
  if (fileType === 'application/pdf') {
    const fileSizeMB = (fileBuffer.length / (1024 * 1024)).toFixed(2);
    logger.info('Processing PDF with 3-tier extraction', {
      fileSizeMB,
    });

    const startTime = Date.now();

    // Tier 1: Unstructured.io (best for structured content)
    const unstructuredResult = await extractPdfWithUnstructured(fileBuffer);
    if (unstructuredResult) {
      const extractionTime = ((Date.now() - startTime) / 1000).toFixed(2);
      logger.info('PDF extracted via Unstructured', {
        fileSizeMB,
        textLength: unstructuredResult.length,
        extractionTimeSeconds: extractionTime,
        tier: 1,
      });
      return unstructuredResult;
    }

    // Tier 2: Claude Haiku (native PDF document support)
    const claudeResult = await extractPdfWithClaude(fileBuffer);
    if (claudeResult) {
      const extractionTime = ((Date.now() - startTime) / 1000).toFixed(2);
      logger.info('PDF extracted via Claude', {
        fileSizeMB,
        textLength: claudeResult.length,
        extractionTimeSeconds: extractionTime,
        tier: 2,
      });
      return claudeResult;
    }

    // Tier 3: OpenAI vision (final fallback)
    logger.info('Falling back to OpenAI vision for PDF extraction');
    const openaiResult = await extractWithOpenAIVision(fileData, fileType);
    const extractionTime = ((Date.now() - startTime) / 1000).toFixed(2);
    logger.info('PDF extracted via OpenAI vision', {
      fileSizeMB,
      textLength: openaiResult.length,
      extractionTimeSeconds: extractionTime,
      tier: 3,
    });
    return openaiResult;
  }

  // Handle images - use OpenAI vision
  if (fileType.startsWith('image/')) {
    const fileSizeMB = (fileBuffer.length / (1024 * 1024)).toFixed(2);
    logger.info('Extracting content from image using vision API', {
      fileType,
      fileSizeMB,
    });

    const startTime = Date.now();
    const text = await extractWithOpenAIVision(fileData, fileType);
    const extractionTime = ((Date.now() - startTime) / 1000).toFixed(2);
    logger.info('Image content extracted', {
      fileType,
      extractedLength: text.length,
      extractionTimeSeconds: extractionTime,
    });
    return text;
  }

  throw new Error(
    `Unsupported file type: ${fileType}. Supported formats: PDF, images (PNG, JPG, etc.), Excel (.xlsx, .xls), CSV, text files (.txt, .md), Word documents (.docx). Legacy Word documents (.doc) should be converted to .docx or PDF.`,
  );
}
