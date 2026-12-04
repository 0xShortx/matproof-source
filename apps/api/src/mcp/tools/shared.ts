import { z } from 'zod';

/**
 * Result shapes and paging, shared by every MCP tool.
 *
 * Kept out of mcp.service.ts so the tool files can import them without
 * importing the service back.
 */

/** Wrap a value as an MCP tool result. */
export function json(value: unknown) {
  return {
    content: [{ type: 'text' as const, text: JSON.stringify(value, null, 2) }],
  };
}

/** Wrap an error message as an MCP tool error result. */
export function errorJson(message: string) {
  return {
    isError: true,
    content: [{ type: 'text' as const, text: message }],
  };
}

/**
 * Paging, shared by every list tool.
 *
 * A model pays for each token it reads, and a tool that returns "everything"
 * hands it a bill it cannot refuse. The default is a page a model can actually
 * use; the ceiling stops a caller asking for the whole table in one go.
 */
export const DEFAULT_LIMIT = 100;
export const MAX_LIMIT = 500;

export const pageSchema = {
  limit: z
    .number()
    .int()
    .min(1)
    .max(MAX_LIMIT)
    .optional()
    .describe(
      `Rows to return. Default ${DEFAULT_LIMIT}, maximum ${MAX_LIMIT}.`,
    ),
  offset: z
    .number()
    .int()
    .min(0)
    .optional()
    .describe('Rows to skip. Use the nextOffset from the previous response.'),
};

export interface PageArgs {
  limit?: number;
  offset?: number;
}

/**
 * Prisma `take` / `skip` for one page. `take` asks for one row more than the
 * caller wanted, which is how `paged` knows whether another page exists
 * without a second count query.
 */
export function page(args: PageArgs) {
  const limit = args.limit ?? DEFAULT_LIMIT;
  const offset = args.offset ?? 0;
  return { limit, offset, take: limit + 1, skip: offset };
}

/** Drop the probe row and tell the caller how to ask for the next page. */
export function paged<T>(rows: T[], p: { limit: number; offset: number }) {
  const hasMore = rows.length > p.limit;
  const items = hasMore ? rows.slice(0, p.limit) : rows;
  return {
    items,
    meta: {
      count: items.length,
      offset: p.offset,
      limit: p.limit,
      hasMore,
      nextOffset: hasMore ? p.offset + p.limit : null,
    },
  };
}

/**
 * Longest policy or description body a tool will return. Past this a model is
 * reading filler instead of answering, so the text is cut and said to be cut.
 */
export const MAX_BODY_CHARS = 20000;

export function truncateBody(text: string): {
  text: string;
  truncated: boolean;
} {
  if (text.length <= MAX_BODY_CHARS) return { text, truncated: false };
  return {
    text: `${text.slice(0, MAX_BODY_CHARS)}\n\n[truncated at ${MAX_BODY_CHARS} characters]`,
    truncated: true,
  };
}
