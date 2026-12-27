// Header, footer and links shared by the landing, parent and legal pages.
import React from "react";
import { Wordmark } from "../components/Wordmark";
import "./site.css";

const base = import.meta.env.BASE_URL;
/** A link inside the app that respects the deploy's base path. */
export const href = (path: "" | "play" | "parent" | "privacy" | "terms") => `${base}${path}`;

/** The name on the left, one thing on the right. */
export function SiteHeader({ children = <a href={href("parent")}>Parents</a> }: { children?: React.ReactNode }) {
  return (
    <header className="site-header">
      <a href={href("")} aria-label="FiveStudy Kids home">
        <Wordmark />
      </a>
      {children}
    </header>
  );
}

export const PlayLink = () => (
  <a href={href("play")} className="key key-act k-play">
    Play
  </a>
);

export function SiteFooter() {
  return (
    <footer className="site-footer">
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
