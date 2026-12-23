import React from "react";

/** Four dots, one per buddy colour, next to the name. */
export function Wordmark({ className = "" }: { className?: string }) {
  return (
    <span
      className={`inline-flex items-center gap-2.5 text-[26px] font-black leading-none tracking-tight text-ink ${className}`}
    >
      <svg width="26" height="26" viewBox="0 0 26 26" aria-hidden="true">
        <circle cx="6.5" cy="6.5" r="5.5" fill="#2AD69B" />
        <circle cx="19.5" cy="6.5" r="5.5" fill="#FF7A6B" />
        <circle cx="6.5" cy="19.5" r="5.5" fill="#5AA2FF" />
        <circle cx="19.5" cy="19.5" r="5.5" fill="#FFC533" />
      </svg>
      dotbit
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
