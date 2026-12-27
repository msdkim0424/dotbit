// Tens as bars of ten beads, and loose ones. A one is exactly as big as a bead in a bar, so ten of them make a ten.
import React from "react";

type Kind = "ten" | "one";
/** new: just made or just touched. gone: taken away, so only the wire or the peg is left. */
export type BlockLook = "new" | "gone" | undefined;

const columns = (ones: number) => Math.ceil(ones / 5);
/** How many ems some bars and loose ones take up side by side. */
export const blocksWidth = (tens: number, ones: number) => (tens + columns(ones)) * 1.16 + (tens && ones ? 0.8 : 0);

/**
 * The space for blocks. As in Board, 1em is one bead, as big as it can be with `across` ems fitting. A block to touch
 * (`touch`: how many there are) is never smaller than a finger, so on a phone the bars can take two or three rows.
 */
export function BlockBoard({ across, touch, children }: { across: number; touch?: { tens: number; ones: number }; children: React.ReactNode }) {
  const perRow = touch && touch.ones > 10 ? 3 : 5;
  const rows = touch ? Math.max(1, Math.ceil(touch.tens / perRow)) : 1;
  const size = { "--across": across, "--per-row": perRow, "--th": rows * 11 + 0.6, "--least": "14px" };
  return (
    <div className="board" data-touch={touch ? "" : undefined} style={size as React.CSSProperties}>
      <div className="blocks-fit">{children}</div>
    </div>
  );
}

export function Blocks({ tens, ones, onesFirst, look, mark, onTen, onOne, label }: {
  tens: number;
  ones: number;
  onesFirst?: boolean;
  look?: (kind: Kind, i: number) => BlockLook;
  /** A number to put on a bar or a bead. */
  mark?: (kind: Kind, i: number) => number | null;
  onTen?: (i: number) => void;
  onOne?: (i: number) => void;
  label: string;
}) {
  const block = (kind: Kind, i: number, onTap?: (i: number) => void) => {
    const state = look?.(kind, i);
    const n = mark?.(kind, i);
    const inside = (
      <>
        <i className={kind === "one" ? "bead" : undefined} />
        {n != null && <b>{n}</b>}
      </>
    );
    const props = { className: kind === "ten" ? "bar" : "one", "data-look": state };
    if (!onTap) return <span key={`${kind}${i}`} {...props}>{inside}</span>;
    return (
      <button key={`${kind}${i}`} type="button" {...props} {...{ [`data-${kind}`]: i }} onClick={() => onTap(i)}
        aria-label={`A ${kind}${state === "gone" ? ", taken away" : ""}`}>
        {inside}
      </button>
    );
  };
  const bars = tens > 0 && <div key="tens" className="bars">{Array.from({ length: tens }, (_, i) => block("ten", i, onTen))}</div>;
  const loose = ones > 0 && <div key="ones" className="ones">{Array.from({ length: ones }, (_, i) => block("one", i, onOne))}</div>;
  return <div role="group" aria-label={label} className="blocks">{onesFirst ? [loose, bars] : [bars, loose]}</div>;
}
