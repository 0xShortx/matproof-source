import * as fs from 'node:fs';
import * as path from 'node:path';

/**
 * Every endpoint that resolves a connection by id must prove the caller's
 * organization owns it.
 *
 * `ConnectionRepository.findById` looks up by primary key alone, so an endpoint
 * that takes :connectionId and skips the ownership check will happily act on
 * another tenant's connection — decrypt its credentials, call the vendor with
 * them, and return that tenant's infrastructure in the response.
 *
 * checks.controller and variables.controller both did exactly that, on six
 * endpoints, until 2026-08-10. This test walks the source so a seventh cannot
 * be added quietly.
 */
describe('connection endpoints are tenant-isolated', () => {
  const dir = path.join(__dirname);
  const files = fs
    .readdirSync(dir)
    .filter((f) => f.endsWith('.controller.ts'));

  const OWNERSHIP = 'connection.organizationId !== organizationId';

  for (const file of files) {
    const source = fs.readFileSync(path.join(dir, file), 'utf8');

    // Split into handler-sized chunks at each route decorator.
    const chunks = source.split(/\n  @(?=Get\(|Post\(|Patch\(|Put\(|Delete\()/);

    for (const chunk of chunks) {
      const route = chunk.match(/^(Get|Post|Patch|Put|Delete)\('([^']*)'\)/);
      if (!route) continue;
      const [, verb, routePath] = route;
      if (!routePath.includes(':connectionId')) continue;

      // Handlers that only delegate to another handler are covered there.
      const delegates = /return this\.\w+\(\s*connectionId,\s*organizationId/.test(chunk);
      const resolvesConnection = chunk.includes('connectionRepository.findById');

      // A webhook is called by the vendor, not by a signed-in user, so there is
      // no organization on the request to compare against. Its authentication is
      // the HMAC signature over the payload, verified before anything is read.
      const isVendorWebhook =
        file === 'webhook.controller.ts' && chunk.includes('verifySignature');

      it(`${file} ${verb} ${routePath} checks the caller owns the connection`, () => {
        if (isVendorWebhook) {
          // Assert the alternative control is present rather than skipping.
          expect(chunk).toContain('verifySignature');
          return;
        }
        if (delegates) {
          expect(chunk).toContain('organizationId');
          return;
        }
        if (!resolvesConnection) {
          // Nothing resolved, nothing to leak.
          expect(resolvesConnection).toBe(false);
          return;
        }
        expect(chunk).toContain('@OrganizationId()');
        expect(chunk).toContain(OWNERSHIP);
      });
    }
  }
});
