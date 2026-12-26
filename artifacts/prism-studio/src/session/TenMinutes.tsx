import React, { useCallback, useEffect, useRef, useState } from "react";
import { ArrowRight, Check, Play, Share2, Volume2, VolumeX, X } from "lucide-react";
import type { BuddyMood, SpeciesKey } from "../lib/supabase";
import { BuddyAvatar, BuddyStage, SPECIES_META } from "../components/DotBitCreature";
import { NumberStairs } from "../components/NumberStairs";
import { playGentleBoop, playHatchChime, playSuccessFanfare } from "../lib/sfx";
import {
  applyResult, dayNumber, isSolid, itemKey, makeItem, nextSkill, SESSION_PLAN, shouldAskToShow, strandOf,
  type Diagnosis, type Finding, type Item, type LogEntry, type Progress, type SkillId, type Strand,
} from "./engine";
import { AFTER_HELP, askLine, hintLine, line, noteAsText, parentNote, PRAISE, togetherLine, type ParentNote } from "./lines";
// Straight from the store, not account/api: the session page shouldn't load the Supabase client to play.
// (account/api re-exports these same functions.)
import {
  addChild as addStoredChild, load, loadDevice, onDeviceChange, resolveId, setActiveChild, updateChild, viewOf,
  type Child, type SaveFile, type StoredChild,
} from "./store";
import { TaskFor } from "./tasks/index";
import { canAnswer, type Phase } from "./tasks/shared";
import { hush, isMuted, pause, preloadItem, retrySpeech, say, setMuted, unlockAudio } from "./voice";
import "./session.css";

/** A night is ten minutes of playing time. Time with the tab hidden doesn't count. */
const LONGEST_MS = 10 * 60 * 1000;
/** If one puzzle runs on past the ten minutes, the night still ends this much later. */
const OVERTIME_MS = 90 * 1000;
/** Stopping early with at least this many puzzles done still gives the grown-up a note. */
const NOTE_AFTER = 3;
/** Number Stairs is offered after the session only if this much of the ten minutes is left. */
const STAIRS_MIN_MS = 90 * 1000;
const SPECIES: SpeciesKey[] = ["pip", "mochi", "bibo", "lumi"];
/** Long enough for real double names ("Maximilian-Alexander"); the headings wrap past it. */
const NAME_MAX = 20;
const STRAND_DOT: Record<Strand, string> = { math: "bg-sky", read: "bg-coral", write: "bg-sun" };
const BASE = import.meta.env.BASE_URL.replace(/\/?$/, "/");

const oneOf = (list: string[]) => list[Math.floor(Math.random() * list.length)];

type Screen = "setup" | "pick" | "ready" | "play" | "bye" | "stairs" | "note";

// ---------------------------------------------------------------------------
// Tonight, so a reload in the middle picks up where the child was
// ---------------------------------------------------------------------------

const TONIGHT_KEY = "dotbit:ten-minutes:tonight:v1";

interface Tonight {
  v: 1;
  day: number;
  /** The child's id on this device. */
  child: string;
  /** The puzzle being played: the next one dealt is for this slot in SESSION_PLAN. */
  turnId: number;
  log: LogEntry[];
  progress: Progress;
  /** What the child knew when they sat down, for the grown-up's note. */
  before: Progress;
  asked: number;
  /** Playing time so far. */
  activeMs: number;
}

function readTonight(childId: string | null): Tonight | null {
  if (!childId) return null;
  try {
    const t = JSON.parse(localStorage.getItem(TONIGHT_KEY) ?? "null") as Tonight | null;
    if (!t || t.v !== 1 || t.day !== dayNumber() || t.child !== childId) return null;
    if (!Array.isArray(t.log) || !Number.isInteger(t.turnId) || t.turnId <= 0 || t.turnId >= SESSION_PLAN.length) return null;
    return t;
  } catch {
    return null;
  }
}
function writeTonight(t: Tonight) {
  try {
    localStorage.setItem(TONIGHT_KEY, JSON.stringify(t));
  } catch {
    // Full or private storage: a reload starts the night again, nothing worse.
  }
}
export function clearTonight() {
  try {
    localStorage.removeItem(TONIGHT_KEY);
  } catch {
    // Nothing kept.
  }
}

/** The skills whose state differs from `before`: what this session changed. */
function changedSince(before: Progress, now: Progress): Progress {
  const out: Progress = {};
  for (const [k, v] of Object.entries(now) as [SkillId, Progress[SkillId]][]) {
    if (v && JSON.stringify(v) !== JSON.stringify(before[k])) out[k] = v;
  }
  return out;
}

// ---------------------------------------------------------------------------
// Page set-up shared by every screen
// ---------------------------------------------------------------------------

/** Short landscape screens (a phone on its side) get a side-by-side layout. */
function useShort(): boolean {
  const query = "(max-height: 520px) and (orientation: landscape)";
  const [short, setShort] = useState(() => typeof window !== "undefined" && window.matchMedia(query).matches);
  useEffect(() => {
    const mq = window.matchMedia(query);
    const on = () => setShort(mq.matches);
    mq.addEventListener("change", on);
    return () => mq.removeEventListener("change", on);
  }, []);
  return short;
}

function usePageSetup() {
  useEffect(() => {
    const root = document.documentElement;
    root.classList.add("session-page");
    const previousTitle = document.title;
    document.title = "FiveStudy Kids: tonight's ten minutes";
    // Safe-area insets (the notch, the home bar) are only reported with viewport-fit=cover.
    const meta = document.querySelector<HTMLMetaElement>('meta[name="viewport"]');
    const previousViewport = meta?.content;
    if (meta && !/viewport-fit/.test(meta.content)) meta.content = `${meta.content}, viewport-fit=cover`;
    // Leaving the tab stops the voice at once; it would otherwise talk to an empty room.
    const onHidden = () => {
      if (document.hidden) hush();
    };
    document.addEventListener("visibilitychange", onHidden);
    return () => {
      root.classList.remove("session-page");
      document.title = previousTitle;
      if (meta && previousViewport !== undefined) meta.content = previousViewport;
      document.removeEventListener("visibilitychange", onHidden);
    };
  }, []);
}

// ---------------------------------------------------------------------------
// The night
// ---------------------------------------------------------------------------

export function TenMinutes() {
  return (
    <SessionErrorBoundary>
      <Night />
    </SessionErrorBoundary>
  );
}

interface DeviceView {
  file: SaveFile;
  children: StoredChild[];
  activeId: string | null;
}
const viewDevice = (): DeviceView => {
  const d = loadDevice();
  return { file: viewOf(d), children: d.children, activeId: d.activeId };
};

/** /play?child=<id> (links from the parent page) plays that child. The param is then dropped from the address. */
function takeChildParam(): boolean {
  const url = new URL(window.location.href);
  const id = url.searchParams.get("child");
  if (!id) return false;
  setActiveChild(id);
  url.searchParams.delete("child");
  window.history.replaceState(window.history.state, "", url.pathname + url.search + url.hash);
  return loadDevice().activeId === id;
}

function firstScreen(view: DeviceView, chose: boolean): Screen {
  if (!view.file.child) return view.children.length ? "pick" : "setup";
  return view.children.length > 1 && !chose ? "pick" : "ready";
}

function Night() {
  usePageSetup();
  const [start] = useState(() => {
    const chose = takeChildParam();
    load(); // Opening the page also pulls the family from the account once, when signed in.
    const view = viewDevice();
    return { view, screen: firstScreen(view, chose) };
  });
  const [view, setView] = useState<DeviceView>(start.view);
  const [screen, setScreen] = useState<Screen>(start.screen);
  const [setupMode, setSetupMode] = useState<"new" | "edit">("new");
  const [note, setNote] = useState<ParentNote | null>(null);
  /** Playing time used tonight, so Number Stairs never takes the night past ten minutes. */
  const [usedMs, setUsedMs] = useState(0);
  const [greeted, setGreeted] = useState(false);
  const { file, children, activeId } = view;
  const child = file.child;

  // One copy of the save: every write, ours or the account sync's, comes back through here.
  useEffect(() => {
    const off = onDeviceChange((d) => setView({ file: viewOf(d), children: d.children, activeId: d.activeId }));
    // Another tab on this device (the parent page, say) changed the save.
    const onStorage = (e: StorageEvent) => {
      if (e.key === null || e.key.startsWith("dotbit:device")) setView(viewDevice());
    };
    window.addEventListener("storage", onStorage);
    return () => {
      off();
      window.removeEventListener("storage", onStorage);
    };
  }, []);
  // Tonight's session belongs to the child who sat down, by id: its answers, night and note go to
  // that child even if someone else becomes the active child meanwhile, and nowhere if they're removed.
  const [playing, setPlaying] = useState<{ id: string; before: Progress } | null>(null);
  const playingId = playing ? resolveId(loadDevice(), playing.id) : null;
  const playingChild = playingId ? children.find((c) => c.id === playingId) ?? null : null;
  // The child playing was removed (here, in another tab, or on another device): the session stops.
  const lostPlayer = screen === "play" && !playingChild;
  useEffect(() => {
    if (lostPlayer) setScreen(children.length ? "pick" : "setup");
  }, [lostPlayer, children.length]);
  const startPlaying = () => {
    if (!activeId) return;
    setPlaying({ id: activeId, before: file.progress });
    setScreen("play");
  };

  useEffect(() => {
    document.documentElement.dataset.buddy = child?.buddy ?? "pip";
  }, [child?.buddy]);
  useEffect(() => hush, []);

  const addChild = () => {
    setSetupMode("new");
    setScreen("setup");
  };

  if (screen === "setup" || (!child && !children.length)) {
    const editing = setupMode === "edit" && child ? child : null;
    return (
      <Setup
        start={editing}
        onCancel={child ? () => setScreen(editing || children.length < 2 ? "ready" : "pick") : undefined}
        onDone={(c) => {
          playHatchChime();
          if (editing && activeId) updateChild(activeId, () => ({ name: c.name, buddy: c.buddy }));
          else addStoredChild(c);
          setScreen("ready");
        }}
      />
    );
  }
  if (screen === "pick" || !child) {
    return (
      <Pick
        kids={children}
        activeId={activeId}
        onPick={(id) => {
          setActiveChild(id);
          setScreen("ready");
        }}
        onAdd={addChild}
      />
    );
  }
  if (screen === "play" && playing && playingId && playingChild) {
    const before = playing.before;
    return (
      <Session
        child={playingChild}
        before={before}
        resume={readTonight(playingId)}
        onKeep={(t) => writeTonight({ ...t, child: playingId })}
        // Only the skills tonight changed: the rest may have moved on from another device meanwhile.
        onProgress={(progress) => updateChild(playingId, () => ({ progress: changedSince(before, progress) }))}
        onQuit={() => setScreen("ready")}
        onEnd={(result, activeMs) => {
          setNote(result);
          setUsedMs(activeMs);
          setGreeted(false);
          updateChild(playingId, (c) => ({
            nights: [...new Set([...c.nights, dayNumber()])].slice(-60),
            notes: [...c.notes, { ...result, day: dayNumber(), at: new Date().toISOString() }].slice(-120),
          }));
          setScreen("bye");
        }}
      />
    );
  }
  if (screen === "bye") {
    return (
      <Bye
        child={playingChild ?? child}
        greet={!greeted}
        stairsMs={LONGEST_MS - usedMs}
        onGreeted={() => setGreeted(true)}
        onStairs={() => setScreen("stairs")}
        onNote={() => setScreen(note ? "note" : "ready")}
      />
    );
  }
  if (screen === "stairs") {
    return (
      <Stairs
        child={playingChild ?? child}
        bestKey={`dotbit:number-stairs:best:${playingId ?? activeId ?? child.name}`}
        ms={LONGEST_MS - usedMs}
        onPlayed={(ms) => setUsedMs((u) => u + ms)}
        onDone={() => setScreen("bye")}
      />
    );
  }
  if (screen === "note" && note) {
    return <Note note={note} nights={(playingChild ?? file).nights} onDone={() => setScreen("ready")} />;
  }
  return (
    <Ready
      child={child}
      nights={file.nights}
      resume={readTonight(activeId)}
      others={children.length > 1}
      onPlay={startPlaying}
      onSwitch={() => setScreen("pick")}
      onEdit={() => {
        setSetupMode("edit");
        setScreen("setup");
      }}
      onAdd={addChild}
    />
  );
}

// ---------------------------------------------------------------------------
// Grown-ups' gate
// ---------------------------------------------------------------------------

/**
 * Press and hold, so a child tapping around doesn't leave the session or open the grown-up's page.
 * Keyboard users (grown-ups, nearly always) can press Enter.
 */
/**
 * A hold finishes while the finger is still down, and the screen under it changes. Lifting the finger would
 * then tap whatever just appeared there (a mouse keeps its click on the old button; a touch does not).
 * So the release of that pointer, and the click it makes, are eaten.
 */
function swallowRelease(pointerId: number) {
  const eat = (e: Event) => {
    e.preventDefault();
    e.stopPropagation();
  };
  const stop = () => {
    window.removeEventListener("click", eat, true);
    window.removeEventListener("pointerup", up, true);
    window.removeEventListener("pointercancel", up, true);
    window.removeEventListener("pointerdown", stop, true);
    clearTimeout(safety);
  };
  const up = (e: PointerEvent) => {
    if (e.pointerId !== pointerId) return;
    e.stopPropagation();
    // The release's own click comes straight after; nothing waits longer than this.
    clearTimeout(safety);
    safety = setTimeout(stop, 600);
  };
  window.addEventListener("click", eat, true);
  window.addEventListener("pointerup", up, true);
  window.addEventListener("pointercancel", up, true);
  // Every new tap starts with a pointerdown; the lifted finger's click doesn't. So a new tap ends the eating.
  window.addEventListener("pointerdown", stop, true);
  let safety = setTimeout(stop, 15000);
}

function HoldButton({
  label, onDone, ms = 1200, className = "", children,
}: {
  label: string;
  onDone: () => void;
  ms?: number;
  className?: string;
  children?: React.ReactNode;
}) {
  const [holding, setHolding] = useState(false);
  const timer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);
  useEffect(() => () => clearTimeout(timer.current), []);
  const release = () => {
    clearTimeout(timer.current);
    setHolding(false);
  };
  return (
    <button type="button" data-holding={holding} aria-label={/hold/i.test(label) ? label : `${label}. Press and hold.`}
      style={{ "--hold-ms": `${ms}ms` } as React.CSSProperties}
      className={`session-hold key key-white ${className}`}
      onPointerDown={(e) => {
        if (e.button !== 0) return;
        const { pointerId } = e;
        e.currentTarget.setPointerCapture?.(pointerId);
        setHolding(true);
        timer.current = setTimeout(() => {
          setHolding(false);
          navigator.vibrate?.(12);
          swallowRelease(pointerId);
          onDone();
        }, ms);
      }}
      onPointerUp={release} onPointerCancel={release} onLostPointerCapture={release}
      onContextMenu={(e) => e.preventDefault()}
      onKeyDown={(e) => {
        if (e.key === "Enter" || e.key === " ") {
          e.preventDefault();
          onDone();
        }
      }}>
      <span className="flex items-center justify-center gap-2">{children ?? label}</span>
      <span className="session-hold-hint" aria-hidden="true">{holding ? "Keep holding" : ""}</span>
    </button>
  );
}

// ---------------------------------------------------------------------------
// Before playing
// ---------------------------------------------------------------------------

function Setup({ start, onDone, onCancel }: { start: Child | null; onDone: (child: Child) => void; onCancel?: () => void }) {
  const [name, setName] = useState(start?.name ?? "");
  const [buddy, setBuddy] = useState<SpeciesKey>(start?.buddy ?? "pip");
  useEffect(() => {
    document.documentElement.dataset.buddy = buddy;
  }, [buddy]);
  const clean = name.trim().replace(/\s+/g, " ");
  return (
    <main className="session-screen min-h-dvh flex items-center justify-center">
      <form
        className="card w-full max-w-[520px] p-6 sm:p-8 flex flex-col gap-6"
        onSubmit={(e) => {
          e.preventDefault();
          if (!clean) return;
          unlockAudio();
          onDone({ name: clean, buddy });
        }}
      >
        <h1 className="text-[34px] sm:text-[40px] font-black leading-tight tracking-tight">Who&apos;s playing?</h1>
        <label>
          <span className="label">Child&apos;s first name</span>
          <input className="field" value={name} maxLength={NAME_MAX} autoComplete="off" autoCorrect="off"
            autoCapitalize="words" spellCheck={false} enterKeyHint="go" required
            onChange={(e) => setName(e.target.value.slice(0, NAME_MAX))} />
        </label>
        <fieldset>
          <legend className="label">Pick a buddy</legend>
          <div className="grid grid-cols-4 gap-2 sm:gap-3">
            {SPECIES.map((s) => (
              <button key={s} type="button" aria-pressed={buddy === s} onClick={() => setBuddy(s)}
                className={`flex flex-col items-center gap-2 rounded-[1.4rem] p-2 pb-2.5 cursor-pointer text-[16px] font-extrabold ${
                  buddy === s ? "bg-buddy-tint shadow-[inset_0_0_0_3px_var(--buddy)]" : ""
                }`}>
                <BuddyAvatar species={s} size={72} />
                {SPECIES_META[s].label}
              </button>
            ))}
          </div>
        </fieldset>
        <div className="flex gap-3">
          {onCancel && (
            <button type="button" onClick={onCancel} className="key key-white h-16 px-6 text-[18px]">Back</button>
          )}
          <button type="submit" disabled={!clean} className="key key-buddy h-16 text-[20px] flex-1">
            {start ? "Save" : "Start"}
            <ArrowRight className="w-6 h-6" aria-hidden="true" />
          </button>
        </div>
        <p className="text-[15px] text-ink-2">
          FiveStudy Kids never uses the microphone or the camera, and never shows ads.
        </p>
      </form>
    </main>
  );
}

function WeekDots({ nights }: { nights: number[] }) {
  const today = dayNumber();
  return (
    <div className="flex items-end gap-2.5" role="img"
      aria-label={`Played on ${nights.filter((n) => n > today - 7).length} of the last 7 days`}>
      {Array.from({ length: 7 }, (_, i) => today - 6 + i).map((d) => (
        <span key={d} className="flex flex-col items-center gap-1.5">
          <i className={`block w-6 h-6 rounded-full ${nights.includes(d) ? "bg-buddy" : "bg-white shadow-[inset_0_0_0_2.5px_var(--color-key-edge)]"}`} />
          <span className="text-[13px] font-bold text-ink-2" aria-hidden="true">
            {new Date(d * 86400000).toLocaleDateString("en-US", { weekday: "narrow", timeZone: "UTC" })}
          </span>
        </span>
      ))}
    </div>
  );
}

/** The grown-ups' corner: press and hold, then the parent page and the settings for this device. */
function GrownUps({ onEdit, onAdd }: { onEdit?: () => void; onAdd: () => void }) {
  const [open, setOpen] = useState(false);
  if (!open) return <HoldButton label="Grown-ups" onDone={() => setOpen(true)} className="h-12 px-5 text-[16px]" />;
  return (
    <nav aria-label="For grown-ups" className="flex flex-wrap items-center justify-center gap-2.5">
      <a href={`${BASE}parent`} className="key key-white h-12 px-5 text-[16px]">Parent page</a>
      {onEdit && <button type="button" onClick={onEdit} className="key key-white h-12 px-5 text-[16px]">Change name or buddy</button>}
      <button type="button" onClick={onAdd} className="key key-white h-12 px-5 text-[16px]">Add a child</button>
      <button type="button" onClick={() => setOpen(false)} aria-label="Close" className="key key-white w-12 h-12 rounded-full">
        <X className="w-5 h-5" aria-hidden="true" />
      </button>
    </nav>
  );
}

/** Several children on one device: each taps their own buddy. No typing, no reading needed. */
function Pick({
  kids, activeId, onPick, onAdd,
}: { kids: StoredChild[]; activeId: string | null; onPick: (id: string) => void; onAdd: () => void }) {
  return (
    <main className="session-screen min-h-dvh max-w-[980px] mx-auto flex flex-col items-center justify-center gap-7 sm:gap-9">
      <h1 className="text-[34px] sm:text-[46px] font-black leading-tight tracking-tight text-center">Who&apos;s playing tonight?</h1>
      <ul className="session-pick w-full flex flex-wrap justify-center gap-3 sm:gap-5">
        {kids.map((c) => (
          <li key={c.id}>
            <button type="button" data-child={c.id} onClick={() => {
              unlockAudio();
              onPick(c.id);
            }}
              data-buddy={c.buddy}
              className={`session-pick-tile key key-white flex-col gap-2 sm:gap-3 ${c.id === activeId ? "session-pick-last" : ""}`}>
              <BuddyAvatar species={c.buddy} size={112} />
              <span className="text-[22px] sm:text-[26px] font-black leading-tight max-w-full truncate">{c.name}</span>
            </button>
          </li>
        ))}
      </ul>
      <GrownUps onAdd={onAdd} />
    </main>
  );
}

function Ready({
  child, nights, resume, others, onPlay, onSwitch, onEdit, onAdd,
}: {
  child: Child;
  nights: number[];
  resume: Tonight | null;
  others: boolean;
  onPlay: () => void;
  onSwitch: () => void;
  onEdit: () => void;
  onAdd: () => void;
}) {
  const short = useShort();
  const playedToday = nights.includes(dayNumber());
  return (
    <main className="session-screen session-split min-h-dvh max-w-[980px] mx-auto flex flex-col items-center justify-center gap-6 sm:gap-7">
      <div className="stage session-split-stage w-full max-w-[760px] rounded-[2rem] overflow-hidden">
        <BuddyStage cast={[{ species: child.buddy }]} maxHeight={short ? 220 : 300} />
      </div>
      <div className={`flex flex-col items-center ${short ? "gap-3" : "gap-6 sm:gap-7"}`}>
        <h1 className={`session-name ${child.name.length > 10 ? "text-[30px] sm:text-[42px]" : "text-[36px] sm:text-[46px]"} font-black leading-none tracking-tight text-center`}>
          Hi {child.name}!
        </h1>
        <button type="button"
          onClick={() => {
            unlockAudio();
            onPlay();
          }}
          aria-label={resume ? "Keep playing" : playedToday ? "Play again" : "Play"}
          className={`key key-buddy rounded-full ${short ? "w-24 h-24" : "w-32 h-32"}`}>
          <Play className={`${short ? "w-11 h-11" : "w-14 h-14"} ml-1.5 fill-current`} strokeWidth={2.5} aria-hidden="true" />
        </button>
        {resume && (
          <p className={`${short ? "" : "-mt-2"} text-[17px] font-extrabold text-ink-2`}>
            {resume.turnId} of {SESSION_PLAN.length} done tonight
          </p>
        )}
        <WeekDots nights={nights} />
        {others && (
          <button type="button" onClick={onSwitch} className="text-[17px] font-extrabold text-ink-2 underline underline-offset-4 cursor-pointer p-2 -my-2">
            Not {child.name}?
          </button>
        )}
        <GrownUps onEdit={onEdit} onAdd={onAdd} />
      </div>
    </main>
  );
}

// ---------------------------------------------------------------------------
// Playing
// ---------------------------------------------------------------------------

interface Turn {
  id: number;
  item: Item;
  comeback: boolean;
}

function Session({
  child, before: progressSoFar, resume: resumeProp, onKeep, onProgress, onEnd, onQuit,
}: {
  child: Child;
  before: Progress;
  resume: Tonight | null;
  onKeep: (t: Tonight) => void;
  onProgress: (p: Progress) => void;
  onEnd: (note: ParentNote, activeMs: number) => void;
  onQuit: () => void;
}) {
  const short = useShort();
  // Where tonight stood when this screen opened. (The prop follows the save as each puzzle is kept.)
  const resume = useRef(resumeProp).current;
  const today = useRef(dayNumber()).current;
  // The prop moves on as tonight is saved; the grown-up's note needs what was true when they sat down.
  const before = useRef<Progress>(resume?.before ?? progressSoFar).current;
  const progress = useRef<Progress>(resume?.progress ?? before);
  const log = useRef<LogEntry[]>(resume?.log ?? []);
  const asked = useRef(resume?.asked ?? 0);
  const closed = useRef(false);
  const ended = useRef(false);
  /** What the first try on this item showed. Set once; later tries don't change what they know. */
  const first = useRef<{ ok: boolean; finding: Finding } | null>(null);
  const finalMisses = useRef(0);

  // Playing time: it stops while the tab is hidden or the stop question is up.
  const clock = useRef({ active: resume?.activeMs ?? 0, since: Date.now() as number | null });
  const elapsed = () => clock.current.active + (clock.current.since === null ? 0 : Date.now() - clock.current.since);
  const stopClock = () => {
    if (clock.current.since === null) return;
    clock.current.active += Date.now() - clock.current.since;
    clock.current.since = null;
  };
  const startClock = () => {
    if (clock.current.since === null) clock.current.since = Date.now();
  };

  const deal = useCallback((id: number): Turn => {
    const { skill, comeback } = nextSkill(SESSION_PLAN[id], progress.current, log.current, today);
    const item = makeItem(skill, progress.current[skill]?.level ?? 1, log.current.map((e) => e.key));
    preloadItem(item);
    return { id, comeback, item };
  }, [today]);

  const [turn, setTurn] = useState<Turn>(() => deal(resume?.turnId ?? 0));
  const [phase, setPhase] = useState<Phase>("ask");
  const [bubble, setBubble] = useState("");
  const [mood, setMood] = useState<BuddyMood>("idle");
  const [quiet, setQuiet] = useState(isMuted);
  const [stopping, setStopping] = useState(false);
  const [away, setAway] = useState(false);

  const speak = useCallback(async (text: string, after: BuddyMood = "idle", during: BuddyMood = "speaking") => {
    if (closed.current) return false;
    setBubble(text);
    setMood(during);
    const finished = await say(text);
    if (finished && !closed.current) setMood(after);
    return finished;
  }, []);

  const keep = useCallback((turnId: number) => {
    onKeep({
      v: 1, day: today, child: "", turnId, log: log.current, progress: progress.current, before,
      asked: asked.current, activeMs: elapsed(),
    });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [today, before]);

  // Ask each new question.
  useEffect(() => {
    closed.current = false;
    let live = true;
    const lines: string[] = [];
    if (turn.id === 0) lines.push(Object.keys(before).length > 0 ? line.helloAgain(child.name) : line.hello(child.name));
    else if (resume && turn.id === resume.turnId && log.current.length === resume.log.length) lines.push(`Welcome back, ${child.name}!`);
    const remaining = LONGEST_MS - elapsed();
    if (turn.id > 0 && turn.id < SESSION_PLAN.length - 1 && remaining < 75_000) lines.push("Last one for tonight.");
    const last = log.current.filter((e) => strandOf(e.skill) === strandOf(turn.item.skill)).at(-1);
    if (turn.comeback) lines.push(line.comeback);
    else if (last && !last.ok && last.skill === turn.item.skill) lines.push(line.sameAgain);
    lines.push(askLine(turn.item));
    void (async () => {
      // Children answer before the buddy finishes. Once a line is cut off, the rest of the introduction is stale.
      for (const text of lines) if (!live || !(await speak(text))) return;
    })();
    return () => {
      live = false;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [turn.id]);

  useEffect(() => () => {
    closed.current = true;
    hush();
  }, []);

  function endNight() {
    if (ended.current) return;
    ended.current = true;
    closed.current = true;
    hush();
    stopClock();
    clearTonight();
    const gained = (Object.keys(progress.current) as SkillId[]).filter((id) => isSolid(progress.current[id]) && !isSolid(before[id]));
    const earlier = [before["add-see"], before["add-cover"]].flatMap((s) => s?.recent.map((e) => e.finding) ?? []);
    const addedBefore = earlier.includes("count-on") ? "on" : earlier.includes("count-all") ? "all" : null;
    onEnd(parentNote({
      child: child.name,
      minutes: Math.max(1, Math.round(clock.current.active / 60000)),
      log: log.current,
      gained,
      addedBefore,
    }), clock.current.active);
  }

  // Pause while the tab is hidden: the voice stops, the clock stops, and the question is asked again on return.
  useEffect(() => {
    const onVisibility = () => {
      if (document.hidden) {
        stopClock();
        hush();
        setAway(true);
      } else {
        setAway(false);
        if (!stopping) startClock();
      }
    };
    document.addEventListener("visibilitychange", onVisibility);
    return () => document.removeEventListener("visibilitychange", onVisibility);
  }, [stopping]);
  // Coming back: say the question again so the child knows where they were.
  const wasAway = useRef(false);
  useEffect(() => {
    if (away) wasAway.current = true;
    else if (wasAway.current) {
      wasAway.current = false;
      if (canAnswer(phase) && !stopping && bubble) void speak(bubble);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [away]);

  // A puzzle that runs far past the ten minutes still ends the night, kindly.
  useEffect(() => {
    const id = setInterval(() => {
      if (!ended.current && elapsed() > LONGEST_MS + OVERTIME_MS && canAnswer(phase)) endNight();
    }, 5000);
    return () => clearInterval(id);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [phase]);

  function finishItem() {
    const result = first.current ?? { ok: false, finding: "guess" as Finding };
    const { skill } = turn.item;
    progress.current = { ...progress.current, [skill]: applyResult(progress.current[skill], { day: today, ...result }) };
    log.current = [...log.current, { skill, key: itemKey(turn.item), comeback: turn.comeback, ...result }];
    onProgress(progress.current);
    first.current = null;
    finalMisses.current = 0;

    const next = turn.id + 1;
    if (next >= SESSION_PLAN.length || elapsed() > LONGEST_MS) {
      endNight();
      return;
    }
    keep(next);
    setPhase("ask");
    setTurn(deal(next));
  }

  async function succeed(d: Diagnosis, helped: boolean) {
    setPhase("done");
    playSuccessFanfare();
    const praise = helped ? oneOf(AFTER_HELP) : oneOf(PRAISE[d.finding] ?? ["You got it!"]);
    // They read it first; now they get to hear that they were right.
    const word = turn.item.kind === "read" ? `${turn.item.word.text[0].toUpperCase()}${turn.item.word.text.slice(1)}! ` : "";
    await speak(word + praise, "celebrating", "celebrating");
    await pause(350);
    if (!closed.current) finishItem();
  }

  async function handleAnswer(d: Diagnosis) {
    if (!canAnswer(phase) || stopping) return;
    if (phase === "ask" && shouldAskToShow(d, turn.item, progress.current[turn.item.skill], asked.current)) {
      asked.current++;
      setPhase("show");
      void speak(line.showMe);
      return;
    }
    if (d.correct) {
      const helped = phase === "retry" || phase === "final";
      first.current ??= { ok: true, finding: d.finding };
      await succeed(d, helped);
      return;
    }
    playGentleBoop();
    first.current ??= { ok: false, finding: phase === "show" ? "guess" : d.finding };
    if (phase === "ask" || phase === "show") {
      setPhase("retry");
      void speak(hintLine(d.finding, turn.item));
    } else if (phase === "retry") {
      // Freeze the board while the buddy says it will show how.
      setPhase("done");
      await speak(togetherLine(turn.item));
      if (!closed.current) setPhase("together");
    } else if (++finalMisses.current >= 2) {
      setPhase("done");
      await speak(line.letGo);
      if (!closed.current) finishItem();
    } else {
      void speak(hintLine(d.finding, turn.item));
    }
  }

  const props = {
    phase,
    onAnswer: (d: Diagnosis) => void handleAnswer(d),
    onShown: () => {
      setPhase("final");
      void speak(turn.item.kind === "write" ? "Your turn!" : askLine(turn.item));
    },
  };
  const { item } = turn;

  const stopButton = (
    <button type="button"
      onClick={() => {
        hush();
        stopClock();
        setStopping(true);
      }}
      aria-label="Stop playing" className="key key-white w-12 h-12 rounded-full shrink-0">
      <X className="w-5 h-5" aria-hidden="true" />
    </button>
  );
  const muteButton = (
    <button type="button" aria-pressed={quiet} aria-label={quiet ? "Turn sound on" : "Turn sound off"}
      onClick={() => {
        const next = !quiet;
        setMuted(next);
        setQuiet(next);
        if (!next) {
          retrySpeech();
          unlockAudio();
          if (bubble && canAnswer(phase)) void speak(bubble);
        }
      }}
      className="key key-white w-12 h-12 rounded-full shrink-0">
      {quiet ? <VolumeX className="w-5 h-5" aria-hidden="true" /> : <Volume2 className="w-5 h-5" aria-hidden="true" />}
    </button>
  );
  const dots = (
    <div className="flex-1 flex justify-center gap-1.5 sm:gap-2.5" role="progressbar" aria-label="Tonight's puzzles"
      aria-valuemin={0} aria-valuemax={SESSION_PLAN.length} aria-valuenow={turn.id}
      aria-valuetext={`Puzzle ${turn.id + 1} of ${SESSION_PLAN.length}`}>
      {SESSION_PLAN.map((strand, i) => (
        <i key={i} className={`block rounded-full transition-colors ${short ? "w-2.5 h-2.5" : "w-3.5 h-3.5 sm:w-[18px] sm:h-[18px]"} ${
          i < turn.id ? STRAND_DOT[strand] : i === turn.id ? "bg-ink" : "bg-white shadow-[inset_0_0_0_2px_var(--color-key-edge)]"
        }`} />
      ))}
    </div>
  );
  const buddyLine = (
    <button type="button" aria-label="Hear it again" disabled={!canAnswer(phase) || !bubble}
      onClick={() => {
        retrySpeech();
        unlockAudio();
        void speak(bubble);
      }}
      className={`session-bubble flex min-w-0 items-center gap-3 sm:gap-4 text-left cursor-pointer ${short ? "flex-1" : ""}`}>
      <BuddyAvatar species={child.buddy} mood={mood} size={short ? 56 : 84} />
      <span aria-hidden="true" className={`flex-1 rounded-[1.5rem] bg-white px-5 py-3 flex items-center font-extrabold leading-snug ${
        short ? "min-h-[64px] text-[17px]" : "min-h-[104px] sm:min-h-[84px] text-[19px] sm:text-[23px]"
      }`}>
        {bubble}
      </span>
    </button>
  );

  return (
    <main className={`session-play mx-auto flex flex-col ${short ? "max-w-[980px] gap-2" : "max-w-[760px] xl:max-w-[880px] gap-3 sm:gap-4"}`}
      data-item={import.meta.env.DEV ? JSON.stringify(item) : undefined} data-turn={turn.id} data-phase={phase}>
      {/* Screen readers hear the buddy here; the speech bubble itself is a button. */}
      <p className="sr-only" aria-live="polite">{bubble}</p>
      {short ? (
        <>
          <header className="flex items-center gap-2.5">
            {stopButton}
            {buddyLine}
            {muteButton}
          </header>
          {dots}
        </>
      ) : (
        <>
          <header className="flex items-center gap-2.5">
            {stopButton}
            {dots}
            {muteButton}
          </header>
          {buddyLine}
        </>
      )}

      <React.Fragment key={turn.id}>
        <TaskFor item={item} {...props} />
      </React.Fragment>

      {stopping && (
        <StopSheet
          canNote={log.current.length >= NOTE_AFTER}
          onKeep={() => {
            setStopping(false);
            startClock();
            if (bubble && canAnswer(phase)) void speak(bubble);
          }}
          onStop={() => {
            if (log.current.length >= NOTE_AFTER) {
              endNight();
              return;
            }
            // Too little to say anything about yet. Keep the night, so Play picks it up again.
            closed.current = true;
            hush();
            if (turn.id > 0) keep(turn.id);
            onQuit();
          }}
        />
      )}
    </main>
  );
}

function StopSheet({ canNote, onKeep, onStop }: { canNote: boolean; onKeep: () => void; onStop: () => void }) {
  const keepRef = useRef<HTMLButtonElement | null>(null);
  useEffect(() => {
    keepRef.current?.focus();
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") onKeep();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [onKeep]);
  return (
    <div className="session-sheet" role="dialog" aria-modal="true" aria-labelledby="stop-title">
      <div className="card w-full max-w-[460px] p-6 sm:p-8 flex flex-col gap-5 anim-rise">
        <h2 id="stop-title" className="text-[28px] sm:text-[32px] font-black leading-tight tracking-tight">Stop for tonight?</h2>
        <p className="text-[17px] font-bold text-ink-2 -mt-2">
          {canNote ? "You'll get tonight's note for what's been played so far." : "Play picks up right here later tonight."}
        </p>
        <button ref={keepRef} type="button" onClick={onKeep} className="key key-buddy h-16 text-[20px]">
          Keep playing
        </button>
        <HoldButton label="Grown-ups: hold to stop" onDone={onStop} className="h-14 text-[17px]" />
      </div>
    </div>
  );
}

// ---------------------------------------------------------------------------
// After playing
// ---------------------------------------------------------------------------

function Bye({
  child, greet, stairsMs, onGreeted, onStairs, onNote,
}: {
  child: Child;
  greet: boolean;
  stairsMs: number;
  onGreeted: () => void;
  onStairs: () => void;
  onNote: () => void;
}) {
  const short = useShort();
  useEffect(() => {
    if (greet) {
      void say(line.bye(child.name));
      onGreeted();
    }
    return hush;
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  const stairs = stairsMs >= STAIRS_MIN_MS;
  return (
    <main className="session-screen session-split min-h-dvh max-w-[980px] mx-auto flex flex-col items-center justify-center gap-7">
      <div className="stage session-split-stage w-full max-w-[760px] rounded-[2rem] overflow-hidden">
        <BuddyStage cast={[{ species: child.buddy, mood: "celebrating" }]} maxHeight={short ? 220 : 320} />
      </div>
      <div className={`flex flex-col items-center ${short ? "gap-4" : "gap-6"}`}>
        <h1 className={`session-name ${short || child.name.length > 10 ? "text-[28px] sm:text-[40px]" : "text-[34px] sm:text-[44px]"} font-black leading-tight tracking-tight text-center`}>
          {line.bye(child.name)}
        </h1>
        {stairs && (
          <button type="button" onClick={() => {
            unlockAudio();
            onStairs();
          }} className="key key-buddy h-16 px-8 text-[20px]">
            Climb the stairs
            <ArrowRight className="w-6 h-6" aria-hidden="true" />
          </button>
        )}
        <HoldButton label="Grown-ups: press and hold" onDone={onNote} className="h-16 px-7 text-[18px]" />
      </div>
    </main>
  );
}

/** A short game after the session, only while the ten minutes last. */
function Stairs({
  child, bestKey, ms, onPlayed, onDone,
}: { child: Child; bestKey: string; ms: number; onPlayed: (ms: number) => void; onDone: () => void }) {
  const startedAt = useRef(Date.now());
  const [timeUp, setTimeUp] = useState(false);
  useEffect(() => {
    const t = setTimeout(() => setTimeUp(true), Math.max(0, ms));
    return () => {
      clearTimeout(t);
      onPlayed(Date.now() - startedAt.current);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  useEffect(() => {
    if (!timeUp) return;
    let live = true;
    void say("That's all the stairs for tonight.").then(() => {
      if (live) onDone();
    });
    return () => {
      live = false;
    };
  }, [timeUp, onDone]);
  return (
    <main className="session-screen min-h-dvh max-w-[760px] mx-auto flex flex-col justify-center gap-4">
      {timeUp ? (
        <p className="text-center text-[26px] font-black" role="status">That&apos;s all the stairs for tonight.</p>
      ) : (
        <NumberStairs
          species={child.buddy}
          storageKey={bestKey}
          onExit={onDone}
        />
      )}
    </main>
  );
}

function Note({ note, nights, onDone }: { note: ParentNote; nights: number[]; onDone: () => void }) {
  const [copied, setCopied] = useState(false);
  async function share() {
    const text = noteAsText(note);
    try {
      if (navigator.share) await navigator.share({ text });
      else {
        await navigator.clipboard.writeText(text);
        setCopied(true);
      }
    } catch {
      // They closed the share sheet.
    }
  }
  return (
    <main className="session-screen session-note min-h-dvh max-w-[640px] mx-auto flex flex-col justify-center gap-5">
      <article className="card p-6 sm:p-9 flex flex-col gap-6">
        <h1 className="text-[27px] sm:text-[32px] font-black leading-tight tracking-tight">{note.headline}</h1>
        {note.points.map((p) => (
          <section key={p.label}>
            <h2 className="text-[16px] font-extrabold text-ink-2">{p.label}</h2>
            <p className="mt-1 text-[20px] sm:text-[21px] font-bold leading-snug">{p.text}</p>
          </section>
        ))}
        <WeekDots nights={nights} />
        <a href={`${BASE}parent`} className="inline-flex items-center min-h-12 -my-2 text-[16px] font-extrabold text-ink-2 underline underline-offset-4 self-start">
          See every night on the parent page
        </a>
      </article>
      <div className="grid grid-cols-2 gap-3 pb-1">
        <button type="button" onClick={() => void share()} className="key key-white h-14 text-[18px]">
          {copied ? <Check className="w-5 h-5" aria-hidden="true" /> : <Share2 className="w-5 h-5" aria-hidden="true" />}
          {copied ? "Copied" : "Share"}
        </button>
        <button type="button" onClick={onDone} className="key key-buddy h-14 text-[18px]">Done</button>
      </div>
    </main>
  );
}

// ---------------------------------------------------------------------------
// When something breaks
// ---------------------------------------------------------------------------

class SessionErrorBoundary extends React.Component<{ children: React.ReactNode }, { failed: boolean }> {
  state = { failed: false };
  static getDerivedStateFromError() {
    return { failed: true };
  }
  componentDidCatch(error: unknown) {
    hush();
    // A broken puzzle shouldn't come straight back on reload.
    clearTonight();
    console.error("FiveStudy Kids session error", error);
  }
  render() {
    if (!this.state.failed) return this.props.children;
    return (
      <main className="session-screen min-h-dvh flex items-center justify-center">
        <div className="card w-full max-w-[460px] p-6 sm:p-8 flex flex-col gap-5 text-center" role="alert">
          <h1 className="text-[30px] font-black leading-tight tracking-tight">Oops, the buddy tripped.</h1>
          <p className="text-[18px] font-bold text-ink-2">Everything learned so far is saved. Let&apos;s start again.</p>
          <button type="button" onClick={() => window.location.reload()} className="key key-buddy h-16 text-[20px]">
            Start again
          </button>
        </div>
      </main>
    );
  }
}

export default TenMinutes;
