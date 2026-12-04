'use client';

import { cn } from '@matproof/ui/cn';
import { type SVGMotionProps, motion } from 'framer-motion';
import type React from 'react';
import { useEffect, useRef, useState } from 'react';

export interface LogoSpinnerProps extends React.SVGProps<SVGSVGElement> {
  size?: number;
  className?: string;
  raceColor?: string;
  isDisabled?: boolean;
}

export const LogoSpinner = ({
  size = 40,
  className,
  raceColor = 'hsl(var(--chart-primary))',
  isDisabled = false,
  ...props
}: LogoSpinnerProps) => {
  const pathRef = useRef<SVGPathElement>(null);
  const [pathLength, setPathLength] = useState(0);

  useEffect(() => {
    if (pathRef.current) {
      const length = pathRef.current.getTotalLength();
      setPathLength(length);
    }
  }, []);

  const mainPath =
    'm25.69 35.28h39.92c17.46 16.66 31.47 41.79 58.2 41.79 21.37 0 33.46-15.15 59.71-41.79h40.29v44.59h-17.88c-25.14 0-35.14 13.88-48.87 29.06-9.74 10.86-21.13 15.54-35.35 15.54h-96.02v-89.19z';

  return (
    <div className="flex items-center justify-center">
      <motion.svg
        width={size}
        height={size}
        viewBox="0 0 250 250"
        fill="none"
        xmlns="http://www.w3.org/2000/svg"
        className={cn('', className)}
        {...(isDisabled ? { opacity: 0.5 } : { animate: { scale: [1, 1.1, 1] } })}
        transition={{
          duration: 2,
          repeat: Number.POSITIVE_INFINITY,
          ease: 'easeInOut',
        }}
        {...(props as SVGMotionProps<SVGSVGElement>)}
      >
        {/* Logo paths */}
        <path d={mainPath} fill="#215B34"/>
        <path d="m223.5 124.4h-43.18v89.19h43.18v-89.19z" fill="#5DB688"/>
        <path d="m25.91 170h43.18v43.56h-43.18v-43.56z" fill="#215B34"/>

        {!isDisabled && (
          // Racing line - traces the M shape
          <motion.path
            ref={pathRef as any}
            d={mainPath}
            fill="none"
            stroke={raceColor}
            strokeWidth={4}
            strokeLinecap="round"
            strokeLinejoin="round"
            initial={{ pathLength: 0, pathOffset: 0 }}
            animate={{
              pathLength: 0.15,
              pathOffset: [0, 1],
            }}
            transition={{
              pathLength: {
                duration: 0.01,
                delay: 0.5,
              },
              pathOffset: {
                duration: 2.5,
                repeat: Number.POSITIVE_INFINITY,
                ease: 'linear',
              },
            }}
          />
        )}
      </motion.svg>
    </div>
  );
};
