import React from "react";
import { DotPicture } from "../session/DotPicture";
import type { ParentNote } from "../session/lines";
import "./points.css";

/** What a night's note says: what went well, what is tricky, what to try, and what Nora dreams about. */
export const Points = ({ note }: { note: ParentNote }) => (
  <dl className="points">
    {note.points.map((p) => (
      <div key={p.label} data-dream={!!p.dream || undefined}>
        <dt>{p.label}</dt>
        <dd>{p.text}</dd>
        {p.dream && <dd><DotPicture picture={p.dream.picture} label={p.dream.text} className="points-picture" /></dd>}
      </div>
    ))}
  </dl>
);
