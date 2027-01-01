// Under tonight's note: the one thing worth another minute of a grown-up's evening (lib/next.ts). Which one is settled when the
// note opens, so it doesn't change under a finger.
import React, { useState } from "react";
import { CalendarPlus, CloudUpload, Download, Mail, Printer, Share, SquarePlus } from "lucide-react";
import { FULL } from "../beads/wool";
import { AddToHome } from "../components/AddToHome";
import { named, weHave } from "../landing/scenes";
import { beganAt, clock, reminded, reminderLink, setReminded } from "../lib/bedtime";
import { canInstall, install } from "../lib/install";
import { nextStep } from "../lib/next";
import { inAnotherApp } from "../lib/outside";
import { pageFor } from "../lib/page";
import { useSend } from "../lib/send";
import { canSend, noraPicture, sendPicture } from "../parent/picture";
import { dayNumber } from "./engine";
import { foundOut } from "./lookout";
import { signedInHere, type StoredChild } from "./store";

/** `dream` is the word she dreams about tonight. */
export function NextStep({ nora, dream }: { nora: Pick<StoredChild, "nights" | "wool" | "buddy" | "progress" | "look" | "notes">; dream?: string }) {
  const [showHow, setShowHow] = useState(false);
  const { copied, send } = useSend();
  const [{ what, began, found }] = useState(() => {
    const now = new Date();
    const can = { remind: reminded() === null && !inAnotherApp(), save: !signedInHere(), install: canInstall() !== null };
    const found = foundOut(nora, dayNumber());
    // Swedish writes a date as 2027-01-01.
    return { what: nextStep(nora.nights.length, can, now.toLocaleDateString("sv"), !!found), began: beganAt(now), found };
  });
  switch (what) {
    case "tell":
      return (
        <button type="button" className="step" onClick={() => void send(...weHave([found!]))}>
          <Share aria-hidden="true" />
          <span>{copied ? "Copied" : `Tell a friend you have a ${named(found!)}`}<small>Your child isn&apos;t in it.</small></span>
        </button>
      );
    case "remind": {
      const link = reminderLink(began);
      return (
        <a className="step" href={link} target={link.startsWith("https:") ? "_blank" : undefined} rel="noreferrer" onClick={() => setReminded(began)}>
          <CalendarPlus aria-hidden="true" />
          <span>Remind me at {clock(began)} every day<small>It goes in your own calendar.</small></span>
        </a>
      );
    }
    case "save":
      return (
        <a className="step" href={`${import.meta.env.BASE_URL}parent#sign-in`}>
          <CloudUpload aria-hidden="true" />
          <span>Back up Nora&apos;s beads<small>For now they are only {inAnotherApp() ? `inside ${inAnotherApp()}` : "on this device"}.</small></span>
        </a>
      );
    case "install":
      return (
        <>
          <button type="button" className="step" onClick={() => (canInstall() === "ask" ? void install() : setShowHow(true))}>
            <SquarePlus aria-hidden="true" />
            <span>Put Nora on the home screen</span>
          </button>
          {showHow && <AddToHome onClose={() => setShowHow(false)} />}
        </>
      );
    case "card":
      return (
        <a className="step" href={`${import.meta.env.BASE_URL}2027/`}>
          <Mail aria-hidden="true" />
          <span>Send Nora to Grandma<small>It&apos;s the year of the sheep.</small></span>
        </a>
      );
    case "color":
      return (
        <a className="step" href={`${import.meta.env.BASE_URL}color/#${pageFor(nora.progress, dream)}`}>
          <Printer aria-hidden="true" />
          <span>Print a page for the morning<small>Color it, and see what Nora dreams about.</small></span>
        </a>
      );
    case "chart":
      return (
        <a className="step" href={`${import.meta.env.BASE_URL}chart/`}>
          <Printer aria-hidden="true" />
          <span>Print Nora for the fridge<small>A bead to color every night.</small></span>
        </a>
      );
    case "picture": {
      const sends = canSend();
      return (
        <button type="button" className="step" onClick={() => void noraPicture(nora).then(sendPicture)}>
          {sends ? <Share aria-hidden="true" /> : <Download aria-hidden="true" />}
          <span>{sends ? "Send" : "Save"} a picture of Nora{nora.nights.length % FULL === 0 && ` and her lamb${nora.nights.length > FULL ? "s" : ""}`}</span>
        </button>
      );
    }
    default:
      return null;
  }
}
