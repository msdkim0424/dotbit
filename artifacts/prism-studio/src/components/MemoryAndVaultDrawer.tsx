import React, { useState } from "react";
import {
  Brain,
  CheckCircle2,
  HardDrive,
  Loader2,
  Plus,
  ShieldCheck,
  Sparkles,
  Trash2,
  X,
  Zap,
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
import { DotBitCreature, PixelToken, SPECIES_META } from "./DotBitCreature";
import { playHatchChime } from "../lib/sfx";

interface MemoryAndVaultDrawerProps {
  open: boolean;
  user: User;
  companion: TutorCompanion;
  memories: TutorMemory[];
  snapshots: BoardSnapshot[];
  onClose: () => void;
  onUpdateCompanion: (patch: Partial<TutorCompanion>) => Promise<void>;
  onAddMemory: (category: string, content: string) => Promise<void>;
  onDeleteMemory: (id: string) => Promise<void>;
}

const TOKEN_OPTIONS: { key: TokenKey; label: string }[] = [
  { key: "apple", label: "Apples" },
  { key: "star", label: "Stars" },
  { key: "dino", label: "Dinos" },
  { key: "rocket", label: "Rockets" },
];

export function MemoryAndVaultDrawer({
  open,
  user,
  companion,
  memories,
  snapshots,
  onClose,
  onUpdateCompanion,
  onAddMemory,
  onDeleteMemory,
}: MemoryAndVaultDrawerProps) {
  const [tab, setTab] = useState<"buddy" | "memory" | "boards" | "rls">("buddy");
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
    <div className="fixed inset-0 z-50 bg-black/50 backdrop-blur-[2px] flex justify-end">
      <div className="w-full max-w-xl bg-[#FAF7EC] border-l-4 border-[#18181B] h-full flex flex-col overflow-hidden">
        {/* Drawer Header */}
        <div className="p-5 bg-[#FFFDF7] border-b-2 border-[#18181B] flex items-center justify-between">
          <div>
            <div className="font-pixel text-xs text-[#10B981]">AMUSE STYLE BUDDY STUDIO</div>
            <h2 className="font-pixel text-lg text-[#18181B] mt-0.5">
              BUDDY, MEMORY AND RLS
            </h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-2 rounded-xl bg-white pixel-btn cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Tab Bar */}
        <div className="p-3 bg-[#EFE9D5] border-b-2 border-[#18181B] grid grid-cols-4 gap-2">
          {[
            { id: "buddy" as const, label: "HATCH", icon: Sparkles },
            { id: "memory" as const, label: "MEMORY", icon: Brain },
            { id: "boards" as const, label: "BOARDS", icon: HardDrive },
            { id: "rls" as const, label: "RLS PROOF", icon: ShieldCheck },
          ].map((t) => {
            const Icon = t.icon;
            return (
              <button
                key={t.id}
                type="button"
                onClick={() => setTab(t.id)}
                className={`py-2 px-2 rounded-xl font-pixel text-[10px] flex items-center justify-center gap-1.5 cursor-pointer transition ${
                  tab === t.id
                    ? "bg-[#2EE59D] text-[#18181B] border-2 border-[#18181B] shadow-[2px_2px_0_#18181B]"
                    : "bg-white/70 text-slate-700 border-2 border-transparent hover:border-[#18181B]"
                }`}
              >
                <Icon className="w-3.5 h-3.5 shrink-0" />
                {t.label}
              </button>
            );
          })}
        </div>

        {/* Drawer Body */}
        <div className="flex-1 overflow-y-auto p-5 space-y-5">
          {tab === "buddy" && (
            <form onSubmit={handleSaveBuddy} className="space-y-5">
              <div className="lcd-screen rounded-2xl border-2 border-[#18181B] p-5 flex items-center gap-4">
                <DotBitCreature species={species} mood="celebrating" size={96} />
                <div>
                  <div className="font-pixel text-xs text-[#2EE59D]">HATCH YOUR BUDDY</div>
                  <div className="text-white font-bold text-xl mt-1">{buddyName || "Pip"}</div>
                  <div className="text-emerald-200/80 text-sm">
                    {SPECIES_META[species].tagline}
                  </div>
                </div>
              </div>

              <div>
                <label className="block font-pixel text-[11px] text-slate-700 mb-2">
                  PICK CREATURE SPECIES
                </label>
                <div className="grid grid-cols-2 gap-3">
                  {(Object.keys(SPECIES_META) as SpeciesKey[]).map((key) => {
                    const meta = SPECIES_META[key];
                    const active = species === key;
                    return (
                      <button
                        key={key}
                        type="button"
                        onClick={() => {
                          setSpecies(key);
                          setBuddyName(meta.label);
                        }}
                        className={`p-3 rounded-2xl border-2 border-[#18181B] flex items-center gap-3 cursor-pointer text-left transition ${
                          active
                            ? "bg-[#DCFCE7] shadow-[3px_3px_0_#18181B]"
                            : "bg-white hover:bg-[#FFF9DB]"
                        }`}
                      >
                        <div className="w-11 h-11 rounded-xl lcd-screen flex items-center justify-center shrink-0">
                          <DotBitCreature species={key} size={38} />
                        </div>
                        <div className="min-w-0">
                          <div className="font-bold text-sm text-[#18181B]">{meta.label}</div>
                          <div className="text-xs text-slate-600 truncate">{meta.tagline}</div>
                        </div>
                      </button>
                    );
                  })}
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block font-pixel text-[11px] text-slate-700 mb-1.5">
                    BUDDY NAME
                  </label>
                  <input
                    type="text"
                    value={buddyName}
                    onChange={(e) => setBuddyName(e.target.value)}
                    className="w-full px-3.5 py-2.5 rounded-xl bg-white border-2 border-[#18181B] font-bold text-sm"
                  />
                </div>
                <div>
                  <label className="block font-pixel text-[11px] text-slate-700 mb-1.5">
                    STUDENT NAME
                  </label>
                  <input
                    type="text"
                    value={studentName}
                    onChange={(e) => setStudentName(e.target.value)}
                    className="w-full px-3.5 py-2.5 rounded-xl bg-white border-2 border-[#18181B] font-bold text-sm"
                  />
                </div>
              </div>

              <div>
                <label className="block font-pixel text-[11px] text-slate-700 mb-2">
                  MATH BOARD TOKENS
                </label>
                <div className="grid grid-cols-4 gap-2">
                  {TOKEN_OPTIONS.map((opt) => (
                    <button
                      key={opt.key}
                      type="button"
                      onClick={() => setThemeToken(opt.key)}
                      className={`p-2.5 rounded-xl border-2 border-[#18181B] flex flex-col items-center gap-1.5 cursor-pointer ${
                        themeToken === opt.key
                          ? "bg-[#FFD166] shadow-[2px_2px_0_#18181B]"
                          : "bg-white hover:bg-[#FFF9DB]"
                      }`}
                    >
                      <PixelToken token={opt.key} size={32} />
                      <span className="font-pixel text-[10px]">{opt.label}</span>
                    </button>
                  ))}
                </div>
              </div>

              <button
                type="submit"
                disabled={savingBuddy}
                className="w-full py-3 rounded-2xl bg-[#2EE59D] hover:bg-[#22D68F] font-pixel text-xs text-[#18181B] pixel-btn inline-flex items-center justify-center gap-2 cursor-pointer"
              >
                {savingBuddy && <Loader2 className="w-4 h-4 animate-spin" />}
                SAVE BUDDY TO SUPABASE
              </button>
            </form>
          )}

          {tab === "memory" && (
            <div className="space-y-4">
              <p className="text-sm text-slate-700">
                Inspired by Replit Amuse: readable, editable tutor memories stored privately in <span className="font-mono font-semibold">public.tutor_memories</span>. {companion.name} uses these notes to personalize math stories and hints.
              </p>

              <form onSubmit={handleCreateMemory} className="pixel-card-sm rounded-2xl p-4 space-y-3">
                <div className="flex gap-2">
                  <select
                    value={memCat}
                    onChange={(e) => setMemCat(e.target.value)}
                    className="px-3 py-2 rounded-xl bg-white border-2 border-[#18181B] font-pixel text-[11px]"
                  >
                    <option value="favorite">FAVORITE</option>
                    <option value="skill">SKILL</option>
                    <option value="goal">GOAL</option>
                  </select>
                  <input
                    type="text"
                    value={newMemory}
                    onChange={(e) => setNewMemory(e.target.value)}
                    placeholder="e.g. Loves strawberries and counting by twos"
                    className="flex-1 px-3 py-2 rounded-xl bg-white border-2 border-[#18181B] text-sm"
                  />
                </div>
                <button
                  type="submit"
                  disabled={addingMem || !newMemory.trim()}
                  className="w-full py-2.5 rounded-xl bg-[#2EE59D] font-pixel text-xs pixel-btn inline-flex items-center justify-center gap-1.5 cursor-pointer disabled:opacity-50"
                >
                  {addingMem ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Plus className="w-3.5 h-3.5" />}
                  ADD MEMORY
                </button>
              </form>

              <div className="space-y-2.5">
                {memories.map((m) => (
                  <div
                    key={m.id}
                    className="pixel-card-sm rounded-2xl p-3.5 flex items-start justify-between gap-3"
                  >
                    <div>
                      <span className="inline-block px-2 py-0.5 rounded-md bg-[#FFD166] border border-[#18181B] font-pixel text-[10px] mb-1">
                        {m.category.toUpperCase()}
                      </span>
                      <p className="text-sm font-medium text-[#18181B]">{m.content}</p>
                    </div>
                    <button
                      type="button"
                      onClick={() => onDeleteMemory(m.id)}
                      className="p-1.5 rounded-lg text-slate-500 hover:text-rose-600 hover:bg-rose-100 cursor-pointer"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>
                ))}
              </div>
            </div>
          )}

          {tab === "boards" && (
            <div className="space-y-4">
              <p className="text-sm text-slate-700">
                Board snapshots saved to private Supabase Storage bucket <span className="font-mono font-semibold">studio-assets</span> and rendered with signed URLs.
              </p>
              {snapshots.length === 0 ? (
                <div className="pixel-card-sm rounded-2xl p-8 text-center text-sm text-slate-600">
                  No saved boards yet. Tap SAVE on the Dot Math Board to store a snapshot!
                </div>
              ) : (
                <div className="grid grid-cols-1 gap-4">
                  {snapshots.map((snap) => (
                    <div key={snap.id} className="pixel-card-sm rounded-2xl overflow-hidden">
                      {snap.signedUrl && (
                        <img
                          src={snap.signedUrl}
                          alt={snap.title}
                          className="w-full aspect-[16/9] object-cover border-b-2 border-[#18181B]"
                        />
                      )}
                      <div className="p-3 flex items-center justify-between">
                        <span className="font-bold text-sm text-[#18181B] truncate">{snap.title}</span>
                        <span className="font-pixel text-[10px] text-[#10B981]">SIGNED URL</span>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          )}

          {tab === "rls" && (
            <div className="space-y-4">
              <div className="pixel-card-sm rounded-2xl p-4 space-y-2">
                <div className="font-pixel text-[11px] text-[#10B981]">LIVE SUPABASE SESSION</div>
                <div className="text-sm font-bold text-[#18181B]">{user.email}</div>
                <div className="text-xs font-mono text-slate-600 break-all">auth.uid(): {user.id}</div>
              </div>

              <button
                type="button"
                disabled={auditing}
                onClick={handleRunRlsAudit}
                className="w-full py-3 rounded-2xl bg-[#2EE59D] font-pixel text-xs text-[#18181B] pixel-btn inline-flex items-center justify-center gap-2 cursor-pointer"
              >
                {auditing ? <Loader2 className="w-4 h-4 animate-spin" /> : <Zap className="w-4 h-4" />}
                RUN LIVE RLS ISOLATION AUDIT
              </button>

              {auditResult && (
                <div className="pixel-card-sm rounded-2xl p-4 space-y-3 bg-[#DCFCE7]">
                  <div className="flex items-center justify-between">
                    <span className="inline-flex items-center gap-1.5 font-bold text-sm text-[#18181B]">
                      <CheckCircle2 className="w-4 h-4 text-emerald-700" />
                      {auditResult.allIsolated ? "All 5 Tutor Tables Isolated" : "Isolation Issue"}
                    </span>
                    <span className="font-mono text-xs text-emerald-900">{auditResult.latencyMs} ms</span>
                  </div>
                  <div className="space-y-1.5">
                    {auditResult.checks.map((c) => (
                      <div
                        key={c.table}
                        className="flex items-center justify-between text-xs font-mono bg-white/90 px-3 py-2 rounded-lg border border-[#18181B]"
                      >
                        <span>{c.table}</span>
                        <span className="text-emerald-700 font-bold">
                          {c.count} rows · {c.isolated ? "OK" : "FAIL"}
                        </span>
                      </div>
                    ))}
                  </div>
                </div>
              )}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
