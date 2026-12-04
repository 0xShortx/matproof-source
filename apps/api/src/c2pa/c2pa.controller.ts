import {
  Controller,
  Post,
  UploadedFile,
  UseGuards,
  UseInterceptors,
} from '@nestjs/common';
import { FileInterceptor } from '@nestjs/platform-express';
import {
  ApiBody,
  ApiConsumes,
  ApiHeader,
  ApiOperation,
  ApiResponse,
  ApiSecurity,
  ApiTags,
} from '@nestjs/swagger';
import { HybridAuthGuard } from '../auth/hybrid-auth.guard';
import { PermissionGuard } from '../auth/permission.guard';
import { RequirePermission } from '../auth/require-permission.decorator';
import { C2paService } from './c2pa.service';

@ApiTags('C2PA — EU AI Act Art. 50 content provenance')
@Controller({ path: 'c2pa', version: '1' })
@UseGuards(HybridAuthGuard, PermissionGuard)
@ApiSecurity('apikey')
@ApiHeader({
  name: 'X-Organization-Id',
  description: 'Organization ID (required for session auth, optional for API key auth)',
  required: false,
})
export class C2paController {
  constructor(private readonly c2paService: C2paService) {}

  @Post('validate')
  @RequirePermission('finding', 'read')
  @UseInterceptors(FileInterceptor('file'))
  @ApiConsumes('multipart/form-data')
  @ApiBody({
    schema: {
      type: 'object',
      properties: {
        file: {
          type: 'string',
          format: 'binary',
          description:
            'Media file to validate (JPEG, PNG, MP4, WEBP, etc.). 25 MB max.',
        },
      },
      required: ['file'],
    },
  })
  @ApiOperation({
    summary: 'Validate C2PA content provenance on an uploaded media file',
    description:
      'Detects the JUMBF C2PA marker and surfaces best-effort manifest metadata (claim generator, signature/timestamp box presence, manifest version). Cryptographic signature verification is NOT performed in this implementation — `signatureTrust` is always `"absent"`. For Art. 50 evidence-grade assurance, this is a triage tool; pair with Adobe\'s verify.contentauthenticity.org or a hardened c2pa-rs sidecar for the full trust chain.',
  })
  @ApiResponse({ status: 200, description: 'C2PA validation result' })
  @ApiResponse({ status: 400, description: 'No file / empty / too large' })
  validate(@UploadedFile() file: Express.Multer.File | undefined) {
    return this.c2paService.validate(file);
  }
}
