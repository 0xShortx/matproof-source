import { Module } from '@nestjs/common';
import { AuthModule } from '../auth/auth.module';
import { CommentsModule } from '../comments/comments.module';
import { EvidenceLinksModule } from '../evidence-links/evidence-links.module';
import { TasksModule } from '../tasks/tasks.module';
import { McpController } from './mcp.controller';
import { McpService } from './mcp.service';
import { WellKnownController } from './well-known.controller';

/**
 * Hosted MCP module — exposes a single stateless Streamable-HTTP endpoint at
 * POST /v1/mcp with 8 read-only tools plus 3 write tools (v2).
 *
 * Imports AuthModule for HybridAuthGuard (+ the ApiKeyService it depends on).
 * Read tools query Prisma (`db`) directly; write tools reuse Tasks/Comments/
 * EvidenceLinks services (imported here) so they share the REST guards + audit.
 */
@Module({
  imports: [AuthModule, TasksModule, CommentsModule, EvidenceLinksModule],
  controllers: [McpController, WellKnownController],
  providers: [McpService],
})
export class McpModule {}
