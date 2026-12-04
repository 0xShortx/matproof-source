import React from 'react';

export const Logo = (props: React.SVGProps<SVGSVGElement>) => {
  // Anthropic wordmark "A" — geometric simplification of the asterisk-A glyph.
  return (
    <svg
      xmlns="http://www.w3.org/2000/svg"
      viewBox="0 0 24 24"
      fill="currentColor"
      {...props}
    >
      <path d="M9.5 4L3.5 20h2.7l1.4-3.8h6.9L15.9 20h2.7L12.6 4H9.5zm.5 5l2.4 6.5h-4.8L10 9zM18.7 4l-1.5 4.2L18.6 12l1.5-4.2L18.7 4z" />
    </svg>
  );
};
