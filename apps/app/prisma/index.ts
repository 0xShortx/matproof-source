// Browser-safe Prisma re-exports (types + enums only). The @prisma/client
// package has a `browser` exports condition that resolves to a runtime-free
// bundle suitable for Next.js client components.
//
// `db` deliberately is NOT re-exported here — it lives in `./server` (under
// the `@db/server` tsconfig alias) so the PrismaPg adapter (Node-only) never
// gets pulled into client bundles.
export * from '@prisma/client';
