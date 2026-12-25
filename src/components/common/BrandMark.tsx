export function BrandMark({
  size = 28,
  className = '',
}: {
  size?: number;
  className?: string;
}) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 64 64"
      fill="none"
      aria-hidden="true"
      className={className}
      style={{ flexShrink: 0 }}
    >
      <rect width="64" height="64" rx="16" fill="#0F5C45" />
      <g stroke="#FFFFFF" strokeWidth="7" strokeLinecap="round" strokeLinejoin="round">
        <path d="M21 14V50" />
        <path d="M21 50L43 14" />
        <path d="M43 14V50" />
      </g>
      <circle cx="46" cy="13" r="5.5" fill="#F28C28" />
    </svg>
  );
}
