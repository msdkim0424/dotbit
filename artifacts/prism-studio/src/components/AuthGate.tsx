import React, { useState } from "react";
import { ArrowRight, Loader2, Mic, ShieldCheck, Sparkles, Star } from "lucide-react";
import { supabase } from "../lib/supabase";
import { DotBitCreature } from "./DotBitCreature";
import { playHatchChime } from "../lib/sfx";

export const DEMO_KIDS = [
  {
    name: "Mina (Age 5)",
    buddy: "Pip the Mint Bot · 7 Stars",
    email: "demo@prismstudio.dev",
    pass: "BuilderDay2026!",
    species: "pip" as const,
  },
  {
    name: "Leo (Age 6)",
    buddy: "Bibo the Sky Dino · Private RLS Account",
    email: "reviewer@prismstudio.dev",
    pass: "BuilderDay2026!",
    species: "bibo" as const,
  },
];

export function AuthGate() {
  const [mode, setMode] = useState<"signin" | "signup">("signin");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [childName, setChildName] = useState("");
  const [loading, setLoading] = useState(false);
  const [quickLoading, setQuickLoading] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    setNotice(null);
    setLoading(true);
    try {
      if (mode === "signin") {
        const { error: err } = await supabase.auth.signInWithPassword({
          email: email.trim(),
          password,
        });
        if (err) throw err;
        playHatchChime();
      } else {
        const { data, error: err } = await supabase.auth.signUp({
          email: email.trim(),
          password,
          options: {
            data: { display_name: childName.trim() || email.split("@")[0] },
          },
        });
        if (err) throw err;
        if (!data.session) {
          setNotice("Account created! Check your email to confirm, or jump right in with a demo kid account below.");
        } else {
          playHatchChime();
        }
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : "Sign in failed");
    } finally {
      setLoading(false);
    }
  }

  async function handleDemoSignIn(acctEmail: string, acctPass: string) {
    setError(null);
    setQuickLoading(acctEmail);
    try {
      const { error: err } = await supabase.auth.signInWithPassword({
        email: acctEmail,
        password: acctPass,
      });
      if (err) throw err;
      playHatchChime();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Demo login failed");
    } finally {
      setQuickLoading(null);
    }
  }

  return (
    <div className="min-h-screen dot-paper flex items-center justify-center p-5 sm:p-8">
      <div className="w-full max-w-5xl grid grid-cols-1 lg:grid-cols-12 gap-7 items-center">
        {/* Left Retro Cartridge Showcase */}
        <div className="lg:col-span-7 space-y-6">
          <div className="inline-flex items-center gap-2 px-3.5 py-1.5 rounded-full bg-[#FFD166] border-2 border-[#18181B] shadow-[3px_3px_0_#18181B] font-pixel text-xs">
            <Sparkles className="w-3.5 h-3.5" />
            SUPABASE BUILDER DAY EDITION
          </div>

          <div>
            <h1 className="font-pixel text-4xl sm:text-5xl text-[#18181B] leading-tight">
              DOTBIT
            </h1>
            <p className="text-xl sm:text-2xl font-bold text-[#18181B] mt-2">
              Your Retro Dot Math Buddy for Ages 4 to 6
            </p>
            <p className="text-base sm:text-lg text-slate-700 mt-3 max-w-xl leading-relaxed">
              Hatch a friendly dot matrix math companion, count and add together on a tactile retro dot board, talk live with voice mode, and keep every child&apos;s progress private with Supabase Row Level Security.
            </p>
          </div>

          {/* Live Retro LCD Preview */}
          <div className="pixel-card rounded-3xl p-5 max-w-xl">
            <div className="lcd-screen rounded-2xl border-2 border-[#18181B] p-5 flex flex-col sm:flex-row items-center gap-5">
              <DotBitCreature species="pip" mood="celebrating" size={116} />
              <div className="text-center sm:text-left">
                <div className="font-pixel text-xs text-[#2EE59D] tracking-wider">
                  BUDDY ONLINE · READY TO PLAY
                </div>
                <div className="text-white font-bold text-xl mt-1.5">
                  &ldquo;Let us count 3 red apples + 2 more!&rdquo;
                </div>
                <div className="flex flex-wrap justify-center sm:justify-start gap-2 mt-3">
                  <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-[#2EE59D]/15 border border-[#2EE59D]/40 text-[#2EE59D] font-pixel text-[11px]">
                    <Mic className="w-3 h-3" /> OPENAI LIVE VOICE
                  </span>
                  <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-[#FFD166]/15 border border-[#FFD166]/40 text-[#FFD166] font-pixel text-[11px]">
                    <Star className="w-3 h-3" /> DOT MATH BOARD
                  </span>
                  <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-[#4D96FF]/15 border border-[#4D96FF]/40 text-[#93C5FD] font-pixel text-[11px]">
                    <ShieldCheck className="w-3 h-3" /> SUPABASE RLS
                  </span>
                </div>
              </div>
            </div>
          </div>
        </div>

        {/* Right Auth & Quick Play Card */}
        <div className="lg:col-span-5">
          <div className="pixel-card rounded-3xl p-6 sm:p-7 space-y-5">
            <div className="flex gap-2 p-1.5 bg-[#EFE9D5] rounded-2xl border-2 border-[#18181B]">
              <button
                type="button"
                onClick={() => {
                  setMode("signin");
                  setError(null);
                }}
                className={`flex-1 py-2 rounded-xl font-pixel text-xs transition cursor-pointer ${
                  mode === "signin"
                    ? "bg-[#2EE59D] text-[#18181B] border-2 border-[#18181B] shadow-[2px_2px_0_#18181B]"
                    : "text-slate-700 hover:text-[#18181B]"
                }`}
              >
                SIGN IN
              </button>
              <button
                type="button"
                onClick={() => {
                  setMode("signup");
                  setError(null);
                }}
                className={`flex-1 py-2 rounded-xl font-pixel text-xs transition cursor-pointer ${
                  mode === "signup"
                    ? "bg-[#2EE59D] text-[#18181B] border-2 border-[#18181B] shadow-[2px_2px_0_#18181B]"
                    : "text-slate-700 hover:text-[#18181B]"
                }`}
              >
                NEW KID
              </button>
            </div>

            <form onSubmit={handleSubmit} className="space-y-3.5">
              {mode === "signup" && (
                <div>
                  <label className="block text-sm font-bold text-[#18181B] mb-1">
                    Child&apos;s First Name
                  </label>
                  <input
                    type="text"
                    value={childName}
                    onChange={(e) => setChildName(e.target.value)}
                    placeholder="Mina"
                    className="w-full px-3.5 py-2.5 rounded-xl bg-white border-2 border-[#18181B] text-[#18181B] font-medium focus:outline-none focus:ring-2 focus:ring-[#2EE59D]"
                  />
                </div>
              )}

              <div>
                <label className="block text-sm font-bold text-[#18181B] mb-1">
                  Parent Email
                </label>
                <input
                  type="email"
                  required
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="parent@family.dev"
                  className="w-full px-3.5 py-2.5 rounded-xl bg-white border-2 border-[#18181B] text-[#18181B] font-medium focus:outline-none focus:ring-2 focus:ring-[#2EE59D]"
                />
              </div>

              <div>
                <label className="block text-sm font-bold text-[#18181B] mb-1">
                  Password
                </label>
                <input
                  type="password"
                  required
                  minLength={6}
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="At least 6 characters"
                  className="w-full px-3.5 py-2.5 rounded-xl bg-white border-2 border-[#18181B] text-[#18181B] font-medium focus:outline-none focus:ring-2 focus:ring-[#2EE59D]"
                />
              </div>

              {error && (
                <div className="p-3 rounded-xl bg-[#FFE4E6] border-2 border-[#18181B] text-rose-900 text-sm font-medium">
                  {error}
                </div>
              )}
              {notice && (
                <div className="p-3 rounded-xl bg-[#DCFCE7] border-2 border-[#18181B] text-emerald-950 text-sm font-medium">
                  {notice}
                </div>
              )}

              <button
                type="submit"
                disabled={loading}
                className="w-full py-3 rounded-2xl bg-[#2EE59D] hover:bg-[#22D68F] text-[#18181B] font-pixel text-sm pixel-btn flex items-center justify-center gap-2 cursor-pointer disabled:opacity-60"
              >
                {loading ? <Loader2 className="w-4 h-4 animate-spin" /> : "START PLAYING"}
                {!loading && <ArrowRight className="w-4 h-4" />}
              </button>
            </form>

            {/* Instant Demo Kids */}
            <div className="pt-4 border-t-2 border-dashed border-[#D6CEB6] space-y-2.5">
              <div className="font-pixel text-[11px] text-slate-600">
                INSTANT PLAY DEMO ACCOUNTS (LIVE SUPABASE AUTH)
              </div>
              {DEMO_KIDS.map((kid) => (
                <button
                  key={kid.email}
                  type="button"
                  disabled={Boolean(quickLoading)}
                  onClick={() => handleDemoSignIn(kid.email, kid.pass)}
                  className="w-full text-left p-3 rounded-2xl bg-[#FAF7EC] hover:bg-[#FFF3C4] pixel-btn flex items-center justify-between gap-3 cursor-pointer disabled:opacity-60"
                >
                  <div className="flex items-center gap-3 min-w-0">
                    <div className="w-11 h-11 rounded-xl lcd-screen border-2 border-[#18181B] flex items-center justify-center shrink-0">
                      <DotBitCreature species={kid.species} size={38} />
                    </div>
                    <div className="min-w-0">
                      <div className="font-bold text-sm text-[#18181B] truncate">
                        Play as {kid.name}
                      </div>
                      <div className="text-xs text-slate-600 truncate">{kid.buddy}</div>
                    </div>
                  </div>
                  {quickLoading === kid.email ? (
                    <Loader2 className="w-4 h-4 animate-spin shrink-0" />
                  ) : (
                    <ArrowRight className="w-4 h-4 shrink-0" />
                  )}
                </button>
              ))}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
