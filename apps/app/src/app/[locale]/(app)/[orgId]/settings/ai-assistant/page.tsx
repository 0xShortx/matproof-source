import type { Metadata } from 'next';
import { ConnectAiAssistant } from './components/ConnectAiAssistant';

export const metadata: Metadata = {
  title: 'AI assistant',
};

/**
 * Connect an AI assistant to this workspace.
 *
 * The MCP server has been live since July and the product never mentioned it.
 * A customer had to read matproof.com to learn it existed, which is the wrong
 * place to find out what your own workspace can do.
 *
 * The endpoint comes from the same env var the in-app API client uses, so
 * staging shows staging rather than telling a tester to connect to production.
 */
export default async function AiAssistantSettingsPage({
  params,
}: {
  params: Promise<{ orgId: string }>;
}) {
  const { orgId } = await params;
  const apiUrl = process.env.NEXT_PUBLIC_API_URL || 'https://api.matproof.com';

  return <ConnectAiAssistant orgId={orgId} mcpUrl={`${apiUrl}/v1/mcp`} />;
}
