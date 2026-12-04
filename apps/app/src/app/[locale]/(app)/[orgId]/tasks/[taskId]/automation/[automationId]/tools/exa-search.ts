import { tool } from 'ai';
import { z } from 'zod';

const FETCH_TIMEOUT_MS = 15_000;
const RESULT_TEXT_LIMIT = 1_000;

export const exaSearchTool = () =>
  tool({
    description:
      'Semantic web search via Exa. Use to find API documentation, compliance ' +
      'guides, or example scripts while drafting automations. Returns up to 5 ' +
      'results with title, URL, and a short excerpt.',
    inputSchema: z.object({
      query: z.string().min(3),
      numResults: z.number().int().min(1).max(10).default(5),
    }),
    execute: async ({ query, numResults }) => {
      const apiKey = process.env.EXA_API_KEY;
      if (!apiKey) return { success: false, error: 'Exa not configured' };

      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), FETCH_TIMEOUT_MS);
      try {
        const res = await fetch('https://api.exa.ai/search', {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            'x-api-key': apiKey,
          },
          body: JSON.stringify({
            query,
            numResults,
            contents: { text: { maxCharacters: RESULT_TEXT_LIMIT } },
          }),
          signal: controller.signal,
        });
        if (!res.ok) {
          const body = await res.text();
          return {
            success: false,
            error: `Exa ${res.status}: ${body.slice(0, 200)}`,
          };
        }
        const data: any = await res.json();
        const results = (data.results ?? []).slice(0, numResults).map((r: any) => ({
          title: r.title,
          url: r.url,
          text: (r.text ?? '').slice(0, RESULT_TEXT_LIMIT),
        }));
        return { success: true, query, results };
      } catch (error) {
        return {
          success: false,
          error: error instanceof Error ? error.message : 'Exa request failed',
        };
      } finally {
        clearTimeout(timer);
      }
    },
  });
