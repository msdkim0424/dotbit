import React, { useCallback, useEffect, useRef, useState } from "react";
import { ArrowRight, Check, Play, Share2, Volume2, VolumeX, X } from "lucide-react";
import type { BuddyMood, SpeciesKey } from "../lib/supabase";
import { BuddyAvatar, BuddyStage, SPECIES_META } from "../components/DotBitCreature";
import { playGentleBoop, playHatchChime, playSuccessFanfare } from "../lib/sfx";
import {
  applyResult, dayNumber, isSolid, itemKey, makeItem, nextSkill, SESSION_PLAN, shouldAskToShow, strandOf,
  type Diagnosis, type Finding, type Item, type LogEntry, type Progress, type SkillId, type Strand,
} from "./engine";
import { AFTER_HELP, askLine, hintLine, line, noteAsText, parentNote, PRAISE, togetherLine, type ParentNote } from "./lines";
import { load, save, type Child, type SaveFile } from "./store";
import { MathTask } from "./tasks/MathTask";
import { LetterTask, ReadTask } from "./tasks/PickTasks";
import { SoundsTask } from "./tasks/SoundsTask";
import { WriteTask } from "./tasks/WriteTask";
import { canAnswer, type Phase } from "./tasks/shared";
import { hush, pause, say, setMuted } from "./voice";
import "./session.css";

const LONGEST_MS = 10 * 60 * 1000;
const SPECIES: SpeciesKey[] = ["pip", "mochi", "bibo", "lumi"];
const STRAND_DOT: Record<Strand, string> = { math: "bg-sky", read: "bg-coral", write: "bg-sun" };

const oneOf = (list: string[]) => list[Math.floor(Math.random() * list.length)];

type Screen = "setup" | "ready" | "play" | "bye" | "note";

export function TenMinutes() {
  const [file, setFile] = useState<SaveFile>(load);
  const [screen, setScreen] = useState<Screen>(file.child ? "ready" : "setup");
  const [note, setNote] = useState<ParentNote | null>(null);
  const child = file.child;

  const update = useCallback((patch: Partial<SaveFile>) => {
    setFile((prev) => {
      const next = { ...prev, ...patch };
      save(next);
      return next;
    });
  }, []);

  useEffect(() => {
    document.documentElement.dataset.buddy = child?.buddy ?? "pip";
  }, [child?.buddy]);
  useEffect(() => hush, []);

  if (screen === "setup" || !child) {
    return (
      <Setup
        start={child}
        onDone={(c) => {
          playHatchChime();
          update({ child: c });
          setScreen("ready");
        }}
      />
    );
  }
  if (screen === "play") {
    return (
      <Session
        child={child}
        before={file.progress}
        onProgress={(progress) => update({ progress })}
        onQuit={() => setScreen("ready")}
        onEnd={(result) => {
          setNote(result);
          update({ nights: [...new Set([...file.nights, dayNumber()])].slice(-60) });
          setScreen("bye");
        }}
      />
    );
  }
  if (screen === "bye") return <Bye child={child} onNote={() => setScreen("note")} />;
  if (screen === "note" && note) {
    return <Note note={note} nights={file.nights} onDone={() => setScreen("ready")} />;
  }
  return <Ready child={child} nights={file.nights} onPlay={() => setScreen("play")} onEdit={() => setScreen("setup")} />;
}

// ---------------------------------------------------------------------------

function Setup({ start, onDone }: { start: Child | null; onDone: (child: Child) => void }) {
  const [name, setName] = useState(start?.name ?? "");
  const [buddy, setBuddy] = useState<SpeciesKey>(start?.buddy ?? "pip");
  useEffect(() => {
    document.documentElement.dataset.buddy = buddy;
  }, [buddy]);
  return (
    <main className="min-h-dvh flex items-center justify-center p-5">
      <form
        className="card w-full max-w-[520px] p-6 sm:p-8 flex flex-col gap-6"
        onSubmit={(e) => {
          e.preventDefault();
          if (name.trim()) onDone({ name: name.trim(), buddy });
        }}
      >
        <h1 className="text-[34px] sm:text-[40px] font-black leading-tight tracking-tight">Who&apos;s playing?</h1>
        <label>
          <span className="label">Child&apos;s first name</span>
          <input className="field" value={name} maxLength={20} autoComplete="off" onChange={(e) => setName(e.target.value)} />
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
        <button type="submit" disabled={!name.trim()} className="key key-buddy h-16 text-[20px]">
          Start
          <ArrowRight className="w-6 h-6" />
        </button>
        <p className="text-[15px] text-ink-2">
          Dotbit never uses the microphone, and everything stays on this device.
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

function Ready({ child, nights, onPlay, onEdit }: { child: Child; nights: number[]; onPlay: () => void; onEdit: () => void }) {
  return (
    <main className="min-h-dvh max-w-[760px] mx-auto p-5 flex flex-col items-center justify-center gap-7">
      <div className="stage w-full rounded-[2rem] overflow-hidden">
        <BuddyStage cast={[{ species: child.buddy }]} maxHeight={300} />
      </div>
      <h1 className="text-[36px] sm:text-[46px] font-black leading-none tracking-tight text-center">Hi {child.name}!</h1>
      <button type="button" onClick={onPlay} aria-label="Play" className="key key-buddy w-32 h-32 rounded-full">
        <Play className="w-14 h-14 ml-1.5 fill-current" strokeWidth={2.5} />
      </button>
      <WeekDots nights={nights} />
      <button type="button" onClick={onEdit} className="text-[15px] font-bold text-ink-2 underline underline-offset-4 cursor-pointer p-2">
        Change name or buddy
      </button>
    </main>
  );
}

// ---------------------------------------------------------------------------

interface Turn {
  id: number;
  item: Item;
  comeback: boolean;
}

function Session({
  child, before: progressSoFar, onProgress, onEnd, onQuit,
}: {
  child: Child;
  before: Progress;
  onProgress: (p: Progress) => void;
  onEnd: (note: ParentNote) => void;
  onQuit: () => void;
}) {
  const today = useRef(dayNumber()).current;
  const startedAt = useRef(Date.now()).current;
  // The prop moves on as tonight is saved; the grown-up's note needs what was true when they sat down.
  const before = useRef<Progress>(progressSoFar).current;
  const progress = useRef<Progress>(before);
  const log = useRef<LogEntry[]>([]);
  const asked = useRef(0);
  const closed = useRef(false);
  /** What the first try on this item showed. Set once; later tries don't change what they know. */
  const first = useRef<{ ok: boolean; finding: Finding } | null>(null);
  const finalMisses = useRef(0);

  const deal = useCallback((id: number): Turn => {
    const { skill, comeback } = nextSkill(SESSION_PLAN[id], progress.current, log.current, today);
    return { id, comeback, item: makeItem(skill, progress.current[skill]?.level ?? 1, log.current.map((e) => e.key)) };
  }, [today]);

  const [turn, setTurn] = useState<Turn>(() => deal(0));
  const [phase, setPhase] = useState<Phase>("ask");
  const [bubble, setBubble] = useState("");
  const [mood, setMood] = useState<BuddyMood>("idle");
  const [quiet, setQuiet] = useState(false);

  const speak = useCallback(async (text: string, after: BuddyMood = "idle", during: BuddyMood = "speaking") => {
    if (closed.current) return false;
    setBubble(text);
    setMood(during);
    const finished = await say(text);
    if (finished && !closed.current) setMood(after);
    return finished;
  }, []);

  // Ask each new question.
  useEffect(() => {
    closed.current = false;
    let live = true;
    const lines: string[] = [];
    if (turn.id === 0) lines.push(Object.keys(before).length > 0 ? line.helloAgain(child.name) : line.hello(child.name));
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

  function finishItem() {
    const result = first.current ?? { ok: false, finding: "guess" as Finding };
    const { skill } = turn.item;
    progress.current = { ...progress.current, [skill]: applyResult(progress.current[skill], { day: today, ...result }) };
    log.current = [...log.current, { skill, key: itemKey(turn.item), comeback: turn.comeback, ...result }];
    onProgress(progress.current);
    first.current = null;
    finalMisses.current = 0;

    const next = turn.id + 1;
    if (next >= SESSION_PLAN.length || Date.now() - startedAt > LONGEST_MS) {
      const gained = (Object.keys(progress.current) as SkillId[]).filter((id) => isSolid(progress.current[id]) && !isSolid(before[id]));
      const earlier = [before["add-see"], before["add-cover"]].flatMap((s) => s?.recent.map((e) => e.finding) ?? []);
      const addedBefore = earlier.includes("count-on") ? "on" : earlier.includes("count-all") ? "all" : null;
      onEnd(parentNote({
        child: child.name,
        minutes: Math.max(1, Math.round((Date.now() - startedAt) / 60000)),
        log: log.current,
        gained,
        addedBefore,
      }));
      return;
    }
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
    if (!canAnswer(phase)) return;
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

  return (
    <main className="h-dvh min-h-[620px] max-w-[760px] mx-auto px-3.5 sm:px-6 py-3 sm:py-5 flex flex-col gap-3 sm:gap-4"
      data-item={import.meta.env.DEV ? JSON.stringify(item) : undefined} data-turn={turn.id} data-phase={phase}>
      <header className="flex items-center gap-2.5">
        <button type="button" onClick={onQuit} aria-label="Stop playing" className="key key-white w-11 h-11 rounded-full shrink-0">
          <X className="w-5 h-5" />
        </button>
        <div className="flex-1 flex justify-center gap-1.5 sm:gap-2.5" role="progressbar" aria-label="Tonight's puzzles"
          aria-valuemin={0} aria-valuemax={SESSION_PLAN.length} aria-valuenow={turn.id}>
          {SESSION_PLAN.map((strand, i) => (
            <i key={i} className={`block w-3.5 h-3.5 sm:w-[18px] sm:h-[18px] rounded-full transition-colors ${
              i < turn.id ? STRAND_DOT[strand] : i === turn.id ? "bg-ink" : "bg-white shadow-[inset_0_0_0_2px_var(--color-key-edge)]"
            }`} />
          ))}
        </div>
        <button type="button" aria-pressed={quiet} aria-label={quiet ? "Turn sound on" : "Turn sound off"}
          onClick={() => {
            setMuted(!quiet);
            setQuiet(!quiet);
          }}
          className="key key-white w-11 h-11 rounded-full shrink-0">
          {quiet ? <VolumeX className="w-5 h-5" /> : <Volume2 className="w-5 h-5" />}
        </button>
      </header>

      <button type="button" aria-label="Hear it again" disabled={!canAnswer(phase)} onClick={() => void speak(bubble)}
        className="flex items-center gap-3 sm:gap-4 text-left cursor-pointer">
        <BuddyAvatar species={child.buddy} mood={mood} size={84} />
        <span aria-live="polite" className="flex-1 min-h-[104px] sm:min-h-[84px] rounded-[1.5rem] bg-white px-5 py-3 flex items-center text-[19px] sm:text-[23px] font-extrabold leading-snug">
          {bubble}
        </span>
      </button>

      <React.Fragment key={turn.id}>
        {(item.kind === "count" || item.kind === "add") && <MathTask item={item} {...props} />}
        {item.kind === "sounds" && <SoundsTask item={item} {...props} />}
        {item.kind === "letter" && <LetterTask item={item} {...props} />}
        {item.kind === "read" && <ReadTask item={item} {...props} />}
        {item.kind === "write" && <WriteTask item={item} {...props} />}
      </React.Fragment>
    </main>
  );
}

// ---------------------------------------------------------------------------

function Bye({ child, onNote }: { child: Child; onNote: () => void }) {
  const [holding, setHolding] = useState(false);
  const timer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);
  useEffect(() => {
    void say(line.bye(child.name));
    return () => clearTimeout(timer.current);
  }, [child.name]);
  const release = () => {
    clearTimeout(timer.current);
    setHolding(false);
  };
  return (
    <main className="min-h-dvh max-w-[760px] mx-auto p-5 flex flex-col items-center justify-center gap-8">
      <div className="stage w-full rounded-[2rem] overflow-hidden">
        <BuddyStage cast={[{ species: child.buddy, mood: "celebrating" }]} maxHeight={320} />
      </div>
      <h1 className="text-[34px] sm:text-[44px] font-black leading-tight tracking-tight text-center">{line.bye(child.name)}</h1>
      {/* Press and hold, so a child tapping around doesn't open the grown-up's page. */}
      <button type="button" data-holding={holding} className="session-hold key key-white h-16 px-7 text-[18px]"
        onPointerDown={() => {
          setHolding(true);
          timer.current = setTimeout(onNote, 1000);
        }}
        onPointerUp={release} onPointerLeave={release} onPointerCancel={release}
        onContextMenu={(e) => e.preventDefault()}
        onKeyDown={(e) => {
          if (e.key === "Enter") onNote();
        }}>
        <span>Grown-ups: press and hold</span>
      </button>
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
    <main className="min-h-dvh max-w-[640px] mx-auto p-5 flex flex-col justify-center gap-5">
      <article className="card p-6 sm:p-9 flex flex-col gap-6">
        <h1 className="text-[27px] sm:text-[32px] font-black leading-tight tracking-tight">{note.headline}</h1>
        {note.points.map((p) => (
          <section key={p.label}>
            <h2 className="text-[16px] font-extrabold text-ink-2">{p.label}</h2>
            <p className="mt-1 text-[20px] sm:text-[21px] font-bold leading-snug">{p.text}</p>
          </section>
        ))}
        <WeekDots nights={nights} />
      </article>
      <div className="grid grid-cols-2 gap-3 pb-1">
        <button type="button" onClick={() => void share()} className="key key-white h-14 text-[18px]">
          {copied ? <Check className="w-5 h-5" /> : <Share2 className="w-5 h-5" />}
          {copied ? "Copied" : "Share"}
        </button>
        <button type="button" onClick={onDone} className="key key-buddy h-14 text-[18px]">Done</button>
      </div>
    </main>
  );
}

export default TenMinutes;
