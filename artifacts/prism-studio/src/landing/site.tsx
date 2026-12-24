// Header, footer and links shared by the landing and legal pages.
import React from "react";
import { Wordmark } from "../components/Wordmark";

const base = import.meta.env.BASE_URL;
/** A link inside the app that respects the deploy's base path. */
export const href = (path: "" | "play" | "parent" | "privacy" | "terms") => `${base}${path}`;

export function SiteHeader() {
  return (
    <header className="max-w-[1120px] mx-auto px-5 sm:px-8 pt-5 sm:pt-7 flex items-center justify-between gap-4">
      <a href={href("")} aria-label="DOTBIT home" className="rounded-xl inline-flex items-center min-h-12">
        <Wordmark />
      </a>
      <a href={href("parent")} className="key key-white h-12 px-5 text-[16px] rounded-2xl">
        Parents sign in
      </a>
    </header>
  );
}

export function SiteFooter() {
  return (
    <footer className="max-w-[1120px] mx-auto px-5 sm:px-8 pt-10 pb-12 flex flex-col sm:flex-row sm:items-center justify-between gap-5 text-[15px] font-bold text-ink-2">
      <Wordmark className="!text-[20px]" />
      <nav aria-label="More" className="flex flex-wrap gap-x-4 gap-y-1">
        <a className="inline-flex items-center justify-center min-h-12 min-w-12 underline-offset-4 hover:underline" href={href("play")}>Play</a>
        <a className="inline-flex items-center justify-center min-h-12 min-w-12 underline-offset-4 hover:underline" href={href("parent")}>Parents</a>
        <a className="inline-flex items-center justify-center min-h-12 min-w-12 underline-offset-4 hover:underline" href={href("privacy")}>Privacy</a>
        <a className="inline-flex items-center justify-center min-h-12 min-w-12 underline-offset-4 hover:underline" href={href("terms")}>Terms</a>
      </nav>
      <p className="text-ink-3">© {new Date().getFullYear()} DOTBIT</p>
    </footer>
  );
}

/** Sets the tab title for pages that are not the session. */
export function useTitle(title: string) {
  React.useEffect(() => {
    document.title = title;
  }, [title]);
}
