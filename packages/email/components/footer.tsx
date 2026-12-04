import { Hr, Link, Section, Text } from '@react-email/components';

export function Footer() {
  return (
    <Section className="w-full">
      <Hr />

      <Text className="font-regular text-[14px]">
        Compliance proof for EU and UK teams -{' '}
        <Link href="https://matproof.com?utm_source=email&utm_medium=footer">Matproof</Link>.
      </Text>

      <Text className="text-xs text-[#B8B8B8]">
        Matproof by Vantar Group LLC | 30 N Gould St Ste N, Sheridan, WY 82801
      </Text>
    </Section>
  );
}
