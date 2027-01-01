// The end of the parent page: the children, the account, and taking things away.
import React, { useEffect, useRef, useState } from "react";
import { ChevronRight } from "lucide-react";
import { AddToHome } from "../components/AddToHome";
import { href } from "../landing/site";
import { beganAt, clock, reminded, reminderLink, setReminded, USUAL } from "../lib/bedtime";
import { canInstall, install } from "../lib/install";
import { inAnotherApp } from "../lib/outside";
import { pageFor } from "../lib/page";
import { dreamIn } from "../session/dream";
import { canListen, earSaved, saidYes } from "../session/ear";
import type { StoredChild } from "../session/store";
import { deleteAccount, deleteChild, deleteFamilyData, signOut } from "./account";
import { accountDeletionWords } from "./safety";

/** saveChild refuses an eleventh. */
const MOST_KIDS = 10;

export function Settings({ child, looks, kids, signedIn, email, stuck, open }: {
  child?: StoredChild;
  /** What Nora looks for is asked or answered further up. */
  looks: boolean;
  kids: StoredChild[];
  signedIn: boolean;
  email?: string;
  /** The account can't be reached right now. */
  stuck: boolean;
  open: (screen: "add" | "change" | "look" | "sign-in" | "talk") => void;
}) {
  const [ask, setAsk] = useState<AskProps | null>(null);
  const [leaving, setLeaving] = useState<"keep" | "remove" | "refused" | null>(null);
  /** Said yes to, and its download is still there: the browser can throw that away when it is short of space. */
  const [talking, setTalking] = useState(false);
  useEffect(() => {
    if (saidYes()) void earSaved().then(setTalking);
  }, []);
  const [showHow, setShowHow] = useState(false);
  const ended = child?.notes.at(-1)?.at;
  const bedtime = reminded() ?? (ended ? beganAt(new Date(ended)) : USUAL);
  const reminder = reminderLink(bedtime);
  // An app on an iPhone's home screen starts with nothing, so the family has to be in an account first.
  const home = canInstall();
  const leave = async (forgetDevice: boolean) => {
    setLeaving(forgetDevice ? "remove" : "keep");
    try {
      await signOut({ forgetDevice });
      setLeaving(null);
    } catch {
      setLeaving("refused");
    }
  };
  return (
    <section className="part" aria-labelledby="settings">
      <h2 id="settings">Settings</h2>
      <div>
        {!signedIn && (
          <Row label="Keep progress on every device" detail="Without an account, everything stays on this device." opens onPress={() => open("sign-in")} />
        )}
        {child && <Row label={`Change ${child.name}'s name or buddy`} opens onPress={() => open("change")} />}
        {child && !looks && <Row label="Have Nora look for something" detail={`Like if ${child.name} mixes up b and\u00a0d.`} opens onPress={() => open("look")} />}
        {child && kids.length < MOST_KIDS && <Row label="Add a child" opens onPress={() => open("add")} />}
        {child && !inAnotherApp() && (
          <a className="row" href={reminder} target={reminder.startsWith("https:") ? "_blank" : undefined} rel="noreferrer" onClick={() => setReminded(bedtime)}>
            <span>Remind me at {clock(bedtime)} every day<small>It goes in your own calendar.</small></span>
          </a>
        )}
        {child && (
          <a className="row" href={`${href("chart")}#${encodeURIComponent(child.id)}`}>
            <span>Print Nora for the fridge<small>{child.name} colors a bead every night.</small></span>
            <ChevronRight aria-hidden="true" />
          </a>
        )}
        {child && (
          <a className="row" href={`${href("color")}#${pageFor(child.progress, dreamIn(child.notes.at(-1))?.text)}`}>
            <span>Print a page to color<small>With math that {child.name} can do.</small></span>
            <ChevronRight aria-hidden="true" />
          </a>
        )}
        {child && home && (signedIn || home === "ask") && (
          <Row label="Put Nora on the home screen" onPress={() => (home === "ask" ? void install() : setShowHow(true))} />
        )}
        {child && canListen() && (
          <Row label="Talking to Nora" detail={talking ? "On, for this device" : "Off"} opens onPress={() => open("talk")} />
        )}
        {child && (
          <Row label={`Delete ${child.name}'s data`} deletes
            onPress={() => setAsk({
              title: `Delete ${child.name}'s data?`,
              text: `This deletes ${child.name}'s progress and every nightly note${signedIn ? ", here and in your account" : ""}. This can't be undone.`,
              action: "Delete",
              onYes: () => deleteChild(child.id),
            })} />
        )}
        {signedIn && (
          <>
            <p className="row">Signed in as {email}</p>
            <Row label={leaving === "keep" ? "Signing out…" : "Sign out"} off={leaving === "keep"} onPress={() => void leave(false)} />
            <Row label={leaving === "remove" ? "Signing out…" : "Sign out and remove from this device"} off={stuck || leaving === "remove"}
              detail={stuck || leaving === "refused" ? "Not everything has reached your account yet." : "Everything stays in your account."}
              onPress={() => void leave(true)} />
            {kids.length > 1 && (
              <Row label="Delete every child's data, keep the account" deletes
                onPress={() => setAsk({
                  title: "Delete every child's data?",
                  text: "This deletes all progress and every note, from your account and from this device. Your sign-in stays. This can't be undone.",
                  action: "Delete every child's data",
                  onYes: deleteFamilyData,
                })} />
            )}
            <Row label="Delete my account" deletes
              onPress={() => setAsk({
                title: "Delete your account?",
                text: accountDeletionWords(email, kids.map((k) => k.name)),
                action: "Delete my account",
                onYes: deleteAccount,
              })} />
          </>
        )}
      </div>
      {ask && <Ask {...ask} onClose={() => setAsk(null)} />}
      {showHow && <AddToHome onClose={() => setShowHow(false)} />}
    </section>
  );
}

function Row({ label, detail, opens, deletes, off, onPress }: {
  label: string;
  detail?: string;
  /** It opens a screen of its own. */
  opens?: boolean;
  deletes?: boolean;
  off?: boolean;
  onPress: () => void;
}) {
  return (
    <button type="button" className="row" data-deletes={deletes || undefined} disabled={off} onClick={onPress}>
      <span>
        {label}
        {detail && <small>{detail}</small>}
      </span>
      {opens && <ChevronRight aria-hidden="true" />}
    </button>
  );
}

interface AskProps {
  title: string;
  text: string;
  action: string;
  onYes: () => Promise<void>;
}

/** Asks before something that can't be undone. */
function Ask({ title, text, action, onYes, onClose }: AskProps & { onClose: () => void }) {
  const dialog = useRef<HTMLDialogElement | null>(null);
  useEffect(() => {
    if (!dialog.current?.open) dialog.current?.showModal();
  }, []);
  return (
    <dialog ref={dialog} role="alertdialog" aria-labelledby="ask" aria-describedby="ask-text" className="ask" onClose={onClose}>
      <h2 id="ask">{title}</h2>
      <p id="ask-text">{text}</p>
      <div>
        <button type="button" className="key" onClick={() => dialog.current?.close()}>Keep it</button>
        <button type="button" className="key"
          onClick={() => {
            dialog.current?.close();
            // It is gone from this device at once. If the account can't be reached, the page says so and the next sync tries again.
            void onYes().catch(() => {});
          }}>
          {action}
        </button>
      </div>
    </dialog>
  );
}
