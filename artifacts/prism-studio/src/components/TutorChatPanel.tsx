import React, { useCallback, useEffect, useRef, useState } from "react";
import { ArrowUp, Loader2, Mic, Square, Volume2 } from "lucide-react";
import {
  invokeDotBitEngine,
  type BuddyMood,
  type TutorCompanion,
  type TutorMessage,
} from "../lib/supabase";
import { BuddyStage } from "./DotBitCreature";
import { HopDots } from "./Wordmark";
import type { MathPuzzle } from "./MathBoard";

interface BrowserRecognition {
  continuous: boolean;
  lang: string;
  onresult: (event: {
    resultIndex: number;
    results: ArrayLike<ArrayLike<{ transcript: string }> & { isFinal: boolean }>;
  }) => void;
  onerror: (event: { error: string }) => void;
  onend: () => void;
  start: () => void;
  abort: () => void;
}

function startRecognition(recognition: BrowserRecognition) {
  try {
    recognition.start();
  } catch {
    // Recognition may still be running while the previous turn is ending.
  }
}

interface TutorChatPanelProps {
  companion: TutorCompanion;
  messages: TutorMessage[];
  puzzle: MathPuzzle;
  mood: BuddyMood;
  sending: boolean;
  onMoodChange: (mood: BuddyMood) => void;
  onSendMessage: (text: string) => Promise<string | void>;
}

export function TutorChatPanel({
  companion,
  messages,
  puzzle,
  mood,
  sending,
  onMoodChange,
  onSendMessage,
}: TutorChatPanelProps) {
  const [draft, setDraft] = useState("");
  const [voiceActive, setVoiceActive] = useState(false);
  const [voiceConnecting, setVoiceConnecting] = useState(false);

  const [voiceError, setVoiceError] = useState("");
  const pcRef = useRef<RTCPeerConnection | null>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const recognitionRef = useRef<BrowserRecognition | null>(null);
  const voiceSetup = useRef<AbortController | null>(null);
  const utteranceRef = useRef<SpeechSynthesisUtterance | null>(null);
  const lastSpokenId = useRef<string | null>(null);
  const sendMessageRef = useRef(onSendMessage);
  const sendingRef = useRef(sending);
  const voiceSending = useRef(false);
  const scrollRef = useRef<HTMLDivElement | null>(null);
  const latestTutorMsg = [...messages].reverse().find((m) => m.role === "tutor");
  const latestTutorId = latestTutorMsg?.id;
  const latestTutorText = latestTutorMsg?.content;

  useEffect(() => {
    sendMessageRef.current = onSendMessage;
    sendingRef.current = sending;
  }, [onSendMessage, sending]);

  useEffect(() => {
    scrollRef.current?.scrollTo({ top: scrollRef.current.scrollHeight, behavior: "smooth" });
  }, [messages.length]);

  const closeRealtimeMic = useCallback(() => {
    const pc = pcRef.current;
    pcRef.current = null;
    pc?.close();
    streamRef.current?.getTracks().forEach((track) => track.stop());
    streamRef.current = null;
  }, []);

  const stopVoiceSession = useCallback(() => {
    voiceSetup.current?.abort();
    voiceSetup.current = null;
    closeRealtimeMic();
    const recognition = recognitionRef.current;
    recognitionRef.current = null;
    recognition?.abort();
    utteranceRef.current = null;
    window.speechSynthesis?.cancel();
    lastSpokenId.current = null;
    setVoiceActive(false);
    setVoiceConnecting(false);
    onMoodChange("idle");
  }, [closeRealtimeMic, onMoodChange]);

  useEffect(() => stopVoiceSession, [stopVoiceSession]);

  const speakTextLocally = useCallback((text: string) => {
    if (!window.speechSynthesis) return;
    const utterance = new SpeechSynthesisUtterance(text);
    utterance.rate = 0.96;
    utterance.pitch = 1.15;
    utteranceRef.current = utterance;
    // Stop the microphone from treating the buddy's own voice as a new turn.
    streamRef.current?.getAudioTracks().forEach((track) => { track.enabled = false; });
    recognitionRef.current?.abort();
    window.speechSynthesis.cancel();
    utterance.onstart = () => onMoodChange("speaking");
    utterance.onend = utterance.onerror = () => {
      if (utteranceRef.current !== utterance) return;
      utteranceRef.current = null;
      const stream = streamRef.current;
      const recognition = recognitionRef.current;
      stream?.getAudioTracks().forEach((track) => { track.enabled = true; });
      if (recognition) startRecognition(recognition);
      onMoodChange(stream || recognition ? "listening" : "idle");
    };
    window.speechSynthesis.speak(utterance);
  }, [onMoodChange]);

  useEffect(() => {
    if (!voiceActive || !latestTutorId || !latestTutorText || lastSpokenId.current === latestTutorId) return;
    lastSpokenId.current = latestTutorId;
    speakTextLocally(latestTutorText);
  }, [voiceActive, latestTutorId, latestTutorText, speakTextLocally]);

  function sendTranscript(text: string) {
    const transcript = text.trim();
    if (!transcript || utteranceRef.current || sendingRef.current || voiceSending.current) return;
    voiceSending.current = true;
    void sendMessageRef.current(transcript).finally(() => {
      voiceSending.current = false;
    });
  }

  function startBrowserVoice() {
    const speechWindow = window as Window & {
      SpeechRecognition?: new () => BrowserRecognition;
      webkitSpeechRecognition?: new () => BrowserRecognition;
    };
    const SpeechRecognition = speechWindow.SpeechRecognition ?? speechWindow.webkitSpeechRecognition;
    if (!SpeechRecognition) throw new Error("Browser speech recognition unavailable");

    const recognition = new SpeechRecognition();
    recognition.continuous = true;
    recognition.lang = "en-US";
    recognition.onresult = (event) => {
      if (recognitionRef.current !== recognition) return;
      for (let index = event.resultIndex; index < event.results.length; index++) {
        const result = event.results[index];
        if (result.isFinal) sendTranscript(result[0]?.transcript ?? "");
      }
    };
    recognition.onerror = (event) => {
      if (recognitionRef.current !== recognition || ["aborted", "no-speech"].includes(event.error)) return;
      stopVoiceSession();
      setVoiceError("The microphone couldn't start. You can still type to your buddy.");
    };
    recognition.onend = () => {
      if (recognitionRef.current === recognition && !utteranceRef.current) startRecognition(recognition);
    };
    recognition.start();
    recognitionRef.current = recognition;
  }

  async function connectRealtimeMic(token: string, signal: AbortSignal) {
    const pc = new RTCPeerConnection();
    pcRef.current = pc;
    const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
    if (signal.aborted) stream.getTracks().forEach((track) => track.stop());
    signal.throwIfAborted();
    streamRef.current = stream;
    const audioTracks = stream.getAudioTracks();
    // Wait for the server to confirm it will transcribe without generating turns.
    for (const track of audioTracks) {
      track.enabled = false;
      pc.addTrack(track, stream);
    }

    const events = pc.createDataChannel("oai-events");
    events.onopen = () => {
      events.send(JSON.stringify({
        type: "session.update",
        session: {
          type: "realtime",
          audio: {
            input: {
              transcription: { model: "gpt-4o-mini-transcribe", language: "en" },
              turn_detection: { type: "server_vad", create_response: false, interrupt_response: false },
            },
          },
        },
      }));
    };

    const startupSignal = AbortSignal.any([signal, AbortSignal.timeout(10000)]);
    const ready = new Promise<void>((resolve, reject) => {
      startupSignal.addEventListener("abort", () => reject(startupSignal.reason), { once: true });
      events.onmessage = ({ data }) => {
        const event = JSON.parse(data) as { type: string; transcript?: string };
        if (pcRef.current !== pc) return;
        if (event.type === "session.updated") resolve();
        if (event.type === "error") reject(new Error("Could not configure realtime transcription"));
        if (event.type === "conversation.item.input_audio_transcription.completed" && event.transcript) {
          sendTranscript(event.transcript);
        }
      };
    });

    await Promise.all([
      ready,
      (async () => {
        const offer = await pc.createOffer();
        await pc.setLocalDescription(offer);
        const response = await fetch("https://api.openai.com/v1/realtime/calls", {
          method: "POST",
          body: offer.sdp,
          headers: { Authorization: `Bearer ${token}`, "Content-Type": "application/sdp" },
          signal: startupSignal,
        });
        if (!response.ok) throw new Error("Could not establish realtime voice");
        await pc.setRemoteDescription({ type: "answer", sdp: await response.text() });
      })(),
    ]);
    signal.throwIfAborted();
    audioTracks.forEach((track) => { track.enabled = !utteranceRef.current; });
  }

  async function toggleVoiceMode() {
    if (voiceActive) {
      stopVoiceSession();
      return;
    }

    const setup = new AbortController();
    voiceSetup.current = setup;
    setVoiceConnecting(true);
    setVoiceError("");
    try {
      let connected = false;
      try {
        const res = await invokeDotBitEngine<{
          ok: boolean;
          mode: "openai_realtime" | "local_voice";
          client_secret?: { value?: string };
        }>({
          action: "create_realtime_session",
          companionName: companion.name,
          studentName: companion.student_name,
          topic: puzzle.topic,
          problemSummary: puzzle.promptText,
        });
        setup.signal.throwIfAborted();
        if (res.mode === "openai_realtime" && res.client_secret?.value) {
          await connectRealtimeMic(res.client_secret.value, setup.signal);
          connected = true;
        }
      } catch {
        if (setup.signal.aborted) return;
        closeRealtimeMic();
      }

      if (!connected) startBrowserVoice();
      setVoiceActive(true);
      onMoodChange("listening");
    } catch {
      setVoiceError("The microphone couldn't start. You can still type to your buddy.");
    } finally {
      if (voiceSetup.current === setup) setVoiceConnecting(false);
    }
  }

  function handleSubmit(event: React.FormEvent) {
    event.preventDefault();
    const text = draft.trim();
    if (!text || sending) return;
    setDraft("");
    void onSendMessage(text);
  }

  function handleFollowUp(chip: string) {
    if (!sending) void onSendMessage(chip);
  }

  const followUps =
    latestTutorMsg && Array.isArray(latestTutorMsg.follow_ups) && latestTutorMsg.follow_ups.length > 0
      ? latestTutorMsg.follow_ups
      : ["Give me a gentle hint", "Count with me!", "Tell me a fun math story"];

  const statusByMood: Record<BuddyMood, string> = {
    idle: voiceActive ? "is listening" : "is here to help",
    listening: "is listening",
    speaking: "is talking",
    thinking: "is thinking",
    celebrating: "is so proud of you!",
  };

  return (
    <section
      id="buddy-chat"
      aria-label={`Chat with ${companion.name}`}
      className="card flex flex-col overflow-hidden h-[680px] lg:h-[calc(100dvh-8rem)] lg:min-h-[620px] lg:max-h-[880px] lg:sticky lg:top-5 scroll-mt-4"
    >
      {/* The buddy on its dot-matrix stage */}
      <div className="stage shrink-0">
        <BuddyStage
          cast={[{ species: companion.species, mood }]}
          cols={27}
          maxHeight={200}
          className="w-full"
          label={`${companion.name} ${statusByMood[mood]}`}
        />
        <div className="flex items-center justify-between gap-3 px-5 pb-4 pt-1">
          <p className="min-w-0 truncate text-[17px] text-white/75 font-medium" aria-live="polite">
            <span className="font-extrabold text-white">{companion.name}</span> {statusByMood[mood]}
          </p>
          {voiceActive && (
            <span className="shrink-0 inline-flex items-center gap-2 h-7 px-3 rounded-full bg-white/10 text-white text-[13px] font-bold">
              <span className="w-2 h-2 rounded-full bg-coral" />
              Voice on
            </span>
          )}
        </div>
      </div>

      {/* Conversation */}
      <div ref={scrollRef} role="log" className="relative flex-1 overflow-y-auto px-4 py-4 space-y-3">
        {messages.length === 0 && !sending && (
          <p className="pt-6 pb-3 text-center text-[17px] font-bold text-ink-2 px-6">
            Say hi to {companion.name}! Tap a question, or press the microphone and talk.
          </p>
        )}

        {messages.map((msg) => {
          const isTutor = msg.role === "tutor";
          return (
            <div key={msg.id} className={`flex items-end gap-1.5 ${isTutor ? "" : "justify-end"}`}>
              <p
                className={`max-w-[84%] px-4 py-3 text-[17px] leading-[1.45] rounded-[1.375rem] ${
                  isTutor
                    ? "bg-mist text-ink font-medium rounded-bl-md"
                    : "bg-buddy text-ink font-bold rounded-br-md"
                }`}
              >
                <span className="sr-only">{isTutor ? companion.name : companion.student_name}: </span>
                {msg.content}
              </p>
              {isTutor && (
                <button
                  type="button"
                  onClick={() => speakTextLocally(msg.content)}
                  aria-label="Read this out loud"
                  title="Read this out loud"
                  className="shrink-0 w-10 h-10 rounded-full flex items-center justify-center text-ink-2 hover:bg-mist hover:text-ink cursor-pointer transition-colors"
                >
                  <Volume2 className="w-5 h-5" />
                </button>
              )}
            </div>
          );
        })}

        {/* Things to ask next, offered right under the buddy's latest line */}
        {!sending && (
          <div className="flex flex-wrap gap-2 pt-1 pb-1.5">
            {followUps.map((chip) => (
              <button
                key={chip}
                type="button"
                onClick={() => handleFollowUp(chip)}
                className="key key-white min-h-10 px-3.5 py-2 rounded-full text-[15px] font-bold leading-tight text-left"
              >
                {chip}
              </button>
            ))}
          </div>
        )}

        {sending && (
          <div className="flex">
            <div className="px-5 py-4 rounded-[1.375rem] rounded-bl-md bg-mist text-ink-2">
              <HopDots />
              <span className="sr-only">{companion.name} is thinking</span>
            </div>
          </div>
        )}
      </div>

      {/* Composer */}
      <div className="border-t border-line px-4 pt-4 pb-5">
        {voiceError && <p role="status" className="mb-2 text-[14px] text-ink-2">{voiceError}</p>}
        <form onSubmit={handleSubmit} className="flex items-center gap-2">
          <button
            type="button"
            disabled={voiceConnecting}
            onClick={toggleVoiceMode}
            aria-pressed={voiceActive}
            aria-label={voiceActive ? "Stop talking" : `Talk to ${companion.name}`}
            title={voiceActive ? "Stop talking" : `Talk to ${companion.name}`}
            className={`key shrink-0 w-[52px] h-[52px] rounded-full ${
              voiceActive ? "key-white text-coral-edge anim-pulse-ring" : "key-buddy"
            }`}
          >
            {voiceConnecting ? (
              <Loader2 className="w-6 h-6 animate-spin" />
            ) : voiceActive ? (
              <Square className="w-5 h-5 fill-current" />
            ) : (
              <Mic className="w-6 h-6" />
            )}
          </button>
          <input
            id="buddy-message"
            type="text"
            value={draft}
            onChange={(e) => setDraft(e.target.value)}
            placeholder={`Ask ${companion.name} anything`}
            aria-label={`Message ${companion.name}`}
            autoComplete="off"
            className="field flex-1 min-w-0 rounded-full px-5"
          />
          <button
            type="submit"
            disabled={sending || !draft.trim()}
            aria-label="Send"
            className="key key-ink shrink-0 w-[52px] h-[52px] rounded-full"
          >
            <ArrowUp className="w-6 h-6" />
          </button>
        </form>
      </div>
    </section>
  );
}
