"use client";

import { useCallback, useEffect, useRef, useState } from "react";

export type VoiceCommand = "scan" | "status" | "locate" | "stop";

/** Minimal typing for the Web Speech API (not in TypeScript's DOM lib). */
interface RecognitionResultEvent {
  resultIndex: number;
  results: ArrayLike<{ isFinal: boolean; 0: { transcript: string } }>;
}
interface Recognition {
  lang: string;
  continuous: boolean;
  interimResults: boolean;
  processLocally?: boolean;
  onresult: ((e: RecognitionResultEvent) => void) | null;
  onend: (() => void) | null;
  onerror: ((e: { error: string }) => void) | null;
  start(): void;
  stop(): void;
}
interface RecognitionCtor {
  new (): Recognition;
  available?: (opts: { langs: string[]; processLocally: boolean }) => Promise<string>;
}

function recognitionCtor(): RecognitionCtor | null {
  if (typeof window === "undefined") return null;
  const w = window as unknown as { SpeechRecognition?: RecognitionCtor; webkitSpeechRecognition?: RecognitionCtor };
  return w.SpeechRecognition ?? w.webkitSpeechRecognition ?? null;
}

export function matchCommand(transcript: string): VoiceCommand | null {
  const t = transcript.toLowerCase();
  if (/\b(stop listening|voice off|hands[- ]free off)\b/.test(t)) return "stop";
  if (/\b(locate|find (the )?(bolts|fasteners))\b/.test(t)) return "locate";
  if (/\b(status|report|read out)\b/.test(t)) return "status";
  if (/\b(scan|check|inspect)\b/.test(t)) return "scan";
  return null;
}

export interface VoiceState {
  /** Spoken readout works (speech synthesis runs on the device in Chrome). */
  canSpeak: boolean;
  listening: boolean;
  /** true = on-device recognition, false = browser's cloud speech service, null = not listening */
  localRecognition: boolean | null;
  note: string;
  lastHeard: string;
}

/**
 * Hands-free mode: speaks inspection results and listens for "scan", "status", "locate",
 * "stop listening". Prefers on-device speech recognition; under the ITAR lock it will not
 * stream audio to a cloud recognizer, so commands are disabled and only the readout stays on.
 */
export function useVoice(params: { enabled: boolean; itarLock: boolean; onCommand: (c: VoiceCommand) => void }) {
  const [state, setState] = useState<VoiceState>({
    canSpeak: false,
    listening: false,
    localRecognition: null,
    note: "",
    lastHeard: "",
  });
  const onCommandRef = useRef(params.onCommand);
  onCommandRef.current = params.onCommand;

  useEffect(() => {
    setState((s) => ({ ...s, canSpeak: typeof window !== "undefined" && "speechSynthesis" in window }));
  }, []);

  const speak = useCallback(
    (text: string) => {
      if (!params.enabled || typeof window === "undefined" || !("speechSynthesis" in window)) return;
      window.speechSynthesis.cancel();
      const u = new SpeechSynthesisUtterance(text);
      u.rate = 1.05;
      window.speechSynthesis.speak(u);
    },
    [params.enabled]
  );

  useEffect(() => {
    if (!params.enabled) {
      setState((s) => ({ ...s, listening: false, localRecognition: null, note: "" }));
      if (typeof window !== "undefined" && "speechSynthesis" in window) window.speechSynthesis.cancel();
      return;
    }
    const Ctor = recognitionCtor();
    if (!Ctor) {
      setState((s) => ({ ...s, note: "Voice commands aren't supported in this browser. Spoken results are on." }));
      return;
    }

    let cancelled = false;
    let rec: Recognition | null = null;

    (async () => {
      let local = false;
      if (typeof Ctor.available === "function") {
        try {
          local = (await Ctor.available({ langs: ["en-US"], processLocally: true })) === "available";
        } catch {
          local = false;
        }
      }
      if (cancelled) return;
      if (!local && params.itarLock) {
        setState((s) => ({
          ...s,
          listening: false,
          localRecognition: null,
          note: "ITAR lock: voice commands need on-device speech recognition, which this browser doesn't offer. Spoken results are on.",
        }));
        return;
      }
      rec = new Ctor();
      rec.lang = "en-US";
      rec.continuous = true;
      rec.interimResults = false;
      if (local) rec.processLocally = true;
      rec.onresult = (e) => {
        for (let i = e.resultIndex; i < e.results.length; i++) {
          const r = e.results[i];
          if (!r.isFinal) continue;
          const heard = r[0].transcript.trim();
          setState((s) => ({ ...s, lastHeard: heard }));
          const cmd = matchCommand(heard);
          if (cmd) onCommandRef.current(cmd);
        }
      };
      rec.onerror = (e) => {
        if (e.error === "not-allowed") {
          cancelled = true;
          setState((s) => ({ ...s, listening: false, note: "Microphone permission denied. Spoken results are on." }));
        }
      };
      // Chrome ends recognition after silence; keep listening while hands-free is on.
      rec.onend = () => {
        if (!cancelled) {
          try {
            rec?.start();
          } catch {
            /* already started */
          }
        }
      };
      try {
        rec.start();
        setState((s) => ({
          ...s,
          listening: true,
          localRecognition: local,
          note: local
            ? "Listening on device. Say “scan”, “status”, “locate” or “stop listening”."
            : "Listening via the browser's speech service (audio leaves this device). Say “scan”, “status”, “locate”.",
        }));
      } catch (e) {
        setState((s) => ({ ...s, note: `Could not start listening: ${e instanceof Error ? e.message : String(e)}` }));
      }
    })();

    return () => {
      cancelled = true;
      if (rec) {
        rec.onend = null;
        try {
          rec.stop();
        } catch {
          /* not started */
        }
      }
    };
  }, [params.enabled, params.itarLock]);

  return { voice: state, speak };
}
