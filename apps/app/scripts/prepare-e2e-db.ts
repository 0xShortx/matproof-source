/**
 * Prepare an empty database for the end-to-end suite.
 *
 * Two things make this less obvious than `prisma migrate deploy`:
 *
 *  - The migration history cannot be replayed on an empty database.
 *    20260904120000_fix_iso27001_requirement_titles inserts requirement
 *    rows referencing a framework that the *seed* creates, so it dies on
 *    a foreign key at migration 72 of 72.
 *  - `prisma db push` alone does not work either: the schema defaults
 *    several ids to generate_prefixed_cuid(), a function defined only
 *    inside the baseline migration.
 *
 * So: create the function, then push the schema. This script does the
 * first half. It uses `pg` rather than psql because psql is not present
 * in the CI runner image, and a workflow should not depend on tools it
 * does not install.
 */
import { Client } from 'pg';

const DDL = `
CREATE EXTENSION IF NOT EXISTS pgcrypto;

CREATE OR REPLACE FUNCTION generate_prefixed_cuid(prefix text)
RETURNS text AS $$
DECLARE
    timestamp_hex text;
    random_hex text;
BEGIN
    timestamp_hex = LOWER(TO_HEX(EXTRACT(EPOCH FROM NOW())::BIGINT));
    random_hex = encode(gen_random_bytes(8), 'hex');
    RETURN prefix || '_' || timestamp_hex || random_hex;
END;
$$ LANGUAGE plpgsql;
`;

async function main() {
  const url = process.env.DATABASE_URL;
  if (!url) throw new Error('DATABASE_URL is not set.');

  // The suite creates and deletes rows. Anything but a local database is
  // somebody else's data.
  const host = url
    .replace(/^[a-z+]+:\/\//, '')
    .replace(/^[^@]*@/, '')
    .split(/[:/?]/)[0];
  if (host !== 'localhost' && host !== '127.0.0.1') {
    throw new Error(`Refusing to prepare "${host}". Use a local database.`);
  }

  const client = new Client({ connectionString: url });
  await client.connect();
  try {
    await client.query(DDL);
    console.log(`Prepared ${host}: pgcrypto + generate_prefixed_cuid()`);
  } finally {
    await client.end();
  }
}

main().catch((error) => {
  console.error(error);
  process.exit(1);
});
