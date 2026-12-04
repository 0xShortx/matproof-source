/**
 * Generate the public OpenAPI document.
 *
 * Run in CI, not at boot. The document that ships to docs.matproof.com is a
 * build artifact of the code, so it cannot drift from the API the way the
 * checked-in snapshot did: that one froze on 2026-05-08 at 182 paths while the
 * API grew to nearly 500.
 *
 *   bun run --cwd apps/api openapi:generate [outfile]
 *
 * Needs the same environment the API needs to boot. No database is read; the
 * document comes from the route metadata Nest already holds.
 */
import 'reflect-metadata';
import '../config/load-env';
import { mkdirSync, writeFileSync } from 'fs';
import path from 'path';
import { VersioningType } from '@nestjs/common';
import { NestFactory } from '@nestjs/core';
import type { OpenAPIObject } from '@nestjs/swagger';
import { SwaggerModule } from '@nestjs/swagger';
import { AppModule } from '../app.module';
import { buildOpenApiConfig, stripPrivatePaths } from './openapi-config';

const DEFAULT_OUT = path.join(
  __dirname,
  '..',
  '..',
  '..',
  '..',
  'packages',
  'docs',
  'openapi.json',
);

async function main(): Promise<void> {
  const outFile = process.argv[2] ?? DEFAULT_OUT;

  const app = await NestFactory.create(AppModule, { logger: ['error'] });
  // Same versioning main.ts applies, or every path in the document would be
  // missing its /v1 and describe URLs that do not exist.
  app.enableVersioning({ type: VersioningType.URI, defaultVersion: '1' });
  const document: OpenAPIObject = SwaggerModule.createDocument(
    app,
    buildOpenApiConfig(),
  );
  const published = stripPrivatePaths(document);
  await app.close();

  mkdirSync(path.dirname(outFile), { recursive: true });
  writeFileSync(outFile, `${JSON.stringify(published, null, 2)}\n`);

  const operations = Object.values(published.paths).reduce(
    (total, item) => total + Object.keys(item as object).length,
    0,
  );
  const removed =
    Object.keys(document.paths).length - Object.keys(published.paths).length;
  console.log(
    `openapi: ${Object.keys(published.paths).length} paths, ${operations} operations, ${removed} private paths withheld -> ${outFile}`,
  );
}

main().catch((error: Error) => {
  console.error(`openapi generation failed: ${error.message}`);
  console.error(error.stack);
  process.exit(1);
});
