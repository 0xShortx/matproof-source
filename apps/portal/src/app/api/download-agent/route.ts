import { logger } from '@/utils/logger';
import { client as kv } from '@matproof/kv';
import { type NextRequest, NextResponse } from 'next/server';

import { AGENT_DOWNLOAD_URLS } from './constants';
import type { SupportedOS } from './types';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

interface DownloadTokenInfo {
  orgId: string;
  employeeId: string;
  userId: string;
  os: SupportedOS;
  createdAt: number;
}

const getDownloadToken = async (
  token: string,
): Promise<DownloadTokenInfo | null> => {
  const info = await kv.get<DownloadTokenInfo>(`download:${token}`);
  return info ?? null;
};

const handleDownload = async (req: NextRequest, isHead: boolean) => {
  const token = req.nextUrl.searchParams.get('token');

  if (!token) {
    return new NextResponse('Missing download token', { status: 400 });
  }

  let downloadInfo: DownloadTokenInfo | null = null;
  try {
    downloadInfo = await getDownloadToken(token);
  } catch (error) {
    logger('Error validating download token', { error, token });
    return new NextResponse('Invalid or expired download token', { status: 403 });
  }

  if (!downloadInfo) {
    return new NextResponse('Invalid or expired download token', { status: 403 });
  }

  const targetUrl = AGENT_DOWNLOAD_URLS[downloadInfo.os];
  if (!targetUrl) {
    logger('Unsupported OS for agent download', { os: downloadInfo.os });
    return new NextResponse('Unsupported operating system', { status: 400 });
  }

  // v0.0.1 ships Mac only. The Windows installer URL is reserved but the
  // binary isn't published yet, so block the redirect to avoid a stray 404.
  if (downloadInfo.os === 'windows') {
    return new NextResponse(
      'The Windows agent is not yet available. Please contact support@matproof.com if you need it before macOS support is generally available.',
      { status: 503 },
    );
  }

  // Single-use token: invalidate as soon as we issue the redirect.
  await kv.del(`download:${token}`);

  if (isHead) {
    return new NextResponse(null, {
      status: 302,
      headers: { Location: targetUrl },
    });
  }

  return NextResponse.redirect(targetUrl, 302);
};

export async function GET(req: NextRequest) {
  return handleDownload(req, false);
}

export async function HEAD(req: NextRequest) {
  return handleDownload(req, true);
}
