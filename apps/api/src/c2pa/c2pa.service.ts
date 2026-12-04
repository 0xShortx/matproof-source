import { BadRequestException, Injectable, Logger } from '@nestjs/common';
import { detectC2pa, type C2paParseResult } from './c2pa-parser';

const MAX_UPLOAD_BYTES = 25 * 1024 * 1024; // 25 MB cap — well above typical images

@Injectable()
export class C2paService {
  private readonly logger = new Logger(C2paService.name);

  validate(file: Express.Multer.File | undefined): C2paValidateResponse {
    if (!file) {
      throw new BadRequestException('No file uploaded under field name "file".');
    }
    if (file.size === 0) {
      throw new BadRequestException('Uploaded file is empty.');
    }
    if (file.size > MAX_UPLOAD_BYTES) {
      throw new BadRequestException(
        `File exceeds ${MAX_UPLOAD_BYTES / (1024 * 1024)}MB limit.`,
      );
    }
    if (!Buffer.isBuffer(file.buffer)) {
      throw new BadRequestException('Uploaded file payload missing.');
    }

    const result = detectC2pa(file.buffer);

    this.logger.log(
      `C2PA validate: ${file.originalname} (${file.mimetype}, ${file.size}b) → contentIntegrity=${result.contentIntegrity}`,
    );

    return {
      file: {
        name: file.originalname,
        mimeType: file.mimetype,
        size: file.size,
      },
      ...result,
      disclaimer:
        'This validator detects the JUMBF C2PA marker and surfaces best-effort manifest metadata. It does NOT cryptographically verify signatures or the asset hash. Treat `signatureTrust: "absent"` as "unverified" — additional tooling required for Art. 50 evidence-grade assurance.',
    };
  }
}

export interface C2paValidateResponse extends C2paParseResult {
  file: { name: string; mimeType: string; size: number };
  disclaimer: string;
}
