import React from "react";
import type { ParentNote } from "../session/lines";
import "./points.css";

/** What a night's note says: what went well, what is tricky, what to try. */
export const Points = ({ note }: { note: ParentNote }) => (
  <dl className="points">
    {note.points.map((p) => (
      <div key={p.label}>
        <dt>{p.label}</dt>
        <dd>{p.text}</dd>
      </div>
    ))}
  </dl>
);
