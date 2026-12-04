import {
  Controller,
  Delete,
  Get,
  HttpCode,
  Post,
  Req,
  Res,
  UseGuards,
} from '@nestjs/common';
import { ApiExcludeController } from '@nestjs/swagger';
import type { Response } from 'express';
import { StreamableHTTPServerTransport } from '@modelcontextprotocol/sdk/server/streamableHttp.js';
import { HybridAuthGuard } from '../auth/hybrid-auth.guard';
import type { AuthenticatedRequest } from '../auth/types';
import { McpService } from './mcp.service';

/**
 * Hosted MCP endpoint — POST /v1/mcp.
 *
 * A stateless Streamable-HTTP MCP server. Each POST builds a fresh McpServer +
 * transport scoped to the caller's organization (resolved by HybridAuthGuard
 * from the X-API-Key), so tenancy can never leak between requests.
 *
 * Excluded from Swagger so the route never round-trips into its own tool set.
 * v1 is API-key auth only; OAuth / multi-org picker is v2 (see
 * plan-upstream-mcp-2026-07-15.md).
 */
@ApiExcludeController()
@Controller({ path: 'mcp', version: '1' })
@UseGuards(HybridAuthGuard)
export class McpController {
  constructor(private readonly mcpService: McpService) {}

  @Post()
  async handle(
    @Req() req: AuthenticatedRequest,
    @Res() res: Response,
  ): Promise<void> {
    const organizationId = req.organizationId;
    if (!organizationId) {
      // Guard normally guarantees this; belt-and-suspenders so a tool can
      // never run without an org binding.
      res
        .status(401)
        .json(
          rpcError(req.body, -32000, 'No organization context for MCP request'),
        );
      return;
    }

    const server = this.mcpService.buildServer({
      organizationId,
      scopes: req.apiKeyScopes ?? [],
      // Present under per-user OAuth (v2 Slice 2) — lets write tools attribute
      // to the real user instead of the org-owner fallback. Undefined for
      // API-key auth.
      userId: req.userId,
      memberId: req.memberId,
    });

    // Stateless: sessionIdGenerator undefined → every request is
    // self-contained. enableJsonResponse → single JSON body (not an SSE
    // stream), which keeps simple clients and curl happy.
    const transport = new StreamableHTTPServerTransport({
      sessionIdGenerator: undefined,
      enableJsonResponse: true,
    });

    res.on('close', () => {
      void transport.close();
      void server.close();
    });

    try {
      await server.connect(transport);
      // The Express body was already parsed by the global express.json()
      // middleware, so hand the parsed body to the transport as the third
      // arg — otherwise it would try (and fail) to re-read the consumed
      // stream. This is the #1 integration risk called out in the plan.
      // Express Request extends Node's IncomingMessage structurally but isn't
      // nominally assignable, hence the cast to the SDK's expected param type.
      await transport.handleRequest(
        req as unknown as Parameters<typeof transport.handleRequest>[0],
        res,
        req.body,
      );
    } catch (err) {
      if (!res.headersSent) {
        res
          .status(500)
          .json(rpcError(req.body, -32603, 'Internal MCP server error'));
      }
      void transport.close();
      void server.close();
      throw err;
    }
  }

  // Stateless server: there is no session to stream from or terminate, so GET
  // (server-initiated SSE) and DELETE (session teardown) are not supported.
  @Get()
  @HttpCode(405)
  getNotAllowed() {
    return rpcError(null, -32000, 'Method not allowed. Use POST /v1/mcp.');
  }

  @Delete()
  @HttpCode(405)
  deleteNotAllowed() {
    return rpcError(null, -32000, 'Method not allowed. Use POST /v1/mcp.');
  }
}

/** Build a JSON-RPC 2.0 error envelope, echoing the request id when present. */
function rpcError(body: unknown, code: number, message: string) {
  const id =
    body && typeof body === 'object' && 'id' in body
      ? (body as { id: string | number | null }).id
      : null;
  return { jsonrpc: '2.0', id: id ?? null, error: { code, message } };
}
