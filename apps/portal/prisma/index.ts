// Browser-safe Prisma re-exports — types + enums only. `db` lives in `./server`
// (alias `@db/server`) to keep the PrismaPg adapter out of client bundles.
export * from '@prisma/client';
