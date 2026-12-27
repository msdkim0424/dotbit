// Header, footer and links shared by the landing and legal pages.
import React from "react";
import { Wordmark } from "../components/Wordmark";

const base = import.meta.env.BASE_URL;
/** A link inside the app that respects the deploy's base path. */
export const href = (path: "" | "play" | "parent" | "privacy" | "terms") => `${base}${path}`;

export function SiteHeader() {
  return (
    <header className="k-header">
      <a href={href("")} aria-label="FiveStudy Kids home">
        <Wordmark />
      </a>
      <a href={href("parent")}>Parents</a>
    </header>
  );
}

export const PlayLink = () => (
  <a href={href("play")} className="k-play">
    Play
  </a>
);

/** The next section's ground, rising into this one. `side` puts the top of the hill under the hero's buddy. */
export const Hill = ({ side = false }: { side?: boolean }) => (
  <svg className={`k-hill ${side ? "k-hill-side" : ""}`} viewBox="0 0 100 100" preserveAspectRatio="none" aria-hidden="true">
    <path d="M0 100Q50 -100 100 100Z" />
    {side && <path d="M0 100V84C24 104 44 0 74 0 87 0 95 16 100 34V100Z" />}
  </svg>
);

export function SiteFooter() {
  return (
    <footer className="k-footer">
      <a href="https://fivestudy.com">Part of FiveStudy</a>
      <nav aria-label="More">
        <a href={href("parent")}>Parents</a>
        <a href={href("privacy")}>Privacy</a>
        <a href={href("terms")}>Terms</a>
      </nav>
    </footer>
  );
}

/** Sets the tab title for pages that are not the session. */
export function useTitle(title: string) {
  React.useEffect(() => {
    document.title = title;
  }, [title]);
}
