import React from "react";

/**
 * FiveStudy's "5" on a bright teal-to-blue tile with a sun dot: the same drawing as the app icon
 * (src/landing/tools/make-icons.mjs prints these paths with --print-svg).
 */
export function BrandMark({ size = "1.4em", className = "" }: { size?: number | string; className?: string }) {
  const id = React.useId();
  return (
    <svg width={size} height={size} viewBox="0 0 100 100" aria-hidden="true" className={`shrink-0 ${className}`}>
      <defs>
        <linearGradient id={id} x1="1" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#1fc8be" />
          <stop offset="1" stopColor="#1257d6" />
        </linearGradient>
      </defs>
      <rect width="100" height="100" rx="24" fill={`url(#${id})`} />
      <path
        d="M20.1 16L55.4 16L63.4 29.4L32.8 29.4L32.8 43.6L63.7 43.6L51.2 56.3L20.1 56.3ZM20.1 59.9L32.8 66.8L32.8 70.3L44.4 70.3L66.6 47.1L73.9 59.3L49.9 84L20.1 84Z"
        fill="#fff"
      />
      <circle cx="82" cy="22" r="8.5" fill="#ffc533" />
    </svg>
  );
}

/** "FiveStudy Kids": the mark, the parent brand's name, and "Kids" on a solid blue key. */
export function Wordmark({ className = "" }: { className?: string }) {
  return (
    <span
      className={`inline-flex items-center gap-[0.3em] text-[21px] sm:text-[24px] font-black leading-none tracking-tight text-ink whitespace-nowrap ${className}`}
    >
      <BrandMark className="mr-[0.1em]" />
      <span>FiveStudy</span>
      <span className="rounded-[0.6em] bg-brand px-[0.4em] pt-[0.22em] pb-[0.26em] text-[0.78em] text-white shadow-[0_3px_0_var(--color-brand-edge)]">
        Kids
      </span>
    </span>
  );
}

export function HopDots({ className = "" }: { className?: string }) {
  return (
    <span className={`hop-dots ${className}`} aria-hidden="true">
      <i />
      <i />
      <i />
    </span>
  );
}
