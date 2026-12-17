type LogoProps = {
  size?: number;
};

/** A tiny clapperboard mark: ink square, white clap line, orange REC dot. */
export function Logo({ size = 22 }: LogoProps) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 32 32"
      fill="none"
      aria-hidden="true"
      className="logo-mark"
    >
      <rect width="32" height="32" rx="9" fill="currentColor" />
      <path
        d="M7 13.2h18"
        stroke="#fff"
        strokeWidth="2"
        strokeLinecap="round"
      />
      <path
        d="M10 9.2l3.4 4M15.4 9.2l3.4 4M20.8 9.2l3.4 4"
        stroke="#fff"
        strokeWidth="2"
        strokeLinecap="round"
      />
      <circle cx="23.2" cy="21" r="2.4" fill="var(--accent, #e4572b)" />
      <path
        d="M8 19.2h8.5"
        stroke="#fff"
        strokeWidth="2"
        strokeLinecap="round"
      />
    </svg>
  );
}
