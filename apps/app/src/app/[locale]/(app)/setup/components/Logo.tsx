import Image from 'next/image';

interface LogoProps {
  width?: number;
  height?: number;
  className?: string;
}

export const Logo = ({ width = 22, height = 22, className }: LogoProps) => (
  <Image
    src="/logo.png"
    alt="Matproof"
    width={width}
    height={height}
    className={className}
    priority
  />
);
