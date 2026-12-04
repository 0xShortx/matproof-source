import * as React from 'react';
import {
  Body,
  Button,
  Container,
  Font,
  Heading,
  Html,
  Preview,
  Section,
  Tailwind,
  Text,
} from '@react-email/components';
import { Footer } from '../components/footer';
import { Logo } from '../components/logo';

interface Props {
  filename: string;
  downloadUrl: string;
  bundleDigest: string;
  bytes: number;
}

function formatBytes(bytes: number): string {
  if (bytes >= 1024 * 1024 * 1024) {
    return `${(bytes / 1024 / 1024 / 1024).toFixed(1)} GB`;
  }
  return `${Math.max(1, Math.round(bytes / 1024 / 1024))} MB`;
}

/**
 * Sent when an evidence export was too large to download directly.
 *
 * No unsubscribe link: the recipient asked for this file a few minutes ago,
 * so it is a transactional reply to their own action, not a notification they
 * could reasonably want to switch off.
 */
export const EvidenceBundleReadyEmail = ({
  filename,
  downloadUrl,
  bundleDigest,
  bytes,
}: Props) => (
  <Html>
    <Tailwind>
      <head>
        <Font
          fontFamily="Geist"
          fallbackFontFamily="Helvetica"
          fontWeight={400}
          fontStyle="normal"
        />
      </head>
      <Preview>{`Your evidence bundle is ready to download (${formatBytes(bytes)})`}</Preview>

      <Body className="mx-auto my-auto bg-[#fff] font-sans">
        <Container
          className="mx-auto my-[40px] max-w-[600px] border-transparent p-[20px] md:border-[#E8E7E1]"
          style={{ borderStyle: 'solid', borderWidth: 1 }}
        >
          <Logo />
          <Heading className="mx-0 my-[30px] p-0 text-center text-[24px] font-normal text-[#121212]">
            Your evidence bundle is ready
          </Heading>

          <Text className="text-[14px] leading-[24px] text-[#121212]">
            The export was too large to download in the browser, so we built it
            in the background. It is {formatBytes(bytes)}.
          </Text>

          <Section className="mt-[32px] mb-[32px] text-center">
            <Button
              className="rounded-[3px] bg-[#121212] px-[20px] py-[12px] text-center text-[14px] font-semibold text-white no-underline"
              href={downloadUrl}
            >
              Download {filename}
            </Button>
          </Section>

          <Text className="text-[14px] leading-[24px] text-[#121212]">
            This link expires in 7 days. Run the export again for a new one.
          </Text>

          <Section className="mt-[24px] mb-[12px] rounded-[3px] bg-[#F6F6F4] p-[16px]">
            <Text className="m-0 text-[12px] leading-[20px] text-[#666666]">
              To check the bundle has not been altered, unpack it and run{' '}
              <strong>sh verify.sh</strong>. It needs no network and no
              Matproof software. Its identity is:
            </Text>
            <Text className="mt-[8px] mb-0 break-all font-mono text-[11px] leading-[18px] text-[#121212]">
              {bundleDigest}
            </Text>
          </Section>

          <br />
          <Footer />
        </Container>
      </Body>
    </Tailwind>
  </Html>
);

export default EvidenceBundleReadyEmail;
