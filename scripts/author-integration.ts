/**
 * Author an integration definition from a vendor brief.
 *
 * The brief says what to prove. The model writes the DSL that proves it, and the
 * schema validates every attempt. What comes out is a candidate, not a shipped
 * integration: it is inactive, and it has no fixtures until a human writes them.
 *
 * Deciding what a check should prove is a compliance judgement, so it stays with
 * the person writing the brief. Turning that into DSL is mechanical, so it goes
 * to the model.
 *
 * Usage:
 *   bun run scripts/author-integration.ts briefs/linear.json
 *   bun run scripts/author-integration.ts briefs/linear.json --dry-run
 *
 * A brief is JSON matching VendorBrief:
 *   {
 *     "slug": "linear",
 *     "name": "Linear",
 *     "description": "Proves that issue data is reachable only by current staff",
 *     "category": "Development",
 *     "docsUrl": "https://developers.linear.app/docs",
 *     "baseUrl": "https://api.linear.app",
 *     "authNotes": "API key in the Authorization header, no Bearer prefix.",
 *     "checkIntents": ["Every workspace member is active"],
 *     "apiNotes": "GET /graphql ... paste real endpoint and field notes here"
 *   }
 */
import { readFile, writeFile } from 'node:fs/promises';
import { resolve } from 'node:path';
import { generateText } from 'ai';
import { frontierStructured } from '@matproof/ai';
import {
  AuthoringError,
  authorDefinition,
  type GenerateFn,
  type VendorBrief,
} from '@matproof/integration-platform';

const OUTPUT_DIR = 'packages/integration-platform/src/dynamic-definitions';

const generate: GenerateFn = async ({ system, prompt, attempt }) => {
  console.log(`  model call ${attempt}...`);
  const { text } = await generateText({
    model: frontierStructured({ confidential: false }),
    system,
    prompt,
    // Authoring is a correctness task, not a creative one.
    temperature: 0,
  });
  return text;
};

function requireBrief(value: unknown): VendorBrief {
  const brief = value as Partial<VendorBrief>;
  const missing = (
    ['slug', 'name', 'description', 'category', 'docsUrl', 'baseUrl', 'authNotes'] as const
  ).filter((key) => !brief[key]);

  if (missing.length > 0) {
    throw new Error(`Brief is missing: ${missing.join(', ')}`);
  }
  if (!Array.isArray(brief.checkIntents) || brief.checkIntents.length === 0) {
    throw new Error('Brief needs at least one entry in checkIntents');
  }
  if (!/^[a-z0-9-]+$/.test(brief.slug!)) {
    throw new Error(`Slug must be lowercase alphanumeric with hyphens: "${brief.slug}"`);
  }
  return brief as VendorBrief;
}

async function main() {
  const briefPath = process.argv[2];
  if (!briefPath) {
    throw new Error('Usage: bun run scripts/author-integration.ts <brief.json> [--dry-run]');
  }
  const dryRun = process.argv.includes('--dry-run');

  const brief = requireBrief(JSON.parse(await readFile(resolve(briefPath), 'utf8')));

  console.log(`\nAuthoring ${brief.name} (${brief.slug})`);
  console.log(`${brief.checkIntents.length} claim(s) to prove\n`);

  let result;
  try {
    result = await authorDefinition(brief, generate);
  } catch (error) {
    if (error instanceof AuthoringError) {
      console.error(`\nGave up after ${error.attempts} attempt(s). Last errors:`);
      for (const message of error.lastErrors) console.error(`  - ${message}`);
      console.error('\nUsually the brief is thin. Add real endpoints and field names to apiNotes.');
      process.exitCode = 1;
      return;
    }
    throw error;
  }

  const { definition, attempts, repairedErrors } = result;

  console.log(`\nValid after ${attempts} attempt(s).`);
  for (const [index, errors] of repairedErrors.entries()) {
    console.log(`  attempt ${index + 1} failed on: ${errors.slice(0, 3).join('; ')}`);
  }

  console.log(`\nChecks written:`);
  for (const check of definition.checks) {
    console.log(`  ${check.checkSlug.padEnd(28)} ${check.defaultSeverity.padEnd(8)} ${check.name}`);
  }

  const outputPath = resolve(`${OUTPUT_DIR}/${definition.slug}.json`);
  if (dryRun) {
    console.log(`\n--dry-run: would write ${outputPath}\n`);
    console.log(JSON.stringify(definition, null, 2));
    return;
  }

  await writeFile(outputPath, `${JSON.stringify(definition, null, 2)}\n`);
  console.log(`\nWrote ${outputPath}`);

  console.log(`
Nothing is proven yet. Next:

  1. Read every check. The model wrote plausible DSL, not verified DSL.
  2. Register it in ${OUTPUT_DIR}/index.ts.
  3. Write a fixture per check, each with one passing and one failing resource,
     then run them through runFixtures. A check that cannot fail is worse than
     no check: it reports a broken tenant as compliant.
  4. Seed it:  bun run scripts/seed-dynamic-integrations.ts --only ${definition.slug}
  5. Connect a real tenant, run the checks, and compare against the vendor
     console. Only then set isActive.
`);
}

main().catch((error) => {
  console.error('\nauthoring failed:', error instanceof Error ? error.message : error);
  process.exitCode = 1;
});
