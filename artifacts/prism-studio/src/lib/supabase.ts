import { createClient } from "@supabase/supabase-js";

const supabaseUrl = (import.meta.env.VITE_SUPABASE_URL || "").trim();
const supabaseAnonKey = (import.meta.env.VITE_SUPABASE_ANON_KEY || "").trim();

export const isSupabaseConfigured = Boolean(supabaseUrl && supabaseAnonKey);

export const supabase = createClient(
  supabaseUrl || "https://placeholder.supabase.co",
  supabaseAnonKey || "placeholder-key",
  {
    auth: {
      persistSession: true,
      autoRefreshToken: true,
      detectSessionInUrl: true,
    },
  }
);

export type SpeciesKey = "pip" | "mochi" | "bibo" | "lumi";
export type TokenKey = "apple" | "star" | "dino" | "rocket";
export type MathTopic = "counting" | "addition" | "subtraction" | "compare";
export type BuddyMood = "idle" | "listening" | "speaking" | "thinking" | "celebrating";

export interface TutorCompanion {
  id: string;
  owner_id: string;
  name: string;
  species: SpeciesKey;
  theme_token: TokenKey;
  student_name: string;
  stars_earned: number;
  streak_count: number;
}

export interface TutorSession {
  id: string;
  owner_id: string;
  topic: MathTopic;
  title: string;
  stars_in_session: number;
  problems_solved: number;
  board_state: Record<string, unknown>;
  created_at: string;
}

export interface TutorMessage {
  id: string;
  session_id: string;
  owner_id: string;
  role: "student" | "tutor";
  content: string;
  mood: BuddyMood;
  follow_ups: string[];
  created_at: string;
}

export interface TutorMemory {
  id: string;
  owner_id: string;
  category: string;
  content: string;
  created_at: string;
}

export interface BoardSnapshot {
  id: string;
  session_id: string | null;
  owner_id: string;
  title: string;
  storage_path: string;
  topic: string;
  created_at: string;
  signedUrl?: string;
}

/** A row of the public-read question bank, public.math_questions. */
export interface MathQuestionRow {
  id: string;
  topic: MathTopic;
  operator: string;
  left_count: number;
  right_count: number;
  /** A number as text, or "left" / "right" / "same" for compare questions. */
  answer: string;
  prompt_text: string;
  difficulty: number;
  token: TokenKey;
}

/**
 * Active questions for a topic at one difficulty.
 * Throws on a failed request so callers can fall back to a generated puzzle.
 */
export async function fetchMathQuestions(
  topic: MathTopic,
  difficulty: number,
  signal?: AbortSignal
): Promise<MathQuestionRow[]> {
  const query = supabase
    .from("math_questions")
    .select("id, topic, operator, left_count, right_count, answer, prompt_text, difficulty, token")
    .eq("topic", topic)
    .eq("difficulty", difficulty)
    .eq("is_active", true);
  const { data, error } = await (signal ? query.abortSignal(signal) : query);
  if (error) throw new Error(error.message);
  return (data || []) as MathQuestionRow[];
}

/** One answer a child gave. owner_id is filled in by the database from auth.uid(). */
export interface TutorAttemptInsert {
  session_id: string;
  question_id: string | null;
  topic: MathTopic;
  operator: string;
  left_count: number;
  right_count: number;
  prompt_text: string;
  correct_answer: string;
  given_answer: string;
  is_correct: boolean;
  ms_to_answer: number;
}

export async function recordTutorAttempt(attempt: TutorAttemptInsert): Promise<void> {
  const { error } = await supabase.from("tutor_attempts").insert(attempt);
  if (error) console.warn("Could not record attempt:", error.message);
}

export async function getSignedSnapshotUrl(storagePath: string): Promise<string | undefined> {
  const { data, error } = await supabase.storage
    .from("studio-assets")
    .createSignedUrl(storagePath, 3600);
  if (error || !data?.signedUrl) return undefined;
  return data.signedUrl;
}

export async function saveBoardSnapshot(params: {
  userId: string;
  sessionId: string;
  topic: MathTopic;
  title: string;
  svgMarkup: string;
}): Promise<BoardSnapshot> {
  const storagePath = `${params.userId}/dotbit-boards/${Date.now()}_${params.topic}.svg`;
  const blob = new Blob([params.svgMarkup], { type: "image/svg+xml" });

  const { error: uploadErr } = await supabase.storage
    .from("studio-assets")
    .upload(storagePath, blob, { contentType: "image/svg+xml", upsert: false });

  if (uploadErr) {
    throw new Error(`Storage upload failed: ${uploadErr.message}`);
  }

  const { data, error } = await supabase
    .from("board_snapshots")
    .insert({
      session_id: params.sessionId,
      owner_id: params.userId,
      title: params.title,
      storage_path: storagePath,
      topic: params.topic,
    })
    .select("*")
    .single();

  if (error || !data) {
    throw new Error(`Failed to save snapshot record: ${error?.message || "Unknown"}`);
  }

  const signedUrl = await getSignedSnapshotUrl(storagePath);
  return { ...(data as BoardSnapshot), signedUrl };
}

export async function invokeDotBitEngine<T = Record<string, unknown>>(payload: Record<string, unknown>): Promise<T> {
  const { data: sessionData } = await supabase.auth.getSession();
  const token = sessionData.session?.access_token;
  if (!token) {
    throw new Error("Please sign in first.");
  }

  const { data, error } = await supabase.functions.invoke("dotbit-tutor-engine", {
    body: payload,
    headers: { Authorization: `Bearer ${token}` },
  });

  if (error) {
    throw new Error(error.message || "Edge Function request failed");
  }
  if (!data?.ok) {
    throw new Error(data?.error || "Tutor Edge Function returned an error");
  }
  return data as T;
}
