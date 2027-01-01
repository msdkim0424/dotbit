import React, { useCallback, useEffect, useRef, useState } from "react";
import { Volume2, VolumeX, X } from "lucide-react";
import { BeadString } from "../beads/BeadString";
import { LiveBuddy, type Mood } from "../beads/LiveBuddy";
import { beadsOf, flock } from "../beads/wool";
import { Quiet } from "../components/Quiet";
import { KeepHer } from "../components/KeepHer";
import { LookFor } from "../components/LookFor";
import { Setup } from "../components/Setup";
import { type HabitOf, NAMES } from "../landing/friends";
import { href, SiteHeader } from "../landing/site";
import { GROUND, setGround, useGround } from "../lib/ground";
import { playGentleBoop, playHatchChime, playSuccessFanfare } from "../lib/sfx";
import { Bye, Note, Stairs } from "./After";
import { Pick, Ready } from "./Before";
import { dreamIn, thingIn } from "./dream";
import {
  applyResult, dayNumber, isSolid, itemKey, SESSION_PLAN, shouldAskToShow, strandOf,
  type Diagnosis, type Finding, type Item, type LogEntry, type Progress, type SkillId, type Strand,
} from "./engine";
import { HoldButton } from "./HoldButton";
import { AFTER_HELP, askLine, hintLine, lambPoint, line, parentNote, PRAISE, togetherLine, type ParentNote } from "./lines";
import { dealTurn, type Looking, looking, sawIn, sawTonight } from "./lookout";
// Straight from the store, not account/api: the session page shouldn't load the account code to play.
// (account/api re-exports these same functions.)
import {
  addChild as addStoredChild, familyAway, load, loadDevice, onDeviceChange, resolveId, setActiveChild, updateChild, viewOf,
  type Child, type SaveFile, type StoredChild,
} from "./store";
import { TaskFor } from "./tasks/index";
import { ASK_HOW, ideaOf, REPLY, sumOf } from "./talk";
import { TalkTurn, type Ear } from "./TalkTurn";
import { askForMic, earReady, hearAnswer, loadEar, talkOn } from "./hear";
import { canAnswer, type Phase } from "./tasks/shared";
import { hush, isMuted, pause, preloadItem, retrySpeech, say, setMuted, unlockAudio } from "./voice";
import "../components/scene.css";
import "./session.css";

/** A night is ten minutes of playing time. Time with the tab hidden doesn't count. */
const LONGEST_MS = 10 * 60 * 1000;
/** If one puzzle runs on past the ten minutes, the night still ends this much later. */
const OVERTIME_MS = 90 * 1000;
/** Stopping early with at least this many puzzles done still gives the grown-up a note. */
const NOTE_AFTER = 3;
/** Each subject has its own ground, the same three as on the landing page. */
export const STRAND_GROUND: Record<Strand, string> = { math: GROUND.sky, read: GROUND.pink, write: GROUND.green };

/** Where the puzzle is from where Nora stands. */
const BOARD = { x: 0.5, y: 1 };

const oneOf = (list: string[]) => list[Math.floor(Math.random() * list.length)];

type Screen = "away" | "setup" | "look" | "pick" | "ready" | "play" | "bye" | "stairs" | "note";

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

function usePageSetup() {
  useEffect(() => {
    document.title = "FiveStudy Kids: tonight's ten minutes";
    // Leaving the tab stops the voice at once; it would otherwise talk to an empty room.
    const onHidden = () => {
      if (document.hidden) hush();
    };
    document.addEventListener("visibilitychange", onHidden);
    return () => document.removeEventListener("visibilitychange", onHidden);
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

/**
 * /play?child=<id> (links from the parent page) plays that child, and &again wakes Nora for a second time tonight. /play#deb
 * (links from Deb's page) has Nora look for what Deb does, in whoever plays. All are then dropped from the address.
 */
function takeParams(): { chose: boolean; again: boolean; look: HabitOf | null } {
  const url = new URL(window.location.href);
  const id = url.searchParams.get("child");
  const look = NAMES.find((name) => url.hash === `#${name}`) ?? null;
  const again = !!id && url.searchParams.has("again");
  if (id) setActiveChild(id);
  if (look) url.hash = "";
  url.searchParams.delete("child");
  url.searchParams.delete("again");
  if (id || look) window.history.replaceState(window.history.state, "", url.pathname + url.search + url.hash);
  return { chose: !!id && loadDevice().activeId === id, again, look };
}

/** Nora looks for it from tonight on. Null: for nothing. */
const lookFor = (id: string, who: HabitOf | null) => updateChild(id, () => ({ look: who && { who, at: Date.now() } }));

function firstScreen(view: DeviceView, chose: boolean): Screen {
  if (!view.file.child) return view.children.length ? "pick" : "setup";
  return view.children.length > 1 && !chose ? "pick" : "ready";
}

function Night() {
  usePageSetup();
  const [start] = useState(() => {
    const { chose, again, look } = takeParams();
    load(); // Opening the page also pulls the family from the account once, when signed in.
    const screen = familyAway() ? "away" : firstScreen(viewDevice(), chose);
    const only = viewDevice().activeId;
    if (look && screen === "ready" && only) lookFor(only, look);
    return { view: viewDevice(), screen, again, look: screen === "ready" ? null : look };
  });
  /** What the page they came from says to look for, until it is known in whom. */
  const toLook = useRef(start.look);
  const [view, setView] = useState<DeviceView>(start.view);
  const [screen, setScreen] = useState<Screen>(start.screen);
  const [setupMode, setSetupMode] = useState<"new" | "edit">("new");
  const [note, setNote] = useState<ParentNote | null>(null);
  /** Puzzles tonight, for the string on the goodbye screen. */
  const [played, setPlayed] = useState(0);
  /** Playing time used tonight, so Number Stairs never takes the night past ten minutes. */
  const [usedMs, setUsedMs] = useState(0);
  const [greeted, setGreeted] = useState(false);
  /** A grown-up asked for a second time tonight. */
  const [again, setAgain] = useState(start.again);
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
  // Nobody is here, but they are in the account.
  useEffect(() => {
    if (start.screen !== "away") return;
    let live = true;
    void import("../account/api").then((account) => account.bringBack()).catch(() => {}).then(() => {
      if (live) setScreen(firstScreen(viewDevice(), false));
    });
    return () => {
      live = false;
    };
  }, [start]);
  // Tonight's session belongs to the child who sat down, by id: its answers, night and note go to
  // that child even if someone else becomes the active child meanwhile, and nowhere if they're removed.
  const [playing, setPlaying] = useState<{ id: string; before: Progress; canTalk: boolean } | null>(null);
  const playingId = playing ? resolveId(loadDevice(), playing.id) : null;
  const playingChild = playingId ? children.find((c) => c.id === playingId) ?? null : null;
  // The child playing was removed (here, in another tab, or on another device): the session stops.
  const lostPlayer = screen === "play" && !playingChild;
  useEffect(() => {
    if (lostPlayer) setScreen(children.length ? "pick" : "setup");
  }, [lostPlayer, children.length]);
  const startPlaying = async () => {
    if (!activeId) return;
    // With talking turned on, a browser that wants to ask about the microphone asks now, not in the middle of a puzzle.
    const canTalk = talkOn() && (await askForMic({ onlyIfAsking: true }));
    setPlaying({ id: activeId, before: file.progress, canTalk });
    setScreen("play");
  };

  useEffect(() => hush, []);

  const addChild = () => {
    setSetupMode("new");
    setScreen("setup");
  };

  if (screen === "away") return <Quiet title="Nora is on her way…" />;
  if (screen === "setup" || (!child && !children.length)) {
    const editing = setupMode === "edit" && child ? child : null;
    return (
      <main>
        <Setup
          title="Who's playing?"
          action={editing ? "Save" : "Start"}
          start={editing}
          header={children.length ? undefined : <SiteHeader><a href={`${href("parent")}#sign-in`}>Sign in</a></SiteHeader>}
          notice={children.length ? undefined : <KeepHer of={toLook.current} />}
          onBack={child ? () => setScreen(editing || children.length < 2 ? "ready" : "pick") : undefined}
          onDone={(c) => {
            unlockAudio();
            playHatchChime();
            if (editing && activeId) {
              updateChild(activeId, () => ({ name: c.name, buddy: c.buddy }));
              setScreen("ready");
              return;
            }
            const added = addStoredChild(c);
            if (toLook.current) lookFor(added.id, toLook.current);
            setScreen(toLook.current ? "ready" : "look");
            toLook.current = null;
          }}
        />
      </main>
    );
  }
  if (screen === "look" && child && activeId) {
    return (
      <LookFor name={child.name}
        onPick={(who) => {
          lookFor(activeId, who);
          setScreen("ready");
        }}
      />
    );
  }
  if (screen === "pick" || !child) {
    return (
      <Pick
        kids={children}
        onPick={(id) => {
          setActiveChild(id);
          if (toLook.current) lookFor(id, toLook.current);
          toLook.current = null;
          setAgain(false);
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
        beads={flock(beadsOf(playingChild.nights, playingChild.wool)).wool}
        before={before}
        dreamt={playingChild.notes.slice(-7).flatMap((n) => dreamIn(n)?.text ?? [])}
        look={looking(playingChild, dayNumber())}
        canTalk={playing.canTalk}
        resume={readTonight(playingId)}
        onKeep={(t) => writeTonight({ ...t, child: playingId })}
        // Only the skills tonight changed: the rest may have moved on from another device meanwhile.
        onProgress={(progress) => updateChild(playingId, () => ({ progress: changedSince(before, progress) }))}
        onQuit={() => setScreen("ready")}
        onEnd={(session, done, activeMs) => {
          const nights = [...new Set([...playingChild.nights, dayNumber()])];
          const first = nights.length > playingChild.nights.length;
          const result = { ...session, points: [...session.points, ...(first ? lambPoint(playingChild.name, nights.length) : [])] };
          setNote(result);
          setPlayed(done);
          setUsedMs(activeMs);
          setGreeted(false);
          setAgain(false);
          updateChild(playingId, (c) => ({
            // Nora's wool counts every one of them.
            nights: [...new Set([...c.nights, dayNumber()])],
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
        nights={(playingChild ?? file).nights}
        wool={(playingChild ?? file).wool}
        dream={dreamIn(note)}
        played={played}
        greet={!greeted}
        msLeft={LONGEST_MS - usedMs}
        onGreeted={() => setGreeted(true)}
        onBead={(bead) => {
          if (playingId) updateChild(playingId, (c) => ({ wool: { [c.nights[c.nights.length - 1]]: bead } }));
        }}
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
    return <Note note={note} nora={playingChild ?? { ...file, buddy: child.buddy }} onDone={() => setScreen("ready")} />;
  }
  return (
    <Ready
      child={child}
      nights={file.nights}
      wool={file.wool}
      dream={dreamIn(file.notes.filter((n) => n.day === dayNumber()).at(-1))}
      done={readTonight(activeId)?.turnId ?? 0}
      again={again}
      others={children.length > 1}
      onPlay={() => void startPlaying()}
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
// Playing
// ---------------------------------------------------------------------------

interface Turn {
  id: number;
  item: Item;
  comeback: boolean;
}

function Session({
  child, beads, before: progressSoFar, dreamt, look: lookProp, canTalk, resume: resumeProp, onKeep, onProgress, onEnd, onQuit,
}: {
  child: Child;
  /** The colours in Nora's wool. */
  beads: string[];
  before: Progress;
  /** What Nora dreamed about this week. */
  dreamt: string[];
  /** What a parent asked her to look for. */
  look: Looking | null;
  /** A grown-up turned talking on, and the microphone is allowed. */
  canTalk: boolean;
  resume: Tonight | null;
  onKeep: (t: Tonight) => void;
  onProgress: (p: Progress) => void;
  onEnd: (note: ParentNote, done: number, activeMs: number) => void;
  onQuit: () => void;
}) {
  // Where tonight stood when this screen opened. (The prop follows the save as each puzzle is kept.)
  const resume = useRef(resumeProp).current;
  const today = useRef(dayNumber()).current;
  // The prop moves on as tonight is saved; the grown-up's note needs what was true when they sat down.
  const before = useRef<Progress>(resume?.before ?? progressSoFar).current;
  const look = useRef(lookProp?.on ? lookProp : null).current;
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
    const { item, comeback } = dealTurn(id, progress.current, log.current, today, look?.who ?? null);
    preloadItem(item);
    return { id, comeback, item };
  }, [today, look]);

  const [turn, setTurn] = useState<Turn>(() => deal(resume?.turnId ?? 0));
  const [phase, setPhase] = useState<Phase>("ask");
  const [bubble, setBubble] = useState("");
  const [mood, setMood] = useState<Mood>("idle");
  const [quiet, setQuiet] = useState(isMuted);
  const [stopping, setStopping] = useState(false);
  const [away, setAway] = useState(false);
  // "How did you know? Tell me!": once a night, after a sum they got right by themselves.
  const [ear, setEar] = useState<Ear>("wait");
  const mic = useRef<HTMLButtonElement | null>(null);
  const talk = useRef<{ done: AbortController; skipped: boolean } | null>(null);
  const hasTold = useRef(log.current.some((e) => e.told));
  useEffect(() => {
    if (canTalk) void loadEar();
  }, [canTalk]);
  useGround(STRAND_GROUND[strandOf(turn.item.skill)]);

  const speak = useCallback(async (text: string, after: Mood = "idle", during: Mood = "speaking") => {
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
    talk.current?.done.abort();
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
      dreamt,
      ...(look && { look: sawTonight(child.name, look, log.current, today) }),
    }), log.current.length, clock.current.active);
  }

  // Pause while the tab is hidden: the voice stops, the clock stops, and the question is asked again on return.
  useEffect(() => {
    const onVisibility = () => {
      if (document.hidden) {
        stopClock();
        skipTalk();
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

  function finishItem(told?: LogEntry["told"]) {
    const result = first.current ?? { ok: false, finding: "guess" as Finding };
    const { skill } = turn.item;
    const thing = thingIn(turn.item);
    const saw = look ? sawIn(look.who, turn.item, result.finding) : undefined;
    progress.current = { ...progress.current, [skill]: applyResult(progress.current[skill], { day: today, ...result }) };
    log.current = [...log.current, { skill, key: itemKey(turn.item), comeback: turn.comeback, ...result, ...(told && { told }), ...(thing && { thing }), ...(saw && { saw }) }];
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

  /** The buddy asks how they knew, listens once, says one thing back, and the next puzzle comes. */
  async function askHow(sum: string) {
    hasTold.current = true;
    const mine = (talk.current = { done: new AbortController(), skipped: false });
    setEar("wait");
    setPhase("tell");
    playSuccessFanfare();
    await speak(ASK_HOW);
    let heard: string | null = null;
    if (!mine.skipped && !closed.current) {
      heard = await hearAnswer({
        done: mine.done.signal,
        onOpen: () => setEar("on"),
        onLevel: (level) => mic.current?.style.setProperty("--level", level.toFixed(2)),
        onQuiet: () => setEar("read"),
      });
    }
    if (closed.current) return;
    const idea = heard ? ideaOf(heard) : null;
    setPhase("done");
    if (!mine.skipped) {
      await speak(idea ? REPLY[idea] : heard === null ? REPLY.quiet : REPLY.other, "celebrating", "celebrating");
      await pause(350);
    }
    if (!closed.current) finishItem(idea ? { idea, sum } : undefined);
  }
  function skipTalk() {
    if (!talk.current) return;
    talk.current.skipped = true;
    talk.current.done.abort();
    hush();
  }

  async function handleAnswer(d: Diagnosis) {
    if (!canAnswer(phase) || stopping) return;
    const sum = sumOf(turn.item);
    if (phase === "ask" && d.correct && sum && canTalk && !hasTold.current && earReady()) {
      first.current = { ok: true, finding: d.finding };
      void askHow(sum);
      return;
    }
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
    // While they tell the buddy how they knew, the puzzle stays as they left it.
    phase: phase === "tell" ? "done" as const : phase,
    onAnswer: (d: Diagnosis) => void handleAnswer(d),
    onShown: () => {
      setPhase("final");
      void speak(turn.item.kind === "write" ? "Your turn!" : askLine(turn.item));
    },
  };
  const { item } = turn;
  const hearAgain = () => {
    retrySpeech();
    unlockAudio();
    if (bubble && canAnswer(phase)) void speak(bubble);
  };

  return (
    <main className="play" data-item={import.meta.env.DEV ? JSON.stringify(item) : undefined} data-turn={turn.id} data-phase={phase}>
      {/* Screen readers hear the buddy here; the speech bubble itself is a button. */}
      <p className="sr-only" aria-live="polite">{bubble}</p>
      <header className="play-top">
        <button type="button" className="tool" aria-label="Stop playing"
          onClick={() => {
            skipTalk();
            hush();
            stopClock();
            setStopping(true);
          }}>
          <X aria-hidden="true" />
        </button>
        <div role="progressbar" aria-label="Tonight's puzzles" aria-valuemin={0} aria-valuemax={SESSION_PLAN.length} aria-valuenow={turn.id}
          aria-valuetext={`Puzzle ${turn.id + 1} of ${SESSION_PLAN.length}`}>
          <BeadString done={turn.id} />
        </div>
        <button type="button" className="tool" aria-pressed={quiet} aria-label={quiet ? "Turn sound on" : "Turn sound off"}
          onClick={() => {
            setMuted(!quiet);
            setQuiet(!quiet);
            if (quiet) hearAgain();
          }}>
          {quiet ? <VolumeX aria-hidden="true" /> : <Volume2 aria-hidden="true" />}
        </button>
        <button type="button" className="say" aria-label="Hear it again" disabled={!canAnswer(phase) || !bubble} onClick={hearAgain}>
          <LiveBuddy who="nora" mood={mood} watch={BOARD} tired={Math.max(turn.id / SESSION_PLAN.length, elapsed() / LONGEST_MS)} wool={beads}
            friends={[{ species: child.buddy, mood: mood === "celebrating" ? mood : "idle" }]} />
          <span className="bubble" data-long={bubble.length > 62 || undefined} aria-hidden="true">{bubble}</span>
        </button>
      </header>

      <React.Fragment key={turn.id}>
        <TaskFor item={item} {...props} />
      </React.Fragment>
      {phase === "tell" && <TalkTurn ear={ear} ring={mic} onSkip={skipTalk} onMic={() => (ear === "on" ? talk.current?.done.abort() : hush())} />}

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
    <div className="veil" role="dialog" aria-modal="true" aria-labelledby="stop-title">
      <div className="sheet">
        <h2 id="stop-title">Stop for tonight?</h2>
        <p>{canNote ? "You'll get a note about tonight." : "You can carry on from here tonight."}</p>
        <button ref={keepRef} type="button" className="key key-act go" onClick={onKeep}>Keep playing</button>
        <HoldButton label="Grown-ups: hold to stop" onDone={onStop} />
      </div>
    </div>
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
    setGround(GROUND.sun);
    return (
      <main className="scene broken" role="alert">
        <h1>Something went wrong.</h1>
        <p>Everything learned so far is saved.</p>
        <button type="button" className="key key-act go" onClick={() => window.location.reload()}>Start again</button>
      </main>
    );
  }
}

export default TenMinutes;
