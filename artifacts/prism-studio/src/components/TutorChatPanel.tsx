import React, { useEffect, useRef, useState } from "react";
import { Mic, MicOff, Send, Volume2, Loader2, Sparkles } from "lucide-react";
import {
  invokeDotBitEngine,
  type BuddyMood,
  type TutorCompanion,
  type TutorMessage,
} from "../lib/supabase";
import { DotBitCreature } from "./DotBitCreature";
import type { MathPuzzle } from "./MathBoard";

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
  const [voiceModeLabel, setVoiceModeLabel] = useState<string>("READY");
  const [voiceConnecting, setVoiceConnecting] = useState(false);

  const pcRef = useRef<RTCPeerConnection | null>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const audioRef = useRef<HTMLAudioElement | null>(null);
  const recognitionRef = useRef<{ stop: () => void } | null>(null);
  const scrollRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    scrollRef.current?.scrollTo({ top: scrollRef.current.scrollHeight, behavior: "smooth" });
  }, [messages.length]);

  useEffect(() => {
    return () => {
      stopVoiceSession();
    };
  }, []);

  function speakTextLocally(text: string) {
    if (typeof window === "undefined" || !("speechSynthesis" in window)) return;
    window.speechSynthesis.cancel();
    const utter = new SpeechSynthesisUtterance(text);
    utter.rate = 0.96;
    utter.pitch = 1.15;
    utter.onstart = () => onMoodChange("speaking");
    utter.onend = () => onMoodChange("idle");
    window.speechSynthesis.speak(utter);
  }

  function stopVoiceSession() {
    if (pcRef.current) {
      pcRef.current.close();
      pcRef.current = null;
    }
    if (streamRef.current) {
      streamRef.current.getTracks().forEach((t) => t.stop());
      streamRef.current = null;
    }
    if (recognitionRef.current) {
      try {
        recognitionRef.current.stop();
      } catch {
        // ignore
      }
      recognitionRef.current = null;
    }
    if (typeof window !== "undefined" && "speechSynthesis" in window) {
      window.speechSynthesis.cancel();
    }
    setVoiceActive(false);
    setVoiceModeLabel("READY");
    onMoodChange("idle");
  }

  async function toggleVoiceMode() {
    if (voiceActive) {
      stopVoiceSession();
      return;
    }

    setVoiceConnecting(true);
    try {
      const res = await invokeDotBitEngine<{
        ok: boolean;
        mode: "openai_realtime" | "local_voice";
        client_secret?: { value?: string };
        message?: string;
      }>({
        action: "create_realtime_session",
        companionName: companion.name,
        studentName: companion.student_name,
        topic: puzzle.topic,
        problemSummary: puzzle.promptText,
      });

      if (res.mode === "openai_realtime" && res.client_secret?.value) {
        // Live OpenAI Realtime WebRTC connection!
        const pc = new RTCPeerConnection();
        pcRef.current = pc;

        const audioEl = new Audio();
        audioEl.autoplay = true;
        audioRef.current = audioEl;
        pc.ontrack = (e) => {
          audioEl.srcObject = e.streams[0];
          onMoodChange("speaking");
        };

        const ms = await navigator.mediaDevices.getUserMedia({ audio: true });
        streamRef.current = ms;
        ms.getTracks().forEach((track) => pc.addTrack(track, ms));

        const offer = await pc.createOffer();
        await pc.setLocalDescription(offer);

        const sdpRes = await fetch("https://api.openai.com/v1/realtime?model=gpt-realtime", {
          method: "POST",
          body: offer.sdp,
          headers: {
            Authorization: `Bearer ${res.client_secret.value}`,
            "Content-Type": "application/sdp",
          },
        });
        const answerSdp = await sdpRes.text();
        await pc.setRemoteDescription({ type: "answer", sdp: answerSdp });

        setVoiceActive(true);
        setVoiceModeLabel("OPENAI LIVE WEBRTC");
        onMoodChange("listening");
      } else {
        // Seamless Local Voice Mode (Web Speech Recognition + SpeechSynthesis)
        setVoiceActive(true);
        setVoiceModeLabel("LOCAL VOICE · OPENAI READY");
        onMoodChange("listening");

        const latestTutor = [...messages].reverse().find((m) => m.role === "tutor");
        if (latestTutor) {
          speakTextLocally(latestTutor.content);
        }

        const win = window as unknown as {
          SpeechRecognition?: new () => {
            continuous: boolean;
            lang: string;
            onresult: (e: { results: ArrayLike<ArrayLike<{ transcript: string }>> }) => void;
            onerror: () => void;
            start: () => void;
            stop: () => void;
          };
          webkitSpeechRecognition?: new () => {
            continuous: boolean;
            lang: string;
            onresult: (e: { results: ArrayLike<ArrayLike<{ transcript: string }>> }) => void;
            onerror: () => void;
            start: () => void;
            stop: () => void;
          };
        };
        const SpeechRec = win.SpeechRecognition || win.webkitSpeechRecognition;
        if (SpeechRec) {
          const rec = new SpeechRec();
          rec.continuous = true;
          rec.lang = "en-US";
          rec.onresult = async (ev) => {
            const last = ev.results[ev.results.length - 1];
            const transcript = last?.[0]?.transcript?.trim();
            if (transcript) {
              const reply = await onSendMessage(transcript);
              if (reply) speakTextLocally(reply);
            }
          };
          rec.onerror = () => {};
          try {
            rec.start();
            recognitionRef.current = rec;
          } catch {
            // Mic permission optional in headless/preview browsers
          }
        }
      }
    } catch {
      setVoiceActive(true);
      setVoiceModeLabel("LOCAL VOICE");
      onMoodChange("listening");
    } finally {
      setVoiceConnecting(false);
    }
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!draft.trim() || sending) return;
    const text = draft.trim();
    setDraft("");
    const reply = await onSendMessage(text);
    if (voiceActive && reply) {
      speakTextLocally(reply);
    }
  }

  async function handleFollowUp(chip: string) {
    if (sending) return;
    const reply = await onSendMessage(chip);
    if (voiceActive && reply) {
      speakTextLocally(reply);
    }
  }

  const latestTutorMsg = [...messages].reverse().find((m) => m.role === "tutor");
  const followUps =
    latestTutorMsg && Array.isArray(latestTutorMsg.follow_ups) && latestTutorMsg.follow_ups.length > 0
      ? latestTutorMsg.follow_ups
      : ["Give me a gentle hint", "Count with me!", "Tell me a fun math story"];

  return (
    <div className="pixel-card rounded-3xl flex flex-col h-[640px] lg:h-[700px] overflow-hidden">
      {/* Top Retro LCD Companion & OpenAI Live Voice Header */}
      <div className="lcd-screen p-4 border-b-2 border-[#18181B] flex items-center justify-between gap-3">
        <div className="flex items-center gap-3 min-w-0">
          <div className="w-16 h-16 rounded-2xl bg-[#0D1813] border-2 border-[#2EE59D]/50 flex items-center justify-center shrink-0">
            <DotBitCreature species={companion.species} mood={mood} size={56} />
          </div>
          <div className="min-w-0">
            <div className="flex items-center gap-2">
              <span className="font-pixel text-sm text-white truncate">{companion.name}</span>
              <span className="px-2 py-0.5 rounded-md bg-[#2EE59D]/20 text-[#2EE59D] font-pixel text-[10px]">
                {mood.toUpperCase()}
              </span>
            </div>
            <div className="text-xs text-emerald-200/80 font-mono truncate mt-0.5">
              {voiceModeLabel}
            </div>
          </div>
        </div>

        <button
          type="button"
          disabled={voiceConnecting}
          onClick={toggleVoiceMode}
          className={`px-3.5 py-2.5 rounded-xl font-pixel text-[11px] pixel-btn inline-flex items-center gap-1.5 cursor-pointer shrink-0 ${
            voiceActive
              ? "bg-[#FF6B6B] text-white"
              : "bg-[#2EE59D] hover:bg-[#22D68F] text-[#18181B]"
          }`}
        >
          {voiceConnecting ? (
            <Loader2 className="w-3.5 h-3.5 animate-spin" />
          ) : voiceActive ? (
            <MicOff className="w-3.5 h-3.5" />
          ) : (
            <Mic className="w-3.5 h-3.5" />
          )}
          {voiceActive ? "STOP VOICE" : "TALK LIVE"}
        </button>
      </div>

      {/* Chat Messages */}
      <div ref={scrollRef} className="flex-1 overflow-y-auto p-4 space-y-3 bg-[#FAF7EC]">
        {messages.map((msg) => {
          const isTutor = msg.role === "tutor";
          return (
            <div
              key={msg.id}
              className={`flex ${isTutor ? "justify-start" : "justify-end"}`}
            >
              <div
                className={`max-w-[88%] rounded-2xl px-4 py-3 border-2 border-[#18181B] text-base leading-snug ${
                  isTutor
                    ? "bg-white text-[#18181B] shadow-[3px_3px_0_#18181B]"
                    : "bg-[#FFD166] text-[#18181B] shadow-[3px_3px_0_#18181B] font-medium"
                }`}
              >
                <div className="flex items-center justify-between gap-2 mb-1">
                  <span className="font-pixel text-[10px] text-slate-500">
                    {isTutor ? companion.name.toUpperCase() : companion.student_name.toUpperCase()}
                  </span>
                  {isTutor && (
                    <button
                      type="button"
                      onClick={() => speakTextLocally(msg.content)}
                      title="Read aloud"
                      className="text-slate-500 hover:text-[#18181B] cursor-pointer"
                    >
                      <Volume2 className="w-3.5 h-3.5" />
                    </button>
                  )}
                </div>
                <p>{msg.content}</p>
              </div>
            </div>
          );
        })}

        {sending && (
          <div className="flex justify-start">
            <div className="rounded-2xl px-4 py-2.5 bg-white border-2 border-[#18181B] font-pixel text-xs text-slate-600 inline-flex items-center gap-2">
              <Loader2 className="w-3.5 h-3.5 animate-spin text-[#10B981]" />
              {companion.name.toUpperCase()} IS THINKING...
            </div>
          </div>
        )}
      </div>

      {/* Follow-Up Question Chips */}
      <div className="px-4 py-3 bg-[#F3EDD9] border-t-2 border-[#18181B] space-y-2.5">
        <div className="flex items-center gap-1.5 font-pixel text-[10px] text-slate-600">
          <Sparkles className="w-3 h-3 text-[#10B981]" />
          FOLLOW UP QUESTIONS
        </div>
        <div className="flex flex-wrap gap-2">
          {followUps.map((chip) => (
            <button
              key={chip}
              type="button"
              disabled={sending}
              onClick={() => handleFollowUp(chip)}
              className="px-3 py-1.5 rounded-xl bg-white hover:bg-[#DCFCE7] border-2 border-[#18181B] shadow-[2px_2px_0_#18181B] text-xs font-bold text-[#18181B] transition cursor-pointer disabled:opacity-60"
            >
              {chip}
            </button>
          ))}
        </div>

        {/* Text Composer */}
        <form onSubmit={handleSubmit} className="flex gap-2 pt-1">
          <input
            type="text"
            value={draft}
            onChange={(e) => setDraft(e.target.value)}
            placeholder={`Ask ${companion.name} anything...`}
            className="flex-1 px-3.5 py-2.5 rounded-xl bg-white border-2 border-[#18181B] text-sm font-medium text-[#18181B] focus:outline-none focus:ring-2 focus:ring-[#2EE59D]"
          />
          <button
            type="submit"
            disabled={sending || !draft.trim()}
            className="px-4 py-2.5 rounded-xl bg-[#2EE59D] hover:bg-[#22D68F] text-[#18181B] pixel-btn cursor-pointer disabled:opacity-50"
          >
            <Send className="w-4 h-4" />
          </button>
        </form>
      </div>
    </div>
  );
}
