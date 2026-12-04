import * as React from 'react';

/**
 * Matproof-branded compliance framework badge component.
 * Renders a shield shape with the Matproof logo mark and framework name.
 */
function MatproofBadge({
  label,
  sublabel,
  accentColor = '#215B34',
  ...props
}: {
  label: string;
  sublabel?: string;
  accentColor?: string;
} & React.SVGProps<SVGSVGElement>) {
  return (
    <svg
      width="87"
      height="96"
      viewBox="0 0 87 96"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      {...props}
    >
      {/* Shield outline */}
      <path
        d="M76.87 1.28H9.71c-1.89 0-3.42 1.53-3.42 3.42v68.72c0 1.28.71 2.45 1.84 3.04l34 17.67a4.28 4.28 0 003.19-.02l33.17-17.65a3.42 3.42 0 001.81-3.02V4.71c0-1.89-1.53-3.42-3.42-3.42z"
        fill="white"
        stroke="#1A502C"
        strokeWidth="2"
      />
      {/* Top banner */}
      <rect x="0" y="0" width="87" height="22" rx="0" fill={accentColor} />
      <path
        d="M76.87 1.28H9.71c-1.89 0-3.42 1.53-3.42 3.42V22h74.43V4.71c0-1.89-1.53-3.42-3.42-3.42z"
        fill={accentColor}
      />
      {/* Matproof logo mark (simplified) */}
      <g transform="translate(30, 3) scale(0.065)">
        <path
          d="m25.69 35.28h39.92c17.46 16.66 31.47 41.79 58.2 41.79 21.37 0 33.46-15.15 59.71-41.79h40.29v44.59h-17.88c-25.14 0-35.14 13.88-48.87 29.06-9.74 10.86-21.13 15.54-35.35 15.54h-96.02v-89.19z"
          fill="white"
        />
        <path d="m223.5 124.4h-43.18v89.19h43.18v-89.19z" fill="#5DB688" />
        <path d="m25.91 170h43.18v43.56h-43.18v-43.56z" fill="white" />
      </g>
      {/* Framework name */}
      <text
        x="43.5"
        y={sublabel ? "52" : "56"}
        textAnchor="middle"
        fontFamily="system-ui, -apple-system, sans-serif"
        fontWeight="700"
        fontSize={label.length > 8 ? "11" : "14"}
        fill="#1A502C"
      >
        {label}
      </text>
      {sublabel && (
        <text
          x="43.5"
          y="66"
          textAnchor="middle"
          fontFamily="system-ui, -apple-system, sans-serif"
          fontWeight="600"
          fontSize="9"
          fill="#1A502C"
        >
          {sublabel}
        </text>
      )}
      {/* Bottom accent bar */}
      <text
        x="43.5"
        y="82"
        textAnchor="middle"
        fontFamily="system-ui, -apple-system, sans-serif"
        fontWeight="500"
        fontSize="7"
        fill="#6B7280"
        letterSpacing="1.5"
      >
        CERTIFIED
      </text>
      {/* Bottom shield accent */}
      <path
        d="M42.83 74.43a4.3 4.3 0 001.07 0l31.41-4.2a1.28 1.28 0 01.84 2.27L44.29 89.52a2.14 2.14 0 01-1.85 0L10.63 72.9a1.28 1.28 0 01.85-2.27l31.35 3.8z"
        fill={accentColor}
      />
    </svg>
  );
}

export const ISO27001 = (props: React.SVGProps<SVGSVGElement>) => (
  <MatproofBadge label="ISO" sublabel="27001" {...props} />
);

export const ISO42001 = (props: React.SVGProps<SVGSVGElement>) => (
  <MatproofBadge label="ISO" sublabel="42001" {...props} />
);

export const ISO9001 = (props: React.SVGProps<SVGSVGElement>) => (
  <MatproofBadge label="ISO" sublabel="9001" {...props} />
);

export const GDPR = (props: React.SVGProps<SVGSVGElement>) => (
  <MatproofBadge label="GDPR" sublabel="COMPLIANT" {...props} />
);

export const HIPAA = (props: React.SVGProps<SVGSVGElement>) => (
  <MatproofBadge label="HIPAA" sublabel="COMPLIANT" {...props} />
);

export const SOC2Type1 = (props: React.SVGProps<SVGSVGElement>) => (
  <MatproofBadge label="SOC 2" sublabel="TYPE I" {...props} />
);

export const SOC2Type2 = (props: React.SVGProps<SVGSVGElement>) => (
  <MatproofBadge label="SOC 2" sublabel="TYPE II" {...props} />
);

export const PCIDSS = (props: React.SVGProps<SVGSVGElement>) => (
  <MatproofBadge label="PCI DSS" {...props} />
);

export const NEN7510 = (props: React.SVGProps<SVGSVGElement>) => (
  <MatproofBadge label="NEN" sublabel="7510" {...props} />
);

export const DORA = (props: React.SVGProps<SVGSVGElement>) => (
  <MatproofBadge label="DORA" sublabel="EU 2022/2554" {...props} />
);

export const NIS2 = (props: React.SVGProps<SVGSVGElement>) => (
  <MatproofBadge label="NIS2" sublabel="EU 2022/2555" {...props} />
);

export const NISTCSF = (props: React.SVGProps<SVGSVGElement>) => (
  <MatproofBadge label="NIST" sublabel="CSF v2.0" {...props} />
);

export const EUAIAct = (props: React.SVGProps<SVGSVGElement>) => (
  <MatproofBadge label="EU AI" sublabel="ACT" {...props} />
);

export const CRA = (props: React.SVGProps<SVGSVGElement>) => (
  <MatproofBadge label="CRA" sublabel="EU 2024/2847" {...props} />
);

export const BaFinMaRisk = (props: React.SVGProps<SVGSVGElement>) => (
  <MatproofBadge label="BaFin" sublabel="MaRisk" {...props} />
);

export const CSRD = (props: React.SVGProps<SVGSVGElement>) => (
  <MatproofBadge label="CSRD" sublabel="ESRS" {...props} />
);
