import path from 'path';
import { fileURLToPath } from 'url';
import { withSentryConfig } from '@sentry/nextjs';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const packagesDir = path.resolve(__dirname, '../../packages');

/** @type {import('next').NextConfig} */
const nextConfig = {
  transpilePackages: [
    '@matproof/ui',
    '@matproof/db',
    '@matproof/company',
    'better-auth',
    '@noble/ciphers',
    '@noble/hashes',
  ],
  typescript: {
    ignoreBuildErrors: true,
  },
  images: {
    unoptimized: true,
  },
  webpack: (config) => {
    // Resolve workspace packages to their source (dist/ is gitignored)
    // Use resolve.plugins to rewrite @matproof/pkg/subpath → packages/pkg/src/subpath
    config.resolve = config.resolve || {};
    config.resolve.plugins = config.resolve.plugins || [];
    config.resolve.plugins.push({
      apply(resolver) {
        const pkgMap = {
          '@matproof/ui': path.join(packagesDir, 'ui/src'),
          '@matproof/db': path.join(packagesDir, 'db/src'),
          '@matproof/company': path.join(packagesDir, 'company/src'),
        };
        resolver.getHook('resolve').tapAsync('WorkspaceSourcePlugin', (request, resolveContext, callback) => {
          const req = request.request;
          if (!req) return callback();
          for (const [pkg, srcDir] of Object.entries(pkgMap)) {
            if (req === pkg) {
              const newReq = { ...request, request: path.join(srcDir, 'index.ts') };
              return resolver.doResolve(resolver.getHook('resolve'), newReq, null, resolveContext, callback);
            }
            if (req.startsWith(pkg + '/')) {
              const subpath = req.slice(pkg.length + 1);
              // Map to src/components/<subpath>.tsx for UI components
              const candidates = pkg === '@matproof/ui'
                ? [path.join(srcDir, 'components', subpath + '.tsx'), path.join(srcDir, 'components', subpath + '.ts'), path.join(srcDir, subpath + '.tsx'), path.join(srcDir, subpath + '.ts'), path.join(srcDir, subpath)]
                : [path.join(srcDir, subpath + '.ts'), path.join(srcDir, subpath + '.tsx'), path.join(srcDir, subpath)];
              const newReq = { ...request, request: candidates[0] };
              return resolver.doResolve(resolver.getHook('resolve'), newReq, null, resolveContext, (err, result) => {
                if (err || !result) {
                  // Try remaining candidates
                  const tryNext = (idx) => {
                    if (idx >= candidates.length) return callback();
                    const nr = { ...request, request: candidates[idx] };
                    resolver.doResolve(resolver.getHook('resolve'), nr, null, resolveContext, (e, r) => {
                      if (e || !r) return tryNext(idx + 1);
                      callback(null, r);
                    });
                  };
                  tryNext(1);
                } else {
                  callback(null, result);
                }
              });
            }
          }
          callback();
        });
      },
    });
    return config;
  },
};

export default withSentryConfig(nextConfig, {
  org: 'matproof',
  project: 'matproof',
  silent: true,
  // SENTRY_AUTH_TOKEN at build time lets the Sentry CLI upload source
  // maps. Absent locally / on forks → upload silently no-ops, build
  // still succeeds.
  authToken: process.env.SENTRY_AUTH_TOKEN,
  sourcemaps: {
    disable: false,
    deleteSourcemapsAfterUpload: true,
  },
  release: {
    name: process.env.GIT_SHA ?? process.env.GITHUB_SHA,
  },
  webpack: {
    autoInstrumentServerFunctions: true,
    autoInstrumentMiddleware: true,
    treeshake: {
      removeDebugLogging: true,
    },
  },
});
