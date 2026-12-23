import React, { useEffect, useState } from "react";
import {
  ArrowLeftRight,
  Check,
  Loader2,
  LogOut,
  Plus,
  ShieldCheck,
  Trash2,
  TriangleAlert,
  X,
} from "lucide-react";
import type { User } from "@supabase/supabase-js";
import {
  invokeDotBitEngine,
  type BoardSnapshot,
  type SpeciesKey,
  type TokenKey,
  type TutorCompanion,
  type TutorMemory,
} from "../lib/supabase";
import { BuddyAvatar, BuddyStage, PixelToken, SPECIES_META } from "./DotBitCreature";
import { playHatchChime } from "../lib/sfx";

export type DrawerTab = "buddy" | "memory" | "boards" | "rls";

interface MemoryAndVaultDrawerProps {
  open: boolean;
  tab: DrawerTab;
  user: User;
  companion: TutorCompanion;
  memories: TutorMemory[];
  snapshots: BoardSnapshot[];
  otherKidName: string;
  onTabChange: (tab: DrawerTab) => void;
  onClose: () => void;
  onUpdateCompanion: (patch: Partial<TutorCompanion>) => Promise<void>;
  onAddMemory: (category: string, content: string) => Promise<void>;
  onDeleteMemory: (id: string) => Promise<void>;
  onSwitchKid: () => void;
  onSignOut: () => void;
}

const TOKEN_OPTIONS: { key: TokenKey; label: string }[] = [
  { key: "apple", label: "Apples" },
  { key: "star", label: "Stars" },
  { key: "dino", label: "Dinos" },
  { key: "rocket", label: "Rockets" },
];

const TABS: { id: DrawerTab; label: string }[] = [
  { id: "buddy", label: "Buddy" },
  { id: "memory", label: "Memory" },
  { id: "boards", label: "Saved" },
  { id: "rls", label: "Grown-ups" },
];

const CATEGORY_STYLE: Record<string, { label: string; tone: string }> = {
  favorite: { label: "Favorite", tone: "bg-coral-tint" },
  skill: { label: "Skill", tone: "bg-sky-tint" },
  goal: { label: "Goal", tone: "bg-sun-tint" },
};

export function MemoryAndVaultDrawer({
  open,
  tab,
  user,
  companion,
  memories,
  snapshots,
  otherKidName,
  onTabChange,
  onClose,
  onUpdateCompanion,
  onAddMemory,
  onDeleteMemory,
  onSwitchKid,
  onSignOut,
}: MemoryAndVaultDrawerProps) {
  const [buddyName, setBuddyName] = useState(companion.name);
  const [studentName, setStudentName] = useState(companion.student_name);
  const [species, setSpecies] = useState<SpeciesKey>(companion.species);
  const [themeToken, setThemeToken] = useState<TokenKey>(companion.theme_token);
  const [savingBuddy, setSavingBuddy] = useState(false);

  const [newMemory, setNewMemory] = useState("");
  const [memCat, setMemCat] = useState("favorite");
  const [addingMem, setAddingMem] = useState(false);

  const [auditing, setAuditing] = useState(false);
  const [auditResult, setAuditResult] = useState<{
    latencyMs: number;
    allIsolated: boolean;
    checks: Array<{ table: string; count: number; isolated: boolean }>;
  } | null>(null);

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [open, onClose]);

  if (!open) return null;

  async function handleSaveBuddy(e: React.FormEvent) {
    e.preventDefault();
    setSavingBuddy(true);
    try {
      await onUpdateCompanion({
        name: buddyName.trim() || "Pip",
        student_name: studentName.trim() || "Friend",
        species,
        theme_token: themeToken,
      });
      playHatchChime();
    } finally {
      setSavingBuddy(false);
    }
  }

  async function handleCreateMemory(e: React.FormEvent) {
    e.preventDefault();
    if (!newMemory.trim()) return;
    setAddingMem(true);
    try {
      await onAddMemory(memCat, newMemory.trim());
      setNewMemory("");
    } finally {
      setAddingMem(false);
    }
  }

  async function handleRunRlsAudit() {
    setAuditing(true);
    try {
      const res = await invokeDotBitEngine<{
        ok: boolean;
        latencyMs: number;
        allIsolated: boolean;
        checks: Array<{ table: string; count: number; isolated: boolean }>;
      }>({ action: "audit_rls" });
      setAuditResult(res);
    } finally {
      setAuditing(false);
    }
  }

  return (
    <div
      className="anim-fade fixed inset-0 z-50 bg-night/45 flex justify-end"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="drawer-title"
        data-buddy={species}
        className="anim-slide-in w-full max-w-[540px] h-full bg-white sm:rounded-l-[2rem] flex flex-col overflow-hidden shadow-2xl"
      >
        {/* Header */}
        <div className="px-5 sm:px-7 pt-5 sm:pt-6 pb-4 flex items-center justify-between gap-4">
          <h2 id="drawer-title" className="text-[26px] font-black leading-tight tracking-tight truncate">
            {companion.student_name} &amp; {companion.name}
          </h2>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close"
            className="shrink-0 w-11 h-11 rounded-full bg-mist hover:bg-line flex items-center justify-center cursor-pointer transition-colors"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Tabs */}
        <div className="px-5 sm:px-7 pb-4">
          <div className="seg grid-cols-4" role="tablist" aria-label="Settings">
            {TABS.map((t) => (
              <button
                key={t.id}
                type="button"
                role="tab"
                aria-selected={tab === t.id}
                onClick={() => onTabChange(t.id)}
                className="seg-item"
              >
                {t.label}
              </button>
            ))}
          </div>
        </div>

        {/* Body */}
        <div className="flex-1 overflow-y-auto px-5 sm:px-7 pb-8">
          {tab === "buddy" && (
            <form onSubmit={handleSaveBuddy} className="space-y-6">
              <div className="stage rounded-[1.5rem] overflow-hidden">
                <BuddyStage
                  cast={[{ species, mood: "celebrating" }]}
                  cols={31}
                  className="block w-full h-auto"
                  label={`${buddyName || SPECIES_META[species].label}, ${SPECIES_META[species].tagline}`}
                />
                <p className="px-5 pb-4 pt-1 text-[17px] text-white/75 font-medium">
                  <span className="font-extrabold text-white">{buddyName || SPECIES_META[species].label}</span>{" "}
                  {SPECIES_META[species].tagline.toLowerCase()}
                </p>
              </div>

              <fieldset>
                <legend className="label">Pick a buddy</legend>
                <div className="grid grid-cols-2 gap-3 pb-1">
                  {(Object.keys(SPECIES_META) as SpeciesKey[]).map((key) => {
                    const meta = SPECIES_META[key];
                    const active = species === key;
                    return (
                      <button
                        key={key}
                        type="button"
                        aria-pressed={active}
                        onClick={() => {
                          setSpecies(key);
                          setBuddyName(meta.label);
                        }}
                        className={`key justify-start gap-3 p-2.5 pr-3 text-left rounded-[1.25rem] ${
                          active ? "counter-on" : "key-white"
                        }`}
                      >
                        <BuddyAvatar species={key} size={48} />
                        <span className="min-w-0">
                          <span className="block text-[16px] font-extrabold leading-tight">{meta.label}</span>
                          <span className="block mt-1 text-[13px] font-medium text-ink-2 leading-tight truncate">
                            {meta.tagline}
                          </span>
                        </span>
                      </button>
                    );
                  })}
                </div>
              </fieldset>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label htmlFor="buddy-name" className="label">
                    Buddy&apos;s name
                  </label>
                  <input
                    id="buddy-name"
                    type="text"
                    value={buddyName}
                    onChange={(e) => setBuddyName(e.target.value)}
                    className="field"
                  />
                </div>
                <div>
                  <label htmlFor="student-name" className="label">
                    Child&apos;s name
                  </label>
                  <input
                    id="student-name"
                    type="text"
                    value={studentName}
                    onChange={(e) => setStudentName(e.target.value)}
                    className="field"
                  />
                </div>
              </div>

              <fieldset>
                <legend className="label">Things to count</legend>
                <div className="grid grid-cols-4 gap-2.5 pb-1">
                  {TOKEN_OPTIONS.map((opt) => (
                    <button
                      key={opt.key}
                      type="button"
                      aria-pressed={themeToken === opt.key}
                      onClick={() => setThemeToken(opt.key)}
                      className={`key flex-col gap-2 py-3 rounded-[1.125rem] ${
                        themeToken === opt.key ? "counter-on" : "key-white"
                      }`}
                    >
                      <PixelToken token={opt.key} size={34} />
                      <span className="text-[14px] font-extrabold">{opt.label}</span>
                    </button>
                  ))}
                </div>
              </fieldset>

              <div className="pb-1">
                <button type="submit" disabled={savingBuddy} className="key key-buddy w-full h-14 text-[18px]">
                  {savingBuddy && <Loader2 className="w-5 h-5 animate-spin" />}
                  Save buddy
                </button>
              </div>
            </form>
          )}

          {tab === "memory" && (
            <div className="space-y-5">
              <p className="text-[16px] leading-relaxed text-ink-2">
                What {companion.name} remembers about {companion.student_name}. {companion.name} uses
                these notes to make stories and hints feel personal. Add or remove them any time.
              </p>

              <form onSubmit={handleCreateMemory} className="rounded-[1.5rem] bg-mist p-4 space-y-3">
                <div className="flex gap-2">
                  <label htmlFor="memory-category" className="sr-only">
                    Kind of note
                  </label>
                  <select
                    id="memory-category"
                    value={memCat}
                    onChange={(e) => setMemCat(e.target.value)}
                    className="field !w-auto !bg-white pr-2 text-[15px] cursor-pointer"
                  >
                    <option value="favorite">Favorite</option>
                    <option value="skill">Skill</option>
                    <option value="goal">Goal</option>
                  </select>
                  <label htmlFor="memory-text" className="sr-only">
                    New note
                  </label>
                  <input
                    id="memory-text"
                    type="text"
                    value={newMemory}
                    onChange={(e) => setNewMemory(e.target.value)}
                    placeholder="Loves strawberries"
                    autoComplete="off"
                    className="field !bg-white flex-1 min-w-0"
                  />
                </div>
                <div className="pb-1">
                  <button
                    type="submit"
                    disabled={addingMem || !newMemory.trim()}
                    className="key key-buddy w-full h-12 text-[16px]"
                  >
                    {addingMem ? <Loader2 className="w-5 h-5 animate-spin" /> : <Plus className="w-5 h-5" />}
                    Add note
                  </button>
                </div>
              </form>

              {memories.length === 0 ? (
                <p className="rounded-[1.5rem] border-2 border-dashed border-line p-6 text-center text-[16px] text-ink-2">
                  No notes yet. Add something {companion.student_name} loves.
                </p>
              ) : (
                <ul className="space-y-2.5">
                  {memories.map((m) => {
                    const cat = CATEGORY_STYLE[m.category] || { label: m.category, tone: "bg-mist" };
                    return (
                      <li
                        key={m.id}
                        className="rounded-[1.25rem] border border-line p-4 flex items-start justify-between gap-3"
                      >
                        <div className="min-w-0">
                          <span
                            className={`inline-flex items-center h-6 px-2.5 rounded-full ${cat.tone} text-[13px] font-extrabold text-ink`}
                          >
                            {cat.label}
                          </span>
                          <p className="mt-2 text-[16px] font-bold text-ink leading-snug">{m.content}</p>
                        </div>
                        <button
                          type="button"
                          onClick={() => onDeleteMemory(m.id)}
                          aria-label={`Forget: ${m.content}`}
                          title="Forget this"
                          className="shrink-0 w-10 h-10 rounded-full flex items-center justify-center text-ink-2 hover:bg-coral-tint hover:text-ink cursor-pointer transition-colors"
                        >
                          <Trash2 className="w-[18px] h-[18px]" />
                        </button>
                      </li>
                    );
                  })}
                </ul>
              )}
            </div>
          )}

          {tab === "boards" && (
            <div className="space-y-5">
              <p className="text-[16px] leading-relaxed text-ink-2">
                Pictures of boards {companion.student_name} saved. Only this account can open them.
              </p>
              {snapshots.length === 0 ? (
                <p className="rounded-[1.5rem] border-2 border-dashed border-line p-8 text-center text-[16px] text-ink-2">
                  No saved boards yet. Tap Save on a board to keep a picture of it.
                </p>
              ) : (
                <ul className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  {snapshots.map((snap) => (
                    <li key={snap.id} className="rounded-[1.25rem] border border-line overflow-hidden">
                      {snap.signedUrl ? (
                        <img
                          src={snap.signedUrl}
                          alt={snap.title}
                          className="w-full aspect-[16/9] object-cover bg-mist"
                        />
                      ) : (
                        <div className="w-full aspect-[16/9] bg-mist" />
                      )}
                      <div className="px-3.5 py-3">
                        <p className="text-[15px] font-extrabold text-ink truncate">{snap.title}</p>
                        <p className="text-[13px] text-ink-2">
                          {new Date(snap.created_at).toLocaleDateString(undefined, {
                            month: "short",
                            day: "numeric",
                          })}
                        </p>
                      </div>
                    </li>
                  ))}
                </ul>
              )}
            </div>
          )}

          {tab === "rls" && (
            <div className="space-y-5">
              <div className="rounded-[1.5rem] bg-mist p-5">
                <p className="label !mb-1">Signed in as</p>
                <p className="text-[17px] font-extrabold text-ink break-all">{user.email}</p>
                <p className="mt-1 text-[12px] text-ink-2 break-all">Account ID {user.id}</p>
              </div>

              <div className="rounded-[1.5rem] border border-line p-5 space-y-4">
                <div className="flex items-start gap-3">
                  <span className="shrink-0 w-10 h-10 rounded-full bg-mint-tint flex items-center justify-center">
                    <ShieldCheck className="w-5 h-5" />
                  </span>
                  <div>
                    <h3 className="text-[18px] font-extrabold leading-tight">Privacy check</h3>
                    <p className="mt-1 text-[15px] leading-relaxed text-ink-2">
                      Each child&apos;s buddy, chats, notes and saved boards are locked to their own
                      account with Supabase Row Level Security. Run a live check to confirm it.
                    </p>
                  </div>
                </div>

                <div className="pb-1">
                  <button
                    type="button"
                    disabled={auditing}
                    onClick={handleRunRlsAudit}
                    className="key key-ink w-full h-12 text-[16px]"
                  >
                    {auditing && <Loader2 className="w-5 h-5 animate-spin" />}
                    {auditResult ? "Run it again" : "Run privacy check"}
                  </button>
                </div>

                {auditResult && (
                  <div
                    role="status"
                    className={`anim-rise rounded-2xl p-4 space-y-3 ${
                      auditResult.allIsolated ? "bg-mint-tint" : "bg-coral-tint"
                    }`}
                  >
                    <div className="flex items-center justify-between gap-3">
                      <span className="inline-flex items-center gap-2 text-[16px] font-extrabold text-ink">
                        {auditResult.allIsolated ? (
                          <Check className="w-5 h-5" />
                        ) : (
                          <TriangleAlert className="w-5 h-5" />
                        )}
                        {auditResult.allIsolated
                          ? `All ${auditResult.checks.length} tables are private`
                          : "Some data is not private"}
                      </span>
                      <span className="text-[13px] font-bold text-ink-2 tabular-nums">
                        {auditResult.latencyMs} ms
                      </span>
                    </div>
                    <ul className="space-y-1.5">
                      {auditResult.checks.map((c) => (
                        <li
                          key={c.table}
                          className="flex items-center justify-between gap-3 rounded-xl bg-white px-3.5 py-2.5 text-[14px]"
                        >
                          <span className="font-mono text-[13px] text-ink truncate">{c.table}</span>
                          <span className="shrink-0 font-bold text-ink-2 tabular-nums">
                            {c.count} {c.count === 1 ? "row" : "rows"},{" "}
                            <span className="font-extrabold text-ink">{c.isolated ? "private" : "exposed"}</span>
                          </span>
                        </li>
                      ))}
                    </ul>
                  </div>
                )}
              </div>

              <div className="rounded-[1.5rem] border border-line p-5 space-y-4">
                <p className="text-[15px] leading-relaxed text-ink-2">
                  Switch to {otherKidName}&apos;s demo account to see that it has its own buddy, chats
                  and notes.
                </p>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pb-1">
                  <button type="button" onClick={onSwitchKid} className="key key-white h-12 px-4 text-[16px]">
                    <ArrowLeftRight className="w-[18px] h-[18px]" />
                    Switch to {otherKidName}
                  </button>
                  <button type="button" onClick={onSignOut} className="key key-white h-12 px-4 text-[16px]">
                    <LogOut className="w-[18px] h-[18px]" />
                    Sign out
                  </button>
                </div>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
