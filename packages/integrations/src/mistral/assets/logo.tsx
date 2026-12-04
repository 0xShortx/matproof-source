import React from 'react';

/** Simplified block "M" in the spirit of Mistral's pixel wordmark. */
export const Logo = (props: React.SVGProps<SVGSVGElement>) => {
  return (
    <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="currentColor" {...props}>
      <rect x="2" y="4" width="4" height="16" />
      <rect x="18" y="4" width="4" height="16" />
      <rect x="6" y="4" width="4" height="4" />
      <rect x="14" y="4" width="4" height="4" />
      <rect x="10" y="8" width="4" height="4" />
      <rect x="6" y="12" width="4" height="4" />
      <rect x="14" y="12" width="4" height="4" />
    </svg>
  );
};
