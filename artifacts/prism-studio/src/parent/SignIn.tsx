// Signing in, or making an account: an address, then the code from the email. No password.
import React, { useState } from "react";
import { ArrowLeft } from "lucide-react";
import { BUDDY_GROUND } from "../beads/buddy";
import { LiveBuddy } from "../beads/LiveBuddy";
import { Hill } from "../components/Hill";
import { useGround } from "../lib/ground";
import type { SpeciesKey } from "../lib/types";
import { sendSignInLink, setSignInAsked, signInAsked, signInWithCode } from "./account";

/** Opened from the home screen. An emailed link opens in the browser instead, so only the code signs in here. */
const onHomeScreen = () =>
  window.matchMedia?.("(display-mode: standalone)").matches || (navigator as { standalone?: boolean }).standalone === true;

const inWords = (err: unknown) => (err instanceof Error && err.message ? err.message : "That didn't work. Try again in a moment.");

export function SignIn({ buddy, linkError, onBack }: { buddy: SpeciesKey; linkError?: string; onBack: () => void }) {
  useGround(BUDDY_GROUND[buddy]);
  // Asked for a few minutes ago, before the app was closed: go on to the code. (Not after a link that failed.)
  const [email, setEmail] = useState(() => signInAsked() ?? "");
  const [sent, setSent] = useState(() => !linkError && signInAsked() !== null);
  return (
    <main className="scene">
      <button type="button" className="tool back" aria-label="Back" onClick={onBack}><ArrowLeft aria-hidden="true" /></button>
      <div className="scene-top">
        {sent ? (
          <TypeCode email={email}
            onStartOver={() => {
              setSignInAsked(null);
              setSent(false);
            }} />
        ) : (
          <AskEmail email={email} linkError={linkError}
            onSent={(to) => {
              setEmail(to);
              setSent(true);
            }} />
        )}
      </div>
      <div className="stand">
        <LiveBuddy species={buddy} />
        <Hill />
      </div>
    </main>
  );
}

function AskEmail({ email: start, linkError, onSent }: { email: string; linkError?: string; onSent: (email: string) => void }) {
  const [email, setEmail] = useState(start);
  const { busy, wrong, run } = useSending(linkError && `${linkError} Ask for a new one here.`);
  const clean = email.trim();
  return (
    <form className="sign-in"
      onSubmit={(e) => {
        e.preventDefault();
        void run(async () => {
          await sendSignInLink(clean);
          onSent(clean);
        });
      }}>
      <h1>Sign in or create an account</h1>
      <label>
        <span className="label">Your email</span>
        <input className="field" type="email" inputMode="email" autoComplete="email" enterKeyHint="send" value={email} onChange={(e) => setEmail(e.target.value)} />
      </label>
      <p role="alert">{wrong}</p>
      <button type="submit" className="key key-act go" disabled={!clean.includes("@") || busy}>{busy ? "Sending…" : "Email me a sign-in link"}</button>
    </form>
  );
}

/** After the email is sent: type the code from it, or open its link on this device. */
function TypeCode({ email, onStartOver }: { email: string; onStartOver: () => void }) {
  const [code, setCode] = useState("");
  const { busy, wrong, run } = useSending();
  const digits = code.replace(/\D/g, "");
  const [who, where] = email.split("@");
  return (
    <form className="sign-in"
      onSubmit={(e) => {
        e.preventDefault();
        // The page changes by itself once signed in.
        if (digits.length === 6) void run(() => signInWithCode(email, digits));
      }}>
      <h1>Check your email</h1>
      <p role="status">We sent a code to {who}@<wbr />{where}.{!onHomeScreen() && " You can also open the link on this device."}</p>
      <label>
        <span className="label">Six-digit code</span>
        <input className="field" inputMode="numeric" autoComplete="one-time-code" enterKeyHint="go" maxLength={7} value={code} onChange={(e) => setCode(e.target.value)} />
      </label>
      <p role="alert">{wrong}</p>
      <button type="submit" className="key key-act go" disabled={digits.length !== 6 || busy}>{busy ? "Signing in…" : "Sign in"}</button>
      <button type="button" className="link" onClick={onStartOver}>Send a new email</button>
    </form>
  );
}

function useSending(before = "") {
  const [busy, setBusy] = useState(false);
  const [wrong, setWrong] = useState(before);
  return {
    busy,
    wrong,
    async run(send: () => Promise<void>) {
      if (busy) return;
      setBusy(true);
      setWrong("");
      try {
        await send();
      } catch (err) {
        setWrong(inWords(err));
        setBusy(false);
      }
    },
  };
}
