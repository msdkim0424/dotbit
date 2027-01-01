// Header, footer and links shared by the landing, parent and legal pages.
import React from "react";
import { Wordmark } from "../components/Wordmark";
import type { HEADS } from "../pages";
import type { HabitOf } from "./friends";
import "./site.css";

const base = import.meta.env.BASE_URL;
/** A link inside the app that respects the deploy's base path. A page to read ends in a slash, as on the host. */
export const href = (path: "" | "play" | "parent" | keyof typeof HEADS) =>
  base + path + (path === "" || path === "play" || path === "parent" ? "" : "/");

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

/** With a friend's name, Nora looks for what that friend does (session/lookout.ts). */
export const PlayLink = ({ of, children = "Play" }: { of?: HabitOf; children?: React.ReactNode }) => (
  <a href={href("play") + (of ? `#${of}` : "")} className="key key-act k-play">
    {children}
  </a>
);

export function SiteFooter() {
  return (
    <footer className="site-footer">
      <a href="https://fivestudy.com">Part of FiveStudy</a>
      <nav aria-label="More">
        <a href={href("parent")}>Parents</a>
        <a href={href("make")}>Make Nora</a>
        <a href={href("chart")}>Chart</a>
        <a href={href("color")}>Color</a>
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
