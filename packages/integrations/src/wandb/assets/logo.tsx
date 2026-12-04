import React from 'react';

// W&B's signature 4-dot connected mark — geometric simplification of their logo.
export const Logo = (props: React.SVGProps<SVGSVGElement>) => {
  return (
    <svg
      xmlns="http://www.w3.org/2000/svg"
      viewBox="0 0 24 24"
      fill="currentColor"
      {...props}
    >
      {/* outer circle */}
      <circle cx="12" cy="12" r="10" fill="#FFCC33" />
      {/* upper triangle of dots */}
      <circle cx="8.5" cy="9" r="1.4" fill="#1A1A1A" />
      <circle cx="15.5" cy="9" r="1.4" fill="#1A1A1A" />
      <circle cx="12" cy="6" r="1.4" fill="#1A1A1A" />
      {/* lower bar of dots */}
      <circle cx="8.5" cy="15.5" r="1.4" fill="#1A1A1A" />
      <circle cx="12" cy="17" r="1.4" fill="#1A1A1A" />
      <circle cx="15.5" cy="15.5" r="1.4" fill="#1A1A1A" />
      <circle cx="12" cy="12.2" r="1.4" fill="#1A1A1A" />
    </svg>
  );
};
