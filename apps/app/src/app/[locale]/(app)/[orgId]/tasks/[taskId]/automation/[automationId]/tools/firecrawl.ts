import { tool } from 'ai';
import { z } from 'zod';

const MAX_CONTENT_CHARS = 20_000;
const FETCH_TIMEOUT_MS = 20_000;

export const firecrawlTool = () =>
  tool({
    description:
      'Scrape a specific URL and return its content as markdown. Use sparingly ' +
      'to look up API documentation or compliance framework pages while ' +
      'drafting a script. Do not use for general search — use exaSearch instead.',
    inputSchema: z.object({
      url: z.string().url(),
    }),
    execute: async ({ url }) => {
      const apiKey = process.env.FIRECRAWL_API_KEY;
      if (!apiKey) return { success: false, error: 'Firecrawl not configured' };

      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), FETCH_TIMEOUT_MS);
      try {
        const res = await fetch('https://api.firecrawl.dev/v1/scrape', {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            Authorization: `Bearer ${apiKey}`,
          },
          body: JSON.stringify({
            url,
            formats: ['markdown'],
            onlyMainContent: true,
            timeout: FETCH_TIMEOUT_MS,
          }),
          signal: controller.signal,
        });
        if (!res.ok) {
          const body = await res.text();
          return {
            success: false,
            error: `Firecrawl ${res.status}: ${body.slice(0, 200)}`,
          };
        }
        const data: any = await res.json();
        const content: string = data?.data?.markdown ?? '';
        return {
          success: true,
          url,
          content: content.slice(0, MAX_CONTENT_CHARS),
          truncated: content.length > MAX_CONTENT_CHARS,
        };
      } catch (error) {
        return {
          success: false,
          error: error instanceof Error ? error.message : 'Firecrawl request failed',
        };
      } finally {
        clearTimeout(timer);
      }
    },
  });
