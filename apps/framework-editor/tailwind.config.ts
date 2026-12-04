import baseConfig from '@matproof/ui/tailwind.config';

/** @type {import('tailwindcss').Config} */
export default {
  darkMode: 'class',
  content: [
    './app/**/*.{ts,tsx}',
    '../../node_modules/@matproof/ui/dist/components/**/*.{ts,tsx,js}',
  ],
  presets: [baseConfig],
};
