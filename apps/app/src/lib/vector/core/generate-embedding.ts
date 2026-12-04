import 'server-only';

import { embed, embedMany } from 'ai';
import type { VectorRoute } from './route';

/**
 * Generates an embedding vector for the given text with the model that
 * matches the organisation's vector index (see ./route.ts).
 */
export async function generateEmbedding(text: string, route: VectorRoute): Promise<number[]> {
  try {
    const { embedding } = await embed({
      model: route.embedding.model,
      value: text,
    });

    return embedding;
  } catch (error) {
    throw new Error(
      `Failed to generate embedding (${route.embedding.label}): ${error instanceof Error ? error.message : 'Unknown error'}`,
    );
  }
}

/**
 * Generates embedding vectors for multiple texts in a single batch API call
 * Much faster than calling generateEmbedding() multiple times
 *
 * @param texts - Array of texts to generate embeddings for
 * @returns Array of embedding vectors in the same order as input texts
 */
export async function batchGenerateEmbeddings(
  texts: string[],
  route: VectorRoute,
): Promise<number[][]> {
  if (texts.length === 0) {
    return [];
  }

  // Filter out empty texts and track their indices
  const validTexts: { text: string; originalIndex: number }[] = [];
  texts.forEach((text, index) => {
    if (text && text.trim().length > 0) {
      validTexts.push({ text: text.trim(), originalIndex: index });
    }
  });

  if (validTexts.length === 0) {
    return texts.map(() => []);
  }

  try {
    const { embeddings } = await embedMany({
      model: route.embedding.model,
      values: validTexts.map((v) => v.text),
    });

    // Map embeddings back to original indices, filling empty arrays for skipped texts
    const result: number[][] = texts.map(() => []);
    validTexts.forEach((item, idx) => {
      result[item.originalIndex] = embeddings[idx];
    });

    return result;
  } catch (error) {
    throw new Error(
      `Failed to generate batch embeddings (${route.embedding.label}): ${error instanceof Error ? error.message : 'Unknown error'}`,
    );
  }
}
