// Header, footer and links shared by the landing, parent and legal pages.
import React, { useState } from "react";
import { Wordmark } from "../components/Wordmark";
import { clock, reminderLink, USUAL } from "../lib/bedtime";
import { inAnotherApp, useWayOut, wayOut } from "../lib/outside";
import { useSend } from "../lib/send";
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
export function PlayLink({ of, children = "Play" }: { of?: HabitOf; children?: React.ReactNode }) {
  const link = useWayOut(href("play") + (of ? `#${of}` : ""));
  return <a {...link} className="key key-act k-play">{children}</a>;
}

/** For a grown-up whose child isn't there right now: the three evenings in their own calendar, each with the way back. */
export function Later({ of }: { of: HabitOf }) {
  const { copied, send } = useSend();
  const [tried, setTried] = useState(false);
  // While the page is built nobody knows yet what day it will be.
  const link = typeof document === "undefined" ? undefined : reminderLink(USUAL, { of });
  const app = inAnotherApp();
  const out = app && link ? wayOut(new URL(link, window.location.href).href) : link;
  // Some apps let nothing out. Then it is a link to send to themselves.
  if (app && (tried || !out)) {
    return <button type="button" className="f-quiet" onClick={() => void send("Ten minutes with Nora", `https://kids.fivestudy.com/play#${of}`)}>{copied ? "Copied" : "Send myself the link"}</button>;
  }
  return (
    <a className="f-quiet" href={out ?? undefined} target={!app && link?.startsWith("https:") ? "_blank" : undefined} rel="noreferrer" onClick={() => void setTimeout(() => setTried(true))}>
      Remind me at {clock(USUAL, "en-US")}
    </a>
  );
}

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
