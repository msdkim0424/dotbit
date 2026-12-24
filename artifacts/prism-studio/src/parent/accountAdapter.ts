// A stand-in for src/account/api.ts with the same signatures, built on the one-child local save.
// The dashboard imports through ./account, so swapping to the real module is a one-line change there.
import { useEffect, useState } from "react";
import type { SpeciesKey } from "../lib/supabase";
import { isSupabaseConfigured, supabase } from "../lib/supabase";
import type { Progress } from "../session/engine";
import { load, save, type SavedNote } from "../session/store";

export interface ChildProfile {
  id: string;
  name: string;
  buddy: SpeciesKey;
  birthYear?: number;
}

const LOCAL_ID = "local";

export function useAccount(): { status: "loading" | "signed-out" | "signed-in"; email?: string } {
  const [state, setState] = useState<{ status: "loading" | "signed-out" | "signed-in"; email?: string }>(
    isSupabaseConfigured ? { status: "loading" } : { status: "signed-out" },
  );
  useEffect(() => {
    if (!isSupabaseConfigured) return;
    let live = true;
    void supabase.auth.getSession().then(({ data }) => {
      if (!live) return;
      const email = data.session?.user.email;
      setState(data.session ? { status: "signed-in", email } : { status: "signed-out" });
    });
    const { data } = supabase.auth.onAuthStateChange((_event, session) => {
      setState(session ? { status: "signed-in", email: session.user.email } : { status: "signed-out" });
    });
    return () => {
      live = false;
      data.subscription.unsubscribe();
    };
  }, []);
  return state;
}

export async function sendSignInLink(email: string): Promise<void> {
  if (!isSupabaseConfigured) throw new Error("Sign-in isn't set up on this copy of Dotbit.");
  const base = import.meta.env.BASE_URL.replace(/\/$/, "");
  const { error } = await supabase.auth.signInWithOtp({
    email,
    options: { emailRedirectTo: `${window.location.origin}${base}/parent` },
  });
  if (error) throw error;
}

export async function signOut(): Promise<void> {
  if (isSupabaseConfigured) await supabase.auth.signOut();
}

export async function listChildren(): Promise<ChildProfile[]> {
  const { child } = load();
  return child ? [{ id: LOCAL_ID, name: child.name, buddy: child.buddy }] : [];
}

export async function saveChild(c: Omit<ChildProfile, "id"> & { id?: string }): Promise<ChildProfile> {
  const file = load();
  save({ ...file, child: { name: c.name, buddy: c.buddy } });
  return { id: LOCAL_ID, name: c.name, buddy: c.buddy, birthYear: c.birthYear };
}

export async function deleteChild(_id: string): Promise<void> {
  save({ child: null, progress: {}, nights: [], notes: [] });
}

export async function loadChildData(_id: string): Promise<{ progress: Progress; nights: number[]; notes: SavedNote[] }> {
  const { progress, nights, notes } = load();
  return { progress, nights, notes: notes ?? [] };
}

export async function syncNow(): Promise<void> {
  // Nothing to sync: this stand-in keeps everything on the device.
}
