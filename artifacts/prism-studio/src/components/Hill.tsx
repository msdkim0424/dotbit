import React from "react";

/** The next ground, rising into this one. `side` puts the top of the hill to the right, under a buddy there, on wide screens. */
export const Hill = ({ side = false }: { side?: boolean }) => (
  <svg className={`hill ${side ? "hill-side" : ""}`} viewBox="0 0 100 100" preserveAspectRatio="none" aria-hidden="true">
    <path d="M0 100Q50 -100 100 100Z" />
    {side && <path d="M0 100V84C24 104 44 0 74 0 87 0 95 16 100 34V100Z" />}
  </svg>
);
