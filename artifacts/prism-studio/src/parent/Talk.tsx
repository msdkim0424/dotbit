// Letting the buddy listen (docs/TALK.md): what that means, a grown-up's yes, and the one download it needs.
import React, { useEffect, useRef, useState } from "react";
import { ArrowLeft } from "lucide-react";
import { BUDDY_GROUND } from "../beads/buddy";
import { LiveBuddy } from "../beads/LiveBuddy";
import { SPECIES_META } from "../beads/species";
import { Hill } from "../components/Hill";
import { useGround } from "../lib/ground";
import { EAR_MB, earSaved, sayNo, sayYes, saidYes, saveEar } from "../session/ear";
import { askForMic } from "../session/hear";
import type { StoredChild } from "../session/store";

const BLOCKED = "Your browser is blocking the microphone. Allow it for this site, then try again.";
const FULL = `There isn't enough space on this device. The download is ${EAR_MB} MB.`;
const STOPPED = "The download stopped. Try again, and it goes on from there.";

export function Talk({ child, kids, onBack }: { child: StoredChild; kids: StoredChild[]; onBack: () => void }) {
  useGround(BUDDY_GROUND[child.buddy]);
  /** Turning it on is for the device, so for every child on it. */
  const several = kids.length > 1;
  const buddy = several ? "their buddy" : SPECIES_META[child.buddy].label;
  const [on, setOn] = useState(saidYes);
  /** The browser can throw the download away when it is short of space. */
  const [saved, setSaved] = useState(true);
  const [agreed, setAgreed] = useState(false);
  /** 0 to 1 while it downloads. */
  const [got, setGot] = useState<number | null>(null);
  const [wrong, setWrong] = useState("");
  const stop = useRef<AbortController | null>(null);
  useEffect(() => {
    void earSaved().then(setSaved);
    return () => stop.current?.abort();
  }, []);

  const turnOn = async () => {
    if (stop.current) return;
    const mine = (stop.current = new AbortController());
    setWrong("");
    setGot(0);
    try {
      // Asked now, by a grown-up's tap, so a child isn't the one to answer it.
      if (!(await askForMic())) setWrong(BLOCKED);
      else {
        await saveEar((some, all) => setGot(some / all), mine.signal);
        sayYes();
        setSaved(true);
        setOn(true);
      }
    } catch (error) {
      if (mine.signal.aborted) return;
      setWrong((error as Error).name === "QuotaExceededError" ? FULL : STOPPED);
    }
    stop.current = null;
    setGot(null);
  };
  const turnOff = async () => {
    await sayNo();
    setAgreed(false);
    setOn(false);
  };

  const ready = on && saved;
  return (
    <main className="scene talk">
      <button type="button" className="tool back" aria-label="Back" onClick={onBack}><ArrowLeft aria-hidden="true" /></button>
      <div className="scene-top">
        <h1>{ready ? `${several ? "They" : child.name} can talk to ${buddy}` : `Let ${several ? "them" : child.name} talk to ${buddy}?`}</h1>
        <ul>
          <li>Once a night, after a sum they get right, {buddy} asks &quot;How did you know?&quot; and listens.</li>
          <li>The microphone is on only while the big microphone button is lit.</li>
          <li>Their voice is turned into words on this device, then it&apos;s gone. It is never saved or sent to anyone.</li>
          <li>Your note may tell you how they did it.</li>
        </ul>
        {ready ? (
          <button type="button" className="key go" onClick={() => void turnOff()}>Turn off</button>
        ) : (
          <form onSubmit={(e) => {
            e.preventDefault();
            void turnOn();
          }}>
            <label>
              <input type="checkbox" checked={agreed} disabled={got !== null} onChange={(e) => setAgreed(e.target.checked)} />
              I&apos;m their parent or guardian, and I agree
            </label>
            {got === null
              ? <button type="submit" className="key key-act go" disabled={!agreed}>Turn on</button>
              : <progress aria-label="Downloading" value={got} />}
            <p role={wrong ? "alert" : "status"}>
              {wrong || (got === null ? `Downloads ${EAR_MB} MB, once. You can turn it off here at any time.` : `Downloading, ${Math.round(got * EAR_MB)} of ${EAR_MB} MB`)}
            </p>
          </form>
        )}
      </div>
      <div className="stand">
        <LiveBuddy species={child.buddy} />
        <Hill />
      </div>
    </main>
  );
}
