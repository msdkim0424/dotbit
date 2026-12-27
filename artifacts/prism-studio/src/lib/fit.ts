import type { CSSProperties } from "react";

/** The longest word in a heading (--len), so a long name gets smaller letters instead of running off the side. */
export const fitTo = (text: string) => ({ "--len": Math.max(...text.split(" ").map((w) => w.length)) }) as CSSProperties;
