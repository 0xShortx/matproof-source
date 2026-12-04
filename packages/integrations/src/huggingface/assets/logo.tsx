import React from 'react';

// HuggingFace face emoji-logo (🤗): rounded smile with two hands. Stylized.
export const Logo = (props: React.SVGProps<SVGSVGElement>) => {
  return (
    <svg
      xmlns="http://www.w3.org/2000/svg"
      viewBox="0 0 24 24"
      {...props}
    >
      <circle cx="12" cy="12" r="8.5" fill="#FFD15B" stroke="currentColor" strokeWidth="0.8" />
      <circle cx="9" cy="11" r="1.1" fill="currentColor" />
      <circle cx="15" cy="11" r="1.1" fill="currentColor" />
      <path
        d="M8.5 14.2c0.6 1.6 2 2.6 3.5 2.6s2.9-1 3.5-2.6"
        stroke="currentColor"
        strokeWidth="1.1"
        strokeLinecap="round"
        fill="none"
      />
      {/* hands */}
      <path
        d="M3.5 13c0.5-1.6 1.6-2.5 2.7-2.4 1.1 0.1 1.6 0.9 1.4 1.6-0.2 0.5-0.7 0.7-1 0.6"
        stroke="currentColor"
        strokeWidth="0.8"
        fill="#FFD15B"
        strokeLinecap="round"
      />
      <path
        d="M20.5 13c-0.5-1.6-1.6-2.5-2.7-2.4-1.1 0.1-1.6 0.9-1.4 1.6 0.2 0.5 0.7 0.7 1 0.6"
        stroke="currentColor"
        strokeWidth="0.8"
        fill="#FFD15B"
        strokeLinecap="round"
      />
    </svg>
  );
};
