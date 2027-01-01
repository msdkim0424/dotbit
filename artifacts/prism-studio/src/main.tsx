import React from "react";
import ReactDOM from "react-dom/client";
import "./index.css";
import { keepOffer } from "./lib/install";

// One small router: each page loads only its own code. Until that is here, a page to read shows what is in its index.html
// already, which looks the same but stands still (tools/first).
//   /        landing page (parents)
//   /play    the ten-minute nightly session (the product)
//   /parent  parent page: the week, the notes, what the child knows, settings
//   /make    Nora and her friends as patterns for real beads
//   /chart   Nora for the fridge: 25 beads to colour, one a night
//   /color   Pages to colour by number: what is Nora dreaming about?
//   /b-and-d six pages to print for a child who mixes them up. /b-and-d-ko is the same in Korean
//   /dream   what sheep dream about: a dream inside a dream, to send to someone
//   /2027    the year of the sheep: a card where somebody wakes Nora up and tells her. /2027-ko is the same in Korean
//   /which   which of Nora's friends a child is like. /a-hank and so on are the same page, with a link's own picture
//   /hank, /viv, /deb, /jeff  what each of Nora's friends always does, and what helps a child who does it too
//   /privacy, /terms  legal pages
// A new page needs its words in pages.ts too, its file in tools/first and its ground in index.html.
const base = import.meta.env.BASE_URL.replace(/\/$/, "");
const path = window.location.pathname.replace(/\/$/, "").slice(base.length) || "/";

const pages: Record<string, () => Promise<{ default: React.ComponentType }>> = {
  "/": () => import("./landing/Landing"),
  "/play": () => import("./session/TenMinutes"),
  "/parent": () => import("./parent/ParentHome"),
  // /classic (the old tutor-chat app) is off: it sends a child's name to an outside AI service, which the privacy page rules out.
  "/make": () => import("./landing/Make"),
  "/chart": () => import("./landing/Chart"),
  "/color": () => import("./landing/Color"),
  "/b-and-d": () => import("./landing/BandD"),
  "/b-and-d-ko": () => import("./landing/BandD"),
  "/dream": () => import("./landing/Dive"),
  "/2027": () => import("./landing/Year"),
  "/2027-ko": () => import("./landing/Year"),
  "/which": () => import("./landing/Which"),
  "/a-hank": () => import("./landing/Which"),
  "/a-viv": () => import("./landing/Which"),
  "/a-deb": () => import("./landing/Which"),
  "/a-jeff": () => import("./landing/Which"),
  "/hank": () => import("./landing/Friend"),
  "/viv": () => import("./landing/Friend"),
  "/deb": () => import("./landing/Friend"),
  "/jeff": () => import("./landing/Friend"),
  "/privacy": () => import("./landing/Privacy"),
  "/terms": () => import("./landing/Terms"),
};
keepOffer();
const root = ReactDOM.createRoot(document.getElementById("root")!);
void (pages[path] ?? pages["/"])().then(({ default: Page }) => root.render(<React.StrictMode><Page /></React.StrictMode>));
