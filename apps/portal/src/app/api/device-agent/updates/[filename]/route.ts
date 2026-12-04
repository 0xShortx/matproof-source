import { type NextRequest, NextResponse } from 'next/server';

/**
 * electron-updater inside the device agent fetches
 *   ${publish.url}/latest-mac.yml
 *   ${publish.url}/Matproof-Device-Agent-${VERSION}-arm64.zip
 * etc.
 *
 * v0.0.1–v0.0.2 agents have publish.url baked in as
 * https://portal.matproof.com/api/device-agent/updates, so this route
 * 302s them to the canonical hosting location.
 *
 * v0.0.3 agents point publish.url at fleet.matproof.com, which is retired
 * (FleetDM shut down 2026-05-01), so they no longer auto-update and must be
 * reinstalled. v0.0.4+ point publish.url at agents.matproof.com, the
 * canonical host. This route only needs to exist for early pairings.
 */

const ALLOWED_FILENAME = /^[A-Za-z0-9._-]+$/;

const UPDATES_BASE_URL =
  process.env.DEVICE_AGENT_UPDATES_BASE_URL ||
  'https://agents.matproof.com/installers';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

async function handle(
  _req: NextRequest,
  ctx: { params: Promise<{ filename: string }> },
) {
  const { filename } = await ctx.params;
  if (!ALLOWED_FILENAME.test(filename) || filename.length > 200) {
    return new NextResponse('Invalid filename', { status: 400 });
  }
  return NextResponse.redirect(`${UPDATES_BASE_URL}/${filename}`, 302);
}

export const GET = handle;
export const HEAD = handle;
