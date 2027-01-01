// The parent page: how the week went, what last night's note said, what the child knows, and the account.
import React, { useEffect, useRef, useState } from "react";
import { flushSync } from "react-dom";
import { ArrowRight, ChevronDown, ChevronRight, Download, Share } from "lucide-react";
import { BeadBuddy } from "../beads/BeadBuddy";
import { STRAND_COLOR } from "../beads/BeadString";
import { BUDDY_GROUND } from "../beads/buddy";
import { sleepers } from "../beads/cast";
import { LiveBuddy } from "../beads/LiveBuddy";
import { SPECIES_META } from "../beads/species";
import { beadsOf, flock } from "../beads/wool";
import { Hill } from "../components/Hill";
import { Four, LookFor, WHAT_FOR } from "../components/LookFor";
import { Points } from "../components/Points";
import { Quiet } from "../components/Quiet";
import { Setup } from "../components/Setup";
import { Week } from "../components/Week";
import { type HabitOf, LOOK } from "../landing/friends";
import { named, weHave } from "../landing/scenes";
import { href, SiteFooter, SiteHeader, useTitle } from "../landing/site";
import { fitTo } from "../lib/fit";
import { useGround } from "../lib/ground";
import { useSend } from "../lib/send";
import { sentencesOf } from "../lib/sentences";
import { canListen } from "../session/ear";
import { dayNumber, type Progress } from "../session/engine";
import { didIt, HABIT, type Looking, looking, news, NIGHTS } from "../session/lookout";
import { resolveId, updateChild, type Child, type Device, type SavedNote, type StoredChild } from "../session/store";
import { listChildren, loadDevice, onDeviceChange, onSyncState, saveChild, setActiveChild, syncState, useAccount, type AccountStatus } from "./account";
import { type Likeness, likeWhom, likeWords } from "./like";
import { canSend, noraPicture, sendPicture } from "./picture";
import { parkedNotice, pendingNotice } from "./safety";
import { Settings } from "./Settings";
import { SignIn } from "./SignIn";
import { nightsThisWeek, summarize, type Standing } from "./skills";
import { Talk } from "./Talk";
import "../components/scene.css";
import "./parent.css";

/** The child this page showed last (index.html reads it too). With storage blocked, it starts with the first. */
const SELECTED_KEY = "dotbit:parent:selected";
function lastShown(now?: string): string | null {
  try {
    if (now) localStorage.setItem(SELECTED_KEY, now);
    return localStorage.getItem(SELECTED_KEY);
  } catch {
    return null;
  }
}

export default function ParentHome() {
  useTitle("Parents · FiveStudy Kids");
  const account = useAccount();
  const device = useDevice();
  const [sync, setSync] = useState(syncState);
  useEffect(() => onSyncState(setSync), []);
  const { screen, open, close, swap } = useScreen();
  const [selected, setSelected] = useState(() => lastShown());

  const kids = device.children;
  const child = kids.find((c) => selected && c.id === resolveId(device, selected)) ?? kids[0];
  const shown = useRef(child?.id);
  useEffect(() => {
    if (child) lastShown(child.id);
    // Someone else's page now (or nobody's): from the top.
    if (shown.current !== child?.id) window.scrollTo(0, 0);
    shown.current = child?.id;
  }, [child?.id]);
  useEffect(() => {
    if (account.error) swap("sign-in");
    else if (account.status === "signed-in" && screen === "sign-in") swap("");
  }, [account.error, account.status]);

  const opening = useOpening(account.status, !child);
  const stuck = sync === "offline" || sync === "error";
  const pending = stuck ? pendingNotice({ family: device.wipePending, account: device.accountDeletePending }) : null;

  if (opening) return <Quiet title="Opening your page…" />;
  if (device.accountDeletePending && !child) return <Quiet title="Deleting your account…" text={pending} />;
  if (screen === "sign-in" && account.status === "signed-out") {
    return <SignIn buddy={child?.buddy ?? "bibo"} linkError={account.error} onBack={() => close()} />;
  }

  const save = async (c: Child, id?: string) => {
    const saved = await saveChild({ ...c, id });
    setSelected(saved.id);
    close(true);
  };
  if (child && (screen === "add" || screen === "change")) {
    const change = screen === "change";
    return (
      <main>
        <Setup key={screen} title={change ? "Name and buddy" : "Add a child"} action={change ? "Save" : "Add child"}
          start={change ? child : null} onBack={() => close()} onDone={(c) => void save(c, change ? child.id : undefined)} />
      </main>
    );
  }

  if (child && screen === "talk" && canListen()) return <Talk child={child} kids={kids} onBack={() => close()} />;

  const lookFor = (who: HabitOf | null) => child && updateChild(child.id, () => ({ look: who && { who, at: Date.now() } }));
  if (child && screen === "look") {
    return (
      <LookFor name={child.name} onBack={() => close()}
        onPick={(who) => {
          lookFor(who);
          close();
        }}
      />
    );
  }
  const look = child ? looking(child, dayNumber()) : null;
  const like = child ? likeWhom(child.progress, dayNumber()) : null;

  const notices = [pending, parkedNotice(Object.values(device.parked))].filter(Boolean).map((text) => <p key={text} role="status" className="notice">{text}</p>);
  const header = (
    <SiteHeader>
      {account.status === "signed-out" ? <button type="button" onClick={() => open("sign-in")}>Sign in</button>
        : stuck ? <span role="status">{sync === "offline" ? "Offline, saved here" : "Not synced yet"}</span> : null}
    </SiteHeader>
  );
  return (
    <>
      <main className="parent">
        {child ? (
          <>
            <Who child={child} kids={kids} header={header} onPick={setSelected} />
            {child.nights.length > 0 && <Send child={child} />}
            {notices}
            <Notes key={child.id} notes={child.notes} />
            {look && <Looked name={child.name} look={look} onElse={() => open("look")} />}
            {like && like.who !== look?.who && <Like name={child.name} like={like} />}
            {!look && !like && child.look !== null && <WhichOne name={child.name} onPick={lookFor} />}
            <Knows name={child.name} progress={child.progress} />
          </>
        ) : (
          <Setup title="Add your child" action="Add child" header={header} notice={notices} onDone={(c) => void save(c)} />
        )}
        <Settings child={child} looks={!!look || child?.look !== null} kids={kids} email={account.email} signedIn={account.status === "signed-in"} stuck={stuck} open={open} />
      </main>
      <SiteFooter />
    </>
  );
}

// ---------------------------------------------------------------------------
// What the page follows
// ---------------------------------------------------------------------------

/** This device's save. The account sync or another tab may change it at any time. */
function useDevice(): Device {
  const [device, setDevice] = useState(loadDevice);
  useEffect(() => {
    const read = () => setDevice(loadDevice());
    read();
    const off = onDeviceChange(read);
    window.addEventListener("storage", read);
    return () => {
      off();
      window.removeEventListener("storage", read);
    };
  }, []);
  return device;
}

/** Signing in, or signed in on a device without children: true until the account has had its chance to bring them. */
function useOpening(status: AccountStatus, empty: boolean): boolean {
  const [caughtUp, setCaughtUp] = useState(false);
  useEffect(() => {
    if (status !== "signed-in") return;
    let live = true;
    setCaughtUp(false);
    // Waits for the account a few seconds at most.
    void listChildren({ sync: true }).then(() => live && setCaughtUp(true));
    return () => {
      live = false;
    };
  }, [status]);
  return empty && (status === "loading" || (status === "signed-in" && !caughtUp));
}

/** Adding, changing, signing in and talking are screens of their own. The address says which (#add), so the browser's back button closes them. */
function useScreen() {
  const inAddress = () => window.location.hash.slice(1);
  const [screen, setScreen] = useState(inAddress);
  /** How far down the page was when the screen opened. */
  const left = useRef(0);
  useEffect(() => {
    const moved = () => {
      flushSync(() => setScreen(inAddress));
      window.scrollTo(0, inAddress() ? 0 : left.current);
    };
    window.addEventListener("popstate", moved);
    return () => window.removeEventListener("popstate", moved);
  }, []);
  /** Changes the screen without a step for the back button. */
  const swap = (to: string) => {
    window.history.replaceState(null, "", window.location.pathname + window.location.search + (to && `#${to}`));
    setScreen(to);
    window.scrollTo(0, 0);
  };
  return {
    screen,
    swap,
    open(to: string) {
      left.current = window.scrollY;
      window.history.pushState({ opened: true }, "", `#${to}`);
      setScreen(to);
      window.scrollTo(0, 0);
    },
    close(toTop = false) {
      if (toTop) left.current = 0;
      if (window.history.state?.opened) window.history.back();
      else swap("");
    },
  };
}

// ---------------------------------------------------------------------------
// The parts of the page
// ---------------------------------------------------------------------------

function Who({ child, kids, header, onPick }: { child: StoredChild; kids: StoredChild[]; header: React.ReactNode; onPick: (id: string) => void }) {
  useGround(BUDDY_GROUND[child.buddy]);
  const today = dayNumber();
  const week = nightsThisWeek(child.nights, today);
  const { wool, lambs } = flock(beadsOf(child.nights, child.wool));
  const mood = child.nights.includes(today) ? "asleep" as const : "idle" as const;
  return (
    <section className="who" aria-labelledby="who">
      {header}
      {kids.length > 1 && (
        <nav className="kids" aria-label="Children">
          {kids.map((c) => (
            <button key={c.id} type="button" className="key" aria-pressed={c === child} onClick={() => onPick(c.id)}>
              <BeadBuddy who={c.buddy} />
              {c.name}
            </button>
          ))}
        </nav>
      )}
      <div className="who-text">
        <h1 id="who" style={fitTo(child.name)}>{child.name}</h1>
        <p>{week ? `${week} of the last 7 nights` : "No sessions yet this week"}</p>
        <Week nights={child.nights} color={SPECIES_META[child.buddy].color} />
        <a className="key key-act go" href={`${href("play")}?child=${encodeURIComponent(child.id)}${mood === "asleep" ? "&again" : ""}`} onClick={() => setActiveChild(child.id)}>
          {mood === "asleep" ? "Play again tonight" : "Start tonight's session"}
        </a>
      </div>
      <div className="who-nora">
        <LiveBuddy key={child.id} who="nora" mood={mood} wool={wool} lambs={lambs} friends={sleepers(child.nights.length, child.buddy).map((species) => ({ species, mood }))} />
      </div>
      <Hill side />
    </section>
  );
}

/** A picture of Nora in the beads this child picked. */
function Send({ child }: { child: StoredChild }) {
  const sends = canSend();
  return (
    <button type="button" className="send" onClick={() => void noraPicture(child).then(sendPicture)}>
      {sends ? <Share aria-hidden="true" /> : <Download aria-hidden="true" />}
      {sends ? "Share" : "Save"} a picture of Nora
    </button>
  );
}

/** How many earlier nights are listed before "Show more". */
const FEW = 5;

function Notes({ notes }: { notes: SavedNote[] }) {
  const [all, setAll] = useState(false);
  const [latest, ...earlier] = [...notes].sort((a, b) => b.at.localeCompare(a.at));
  if (!latest) return null;
  return (
    <section className="part" aria-labelledby="latest">
      <h2 id="latest">{whenWords(latest.at)}</h2>
      <article>
        <h3>{latest.headline}</h3>
        <Points note={latest} />
      </article>
      {earlier.length > 0 && (
        <div className="nights">
          {earlier.slice(0, all ? undefined : FEW).map((n) => (
            <details key={n.at}>
              <summary className="row">
                <span>{shortDate(n.at)}</span>
                {/* Closed, what went well that night. Open, that is said below. */}
                <span className="gist">{sentencesOf(n.points.find((p) => !p.saw)?.text ?? n.headline)[0]}</span>
                <span className="whole">{n.headline}</span>
                <ChevronDown aria-hidden="true" />
              </summary>
              <Points note={n} />
            </details>
          ))}
          {!all && earlier.length > FEW && (
            <button type="button" className="row" onClick={() => setAll(true)}>Show {earlier.length - FEW} more</button>
          )}
        </div>
      )}
    </section>
  );
}

/** Nobody has said yet which friend they are like, and their answers don't show it either. */
function WhichOne({ name, onPick }: { name: string; onPick: (who: HabitOf | null) => void }) {
  return (
    <section className="part" aria-labelledby="which">
      <h2 id="which">Which one sounds like {name}?</h2>
      <div>
        <p className="what-for">{WHAT_FOR}</p>
        <Four onPick={onPick} />
        <button type="button" className="row" onClick={() => onPick(null)}>None of these</button>
      </div>
    </section>
  );
}

/** What Nora was asked to look for, and what the nights have shown so far. */
function Looked({ name, look, onElse }: { name: string; look: Looking; onElse: () => void }) {
  const { who, nights } = look;
  const { copied, send } = useSend();
  const said = news(look);
  const answered = nights.at(-1)?.night === NIGHTS;
  return (
    <section className="part" aria-labelledby="looked">
      <h2 id="looked">{HABIT[who].asks(name)}</h2>
      <div>
        <a className="like looked" data-of={who} href={href(who)} style={{ background: LOOK[who].ground, "--lit": SPECIES_META[LOOK[who].who].color } as React.CSSProperties}>
          <div>
            {answered && <h3>{said.shift()}</h3>}
            <p>{said.map((sentence) => <span key={sentence}>{sentence}</span>)}</p>
            {nights.length > 0 && (
              <ol>
                {nights.map(({ night, chances, did }) => (
                  <li key={night}>
                    <span>Night {night}</span>
                    <span aria-hidden="true">
                      {Array.from({ length: chances }, (_, i) => <i key={i} className="well" data-lit={i < did || undefined} />)}
                    </span>
                    <span>{did} of {chances}</span>
                  </li>
                ))}
              </ol>
            )}
          </div>
          <b>What helps <ArrowRight aria-hidden="true" /></b>
          <LiveBuddy key={who} who={LOOK[who].who} mood="idle" watch={{ x: -1, y: -0.2 }} />
        </a>
        {answered && didIt(nights) && (
          <button type="button" className="row" onClick={() => void send(...weHave([who]))}>
            <span>{copied ? "Copied" : `Tell a friend you have a ${named(who)}`}<small>{name} isn&apos;t in it.</small></span>
            <Share aria-hidden="true" />
          </button>
        )}
        <button type="button" className="row" onClick={onElse}>Look for something else<ChevronRight aria-hidden="true" /></button>
      </div>
    </section>
  );
}

/** The friend whose mistake they made most, and what helps. Some weeks it is nobody. */
function Like({ name, like }: { name: string; like: Likeness }) {
  const { who, still } = like;
  const Block = still ? "a" : "div";
  return (
    <section className="part" aria-labelledby="like">
      <h2 id="like">{name} {still ? "is" : "was"} a bit like {named(who)}</h2>
      <Block className="like" data-of={who} href={still ? href(who) : undefined} style={{ background: LOOK[who].ground }}>
        <p>{likeWords(name, like).map((sentence) => <span key={sentence}>{sentence}</span>)}</p>
        {still && <b>What helps <ArrowRight aria-hidden="true" /></b>}
        <LiveBuddy key={who} who={LOOK[who].who} mood={still ? "idle" : "asleep"} watch={{ x: -1, y: -0.2 }} />
      </Block>
    </section>
  );
}

const GROUPS: { standing: Standing; title: string }[] = [
  { standing: "learning", title: "Learning now" },
  { standing: "known", title: "Knows" },
  { standing: "later", title: "Not started yet" },
];

function Knows({ name, progress }: { name: string; progress: Progress }) {
  return (
    <section className="part" aria-labelledby="knows">
      <h2 id="knows">What {name} knows</h2>
      <div className="strands">
        {summarize(progress).map(({ strand, label, skills, known }) => (
          <details key={strand} data-strand={strand} style={{ "--lit": STRAND_COLOR[strand] } as React.CSSProperties}>
            <summary>
              <h3>{label}</h3>
              <span>{known} of {skills.length}</span>
              <ChevronDown aria-hidden="true" />
              <span className="pegs" aria-hidden="true">
                {skills.map((k) => <i key={k.id} className="well" data-lit={k.standing !== "later" || undefined} data-new={k.standing === "learning" || undefined} />)}
              </span>
            </summary>
            {GROUPS.map(({ standing, title }) => {
              const those = skills.filter((k) => k.standing === standing);
              return those.length > 0 && (
                <div key={standing} className="skills">
                  <h4>{title}</h4>
                  <ul>
                    {those.map((k) => (
                      <li key={k.id}>
                        <p>{k.name}</p>
                        {standing === "learning" && <p>{k.about}</p>}
                      </li>
                    ))}
                  </ul>
                </div>
              );
            })}
          </details>
        ))}
      </div>
    </section>
  );
}

function whenWords(iso: string): string {
  const ago = dayNumber() - dayNumber(new Date(iso));
  if (ago === 0) return "Today";
  if (ago === 1) return "Yesterday";
  return new Date(iso).toLocaleDateString(undefined, { weekday: "long", month: "long", day: "numeric" });
}

function shortDate(iso: string): string {
  return new Date(iso).toLocaleDateString(undefined, { weekday: "short", month: "short", day: "numeric" });
}
