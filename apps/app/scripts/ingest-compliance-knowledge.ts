/**
 * Multi-Framework Compliance Knowledge Base Ingestion Script
 *
 * Reads compliance regulation markdown files from all framework subdirectories,
 * chunks them, generates embeddings, and upserts to Upstash Vector for RAG-powered chat.
 *
 * Supports: DORA, SOC 2, ISO 27001, GDPR, and any future framework directories.
 *
 * Run all:   npx tsx apps/app/scripts/ingest-compliance-knowledge.ts
 * Single:    npx tsx apps/app/scripts/ingest-compliance-knowledge.ts --framework soc2
 * Multiple:  npx tsx apps/app/scripts/ingest-compliance-knowledge.ts --framework soc2 --framework gdpr
 */

import { Index } from '@upstash/vector';
import { embeddingRoute, type EmbeddingIndexKey } from '@matproof/ai';
import { embed } from 'ai';
import matter from 'gray-matter';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

// --- Configuration ---
const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const KNOWLEDGE_DIR = path.resolve(__dirname, '../src/data/compliance-knowledge');
const CHUNK_SIZE = 500; // tokens (approximate via char count / 4)
const CHUNK_OVERLAP = 50; // tokens overlap
const CHAR_PER_TOKEN = 4; // rough estimate
const BATCH_SIZE = Number(process.env.INGEST_BATCH_SIZE) || 10; // parallel embedding requests
// Optional inter-batch delay (ms) to stay under provider rate limits
// (Privatemode free tier = 20 req/min). Set INGEST_BATCH_DELAY_MS=4000 + small batch.
const BATCH_DELAY_MS = Number(process.env.INGEST_BATCH_DELAY_MS) || 0;

// --- Parse CLI args ---
function parseArgs(): { frameworks: string[]; target: EmbeddingIndexKey } {
  const args = process.argv.slice(2);
  const frameworks: string[] = [];

  for (let i = 0; i < args.length; i++) {
    if (args[i] === '--framework' && args[i + 1]) {
      frameworks.push(args[i + 1]);
      i++;
    }
    if (args[i] === '--target' && args[i + 1]) {
      target = args[i + 1] as EmbeddingIndexKey;
      i++;
    }
  }

  return { frameworks, target };
}

// Which index this run fills. The global KB lives in BOTH indexes (they use
// different embedding models), so run the script once per target:
//   --target eu            mistral-embed (1024) → UPSTASH_VECTOR_REST_*
//   --target confidential  qwen3 in the enclave (2560) → UPSTASH_VECTOR_CONFIDENTIAL_REST_*
let target: EmbeddingIndexKey = (process.env.INGEST_TARGET as EmbeddingIndexKey) || 'eu';

// --- Upstash Vector Client (resolved after args are parsed, see main) ---
let vectorIndex: Index;
let route: ReturnType<typeof embeddingRoute>;

function connectTarget(t: EmbeddingIndexKey) {
  const prefix = t === 'confidential' ? 'UPSTASH_VECTOR_CONFIDENTIAL_REST' : 'UPSTASH_VECTOR_REST';
  const vectorUrl = process.env[`${prefix}_URL`];
  const vectorToken = process.env[`${prefix}_TOKEN`];
  if (!vectorUrl || !vectorToken) {
    console.error(`❌ Missing ${prefix}_URL or ${prefix}_TOKEN for --target ${t}`);
    process.exit(1);
  }
  // Same routing the app uses: confidential → enclave (needs PRIVATEMODE_URL +
  // key), eu → mistral-embed (needs MISTRAL_API_KEY). Fails closed like prod.
  route = embeddingRoute({ confidential: t === 'confidential', provider: 'mistral' });
  vectorIndex = new Index({ url: vectorUrl, token: vectorToken });
  console.log(`🎯 Target: ${t} → ${route.label} (${route.dimensions} dims)`);
}

// --- Types ---
interface Frontmatter {
  title: string;
  source: string;
  articles: string;
  framework: string;
  category: string;
}

interface Chunk {
  id: string;
  text: string;
  metadata: {
    organizationId: string;
    sourceType: string;
    sourceId: string;
    content: string;
    documentName: string;
    category: string;
    articles: string;
    source: string;
    framework: string;
  };
}

// --- Chunking ---
function chunkText(text: string, chunkSizeTokens: number, overlapTokens: number): string[] {
  const chunkSizeChars = chunkSizeTokens * CHAR_PER_TOKEN;
  const overlapChars = overlapTokens * CHAR_PER_TOKEN;
  const chunks: string[] = [];

  // Split by paragraphs first for cleaner boundaries
  const paragraphs = text.split(/\n\n+/);
  let currentChunk = '';

  for (const paragraph of paragraphs) {
    const trimmed = paragraph.trim();
    if (!trimmed) continue;

    if (currentChunk.length + trimmed.length + 2 > chunkSizeChars && currentChunk.length > 0) {
      chunks.push(currentChunk.trim());
      // Keep overlap from end of previous chunk
      const overlapText = currentChunk.slice(-overlapChars);
      currentChunk = overlapText + '\n\n' + trimmed;
    } else {
      currentChunk += (currentChunk ? '\n\n' : '') + trimmed;
    }
  }

  if (currentChunk.trim()) {
    chunks.push(currentChunk.trim());
  }

  return chunks;
}

// --- Embedding ---
async function generateEmbedding(text: string): Promise<number[]> {
  const { embedding } = await embed({
    model: route.model,
    value: text,
  });
  if (embedding.length !== route.dimensions) {
    throw new Error(`Embedding has ${embedding.length} dims, index expects ${route.dimensions}`);
  }
  return embedding;
}

// --- Main ---
async function main() {
  const { frameworks: filterFrameworks, target: t } = parseArgs();
  connectTarget(t);

  console.log('🔍 Scanning compliance knowledge directory:', KNOWLEDGE_DIR);

  // Discover framework subdirectories
  const allDirs = fs
    .readdirSync(KNOWLEDGE_DIR, { withFileTypes: true })
    .filter((d) => d.isDirectory())
    .map((d) => d.name);

  const frameworkDirs =
    filterFrameworks.length > 0
      ? allDirs.filter((d) => filterFrameworks.includes(d))
      : allDirs;

  if (frameworkDirs.length === 0) {
    console.error(
      `❌ No framework directories found${filterFrameworks.length > 0 ? ` matching: ${filterFrameworks.join(', ')}` : ''}`,
    );
    console.log(`   Available: ${allDirs.join(', ')}`);
    process.exit(1);
  }

  console.log(`📚 Processing frameworks: ${frameworkDirs.join(', ')}`);

  const allChunks: Chunk[] = [];

  for (const frameworkDir of frameworkDirs) {
    const dirPath = path.join(KNOWLEDGE_DIR, frameworkDir);
    const files = fs.readdirSync(dirPath).filter((f) => f.endsWith('.md'));

    console.log(`\n📂 Framework: ${frameworkDir} (${files.length} files)`);

    for (const file of files) {
      const filePath = path.join(dirPath, file);
      const raw = fs.readFileSync(filePath, 'utf-8');
      const { data, content } = matter(raw);
      const fm = data as Frontmatter;

      // Use frontmatter framework field, fallback to directory name
      const framework = fm.framework || frameworkDir;

      console.log(`   📖 ${fm.title} (${file})`);

      const chunks = chunkText(content, CHUNK_SIZE, CHUNK_OVERLAP);
      console.log(`      → ${chunks.length} chunks`);

      // Determine sourceType: keep dora_regulation for DORA backward compat,
      // use compliance_regulation for all others
      const sourceType = framework === 'dora' ? 'dora_regulation' : 'compliance_regulation';

      for (let i = 0; i < chunks.length; i++) {
        const sourceId = `${framework}_${file.replace('.md', '')}_chunk_${i}`;
        allChunks.push({
          id: sourceId,
          text: chunks[i],
          metadata: {
            organizationId: 'global',
            sourceType,
            sourceId,
            content: chunks[i].substring(0, 1000),
            documentName: fm.title,
            category: fm.category,
            articles: fm.articles,
            source: fm.source,
            framework,
          },
        });
      }
    }
  }

  console.log(`\n🧩 Total chunks to embed: ${allChunks.length}`);

  // Process in batches
  let processed = 0;
  for (let i = 0; i < allChunks.length; i += BATCH_SIZE) {
    const batch = allChunks.slice(i, i + BATCH_SIZE);

    // Generate embeddings in parallel
    const embeddings = await Promise.all(batch.map((chunk) => generateEmbedding(chunk.text)));

    // Upsert in parallel
    await Promise.all(
      batch.map((chunk, idx) =>
        vectorIndex.upsert({
          id: chunk.id,
          vector: embeddings[idx],
          metadata: chunk.metadata,
        }),
      ),
    );

    processed += batch.length;
    console.log(`   ✅ ${processed}/${allChunks.length} chunks embedded and upserted`);

    if (BATCH_DELAY_MS && i + BATCH_SIZE < allChunks.length) {
      await new Promise((r) => setTimeout(r, BATCH_DELAY_MS));
    }
  }

  // Summary by framework
  const frameworkCounts: Record<string, number> = {};
  for (const chunk of allChunks) {
    const fw = chunk.metadata.framework;
    frameworkCounts[fw] = (frameworkCounts[fw] || 0) + 1;
  }

  console.log(`\n🎉 Done! ${allChunks.length} compliance knowledge chunks ingested.`);
  console.log('   Breakdown:');
  for (const [fw, count] of Object.entries(frameworkCounts)) {
    console.log(`   - ${fw}: ${count} chunks`);
  }
  console.log('   Organization ID: global');
}

main().catch((err) => {
  console.error('❌ Ingestion failed:', err);
  process.exit(1);
});
