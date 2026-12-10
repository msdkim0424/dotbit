import React, { useCallback, useEffect, useState } from "react";
import type { Session } from "@supabase/supabase-js";
import {
  ArrowLeftRight,
  Brain,
  Flame,
  Loader2,
  LogOut,
  Sparkles,
  Star,
} from "lucide-react";
import {
  supabase,
  isSupabaseConfigured,
  invokeDotBitEngine,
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
import { MathBoard, createPuzzle, type MathPuzzle } from "./components/MathBoard";
import { TutorChatPanel } from "./components/TutorChatPanel";
import { MemoryAndVaultDrawer } from "./components/MemoryAndVaultDrawer";
import { playTapSound } from "./lib/sfx";

const TOPICS: { id: MathTopic; label: string; badge: string }[] = [
  { id: "counting", label: "COUNT", badge: "1-9" },
  { id: "addition", label: "ADD +", badge: "SUM" },
  { id: "subtraction", label: "TAKE -", badge: "POP" },
  { id: "compare", label: "BIGGER", badge: "VS" },
];

export function App() {
  const [session, setSession] = useState<Session | null>(null);
  const [authLoading, setAuthLoading] = useState(true);

  const [companion, setCompanion] = useState<TutorCompanion | null>(null);
  const [activeSession, setActiveSession] = useState<TutorSession | null>(null);
  const [messages, setMessages] = useState<TutorMessage[]>([]);
  const [memories, setMemories] = useState<TutorMemory[]>([]);
  const [snapshots, setSnapshots] = useState<BoardSnapshot[]>([]);

  const [topic, setTopic] = useState<MathTopic>("addition");
  const [puzzle, setPuzzle] = useState<MathPuzzle>(() => createPuzzle("addition"));
  const [mood, setMood] = useState<BuddyMood>("idle");
  const [sendingChat, setSendingChat] = useState(false);
  const [savingSnapshot, setSavingSnapshot] = useState(false);
  const [drawerOpen, setDrawerOpen] = useState(false);
  const [toast, setToast] = useState<string | null>(null);

  const showToast = useCallback((msg: string) => {
    setToast(msg);
    setTimeout(() => {
      setToast((prev) => (prev === msg ? null : prev));
    }, 3400);
  }, []);

  useEffect(() => {
    let active = true;
    supabase.auth.getSession().then(({ data }) => {
      if (!active) return;
      setSession(data.session ?? null);
      setAuthLoading(false);
    });
    const { data: listener } = supabase.auth.onAuthStateChange((_e, nextSession) => {
      setSession(nextSession);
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
    if (comp) setCompanion(comp as TutorCompanion);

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
      setTopic(sessTopic);
      setPuzzle(createPuzzle(sessTopic));

      const { data: msgRows } = await supabase
        .from("tutor_messages")
        .select("*")
        .eq("session_id", currentSess.id)
        .order("created_at", { ascending: true })
        .limit(40);
      setMessages((msgRows || []) as TutorMessage[]);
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
  }, [session?.user]);

  useEffect(() => {
    if (session?.user) {
      void loadWorkspace();
    }
  }, [session?.user, loadWorkspace]);

  function handleSelectTopic(nextTopic: MathTopic) {
    playTapSound(2);
    setTopic(nextTopic);
    setPuzzle(createPuzzle(nextTopic));
    setMood("idle");
  }

  async function handleSendMessage(text: string): Promise<string | void> {
    if (!session?.user || !activeSession) return;
    setSendingChat(true);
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

      if (studentMsg) {
        setMessages((prev) => [...prev, studentMsg as TutorMessage]);
      }

      // Invoke live Supabase Edge Function dotbit-tutor-engine
      const res = await invokeDotBitEngine<{ ok: boolean; message: TutorMessage }>({
        action: "tutor_reply",
        sessionId: activeSession.id,
        message: text,
        topic,
        boardContext: {
          leftCount: puzzle.leftCount,
          rightCount: puzzle.rightCount,
          operator: puzzle.operator,
          answer: puzzle.answer,
        },
      });

      setMessages((prev) => [...prev, res.message]);
      setMood((res.message.mood as BuddyMood) || "speaking");
      setTimeout(() => setMood("idle"), 2600);
      return res.message.content;
    } catch (err) {
      showToast(err instanceof Error ? err.message : "Could not reach tutor");
      setMood("idle");
    } finally {
      setSendingChat(false);
    }
  }

  async function handlePuzzleSolved(solvedPuzzle: MathPuzzle) {
    setMood("celebrating");
    if (companion) {
      const nextStars = companion.stars_earned + 1;
      const nextStreak = companion.streak_count + 1;
      setCompanion({ ...companion, stars_earned: nextStars, streak_count: nextStreak });
      await supabase
        .from("tutor_companions")
        .update({ stars_earned: nextStars, streak_count: nextStreak })
        .eq("id", companion.id);
    }
    void handleSendMessage(`Yay! I solved ${solvedPuzzle.promptText} and got ${solvedPuzzle.answer}!`);
  }

  function handleWrongAttempt(currentPuzzle: MathPuzzle, guess: string) {
    setMood("thinking");
    void handleSendMessage(`I guessed ${guess} for ${currentPuzzle.promptText}. Can you give me a gentle hint?`);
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
      showToast("Saved board snapshot to private Supabase Storage!");
    } catch (err) {
      showToast(err instanceof Error ? err.message : "Could not save board");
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
      showToast(`Updated buddy ${data.name}!`);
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
      showToast("Saved to Buddy Memory!");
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
      showToast(`Switched to ${other.name} (private RLS workspace)`);
    }
  }

  if (!isSupabaseConfigured) {
    return (
      <div className="min-h-screen dot-paper flex items-center justify-center p-6">
        <div className="pixel-card rounded-3xl p-8 max-w-md text-center">
          <h1 className="font-pixel text-xl">SUPABASE CONFIG NEEDED</h1>
          <p className="text-sm text-slate-700 mt-2">
            Set VITE_SUPABASE_URL and VITE_SUPABASE_ANON_KEY to launch DOTBIT.
          </p>
        </div>
      </div>
    );
  }

  if (authLoading) {
    return (
      <div className="min-h-screen dot-paper flex items-center justify-center">
        <div className="pixel-card rounded-2xl px-6 py-4 flex items-center gap-3">
          <Loader2 className="w-5 h-5 animate-spin text-[#10B981]" />
          <span className="font-pixel text-xs">BOOTING DOTBIT...</span>
        </div>
      </div>
    );
  }

  if (!session?.user) {
    return <AuthGate />;
  }

  const otherKid = DEMO_KIDS.find((k) => k.email !== session.user.email) || DEMO_KIDS[0];

  return (
    <div className="min-h-screen dot-paper flex flex-col">
      {/* Retro Arcade Top Navigation */}
      <header className="bg-[#FFFDF7] border-b-[3px] border-[#18181B] px-4 sm:px-6 py-3">
        <div className="max-w-7xl mx-auto flex flex-wrap items-center justify-between gap-3">
          {/* Brand + Kid Stats */}
          <div className="flex items-center gap-3">
            <div className="px-3 py-1.5 rounded-xl bg-[#2EE59D] border-2 border-[#18181B] shadow-[2px_2px_0_#18181B] font-pixel text-base text-[#18181B] inline-flex items-center gap-1.5">
              <Sparkles className="w-4 h-4" />
              DOTBIT
            </div>
            {companion && (
              <div className="flex items-center gap-2">
                <span className="px-3 py-1 rounded-xl bg-[#FFD166] border-2 border-[#18181B] font-pixel text-xs inline-flex items-center gap-1">
                  <Star className="w-3.5 h-3.5 fill-[#18181B]" />
                  {companion.stars_earned}
                </span>
                <span className="hidden sm:inline-flex px-3 py-1 rounded-xl bg-[#FFE4E6] border-2 border-[#18181B] font-pixel text-xs items-center gap-1">
                  <Flame className="w-3.5 h-3.5 text-[#FF6B6B]" />
                  {companion.streak_count}
                </span>
              </div>
            )}
          </div>

          {/* 4 Pre-Elementary Math World Tabs */}
          <nav className="flex flex-wrap items-center gap-1.5">
            {TOPICS.map((t) => {
              const active = topic === t.id;
              return (
                <button
                  key={t.id}
                  type="button"
                  onClick={() => handleSelectTopic(t.id)}
                  className={`px-3 py-2 rounded-xl font-pixel text-xs pixel-btn cursor-pointer inline-flex items-center gap-1.5 ${
                    active
                      ? "bg-[#18181B] text-[#2EE59D]"
                      : "bg-white hover:bg-[#FFF9DB] text-[#18181B]"
                  }`}
                >
                  {t.label}
                  <span className="text-[10px] opacity-70">{t.badge}</span>
                </button>
              );
            })}
          </nav>

          {/* Right Controls: Buddy & Memory Drawer + Switch Kid + Sign Out */}
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => setDrawerOpen(true)}
              className="px-3 py-2 rounded-xl bg-[#DBEAFE] hover:bg-[#BFDBFE] font-pixel text-[11px] text-[#18181B] pixel-btn inline-flex items-center gap-1.5 cursor-pointer"
            >
              <Brain className="w-3.5 h-3.5" />
              BUDDY &amp; RLS
            </button>
            <button
              type="button"
              onClick={handleSwitchKid}
              title={`Switch to ${otherKid.name} to verify Supabase RLS isolation`}
              className="px-3 py-2 rounded-xl bg-white hover:bg-[#FFF3C4] font-pixel text-[11px] text-[#18181B] pixel-btn inline-flex items-center gap-1.5 cursor-pointer"
            >
              <ArrowLeftRight className="w-3.5 h-3.5 text-[#10B981]" />
              SWITCH: {otherKid.name.split(" ")[0].toUpperCase()}
            </button>
            <button
              type="button"
              onClick={() => supabase.auth.signOut()}
              title="Sign out"
              className="p-2 rounded-xl bg-white hover:bg-[#FFE4E6] text-[#18181B] pixel-btn cursor-pointer"
            >
              <LogOut className="w-4 h-4" />
            </button>
          </div>
        </div>
      </header>

      {/* Main Split Learning Stage */}
      <main className="flex-1 max-w-7xl w-full mx-auto p-4 sm:p-6">
        {!companion ? (
          <div className="py-20 flex items-center justify-center">
            <div className="pixel-card rounded-2xl px-6 py-4 flex items-center gap-3">
              <Loader2 className="w-5 h-5 animate-spin text-[#10B981]" />
              <span className="font-pixel text-xs">HATCHING YOUR BUDDY...</span>
            </div>
          </div>
        ) : (
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
            {/* Left 7 cols: Retro Dot Math Board */}
            <div className="lg:col-span-7 space-y-5">
              <MathBoard
                puzzle={puzzle}
                token={companion.theme_token}
                starsEarned={companion.stars_earned}
                savingSnapshot={savingSnapshot}
                onSolved={handlePuzzleSolved}
                onWrongAttempt={handleWrongAttempt}
                onNewPuzzle={() => setPuzzle(createPuzzle(topic))}
                onSaveBoardSvg={handleSaveBoardSvg}
              />

              {/* Mini Kid Progress Strip */}
              <div className="pixel-card-sm rounded-2xl p-4 flex flex-wrap items-center justify-between gap-3">
                <div>
                  <div className="font-pixel text-[11px] text-[#10B981]">
                    PLAYING AS {companion.student_name.toUpperCase()} WITH {companion.name.toUpperCase()}
                  </div>
                  <p className="text-sm text-slate-700 mt-0.5">
                    {memories[0]?.content || "Tap any dot on the board to count out loud together!"}
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => setDrawerOpen(true)}
                  className="px-3.5 py-2 rounded-xl bg-[#FFD166] font-pixel text-[11px] pixel-btn cursor-pointer"
                >
                  EDIT MEMORY ({memories.length})
                </button>
              </div>
            </div>

            {/* Right 5 cols: DotBit Live Voice + Chat + Follow-Up Questions */}
            <div className="lg:col-span-5">
              <TutorChatPanel
                companion={companion}
                messages={messages}
                puzzle={puzzle}
                mood={mood}
                sending={sendingChat}
                onMoodChange={setMood}
                onSendMessage={handleSendMessage}
              />
            </div>
          </div>
        )}
      </main>

      {/* Amuse-Style Buddy Hatch, Memory, Saved Boards & RLS Drawer */}
      {companion && (
        <MemoryAndVaultDrawer
          open={drawerOpen}
          user={session.user}
          companion={companion}
          memories={memories}
          snapshots={snapshots}
          onClose={() => setDrawerOpen(false)}
          onUpdateCompanion={handleUpdateCompanion}
          onAddMemory={handleAddMemory}
          onDeleteMemory={handleDeleteMemory}
        />
      )}

      {/* Retro Toast */}
      {toast && (
        <div role="status" aria-live="polite" className="fixed bottom-5 right-5 z-50">
          <div className="px-4 py-3 rounded-2xl bg-[#18181B] text-[#2EE59D] border-2 border-[#2EE59D] shadow-[4px_4px_0_#2EE59D] font-pixel text-xs">
            {toast}
          </div>
        </div>
      )}
    </div>
  );
}

export default App;
