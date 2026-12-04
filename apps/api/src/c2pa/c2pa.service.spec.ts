import { BadRequestException } from '@nestjs/common';
import { C2paService } from './c2pa.service';

function makeFile(overrides: Partial<Express.Multer.File> = {}): Express.Multer.File {
  return {
    fieldname: 'file',
    originalname: 'test.png',
    encoding: '7bit',
    mimetype: 'image/png',
    buffer: Buffer.alloc(100),
    size: 100,
    stream: undefined as any,
    destination: '',
    filename: '',
    path: '',
    ...overrides,
  } as Express.Multer.File;
}

describe('C2paService', () => {
  let service: C2paService;

  beforeEach(() => {
    service = new C2paService();
  });

  it('throws 400 when no file is uploaded', () => {
    expect(() => service.validate(undefined)).toThrow(BadRequestException);
  });

  it('throws 400 when the file is empty', () => {
    expect(() =>
      service.validate(makeFile({ size: 0, buffer: Buffer.alloc(0) })),
    ).toThrow(BadRequestException);
  });

  it('throws 400 when the file exceeds the 25 MB cap', () => {
    const tooBig = makeFile({
      size: 26 * 1024 * 1024,
      buffer: Buffer.alloc(26 * 1024 * 1024),
    });
    expect(() => service.validate(tooBig)).toThrow(BadRequestException);
  });

  it('returns absent for a plain image with no JUMBF marker', () => {
    const result = service.validate(
      makeFile({
        size: 50,
        buffer: Buffer.from(
          'plain content without any c2pa marker at all in here',
        ),
      }),
    );
    expect(result.contentIntegrity).toBe('absent');
    expect(result.signatureTrust).toBe('absent');
    expect(result.file.name).toBe('test.png');
    expect(result.disclaimer).toMatch(/does NOT cryptographically verify/);
  });
});
