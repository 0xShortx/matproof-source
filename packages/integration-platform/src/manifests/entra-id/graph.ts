/**
 * Microsoft Graph paging helper.
 *
 * Graph returns at most 100 rows by default (999 with `$top`) and hands back the
 * rest behind an absolute `@odata.nextLink` URL. The Entra ID checks declared
 * that field in their response types and then never read it, so every check
 * described the first page and called it the tenant: a customer with 140 enabled
 * users got a compliance verdict covering 100 of them, with nothing on screen to
 * say so.
 *
 * `ctx.fetch` accepts an absolute URL (see resolveUrl in runtime/check-context),
 * so the next link can be passed straight back in.
 */

import type { CheckContext } from '../../types';

interface GraphCollection<T> {
  value?: T[];
  '@odata.nextLink'?: string;
}

/**
 * A tenant large enough to exceed this is past the point where a synchronous
 * check is the right tool. The cap stops one runaway connection from holding a
 * worker for an hour; callers are told how many pages they read.
 */
const MAX_PAGES = 50;

export interface GraphPageResult<T> {
  items: T[];
  /** True when MAX_PAGES was hit and Graph still offered another page. */
  truncated: boolean;
}

export async function fetchAllGraphPages<T>(
  ctx: CheckContext,
  path: string,
): Promise<GraphPageResult<T>> {
  const items: T[] = [];
  let next: string | undefined = path;

  for (let page = 0; page < MAX_PAGES; page++) {
    const body: GraphCollection<T> = await ctx.fetch<GraphCollection<T>>(next);
    items.push(...(body.value ?? []));

    next = body['@odata.nextLink'];
    if (!next) return { items, truncated: false };
  }

  return { items, truncated: true };
}
