import "dotenv/config";
import { defineConfig } from "prisma/config";

export default defineConfig({
  schema: "prisma/schema",
  datasource: {
    // Read at config-load time — used by the `prisma migrate` engine.
    // Runtime queries route through the PrismaPg adapter in src/client.ts.
    url: process.env.DATABASE_URL!,
    // Direct (non-pooled) URL for `prisma migrate dev` / `prisma db push`
    // operations that don't tolerate pgBouncer.
    directUrl: process.env.DIRECT_DATABASE_URL,
    // Shadow DB used only by `prisma migrate dev` to replay history before
    // applying new changes. Must point to a disposable DB — never prod.
    shadowDatabaseUrl: process.env.SHADOW_DATABASE_URL,
  },
  migrations: {
    path: "prisma/migrations",
    seed: "bun prisma/seed/seed.ts",
  },
});
