import React, { useState } from "react";
import { ArrowRight, ChevronRight, Hand, Loader2, Lock, Mic } from "lucide-react";
import { supabase } from "../lib/supabase";
import { BuddyAvatar, BuddyStage } from "./DotBitCreature";
import { Wordmark } from "./Wordmark";
import { playHatchChime } from "../lib/sfx";

export const DEMO_KIDS = [
  {
    name: "Mina",
    detail: "Age 5",
    email: "demo@prismstudio.dev",
    pass: "BuilderDay2026!",
    species: "pip" as const,
  },
  {
    name: "Leo",
    detail: "Age 6",
    email: "reviewer@prismstudio.dev",
    pass: "BuilderDay2026!",
    species: "bibo" as const,
  },
];

const BUDDIES = [
  { species: "pip" as const, name: "Pip" },
  { species: "mochi" as const, name: "Mochi" },
  { species: "bibo" as const, name: "Bibo" },
  { species: "lumi" as const, name: "Lumi" },
];

const PROMISES = [
  { icon: Mic, title: "Talks and listens", body: "Voice chat for kids who can't read yet." },
  { icon: Hand, title: "Hands-on counting", body: "Tap dots to count, add and take away." },
  { icon: Lock, title: "Private by default", body: "Each child's chats stay in their own account." },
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
          setNotice("Account created! Check your email to confirm it, or jump in with a demo kid below.");
        } else {
          playHatchChime();
        }
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : "That didn't work. Check the email and password and try again.");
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
      setError(err instanceof Error ? err.message : "The demo couldn't start. Please try again.");
    } finally {
      setQuickLoading(null);
    }
  }

  return (
    <div className="min-h-dvh flex flex-col">
      <header className="px-5 sm:px-8 pt-6">
        <div className="max-w-6xl mx-auto">
          <Wordmark />
        </div>
      </header>

      <main className="flex-1 flex items-center px-5 sm:px-8 py-8 sm:py-10">
        <div className="max-w-6xl mx-auto w-full grid grid-cols-1 lg:grid-cols-[minmax(0,1.2fr)_minmax(0,0.8fr)] gap-10 lg:gap-14 items-center">
          {/* What this is */}
          <div className="min-w-0">
            <h1 className="text-[44px] sm:text-[64px] font-black leading-[1.04] tracking-tight">
              Meet your math buddy.
            </h1>
            <p className="mt-4 max-w-[36ch] text-[19px] sm:text-[21px] leading-relaxed text-ink-2">
              A friendly helper made of dots. Count, add and take away together, out loud or by
              tapping. For ages 4 to 7.
            </p>

            <div className="stage mt-8 rounded-[1.75rem] px-3 pt-4 pb-4 sm:px-5 sm:pt-5">
              <BuddyStage
                cast={BUDDIES.map((b) => ({ species: b.species }))}
                cols={68}
                className="hidden sm:block w-full h-auto"
                label="Pip, Mochi, Bibo and Lumi, the four dot buddies"
              />
              <BuddyStage
                cast={[{ species: "pip" }, { species: "bibo" }]}
                cols={34}
                className="sm:hidden w-full h-auto"
                label="Pip and Bibo, two of the dot buddies"
              />
              <div className="hidden sm:grid grid-cols-4 mt-2 text-center text-[15px] font-extrabold text-white/80" aria-hidden="true">
                {BUDDIES.map((b) => (
                  <span key={b.species}>{b.name}</span>
                ))}
              </div>
              <div className="sm:hidden grid grid-cols-2 mt-2 text-center text-[15px] font-extrabold text-white/80" aria-hidden="true">
                <span>Pip</span>
                <span>Bibo</span>
              </div>
            </div>

            <ul className="mt-7 grid grid-cols-1 sm:grid-cols-3 gap-x-6 gap-y-4">
              {PROMISES.map((item) => {
                const Icon = item.icon;
                return (
                  <li key={item.title} className="flex sm:flex-col items-start gap-3 sm:gap-2">
                    <span className="shrink-0 w-10 h-10 rounded-full bg-white flex items-center justify-center text-ink">
                      <Icon className="w-5 h-5" />
                    </span>
                    <span>
                      <span className="block text-[16px] font-extrabold text-ink">{item.title}</span>
                      <span className="block text-[15px] leading-snug text-ink-2">{item.body}</span>
                    </span>
                  </li>
                );
              })}
            </ul>
          </div>

          {/* Sign in */}
          <div className="card p-6 sm:p-8 space-y-6">
            <div className="seg grid-cols-2" role="group" aria-label="Sign in or create an account">
              <button
                type="button"
                aria-pressed={mode === "signin"}
                onClick={() => {
                  setMode("signin");
                  setError(null);
                }}
                className="seg-item"
              >
                Sign in
              </button>
              <button
                type="button"
                aria-pressed={mode === "signup"}
                onClick={() => {
                  setMode("signup");
                  setError(null);
                }}
                className="seg-item"
              >
                New here
              </button>
            </div>

            <form onSubmit={handleSubmit} className="space-y-4">
              {mode === "signup" && (
                <div>
                  <label htmlFor="child-name" className="label">
                    Child&apos;s first name
                  </label>
                  <input
                    id="child-name"
                    type="text"
                    value={childName}
                    onChange={(e) => setChildName(e.target.value)}
                    placeholder="Mina"
                    autoComplete="off"
                    className="field"
                  />
                </div>
              )}

              <div>
                <label htmlFor="parent-email" className="label">
                  Parent email
                </label>
                <input
                  id="parent-email"
                  type="email"
                  required
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="you@example.com"
                  autoComplete="email"
                  className="field"
                />
              </div>

              <div>
                <label htmlFor="parent-password" className="label">
                  Password
                </label>
                <input
                  id="parent-password"
                  type="password"
                  required
                  minLength={6}
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="At least 6 characters"
                  autoComplete={mode === "signin" ? "current-password" : "new-password"}
                  className="field"
                />
              </div>

              {error && (
                <p role="alert" className="rounded-2xl bg-coral-tint px-4 py-3 text-[15px] font-bold text-ink">
                  {error}
                </p>
              )}
              {notice && (
                <p role="status" className="rounded-2xl bg-mint-tint px-4 py-3 text-[15px] font-bold text-ink">
                  {notice}
                </p>
              )}

              <div className="pb-1">
                <button type="submit" disabled={loading} className="key key-buddy w-full h-14 text-[18px]">
                  {loading ? (
                    <Loader2 className="w-5 h-5 animate-spin" />
                  ) : (
                    <>
                      {mode === "signin" ? "Start playing" : "Create account"}
                      <ArrowRight className="w-5 h-5" />
                    </>
                  )}
                </button>
              </div>
            </form>

            {/* Demo kids */}
            <div className="space-y-3">
              <div className="flex items-center gap-3 text-[14px] font-bold text-ink-2">
                <span className="h-px flex-1 bg-line" />
                or try it with a demo kid
                <span className="h-px flex-1 bg-line" />
              </div>
              {DEMO_KIDS.map((kid) => (
                <div key={kid.email} className="pb-1">
                  <button
                    type="button"
                    disabled={Boolean(quickLoading)}
                    onClick={() => handleDemoSignIn(kid.email, kid.pass)}
                    className="key key-white w-full justify-start gap-3 p-2.5 pr-4 text-left rounded-[1.25rem]"
                  >
                    <BuddyAvatar species={kid.species} size={52} />
                    <span className="min-w-0 flex-1">
                      <span className="block text-[17px] font-extrabold text-ink leading-tight">
                        Play as {kid.name}
                      </span>
                      <span className="block mt-1 text-[14px] font-medium text-ink-2 leading-tight truncate">
                        {kid.detail}
                      </span>
                    </span>
                    {quickLoading === kid.email ? (
                      <Loader2 className="w-5 h-5 animate-spin shrink-0" />
                    ) : (
                      <ChevronRight className="w-5 h-5 shrink-0 text-ink-2" />
                    )}
                  </button>
                </div>
              ))}
            </div>
          </div>
        </div>
      </main>

      <footer className="px-5 pb-6 text-center text-[13px] font-medium text-ink-2">
        Built for Supabase Builder Day
      </footer>
    </div>
  );
}
