// Server-only Prisma client. Imports the PrismaPg adapter (Node-only) so
// any code path that reaches this module pulls in pg + adapter-pg. To keep
// these out of client bundles, this file lives behind the `@db/server`
// alias — server code imports `db` from here, while `@db` (index.ts) only
// re-exports browser-safe types/enums from `@prisma/client`.
export { db } from './client';
