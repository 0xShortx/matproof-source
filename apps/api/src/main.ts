import 'reflect-metadata';
import './config/load-env';
// Sentry must be imported before everything else so its
// auto-instrumentations attach to NestJS, http, and pg correctly.
// (See apps/api/src/instrument.ts.)
import './instrument';
import type { INestApplication } from '@nestjs/common';
import { ValidationPipe, VersioningType } from '@nestjs/common';
import { NestFactory } from '@nestjs/core';
import type { OpenAPIObject } from '@nestjs/swagger';
import { SwaggerModule } from '@nestjs/swagger';
import * as express from 'express';
import helmet from 'helmet';
// import path from 'path';
import { AppModule } from './app.module';
import { adminAuthRateLimiter } from './auth/admin-rate-limit.middleware';
import { originCheckMiddleware } from './auth/origin-check.middleware';
import {
  buildOpenApiConfig,
  stripPrivatePaths,
} from './scripts/openapi-config';
// import { mkdirSync, writeFileSync, existsSync } from 'fs';

let app: INestApplication | null = null;

async function bootstrap(): Promise<void> {
  app = await NestFactory.create(AppModule, {
    rawBody: true, // Required for Stripe webhook signature verification
  });

  // CORS - restrict to known app origins
  const productionOrigins = [
    process.env.NEXT_PUBLIC_SITE_URL,
    process.env.NEXT_PUBLIC_PORTAL_URL,
    'https://matproof.com',
    'https://www.matproof.com',
    'https://app.matproof.com',
    'https://portal.matproof.com',
    'https://editor.matproof.com',
    // Staging origins. Hardcoded (rather than env-driven) so the same
    // image works in both staging and prod containers without per-env
    // env-var fan-out. All staging hostnames are matproof-controlled
    // subdomains, so the marginal CORS attack surface is zero.
    'https://staging-app.matproof.com',
    'https://staging-portal.matproof.com',
    'https://staging-editor.matproof.com',
  ].filter(Boolean) as string[];

  const allowedOrigins =
    process.env.NODE_ENV === 'development'
      ? ['http://localhost:3000', 'http://localhost:3002', ...productionOrigins]
      : productionOrigins;

  // Untrusted origins must reflect as `false` (clean 200 without
  // Access-Control-Allow-Origin), never throw — throwing surfaced as
  // unauthenticated HTTP 500 with X-Powered-By: Express and dropped helmet
  // headers (Sentinel API-8-01, 2026-05-18 self-scan).
  app.enableCors({
    origin: (origin, callback) => {
      if (!origin || allowedOrigins.includes(origin)) {
        callback(null, true);
      } else {
        callback(null, false);
      }
    },
    credentials: true,
    exposedHeaders: ['Content-Disposition'],
  });

  // Don't advertise the Express stack on any response (incl. error paths).
  app.getHttpAdapter().getInstance().disable('x-powered-by');

  // STEP 2: Security headers
  app.use(
    helmet({
      contentSecurityPolicy: {
        directives: {
          defaultSrc: ["'self'"],
          styleSrc: ["'self'"],
          scriptSrc: ["'self'"],
          imgSrc: ["'self'", 'data:', 'https:'],
          connectSrc: ["'self'"],
        },
      },
      crossOriginEmbedderPolicy: true,
    }),
  );

  // STEP 3a: Origin header validation for CSRF protection
  // Rejects state-changing requests from untrusted origins.
  // Defense-in-depth: CORS blocks fetch-based CSRF, this blocks form-based CSRF.
  app.use(originCheckMiddleware);

  // STEP 3b: Rate-limit better-auth admin routes (impersonation, ban, set-role, etc.)
  // These bypass NestJS controllers so the global ThrottlerGuard doesn't apply.
  app.use(adminAuthRateLimiter);

  // STEP 4a: Configure body parser
  // NOTE: Attachment uploads are sent as base64 in JSON, so request payloads are
  // larger than the raw file size. Keep this above the user-facing max file size.
  // verify callback captures the raw request body so the Stripe webhook
  // can verify signatures. NestFactory's rawBody:true alone doesn't survive
  // the explicit express.json() registration below.
  app.use(
    express.json({
      limit: '150mb',
      verify: (req, _res, buf) => {
        (req as any).rawBody = buf;
      },
    }),
  );
  app.use(express.urlencoded({ limit: '150mb', extended: true }));

  // STEP 4b: Enable global pipes and filters
  app.useGlobalPipes(
    new ValidationPipe({
      whitelist: true,
      forbidNonWhitelisted: true,
      transform: true,
      transformOptions: {
        enableImplicitConversion: true,
      },
    }),
  );

  // Enable API versioning
  app.enableVersioning({
    type: VersioningType.URI,
    defaultVersion: '1',
  });

  // Get server configuration from environment variables
  const port = process.env.PORT ?? 8000;

  // The OpenAPI document is generated in CI by src/scripts/generate-openapi.ts
  // and published to docs.matproof.com. The Swagger UI here is off unless a
  // deployment asks for it: serving it in production would publish the shape
  // of every route, internal ones included, which is a different decision from
  // publishing the document.
  if (process.env.ENABLE_API_DOCS === 'true') {
    const document: OpenAPIObject = SwaggerModule.createDocument(
      app,
      buildOpenApiConfig(),
    );
    SwaggerModule.setup('api/docs', app, stripPrivatePaths(document), {
      raw: ['json'],
      swaggerOptions: {
        persistAuthorization: true,
      },
    });
  }

  const server = await app.listen(port);
  const address = server.address();
  const actualPort = typeof address === 'string' ? port : address?.port || port;
  const actualUrl = `http://localhost:${actualPort}`;

  console.log(`Application is running on: ${actualUrl}`);
  if (process.env.ENABLE_API_DOCS === 'true') {
    console.log(`API documentation available at: ${actualUrl}/api/docs`);
  }
}

// Graceful shutdown handler
async function shutdown(signal: string): Promise<void> {
  console.log(`\n${signal} received, shutting down gracefully...`);
  if (app) {
    await app.close();
    console.log('Application closed');
  }
  process.exit(0);
}

// Handle shutdown signals (important for hot reload)
process.on('SIGTERM', () => void shutdown('SIGTERM'));
process.on('SIGINT', () => void shutdown('SIGINT'));

// Handle bootstrap errors properly
void bootstrap().catch((error: unknown) => {
  console.error('Error starting application:', error);
  process.exit(1);
});
