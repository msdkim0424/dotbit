import React, { useCallback, useEffect, useMemo, useRef, useState } from "react";
import type { Session } from "@supabase/supabase-js";
import { Flame, Star } from "lucide-react";
import {
  supabase,
  isSupabaseConfigured,
  invokeDotBitEngine,
  fetchMathQuestions,
  recordTutorAttempt,
  saveBoardSnapshot,
  getSignedSnapshotUrl,
  type BoardSnapshot,
  type BuddyMood,
  type MathTopic,
  type TutorCompanion,
  type TutorMemory,
  type TutorMessage,
  type TutorSession,
} from "./lib/supabase";
import { AuthGate, DEMO_KIDS } from "./components/AuthGate";
import { MathBoard, hintRequestMessage, solvedMessage } from "./components/MathBoard";
import { NumberStairs, StairsGlyph } from "./components/NumberStairs";
import { stairsResultMessage, type StairsResult } from "./lib/numberStairs";
import { choosePuzzle, puzzleFromQuestion, puzzleKey, type MathPuzzle } from "./lib/mathQuestions";
import { TutorChatPanel } from "./components/TutorChatPanel";
import { MemoryAndVaultDrawer, type DrawerTab } from "./components/MemoryAndVaultDrawer";
import { BuddyAvatar } from "./components/DotBitCreature";
import { HopDots, Wordmark } from "./components/Wordmark";
import { playTapSound } from "./lib/sfx";
import { boardHint, HARDER_PUZZLE, NEXT_PUZZLE, nextPuzzlePrompt, polishTutorReply, requestedPuzzle } from "./lib/tutorText";

const MAX_DIFFICULTY = 3;
const RECENT_QUESTION_MEMORY = 10;
/** Number Stairs pays one star for every this many stairs climbed. */
const STAIRS_PER_STAR = 5;

type Activity = "board" | "stairs";

function clampDifficulty(value: unknown): number {
  const n = Math.round(Number(value));
  if (!Number.isFinite(n)) return 1;
  return Math.min(MAX_DIFFICULTY, Math.max(1, n));
}

const TOPICS: { id: MathTopic; label: string; glyph: string; tone: string }[] = [
  { id: "counting", label: "Count", glyph: "123", tone: "bg-sky" },
  { id: "addition", label: "Add", glyph: "+", tone: "bg-mint" },
  { id: "subtraction", label: "Take away", glyph: "\u2212", tone: "bg-coral" },
  { id: "compare", label: "More", glyph: ">", tone: "bg-sun" },
];

function LoadingScreen({ label }: { label: string }) {
  return (
    <div className="min-h-dvh flex flex-col items-center justify-center gap-5 p-6" role="status">
      <HopDots className="text-ink [&>i]:w-3.5 [&>i]:h-3.5" />
      <p className="text-[18px] font-extrabold text-ink-2">{label}</p>
    </div>
  );
}

export function App() {
  const [session, setSession] = useState<Session | null>(null);
  const signedInUser = useRef<string | undefined>(undefined);
  const [authLoading, setAuthLoading] = useState(true);

  const [companion, setCompanion] = useState<TutorCompanion | null>(null);
  const [activeSession, setActiveSession] = useState<TutorSession | null>(null);
  const [messages, setMessages] = useState<TutorMessage[]>([]);
  const [memories, setMemories] = useState<TutorMemory[]>([]);
  const [snapshots, setSnapshots] = useState<BoardSnapshot[]>([]);

  const [topic, setTopic] = useState<MathTopic>("addition");
  // The board, or the Number Stairs game in its place.
  const [activity, setActivity] = useState<Activity>("board");
  const stairsOpenedAt = useRef(0);
  const stairsNavButton = useRef<HTMLButtonElement | null>(null);
  // The question the child last fell on, so chat about the climb stays about it.
  const stairsContext = useRef<{ topic: MathTopic; boardContext: Record<string, unknown> } | null>(null);
  const [puzzle, setPuzzle] = useState<MathPuzzle>(() => choosePuzzle("addition"));
  // Bumped every time a puzzle is put on the board, so the board starts fresh
  // even when two puzzles in a row happen to be identical.
  const [puzzleSeq, setPuzzleSeq] = useState(0);
  const [difficulty, setDifficulty] = useState(1);
  const puzzleShownAt = useRef(Date.now());
  const recentPuzzles = useRef<string[]>([]);
  const puzzleRequest = useRef(0);
  const localMessageCount = useRef(0);
  const wrongStreak = useRef(0);
  const [mood, setMood] = useState<BuddyMood>("idle");
  const boardMoodTimer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);
  const [sendingChat, setSendingChat] = useState(false);
  const [savingSnapshot, setSavingSnapshot] = useState(false);
  const [drawerOpen, setDrawerOpen] = useState(false);
  const [drawerTab, setDrawerTab] = useState<DrawerTab>("buddy");
  const [toast, setToast] = useState<string | null>(null);

  const showToast = useCallback((msg: string) => {
    setToast(msg);
    setTimeout(() => {
      setToast((prev) => (prev === msg ? null : prev));
    }, 3400);
  }, []);

  useEffect(() => {
    let active = true;
    function updateSession(nextSession: Session | null) {
      const nextUser = nextSession?.user.id;
      if (signedInUser.current !== nextUser) {
        signedInUser.current = nextUser;
        puzzleRequest.current++;
        setSendingChat(false);
        clearTimeout(boardMoodTimer.current);
        setMood("idle");
      }
      setSession(nextSession);
    }
    supabase.auth.getSession().then(({ data }) => {
      if (!active) return;
      updateSession(data.session ?? null);
      setAuthLoading(false);
    });
    const { data: listener } = supabase.auth.onAuthStateChange((_e, nextSession) => {
      updateSession(nextSession);
      if (!nextSession) {
        setCompanion(null);
        setActiveSession(null);
        setMessages([]);
        setMemories([]);
        setSnapshots([]);
      }
    });
    return () => {
      active = false;
      listener.subscription.unsubscribe();
    };
  }, []);

  const showPuzzle = useCallback((next: MathPuzzle) => {
    const key = puzzleKey(next);
    recentPuzzles.current = [key, ...recentPuzzles.current.filter((recent) => recent !== key)].slice(
      0,
      RECENT_QUESTION_MEMORY
    );
    puzzleShownAt.current = Date.now();
    setPuzzle(next);
    setPuzzleSeq((n) => n + 1);
  }, []);

  const loadPuzzle = useCallback(
    async (forTopic: MathTopic, level: number) => {
      const request = ++puzzleRequest.current;
      let bank: MathPuzzle[] = [];
      try {
        const rows = await fetchMathQuestions(forTopic, level, AbortSignal.timeout(3000));
        bank = rows.map(puzzleFromQuestion).filter((p): p is MathPuzzle => p !== null);
      } catch (err) {
        console.warn("Could not load questions, using a generated puzzle:", err);
      }
      // A newer request (another topic tap) wins.
      if (request !== puzzleRequest.current) return;
      const next = choosePuzzle(forTopic, level, bank, recentPuzzles.current);
      showPuzzle(next);
      return next;
    },
    [showPuzzle]
  );

  const userId = session?.user?.id;

  const loadWorkspace = useCallback(async () => {
    if (!session?.user) return;
    const uid = session.user.id;

    // 1. Ensure companion exists
    let { data: comp } = await supabase
      .from("tutor_companions")
      .select("*")
      .eq("owner_id", uid)
      .maybeSingle();

    if (!comp) {
      const displayName =
        (session.user.user_metadata?.display_name as string | undefined) ||
        session.user.email?.split("@")[0] ||
        "Friend";
      const { data: created } = await supabase
        .from("tutor_companions")
        .insert({
          owner_id: uid,
          name: "Pip",
          species: "pip",
          theme_token: "apple",
          student_name: displayName,
          stars_earned: 0,
          streak_count: 1,
        })
        .select("*")
        .single();
      comp = created;
    }

    // 2. Load sessions, memories, and board snapshots in parallel
    const [sessRes, memRes, snapRes] = await Promise.all([
      supabase
        .from("tutor_sessions")
        .select("*")
        .order("created_at", { ascending: false })
        .limit(5),
      supabase
        .from("tutor_memories")
        .select("*")
        .order("created_at", { ascending: false }),
      supabase
        .from("board_snapshots")
        .select("*")
        .order("created_at", { ascending: false })
        .limit(12),
    ]);

    let currentSess = (sessRes.data?.[0] as TutorSession | undefined) || null;
    if (!currentSess) {
      const { data: newSess } = await supabase
        .from("tutor_sessions")
        .insert({
          owner_id: uid,
          topic: "addition",
          title: "Dot Math Adventure",
          stars_in_session: 0,
          problems_solved: 0,
        })
        .select("*")
        .single();
      currentSess = newSess as TutorSession | null;
    }

    if (currentSess) {
      setActiveSession(currentSess);
      const sessTopic = (currentSess.topic as MathTopic) || "addition";
      const sessLevel = clampDifficulty(currentSess.board_state?.difficulty);
      setTopic(sessTopic);
      setDifficulty(sessLevel);
      wrongStreak.current = 0;
      recentPuzzles.current = [];
      await loadPuzzle(sessTopic, sessLevel);

      const { data: msgRows } = await supabase
        .from("tutor_messages")
        .select("*")
        .eq("session_id", currentSess.id)
        .order("created_at", { ascending: false })
        .limit(40);
      setMessages(((msgRows || []) as TutorMessage[]).reverse());
    }

    setMemories((memRes.data || []) as TutorMemory[]);

    const rawSnaps = (snapRes.data || []) as BoardSnapshot[];
    const withUrls = await Promise.all(
      rawSnaps.map(async (s) => ({
        ...s,
        signedUrl: await getSignedSnapshotUrl(s.storage_path),
      }))
    );
    setSnapshots(withUrls);

    // Show the buddy last, once its board and chat are ready.
    if (comp) setCompanion(comp as TutorCompanion);
    // Keyed on the user id: Supabase hands out a fresh session object on every
    // token refresh and tab refocus, which must not restart the child's puzzle.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [userId, loadPuzzle]);

  useEffect(() => {
    if (!userId) return;
    // A different child signed in: clear the previous buddy while theirs loads.
    setCompanion(null);
    setActivity("board");
    void loadWorkspace();
  }, [userId, loadWorkspace]);

  useEffect(() => () => clearTimeout(boardMoodTimer.current), []);

  // The whole app takes on the colour of the child's buddy.
  useEffect(() => {
    document.documentElement.dataset.buddy = companion?.species || "pip";
  }, [companion?.species]);

  function openDrawer(tab: DrawerTab) {
    setDrawerTab(tab);
    setDrawerOpen(true);
  }

  function handleSelectTopic(nextTopic: MathTopic) {
    playTapSound(2);
    setMood("idle");
    // Back from the stairs to the same topic: the board's puzzle is still waiting.
    if (activity === "stairs" && nextTopic === topic) {
      returnToBoard();
      return;
    }
    setActivity("board");
    setTopic(nextTopic);
    void loadPuzzle(nextTopic, difficulty);
  }

  function handleOpenStairs() {
    if (activity === "stairs") return;
    playTapSound(4);
    setMood("idle");
    stairsOpenedAt.current = Date.now();
    stairsContext.current = null;
    setActivity("stairs");
  }

  /** Back to the waiting board puzzle. Time on the stairs doesn't count as time spent on it. */
  function returnToBoard() {
    puzzleShownAt.current += Math.max(0, Date.now() - stairsOpenedAt.current);
    setActivity("board");
    // Closing the game removes the button that had focus; keep keyboard users near where they were.
    requestAnimationFrame(() => {
      if (!document.activeElement || document.activeElement === document.body) {
        stairsNavButton.current?.focus();
      }
    });
  }

  function handleStairsMilestone() {
    setMood("celebrating");
    clearTimeout(boardMoodTimer.current);
    boardMoodTimer.current = setTimeout(() => setMood("idle"), 2400);
  }

  async function handleStairsOver(result: StairsResult) {
    // The game can report after it closes (mid-fall, or partway up), so make
    // sure this is still the same child before paying stars or chatting.
    if (!companion || companion.owner_id !== signedInUser.current) return;
    const earned = Math.floor(result.steps / STAIRS_PER_STAR);
    if (earned > 0) {
      const nextStars = companion.stars_earned + earned;
      setCompanion((prev) => (prev ? { ...prev, stars_earned: prev.stars_earned + earned } : prev));
      showToast(`${earned} ${earned === 1 ? "star" : "stars"} for climbing ${result.steps} stairs!`);
      const { error } = await supabase
        .from("tutor_companions")
        .update({ stars_earned: nextStars })
        .eq("id", companion.id);
      if (error) console.warn("Could not save stars:", error.message);
    }
    // Tell the buddy how the climb went, with the question that tripped the child up.
    const missed = result.missed;
    const context = missed
      ? {
          topic: "addition" as const,
          boardContext: { leftCount: missed.a, rightCount: missed.b, operator: "+", answer: missed.answer },
        }
      : undefined;
    stairsContext.current = context ?? null;
    void handleSendMessage(stairsResultMessage(result), context);
  }

  function postBoardReply(
    content: string,
    { studentText, replyMood = "speaking", followUps = [] }: {
      studentText?: string;
      replyMood?: BuddyMood;
      followUps?: string[];
    } = {}
  ): string {
    if (!userId || signedInUser.current !== userId) return content;
    const now = Date.now();
    const common = { session_id: activeSession?.id ?? "", owner_id: userId };
    const reply: Omit<TutorMessage, "id"> = {
      ...common,
      role: "tutor",
      content,
      mood: replyMood,
      follow_ups: followUps,
      created_at: new Date(now + 1).toISOString(),
    };
    const rows: Omit<TutorMessage, "id">[] = [];
    if (studentText) {
      rows.push({
        ...common,
        role: "student",
        content: studentText,
        mood: "idle",
        follow_ups: [],
        created_at: new Date(now).toISOString(),
      });
    }
    rows.push(reply);
    const newMessages = rows.map((row) => ({ ...row, id: `board-${++localMessageCount.current}` }));
    setMessages((prev) => [...prev, ...newMessages]);
    setMood(replyMood);
    clearTimeout(boardMoodTimer.current);
    boardMoodTimer.current = setTimeout(() => setMood("idle"), 2600);
    if (activeSession) {
      void supabase.from("tutor_messages").insert(rows).then(({ error }) => {
        if (error) console.warn("Could not save board conversation:", error.message);
      });
    }
    return content;
  }

  async function handleNewPuzzle(studentText?: string, level = difficulty): Promise<string | void> {
    const next = await loadPuzzle(topic, level);
    if (next) {
      return postBoardReply(nextPuzzlePrompt(next), { studentText });
    }
  }

  async function handleSendMessage(
    text: string,
    context?: { topic: MathTopic; boardContext: Record<string, unknown> }
  ): Promise<string | void> {
    if (!session?.user) return;
    if (!context) {
      const latestTutor = [...messages].reverse().find((msg) => msg.role === "tutor");
      const command = requestedPuzzle(text, latestTutor?.follow_ups?.includes(NEXT_PUZZLE) ?? false);
      if (command) {
        // Asked for a puzzle from the stairs game: go back to the board for it.
        if (activity === "stairs") returnToBoard();
        const currentLevel = puzzle.difficulty ?? difficulty;
        const level = command === "next"
          ? difficulty
          : clampDifficulty(currentLevel + (command === "harder" ? 1 : -1));
        setDifficulty(level);
        wrongStreak.current = 0;
        setSendingChat(true);
        try {
          return await handleNewPuzzle(text, level);
        } finally {
          if (signedInUser.current === userId) setSendingChat(false);
        }
      }
      // Chips and typed replies while the game is open are about the climb, not the hidden board.
      if (activity === "stairs" && stairsContext.current) context = stairsContext.current;
    }
    if (!activeSession) return;
    setSendingChat(true);
    clearTimeout(boardMoodTimer.current);
    setMood("thinking");
    try {
      // Save student message under RLS
      const { data: studentMsg } = await supabase
        .from("tutor_messages")
        .insert({
          session_id: activeSession.id,
          owner_id: session.user.id,
          role: "student",
          content: text,
          mood: "idle",
          follow_ups: [],
        })
        .select("*")
        .single();

      if (signedInUser.current !== userId) return;
      if (studentMsg) {
        setMessages((prev) => [...prev, studentMsg as TutorMessage]);
      }

      // Invoke live Supabase Edge Function dotbit-tutor-engine
      const res = await invokeDotBitEngine<{ ok: boolean; message: TutorMessage }>({
        action: "tutor_reply",
        sessionId: activeSession.id,
        message: text,
        topic: context?.topic ?? puzzle.topic,
        boardContext: context?.boardContext ?? {
          leftCount: puzzle.leftCount,
          rightCount: puzzle.rightCount,
          operator: puzzle.operator,
          answer: puzzle.answer,
        },
      });

      if (signedInUser.current !== userId) return;
      setMessages((prev) => [...prev, res.message]);
      setMood((res.message.mood as BuddyMood) || "speaking");
      clearTimeout(boardMoodTimer.current);
      boardMoodTimer.current = setTimeout(() => setMood("idle"), 2600);
      return polishTutorReply(res.message.content, companion?.name || "", companion?.student_name);
    } catch (err) {
      if (signedInUser.current !== userId) return;
      showToast(err instanceof Error ? err.message : "Your buddy can't answer right now. Try again in a moment.");
      setMood("idle");
    } finally {
      if (signedInUser.current === userId) setSendingChat(false);
    }
  }

  function attemptFor(target: MathPuzzle, given: string, isCorrect: boolean) {
    if (!activeSession) return;
    void recordTutorAttempt({
      session_id: activeSession.id,
      question_id: target.questionId ?? null,
      topic: target.topic,
      operator: target.operator,
      left_count: target.leftCount,
      right_count: target.rightCount,
      prompt_text: target.promptText,
      correct_answer: String(target.answer),
      given_answer: given,
      is_correct: isCorrect,
      ms_to_answer: Math.max(0, Date.now() - puzzleShownAt.current),
    });
  }

  function handlePuzzleSolved(solvedPuzzle: MathPuzzle) {
    wrongStreak.current = 0;
    attemptFor(solvedPuzzle, String(solvedPuzzle.answer), true);
    postBoardReply("You got it! You earned a star. Ready for another puzzle?", {
      studentText: solvedMessage(solvedPuzzle),
      replyMood: "celebrating",
      followUps: [NEXT_PUZZLE, HARDER_PUZZLE],
    });

    if (activeSession) {
      const sessionPatch = {
        topic: solvedPuzzle.topic,
        problems_solved: (activeSession.problems_solved || 0) + 1,
        stars_in_session: (activeSession.stars_in_session || 0) + 1,
        board_state: {
          operator: solvedPuzzle.operator,
          leftCount: solvedPuzzle.leftCount,
          rightCount: solvedPuzzle.rightCount,
          answer: solvedPuzzle.answer,
          questionId: solvedPuzzle.questionId ?? null,
          difficulty,
          solved: true,
        },
        updated_at: new Date().toISOString(),
      };
      setActiveSession({ ...activeSession, ...sessionPatch });
      void supabase
        .from("tutor_sessions")
        .update(sessionPatch)
        .eq("id", activeSession.id)
        .then(({ error }) => {
          if (error) console.warn("Could not update session:", error.message);
        });
    }

    if (companion) {
      const nextStars = companion.stars_earned + 1;
      const nextStreak = companion.streak_count + 1;
      setCompanion({ ...companion, stars_earned: nextStars, streak_count: nextStreak });
      void supabase
        .from("tutor_companions")
        .update({ stars_earned: nextStars, streak_count: nextStreak })
        .eq("id", companion.id)
        .then(({ error }) => {
          if (error) console.warn("Could not save stars:", error.message);
        });
    }
  }

  function handleWrongAttempt(currentPuzzle: MathPuzzle, guess: string) {
    attemptFor(currentPuzzle, guess, false);
    // Two wrong answers in a row: ease off one level for the next puzzle.
    wrongStreak.current += 1;
    if (wrongStreak.current >= 2) {
      wrongStreak.current = 0;
      setDifficulty((d) => Math.max(1, d - 1));
    }
    postBoardReply(boardHint(currentPuzzle), { studentText: hintRequestMessage(currentPuzzle, guess) });
  }

  async function handleSaveBoardSvg(svgMarkup: string, title: string) {
    if (!session?.user || !activeSession) return;
    setSavingSnapshot(true);
    try {
      const snap = await saveBoardSnapshot({
        userId: session.user.id,
        sessionId: activeSession.id,
        topic,
        title,
        svgMarkup,
      });
      setSnapshots((prev) => [snap, ...prev]);
      showToast("Board saved. Find it under Saved.");
    } catch (err) {
      showToast(err instanceof Error ? err.message : "The board didn't save. Try again.");
    } finally {
      setSavingSnapshot(false);
    }
  }

  async function handleUpdateCompanion(patch: Partial<TutorCompanion>) {
    if (!companion) return;
    const { data, error } = await supabase
      .from("tutor_companions")
      .update(patch)
      .eq("id", companion.id)
      .select("*")
      .single();
    if (!error && data) {
      setCompanion(data as TutorCompanion);
      showToast(`${data.name} is all set!`);
    }
  }

  async function handleAddMemory(category: string, content: string) {
    if (!session?.user) return;
    const { data, error } = await supabase
      .from("tutor_memories")
      .insert({ owner_id: session.user.id, category, content })
      .select("*")
      .single();
    if (!error && data) {
      setMemories((prev) => [data as TutorMemory, ...prev]);
      showToast(`${companion?.name || "Your buddy"} will remember that.`);
    }
  }

  async function handleDeleteMemory(id: string) {
    await supabase.from("tutor_memories").delete().eq("id", id);
    setMemories((prev) => prev.filter((m) => m.id !== id));
  }

  async function handleSwitchKid() {
    if (!session?.user) return;
    const other = DEMO_KIDS.find((k) => k.email !== session.user.email) || DEMO_KIDS[0];
    const { error } = await supabase.auth.signInWithPassword({
      email: other.email,
      password: other.pass,
    });
    if (error) {
      showToast(error.message);
    } else {
      setDrawerOpen(false);
      showToast(`Now playing as ${other.name}.`);
    }
  }

  // Tutor replies are tidied for display and speech (see lib/tutorText).
  const buddyName = companion?.name || "";
  const studentName = companion?.student_name || "";
  const shownMessages = useMemo(
    () =>
      messages.map((m) =>
        m.role === "tutor" ? { ...m, content: polishTutorReply(m.content, buddyName, studentName) } : m
      ),
    [messages, buddyName, studentName]
  );

  if (!isSupabaseConfigured) {
    return (
      <div className="min-h-dvh flex items-center justify-center p-6">
        <div className="card p-8 max-w-md text-center">
          <h1 className="text-[24px] font-black">Dotbit isn&apos;t connected yet</h1>
          <p className="mt-2 text-[16px] text-ink-2">
            Set <code className="font-mono text-[14px]">VITE_SUPABASE_URL</code> and{" "}
            <code className="font-mono text-[14px]">VITE_SUPABASE_ANON_KEY</code>, then reload.
          </p>
        </div>
      </div>
    );
  }

  if (authLoading) {
    return <LoadingScreen label="Waking up your buddy" />;
  }

  if (!session?.user) {
    return <AuthGate />;
  }

  const otherKid = DEMO_KIDS.find((k) => k.email !== session.user.email) || DEMO_KIDS[0];
  const latestTutorLine = [...shownMessages].reverse().find((m) => m.role === "tutor")?.content;

  return (
    <div className="min-h-dvh flex flex-col">
      <header className="px-4 sm:px-6 pt-4 sm:pt-5">
        <div className="max-w-[1280px] mx-auto flex flex-wrap items-center gap-x-4 gap-y-3">
          <Wordmark />

          {/* The four math topics, then the Number Stairs game */}
          <nav aria-label="Math games" className="order-3 lg:order-none w-full lg:w-auto lg:mx-auto">
            <div className="grid grid-cols-5 gap-1 p-1.5 rounded-[1.25rem] bg-white shadow-[0_1px_2px_rgb(31_27_69/0.06)]">
              {TOPICS.map((t) => {
                const active = activity === "board" && topic === t.id;
                return (
                  <button
                    key={t.id}
                    type="button"
                    aria-pressed={active}
                    onClick={() => handleSelectTopic(t.id)}
                    className={`flex flex-col sm:flex-row items-center justify-center gap-1.5 sm:gap-2.5 min-h-[3.75rem] sm:min-h-12 px-1.5 sm:px-4 rounded-[0.9rem] text-[13px] sm:text-[16px] font-extrabold leading-none cursor-pointer transition-colors ${
                      active ? "bg-ink text-white" : "text-ink-2 hover:bg-mist hover:text-ink"
                    }`}
                  >
                    <span
                      aria-hidden="true"
                      className={`w-7 h-7 rounded-[0.55rem] ${t.tone} text-ink flex items-center justify-center font-black ${
                        t.glyph.length > 1 ? "text-[11px] tracking-tight" : "text-[18px]"
                      }`}
                    >
                      {t.glyph}
                    </span>
                    {t.label}
                  </button>
                );
              })}
              <button
                ref={stairsNavButton}
                type="button"
                aria-pressed={activity === "stairs"}
                onClick={handleOpenStairs}
                title="Number Stairs: climb by adding"
                className={`flex flex-col sm:flex-row items-center justify-center gap-1.5 sm:gap-2.5 min-h-[3.75rem] sm:min-h-12 px-1.5 sm:px-4 rounded-[0.9rem] text-[13px] sm:text-[16px] font-extrabold leading-none cursor-pointer transition-colors ${
                  activity === "stairs" ? "bg-ink text-white" : "text-ink-2 hover:bg-mist hover:text-ink"
                }`}
              >
                <span
                  aria-hidden="true"
                  className="stage w-7 h-7 rounded-[0.55rem] flex items-center justify-center shadow-[inset_0_0_0_1px_rgb(255_255_255/0.18)]"
                >
                  <StairsGlyph width={20} />
                </span>
                Stairs
              </button>
            </div>
          </nav>

          {/* Stars, streak and the child's profile */}
          <div className="ml-auto flex items-center gap-2">
            {companion && (
              <>
                <span
                  title={`${companion.stars_earned} stars earned`}
                  className="inline-flex items-center gap-1.5 h-11 px-3.5 rounded-full bg-white text-[17px] font-black tabular-nums"
                >
                  <Star className="w-5 h-5 fill-sun text-sun-edge" aria-hidden="true" />
                  {companion.stars_earned}
                  <span className="sr-only"> stars</span>
                </span>
                <span
                  title={`${companion.streak_count} in a row`}
                  className="hidden sm:inline-flex items-center gap-1.5 h-11 px-3.5 rounded-full bg-white text-[17px] font-black tabular-nums"
                >
                  <Flame className="w-5 h-5 fill-coral text-coral-edge" aria-hidden="true" />
                  {companion.streak_count}
                  <span className="sr-only"> in a row</span>
                </span>
                <button
                  type="button"
                  onClick={() => openDrawer("buddy")}
                  aria-label={`${companion.student_name} and ${companion.name}: buddy, memory and settings`}
                  className="flex items-center gap-2.5 h-11 pl-1 pr-4 rounded-full bg-white hover:bg-buddy-tint text-[16px] font-extrabold cursor-pointer transition-colors"
                >
                  <BuddyAvatar species={companion.species} size={36} className="!rounded-full" />
                  <span className="max-w-[9rem] truncate">{companion.student_name}</span>
                </button>
              </>
            )}
          </div>
        </div>
      </header>

      <main className="flex-1 max-w-[1280px] w-full mx-auto p-4 sm:p-6">
        {!companion ? (
          <div className="py-24">
            <LoadingScreen label="Hatching your buddy" />
          </div>
        ) : (
          <div className="grid grid-cols-1 lg:grid-cols-[minmax(0,1fr)_400px] gap-5 sm:gap-6 items-start">
            <div className="min-w-0 flex flex-col gap-4 sm:gap-5">
              {/* On small screens the chat sits below the board, so the buddy's latest line leads */}
              <a
                href="#buddy-chat"
                className="lg:hidden card p-3 pr-4 flex items-center gap-3"
                aria-label={`Go to your chat with ${companion.name}`}
              >
                <BuddyAvatar species={companion.species} mood={mood} size={52} />
                <p className="min-w-0 text-[16px] font-bold leading-snug line-clamp-2">
                  {latestTutorLine || `Hi ${companion.student_name}! I'm ${companion.name}. Tap here to chat with me.`}
                </p>
              </a>

              {activity === "stairs" && (
                <NumberStairs
                  key={companion.id}
                  species={companion.species}
                  buddyName={companion.name}
                  token={companion.theme_token}
                  storageKey={`dotbit:number-stairs:best:${companion.id}`}
                  onGameOver={(result) => void handleStairsOver(result)}
                  onMilestone={handleStairsMilestone}
                  onExit={returnToBoard}
                />
              )}

              {/* The board stays mounted under the game, so a solved puzzle stays solved. */}
              <div className={activity === "board" ? "contents" : "hidden"}>
                <MathBoard
                  key={puzzleSeq}
                  puzzle={puzzle}
                  level={puzzle.difficulty ?? difficulty}
                  token={companion.theme_token}
                  starsEarned={companion.stars_earned}
                  savingSnapshot={savingSnapshot}
                  onSolved={handlePuzzleSolved}
                  onWrongAttempt={handleWrongAttempt}
                  onNewPuzzle={() => void handleNewPuzzle()}
                  onSaveBoardSvg={handleSaveBoardSvg}
                />
              </div>

              {/* What the buddy remembers */}
              <div className="card p-4 sm:p-5 flex flex-wrap items-center gap-x-4 gap-y-3">
                <div className="min-w-0 flex-1 basis-60">
                  <p className="text-[14px] font-extrabold text-ink-2">
                    {companion.name} remembers
                  </p>
                  <p className="mt-0.5 text-[17px] font-bold text-ink leading-snug">
                    {memories[0]?.content || "Nothing yet. Tap any dot on the board to count out loud together!"}
                  </p>
                </div>
                <div className="pb-1">
                  <button
                    type="button"
                    onClick={() => openDrawer("memory")}
                    className="key key-white h-11 px-4 text-[15px]"
                  >
                    {memories.length > 0
                      ? `See all ${memories.length} ${memories.length === 1 ? "note" : "notes"}`
                      : "Add a note"}
                  </button>
                </div>
              </div>
            </div>

            <TutorChatPanel
              companion={companion}
              messages={shownMessages}
              puzzle={puzzle}
              mood={mood}
              sending={sendingChat}
              onMoodChange={setMood}
              onSendMessage={handleSendMessage}
            />
          </div>
        )}
      </main>

      {/* Buddy, memory, saved boards and the grown-ups area */}
      {companion && (
        <MemoryAndVaultDrawer
          key={companion.id}
          open={drawerOpen}
          tab={drawerTab}
          user={session.user}
          companion={companion}
          memories={memories}
          snapshots={snapshots}
          otherKidName={otherKid.name}
          onTabChange={setDrawerTab}
          onClose={() => setDrawerOpen(false)}
          onUpdateCompanion={handleUpdateCompanion}
          onAddMemory={handleAddMemory}
          onDeleteMemory={handleDeleteMemory}
          onSwitchKid={handleSwitchKid}
          onSignOut={() => {
            setDrawerOpen(false);
            void supabase.auth.signOut();
          }}
        />
      )}

      {toast && (
        <div role="status" aria-live="polite" className="fixed bottom-5 inset-x-0 z-[60] flex justify-center px-4 pointer-events-none">
          <div className="anim-rise max-w-md px-5 py-3 rounded-full bg-ink text-white text-[16px] font-bold shadow-xl">
            {toast}
          </div>
        </div>
      )}
    </div>
  );
}

export default App;
