// The grown-ups' page: who plays, how the week went, what last night's note said, what each child knows.
import React, { useCallback, useEffect, useState } from "react";
import { ArrowRight, ChevronDown, Plus } from "lucide-react";
import { BuddyAvatar } from "../components/DotBitCreature";
import { HopDots, Wordmark } from "../components/Wordmark";
import type { Progress } from "../session/engine";
import { dayNumber } from "../session/engine";
import type { SavedNote } from "../session/store";
import { lastSynced } from "../account/sync";
import {
  DeletionPending,
  pendingDeletions,
  deleteAccount,
  deleteChild,
  deleteFamilyData,
  loadDevice,
  parkedFamilies,
  listChildren,
  onDeviceChange,
  onSyncState,
  setActiveChild,
  syncState,
  type SyncState,
  loadChildData,
  saveChild,
  sendSignInLink,
  setSignInAsked,
  signInAsked,
  signInWithCode,
  signOut,
  syncNow,
  useAccount,
  type ChildProfile,
} from "./account";
import { ChildForm } from "./ChildForm";
import { accountDeletionWords, parkedNotice, pendingNotice, unsentReason } from "./safety";
import { nightsThisWeek, STANDING_WORDS, STRANDS, summarize } from "./skills";

const base = import.meta.env.BASE_URL.replace(/\/$/, "");
const SELECTED_KEY = "dotbit:parent:selected";

interface ChildData {
  progress: Progress;
  nights: number[];
  notes: SavedNote[];
}

export default function ParentHome() {
  const account = useAccount();
  const [children, setChildren] = useState<ChildProfile[] | null>(null);
  const [selected, setSelected] = useState<string | null>(() => localStorage.getItem(SELECTED_KEY));
  const [data, setData] = useState<ChildData | null>(null);
  const [mode, setMode] = useState<"view" | "add" | "edit">("view");
  const [problem, setProblem] = useState("");

  const refresh = useCallback(async () => {
    try {
      // From the device only: this runs whenever the device changes, including the sync's own save.
      const list = await listChildren({ sync: false });
      setChildren(list);
    } catch {
      setChildren((prev) => prev ?? []);
      setProblem("We couldn't reach your account just now. What's on this device is shown below.");
    }
  }, []);

  // Signing in or out changes whose children these are. Show the device's copy at once (offline
  // first), then sync and read again.
  useEffect(() => {
    if (account.status === "loading") return;
    let live = true;
    void (async () => {
      await refresh();
      if (live && account.status === "signed-in") {
        try {
          await syncNow();
          if (live) setProblem("");
        } catch {
          if (live) setProblem("Couldn't sync just now. We'll try again next time you open this page.");
        }
      }
      if (live) await refresh();
    })();
    return () => {
      live = false;
    };
  }, [account.status, refresh]);

  // A sync that pulls new nights, or another tab, changes the save: show it without a reload.
  const [version, setVersion] = useState(0);
  useEffect(() => onDeviceChange(() => {
    setVersion((v) => v + 1);
    void refresh();
  }), [refresh]);
  const sync = useSyncState();
  // While "Delete my account" waits to reach the account, don't offer to add a child to it.
  const accountGoing = pendingDeletions().account;

  const child = children?.find((c) => c.id === selected) ?? children?.[0] ?? null;

  useEffect(() => setData(null), [child?.id]);
  useEffect(() => {
    if (!child) {
      setData(null);
      return;
    }
    localStorage.setItem(SELECTED_KEY, child.id);
    document.documentElement.dataset.buddy = child.buddy;
    let live = true;
    loadChildData(child.id, { sync: false })
      .then((d) => live && setData(d))
      .catch(() => live && setData({ progress: {}, nights: [], notes: [] }));
    return () => {
      live = false;
    };
  }, [child?.id, child?.buddy, version]);

  if (account.status === "loading" || children === null) {
    return (
      <div className="min-h-dvh flex flex-col items-center justify-center gap-4" role="status">
        <HopDots className="text-ink [&>i]:w-3 [&>i]:h-3" />
        <p className="text-[17px] font-bold text-ink-2">Opening your page…</p>
      </div>
    );
  }

  return (
    <div className="min-h-dvh">
      <header className="max-w-[1120px] mx-auto px-5 sm:px-8 pt-6 pb-2 flex items-center gap-4">
        <a href={`${base}/`} aria-label="FiveStudy Kids home" className="inline-flex items-center min-h-12 min-w-12 shrink-0"><Wordmark /></a>
        <span className={`text-[15px] font-extrabold text-ink-2 border-l-2 border-key-edge pl-4 whitespace-nowrap ${
          account.status === "signed-in" && sync !== "idle" ? "hidden sm:inline" : ""
        }`}>For grown-ups</span>
        <span className="hidden sm:block ml-auto min-w-0 text-[14px] font-bold text-ink-2 truncate">
          {account.status === "signed-in" ? account.email : "On this device"}
        </span>
        {account.status === "signed-in" && sync !== "idle" && (
          <span role="status" className="ml-auto sm:ml-0 shrink-0 rounded-full bg-white px-3 py-1 text-[13px] font-extrabold text-ink-2">
            {sync === "syncing" ? "Syncing…" : sync === "offline" ? "Offline, saved here" : "Not synced yet"}
          </span>
        )}
      </header>

      <main className="max-w-[1120px] mx-auto px-5 sm:px-8 pb-14 flex flex-col gap-6">
        {/* A queued deletion has its own notice, which already says it's waiting for the connection. */}
        {problem && !pendingNotice(pendingDeletions()) && (
          <p role="status" className="card px-5 py-4 text-[16px] font-bold text-ink-2">{problem}</p>
        )}
        <Pending version={version} />
        <Parked version={version} />

        {(children.length === 0 && !accountGoing) || mode === "add" ? (
          <section className="card p-6 sm:p-8 max-w-[560px] w-full mx-auto mt-4">
            <h1 className="text-[28px] sm:text-[32px] font-black leading-tight tracking-tight">
              {children.length === 0 ? "Add your child" : "Add another child"}
            </h1>
            <p className="mt-2 mb-6 text-[17px] text-ink-2">
              Each child gets their own buddy, their own progress and their own nightly notes.
            </p>
            <ChildForm
              onCancel={children.length ? () => setMode("view") : undefined}
              onSave={async (c) => {
                const saved = await saveChild(c);
                setSelected(saved.id);
                setMode("view");
                await refresh();
              }}
            />
            {account.status === "signed-out" && children.length === 0 && (
              <div className="mt-8 pt-6 border-t-2 border-mist">
                <SignIn />
              </div>
            )}
          </section>
        ) : null}
        {children.length === 0 && mode !== "add" && account.status === "signed-in" ? (
          <div className="max-w-[560px] w-full mx-auto">
            <AccountCard email={account.email} signedIn childNames={[]} sync={sync} onDeleted={refresh} />
          </div>
        ) : null}
        {children.length === 0 || mode === "add" ? null : (
          <>
            <ChildPicker children={children} current={child?.id ?? null} onPick={setSelected} onAdd={() => setMode("add")} />
            {child && (
              <ChildPage
                key={child.id}
                child={child}
                data={data}
                editing={mode === "edit"}
                onEdit={(on) => setMode(on ? "edit" : "view")}
                onSaved={async () => {
                  setMode("view");
                  await refresh();
                }}
                onDeleted={async () => {
                  localStorage.removeItem(SELECTED_KEY);
                  setSelected(null);
                  await refresh();
                }}
                signedIn={account.status === "signed-in"}
                email={account.email}
                childNames={children.map((c) => c.name)}
                sync={sync}
                onFamilyGone={async () => {
                  localStorage.removeItem(SELECTED_KEY);
                  setSelected(null);
                  await refresh();
                }}
              />
            )}
          </>
        )}
      </main>
    </div>
  );
}

// ---------------------------------------------------------------------------

function ChildPicker({ children, current, onPick, onAdd }: {
  children: ChildProfile[];
  current: string | null;
  onPick: (id: string) => void;
  onAdd: () => void;
}) {
  return (
    <nav aria-label="Children" className="flex flex-wrap items-center gap-2.5 pt-3">
      {children.map((c) => (
        <button key={c.id} type="button" aria-pressed={c.id === current} onClick={() => onPick(c.id)}
          className={`flex items-center gap-2.5 min-h-12 pl-1.5 pr-4 py-1.5 rounded-[1.1rem] text-[17px] font-extrabold cursor-pointer transition-colors ${
            c.id === current ? "bg-ink text-white" : "bg-white text-ink hover:bg-mist"
          }`}>
          <BuddyAvatar species={c.buddy} size={40} />
          {c.name}
        </button>
      ))}
      <button type="button" onClick={onAdd}
        className="flex items-center gap-2 min-h-12 px-4 rounded-[1.1rem] text-[16px] font-extrabold text-ink-2 cursor-pointer hover:text-ink hover:bg-white/70">
        <Plus className="w-5 h-5" strokeWidth={3} />
        Add a child
      </button>
    </nav>
  );
}

function ChildPage({ child, data, editing, onEdit, onSaved, onDeleted, signedIn, email, childNames, sync, onFamilyGone }: {
  child: ChildProfile;
  data: ChildData | null;
  editing: boolean;
  onEdit: (on: boolean) => void;
  onSaved: () => Promise<void>;
  onDeleted: () => Promise<void>;
  signedIn: boolean;
  email?: string;
  childNames: string[];
  sync: SyncState;
  onFamilyGone: () => Promise<void>;
}) {
  const today = dayNumber();
  const notes = data ? [...data.notes].sort((a, b) => b.at.localeCompare(a.at)) : [];
  const [latest, ...earlier] = notes;
  const week = data ? nightsThisWeek(data.nights, today) : 0;
  const playedTonight = data?.nights.includes(today) ?? false;

  return (
    <div className="grid gap-6 lg:grid-cols-[minmax(0,11fr)_minmax(0,9fr)] items-start">
      <div className="flex flex-col gap-6 min-w-0">
        <section className="card p-6 sm:p-7 flex flex-col gap-5" aria-labelledby="child-name">
          <div className="flex items-center gap-4">
            <BuddyAvatar species={child.buddy} size={76} />
            <div className="min-w-0">
              <h1 id="child-name" className="text-[30px] sm:text-[34px] font-black leading-[1.3] pb-1 tracking-tight truncate">{child.name}</h1>
              <p className="mt-1 text-[16px] font-bold text-ink-2">
                {week === 0 ? "No sessions yet this week" : `${week} of the last 7 nights`}
              </p>
            </div>
          </div>
          <WeekDots nights={data?.nights ?? []} today={today} />
          <a href={`${base}/play?child=${encodeURIComponent(child.id)}`} onClick={() => setActiveChild(child.id)}
            className="key key-buddy h-15 min-h-14 px-6 text-[19px] self-start no-underline">
            {playedTonight ? "Play again tonight" : "Start tonight's session"}
            <ArrowRight className="w-5 h-5" strokeWidth={3} />
          </a>
        </section>

        <div className="lg:hidden"><LatestNote name={child.name} note={latest} /></div>
        <Knows name={child.name} progress={data?.progress ?? null} today={today} />
      </div>

      <div className="flex flex-col gap-6 min-w-0">
        <div className="hidden lg:block"><LatestNote name={child.name} note={latest} /></div>

        {earlier.length > 0 && (
          <section className="card p-3 sm:p-4" aria-labelledby="earlier-notes">
            <h2 id="earlier-notes" className="px-3 pt-2 pb-1 text-[15px] font-extrabold text-ink-2">Earlier notes</h2>
            <ul>
              {earlier.slice(0, 30).map((n) => (
                <li key={n.at}>
                  <details className="group rounded-[1.1rem] open:bg-mist">
                    <summary className="list-none flex items-center gap-3 min-h-12 px-3 py-2.5 cursor-pointer rounded-[1.1rem] hover:bg-mist">
                      <span className="text-[14px] font-extrabold text-ink-2 w-24 shrink-0">{shortDate(n.at)}</span>
                      <span className="flex-1 min-w-0 text-[16px] font-bold leading-snug">{n.headline}</span>
                      <ChevronDown className="w-5 h-5 shrink-0 text-ink-3 transition-transform group-open:rotate-180" />
                    </summary>
                    <div className="px-3 pb-4">
                      <NoteBody note={n} compact />
                    </div>
                  </details>
                </li>
              ))}
            </ul>
          </section>
        )}

        <ChildSettings child={child} editing={editing} onEdit={onEdit} onSaved={onSaved} onDeleted={onDeleted} signedIn={signedIn} />
        <AccountCard email={email} signedIn={signedIn} childNames={childNames} sync={sync} onDeleted={onFamilyGone} />
      </div>
    </div>
  );
}

function LatestNote({ name, note }: { name: string; note: SavedNote | undefined }) {
  return (
    <section className="card p-6 sm:p-7">
      <h2 className="text-[15px] font-extrabold text-ink-2">
        {note ? `Note from ${whenWords(note.at)}` : "Nightly notes"}
      </h2>
      {note ? (
        <NoteBody note={note} />
      ) : (
        <p className="mt-2 text-[18px] font-bold leading-snug">
          After {name}&apos;s first session, a short note shows up here: what went well, what to practise, and anything worth a word at home.
        </p>
      )}
    </section>
  );
}

function NoteBody({ note, compact = false }: { note: SavedNote; compact?: boolean }) {
  return (
    <div className={compact ? "flex flex-col gap-3" : "mt-2 flex flex-col gap-4"}>
      {!compact && <p className="text-[22px] sm:text-[24px] font-black leading-tight tracking-tight">{note.headline}</p>}
      {note.points.map((p) => (
        <div key={p.label}>
          <h3 className="text-[14px] font-extrabold text-ink-2">{p.label}</h3>
          <p className={`mt-0.5 font-bold leading-snug ${compact ? "text-[16px]" : "text-[17px] sm:text-[18px]"}`}>{p.text}</p>
        </div>
      ))}
    </div>
  );
}

function Knows({ name, progress, today }: { name: string; progress: Progress | null; today: number }) {
  if (!progress) {
    return (
      <section className="card p-6 sm:p-7 flex justify-center" role="status">
        <HopDots className="text-ink-3 [&>i]:w-2.5 [&>i]:h-2.5" />
      </section>
    );
  }
  const summary = summarize(progress, today);
  const tone = Object.fromEntries(STRANDS.map((s) => [s.id, s]));
  return (
    <section className="card p-6 sm:p-7 flex flex-col gap-6" aria-labelledby="knows">
      <div>
        <h2 id="knows" className="text-[22px] font-black tracking-tight">What {name} knows</h2>
        <p className="mt-1 text-[15px] text-ink-2">
          &ldquo;Got it&rdquo; means right on their own a few times. &ldquo;Remembered&rdquo; means still right days later.
        </p>
      </div>
      {summary.map((s) => (
        <div key={s.strand}>
          <h3 className="flex items-center gap-2.5 text-[17px] font-extrabold">
            <i className={`block w-3.5 h-3.5 rounded-full ${tone[s.strand].tone}`} aria-hidden="true" />
            {tone[s.strand].label}
            <span className="ml-auto text-[14px] font-bold text-ink-2">{s.known} of {s.skills.length}</span>
          </h3>
          <SkillRows skills={s.skills.filter((k) => k.standing !== "not-started")} />
          {s.skills.some((k) => k.standing === "not-started") && (
            <details className="group mt-1">
              <summary className="list-none flex items-center gap-2 min-h-12 cursor-pointer text-[15px] font-bold text-ink-2 hover:text-ink">
                {s.skills.every((k) => k.standing === "not-started") ? "Not started yet" : "Still to come"}:{" "}
                {s.skills.filter((k) => k.standing === "not-started").length} skills
                <ChevronDown className="w-5 h-5 shrink-0 text-ink-3 transition-transform group-open:rotate-180" />
              </summary>
              <SkillRows skills={s.skills.filter((k) => k.standing === "not-started")} />
            </details>
          )}
        </div>
      ))}
    </section>
  );
}

function SkillRows({ skills }: { skills: ReturnType<typeof summarize>[number]["skills"] }) {
  if (!skills.length) return null;
  return (
    <ul className="mt-2 flex flex-col">
      {skills.map((k) => (
        <li key={k.id} className="flex items-start gap-3 py-2.5 border-t-2 border-mist first:border-t-0">
          <div className="flex-1 min-w-0">
            <p className="text-[16px] font-bold leading-snug">{k.words}</p>
            {k.about && <p className="text-[14px] text-ink-2 leading-snug mt-0.5">{k.about}</p>}
            {k.detail && <p className="text-[14px] font-bold text-ink-2 leading-snug mt-1">{k.detail}</p>}
          </div>
          <span className={`shrink-0 rounded-full px-3 py-1 text-[13px] font-extrabold whitespace-nowrap ${STANDING_WORDS[k.standing].chip}`}>
            {STANDING_WORDS[k.standing].label}
          </span>
        </li>
      ))}
    </ul>
  );
}

function ChildSettings({ child, editing, onEdit, onSaved, onDeleted, signedIn }: {
  child: ChildProfile;
  editing: boolean;
  onEdit: (on: boolean) => void;
  onSaved: () => Promise<void>;
  onDeleted: () => Promise<void>;
  signedIn: boolean;
}) {
  const [confirming, setConfirming] = useState(false);
  const [busy, setBusy] = useState(false);
  return (
    <section className="card p-6 sm:p-7 flex flex-col gap-5" aria-labelledby="child-settings">
      <h2 id="child-settings" className="text-[15px] font-extrabold text-ink-2">{child.name}&apos;s settings</h2>

      {editing ? (
        <ChildForm start={child} onCancel={() => onEdit(false)}
          onSave={async (c) => {
            await saveChild(c);
            await onSaved();
          }} />
      ) : (
        <button type="button" onClick={() => onEdit(true)} className="key key-white min-h-12 px-5 text-[16px] self-start">
          Change {child.name}&apos;s name or buddy
        </button>
      )}

      <div className="pt-5 border-t-2 border-mist">
        {confirming ? (
          <div className="flex flex-col gap-3" role="alertdialog" aria-labelledby="delete-ask">
            <p id="delete-ask" className="text-[17px] font-bold leading-snug">
              Delete {child.name}&apos;s progress and every nightly note{signedIn ? ", here and in your account" : ""}? This can&apos;t be undone.
            </p>
            <div className="flex flex-wrap gap-3">
              <button type="button" disabled={busy} className="key key-coral min-h-12 px-5 text-[16px]"
                onClick={async () => {
                  setBusy(true);
                  try {
                    await deleteChild(child.id);
                  } catch {
                    // Gone from this device already; the account hears at the next sync.
                  } finally {
                    setBusy(false);
                    setConfirming(false);
                  }
                  await onDeleted();
                }}>
                Delete
              </button>
              <button type="button" onClick={() => setConfirming(false)} className="key key-white min-h-12 px-5 text-[16px]">
                Keep it
              </button>
            </div>
          </div>
        ) : (
          <button type="button" onClick={() => setConfirming(true)}
            className="text-[15px] font-bold text-coral-edge underline underline-offset-4 cursor-pointer min-h-12">
            Delete {child.name}&apos;s data
          </button>
        )}
      </div>
    </section>
  );
}

/** Signing in and out, and the deletions that reach past one child. */
function AccountCard({ email, signedIn, childNames, sync, onDeleted }: {
  email?: string;
  signedIn: boolean;
  childNames: string[];
  sync: SyncState;
  onDeleted: () => Promise<void>;
}) {
  return (
    <section className="card p-6 sm:p-7 flex flex-col gap-5" aria-labelledby="account">
      <h2 id="account" className="text-[15px] font-extrabold text-ink-2">Your account</h2>
      {signedIn ? (
        <>
          <p className="text-[16px] font-bold leading-snug -mt-2 break-words">Signed in as {email}</p>
          <div className="flex flex-col gap-4">
            {pendingDeletions().account ? (
              // Signing out now would strand the queued account deletion until this parent signs in again.
              <p className="text-[15px] font-bold text-ink-2 leading-snug">
                You'll be signed out once your account is deleted.
              </p>
            ) : (
              <button type="button" onClick={() => void signOut()} className="key key-white min-h-12 px-5 text-[16px] self-start">
                Sign out
              </button>
            )}
            <ForgetDevice sync={sync} />
          </div>
          {!pendingDeletions().account && (
            <div className="pt-5 border-t-2 border-mist flex flex-col gap-1">
              <DeleteFamily onDeleted={onDeleted} />
              <DeleteAccount email={email} childNames={childNames} onDeleted={onDeleted} />
            </div>
          )}
        </>
      ) : (
        <SignIn />
      )}
      <p className="pt-5 border-t-2 border-mist text-[14px] text-ink-2 leading-relaxed">
        FiveStudy Kids has no ads and never uses the microphone or camera. We don&apos;t sell or share your child&apos;s data.{" "}
        {signedIn
          ? "Progress is kept in your account so it follows your child to other devices."
          : "Without an account, everything stays on this device."}{" "}
        <a href={`${base}/privacy`}
          className="inline-flex items-center justify-center min-h-12 min-w-12 px-1 -mx-1 -my-3 align-middle font-bold text-ink underline underline-offset-4">
          Privacy
        </a>
      </p>
    </section>
  );
}

/** Sign out and take the family off this device, once it is all in the account. */
function ForgetDevice({ sync }: { sync: SyncState }) {
  const [state, setState] = useState<"idle" | "busy" | "refused">("idle");
  const device = loadDevice();
  const reason = unsentReason({
    sync,
    lastSynced: lastSynced(),
    deletedIds: device.deletedIds,
    wipePending: device.wipePending,
    accountDeletePending: device.accountDeletePending,
    children: device.children,
  });
  return (
    <div className="flex flex-col gap-2">
      <button type="button" disabled={reason !== null || state === "busy"} aria-describedby="forget-why"
        className="key key-white min-h-12 px-5 text-[16px] self-start text-left leading-tight py-3"
        onClick={async () => {
          setState("busy");
          try {
            await signOut({ forgetDevice: true });
            setState("idle");
          } catch {
            setState("refused");
          }
        }}>
        {state === "busy" ? "Signing out…" : "Sign out and remove from this device"}
      </button>
      <p id="forget-why" className="text-[14px] text-ink-2 leading-snug">
        {state === "refused"
          ? "Some of it hadn't reached your account yet, so nothing was removed. Try again in a moment."
          : reason ?? "Your family stays in your account. Sign in again on any device to bring it back."}
      </p>
    </div>
  );
}

function DeleteFamily({ onDeleted }: { onDeleted: () => Promise<void> }) {
  const [step, setStep] = useState<"idle" | "ask" | "busy" | "error">("idle");
  if (step === "idle") {
    return (
      <button type="button" onClick={() => setStep("ask")}
        className="text-[15px] font-bold text-coral-edge underline underline-offset-4 cursor-pointer min-h-12 self-start text-left">
        Delete every child&apos;s data, keep the account
      </button>
    );
  }
  return (
    <div className="flex flex-col gap-3 py-2" role="alertdialog" aria-labelledby="family-ask">
      <p id="family-ask" className="text-[17px] font-bold leading-snug">
        Delete every child, all progress and every note, from your account and from this device? Your sign-in stays. This can&apos;t be undone.
      </p>
      {step === "error" && (
        <p role="alert" className="text-[15px] font-bold text-coral-edge">
          That didn&apos;t work. Check your connection and try again.
        </p>
      )}
      <div className="flex flex-wrap gap-3">
        <button type="button" disabled={step === "busy"} className="key key-coral min-h-12 px-5 text-[16px]"
          onClick={async () => {
            setStep("busy");
            try {
              await deleteFamilyData();
              await onDeleted();
              setStep("idle");
            } catch (err) {
              await onDeleted();
              // Queued: the notice at the top of the page says when it will finish.
              setStep(err instanceof DeletionPending ? "idle" : "error");
            }
          }}>
          Delete every child&apos;s data
        </button>
        <button type="button" onClick={() => setStep("idle")} className="key key-white min-h-12 px-5 text-[16px]">
          Keep it
        </button>
      </div>
    </div>
  );
}

function DeleteAccount({ email, childNames, onDeleted }: { email?: string; childNames: string[]; onDeleted: () => Promise<void> }) {
  const [step, setStep] = useState<"idle" | "ask" | "busy" | "error">("idle");
  if (step === "idle") {
    return (
      <button type="button" onClick={() => setStep("ask")}
        className="text-[15px] font-bold text-coral-edge underline underline-offset-4 cursor-pointer min-h-12 self-start">
        Delete my account
      </button>
    );
  }
  return (
    <div className="flex flex-col gap-3 py-2" role="alertdialog" aria-labelledby="account-ask">
      <p id="account-ask" className="text-[17px] font-bold leading-snug">{accountDeletionWords(email, childNames)}</p>
      {step === "error" && (
        <p role="alert" className="text-[15px] font-bold text-coral-edge">
          That didn&apos;t work. Check your connection and try again.
        </p>
      )}
      <div className="flex flex-wrap gap-3">
        <button type="button" disabled={step === "busy"} className="key key-coral min-h-12 px-5 text-[16px]"
          onClick={async () => {
            setStep("busy");
            try {
              await deleteAccount();
              await onDeleted();
              setStep("idle");
            } catch (err) {
              await onDeleted();
              setStep(err instanceof DeletionPending ? "idle" : "error");
            }
          }}>
          {step === "busy" ? "Deleting…" : "Delete my account"}
        </button>
        <button type="button" onClick={() => setStep("idle")} className="key key-white min-h-12 px-5 text-[16px]">
          Keep it
        </button>
      </div>
    </div>
  );
}

/** A deletion that hasn't reached the account yet: why the page is empty, or why they're still signed in. */
function Pending({ version }: { version: number }) {
  void version; // re-read whenever the device save changes
  const notice = pendingNotice(pendingDeletions());
  if (!notice) return null;
  return (
    <p role="status" className="card px-5 py-4 text-[16px] font-bold leading-snug flex gap-3 items-start">
      <i className="block w-3 h-3 mt-1.5 rounded-full bg-sun shrink-0" aria-hidden="true" />
      <span>{notice}</span>
    </p>
  );
}

/** Other parents' children this device is holding for them. */
function Parked({ version }: { version: number }) {
  void version; // re-read whenever the device save changes
  const notice = parkedNotice(parkedFamilies());
  if (!notice) return null;
  return (
    <p role="status" className="card px-5 py-4 text-[16px] font-bold text-ink-2 leading-snug">{notice}</p>
  );
}

function useSyncState(): SyncState {
  const [s, setS] = useState<SyncState>(syncState);
  useEffect(() => onSyncState(setS), []);
  return s;
}

/** Opened from the home screen. An emailed link opens in the browser instead, so only the code signs in here. */
const onHomeScreen = () =>
  window.matchMedia?.("(display-mode: standalone)").matches || (navigator as { standalone?: boolean }).standalone === true;

/** After the email is sent: type the code from it, or open its link on this device. */
function TypeCode({ email, onStartOver }: { email: string; onStartOver: () => void }) {
  const [code, setCode] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const digits = code.replace(/\D/g, "");
  return (
    <form className="flex flex-col gap-3"
      onSubmit={async (e) => {
        e.preventDefault();
        if (digits.length !== 6 || busy) return;
        setBusy(true);
        setError("");
        try {
          // The page changes by itself once signed in.
          await signInWithCode(email, digits);
        } catch (err) {
          setError(err instanceof Error && err.message ? err.message : "That didn't work. Try again in a moment.");
          setBusy(false);
        }
      }}>
      <p role="status" className="text-[16px] font-bold leading-snug break-words">
        Check your email at {email}. {onHomeScreen() ? "Type the code here." : "Type the code here, or open the link on this device."}
      </p>
      <label>
        <span className="label">Six-digit code</span>
        <input className="field" inputMode="numeric" autoComplete="one-time-code" maxLength={7}
          value={code} onChange={(e) => setCode(e.target.value)} />
      </label>
      {error && <p role="alert" className="text-[15px] font-bold text-coral-edge">{error}</p>}
      <div className="flex flex-wrap gap-3">
        <button type="submit" disabled={digits.length !== 6 || busy} className="key key-brand min-h-12 px-5 text-[16px]">
          {busy ? "Signing in…" : "Sign in"}
        </button>
        <button type="button" onClick={onStartOver} className="key key-white min-h-12 px-5 text-[16px]">
          Send a new email
        </button>
      </div>
    </form>
  );
}

function SignIn() {
  const linkError = useAccount().error;
  // Asked for a few minutes ago, before the app was closed: go on to the code. (Not after a link that failed.)
  const [email, setEmail] = useState(() => signInAsked() ?? "");
  const [state, setState] = useState<"idle" | "sending" | "sent" | "error">(() => (signInAsked() && !linkError ? "sent" : "idle"));
  const [error, setError] = useState("");
  if (state === "sent") {
    return (
      <TypeCode email={email.trim()}
        onStartOver={() => {
          setSignInAsked(null);
          setState("idle");
        }} />
    );
  }
  return (
    <form className="flex flex-col gap-3"
      onSubmit={async (e) => {
        e.preventDefault();
        if (!email.includes("@")) return;
        setState("sending");
        try {
          await sendSignInLink(email.trim());
          setState("sent");
        } catch (err) {
          setError(err instanceof Error && err.message ? err.message : "That didn't send. Try again in a moment.");
          setState("error");
        }
      }}>
      <label>
        <span className="label">Keep progress on every device</span>
        <input className="field" type="email" inputMode="email" autoComplete="email" placeholder="you@example.com"
          value={email} onChange={(e) => setEmail(e.target.value)} />
      </label>
      {state === "error" && <p role="alert" className="text-[15px] font-bold text-coral-edge">{error}</p>}
      {state !== "error" && linkError && <p role="alert" className="text-[15px] font-bold text-coral-edge">{linkError} Ask for a new one here.</p>}
      <button type="submit" disabled={!email.includes("@") || state === "sending"} className="key key-brand min-h-12 px-5 text-[16px] self-start">
        {state === "sending" ? "Sending…" : "Email me a sign-in link"}
      </button>
    </form>
  );
}

function WeekDots({ nights, today }: { nights: number[]; today: number }) {
  return (
    <div className="flex items-end gap-3" role="img"
      aria-label={`Played on ${nightsThisWeek(nights, today)} of the last 7 days`}>
      {Array.from({ length: 7 }, (_, i) => today - 6 + i).map((d) => (
        <span key={d} className="flex flex-col items-center gap-1.5">
          <i className={`block w-7 h-7 rounded-full ${
            nights.includes(d) ? "bg-buddy" : "bg-white shadow-[inset_0_0_0_2.5px_var(--color-key-edge)]"
          } ${d === today ? "outline-2 outline-offset-2 outline-ink-3" : ""}`} />
          <span className="text-[13px] font-bold text-ink-2" aria-hidden="true">
            {new Date(d * 86400000).toLocaleDateString("en-US", { weekday: "narrow", timeZone: "UTC" })}
          </span>
        </span>
      ))}
    </div>
  );
}

function whenWords(iso: string): string {
  const day = dayNumber(new Date(iso));
  const today = dayNumber();
  if (day === today) return "tonight";
  if (day === today - 1) return "last night";
  return new Date(iso).toLocaleDateString(undefined, { weekday: "long", month: "short", day: "numeric" });
}

function shortDate(iso: string): string {
  return new Date(iso).toLocaleDateString(undefined, { weekday: "short", month: "short", day: "numeric" });
}
