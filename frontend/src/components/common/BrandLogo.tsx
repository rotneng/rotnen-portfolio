interface BrandLogoProps {
  size?: number;
  className?: string;
}

export function BrandLogo({ size = 34, className = '' }: BrandLogoProps) {
  return (
    <svg
      xmlns="http://www.w3.org/2000/svg"
      viewBox="0 0 64 64"
      width={size}
      height={size}
      className={className}
      role="img"
      aria-label="MG logo"
      style={{ flexShrink: 0, display: 'block' }}
    >
      <rect
        x="2"
        y="2"
        width="60"
        height="60"
        rx="14"
        fill="var(--btn-primary-bg)"
        stroke="var(--border-subtle)"
        strokeWidth="2"
      />
      <path
        d="M10 45V19L18.5 32.5L27 19V45"
        fill="none"
        stroke="var(--btn-primary-text)"
        strokeWidth="4.4"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      <path
        d="M53 24.2C51.2 20.8 48.2 19 44.5 19C38.8 19 35.5 23.8 35.5 32C35.5 40.2 38.8 45 44.8 45C49.8 45 53.5 41.8 53.5 36.2V32.5H45"
        fill="none"
        stroke="var(--btn-primary-text)"
        strokeWidth="4.4"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  );
}
