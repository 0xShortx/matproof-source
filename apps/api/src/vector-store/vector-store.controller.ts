import {
  Body,
  Controller,
  HttpCode,
  HttpStatus,
  Post,
  UseGuards,
} from '@nestjs/common';
import {
  ApiBody,
  ApiHeader,
  ApiOperation,
  ApiResponse,
  ApiSecurity,
  ApiTags,
} from '@nestjs/swagger';
import { AuthContext, OrganizationId } from '../auth/auth-context.decorator';
import { HybridAuthGuard } from '../auth/hybrid-auth.guard';
import type { AuthContext as AuthContextType } from '../auth/types';
import { VectorStoreService } from './vector-store.service';
import { VectorStoreQueryDto } from './dto/query.dto';

@ApiTags('Vector Store')
@Controller({ path: 'vector-store', version: '1' })
@UseGuards(HybridAuthGuard)
@ApiSecurity('apikey')
@ApiHeader({
  name: 'X-Organization-Id',
  description: 'Organization ID',
  required: false,
})
export class VectorStoreController {
  constructor(private readonly vectorStoreService: VectorStoreService) {}

  @Post('query')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({
    summary: 'Query knowledge base with RAG',
    description:
      'Accepts a question, retrieves relevant content from the knowledge base, sends to LLM with context, and returns an answer with source citations.',
  })
  @ApiBody({ type: VectorStoreQueryDto })
  @ApiResponse({
    status: 200,
    description: 'Answer generated successfully',
  })
  async query(
    @Body() body: VectorStoreQueryDto,
    @OrganizationId() organizationId: string,
  ) {
    const result = await this.vectorStoreService.queryWithRAG(
      body.question,
      organizationId,
    );

    return result;
  }
}
