// All the Vapi voice-call logic for the interview page:
//   start()  -> server creates the assistant -> browser joins the call
//   during   -> each final transcript line is saved to the server
//   finish() -> stop call -> mark complete -> generate feedback -> go to report

import { useCallback, useEffect, useRef, useState } from "react";
import { useNavigate } from "react-router-dom";
import toast from "react-hot-toast";
import Vapi from "@vapi-ai/web";
import api from "../services/api";

const VapiClient = typeof Vapi === "function" ? Vapi : Vapi?.default;

// Vapi errors can be strings, objects or nested objects.
const errorText = (error, fallback) => {
  const raw =
    typeof error === "string"
      ? error
      : error?.error?.message?.error?.message ||
        error?.error?.message ||
        error?.response?.data?.message ||
        error?.message;
  if (typeof raw === "string" && raw) return raw;
  try {
    return JSON.stringify(raw ?? error) || fallback;
  } catch {
    return fallback;
  }
};

export default function useVoiceInterview(interviewId) {
  const navigate = useNavigate();
  const vapiRef = useRef(null);
  // Set once finishing starts, so it only happens once (the End button and
  // Vapi's "call-end" event both trigger it).
  const finishingRef = useRef(false);

  const [status, setStatus] = useState("Ready to begin");
  const [isConnecting, setIsConnecting] = useState(false);
  const [isLive, setIsLive] = useState(false);
  const [isAiSpeaking, setIsAiSpeaking] = useState(false);
  const [isUserSpeaking, setIsUserSpeaking] = useState(false);

  const stopCall = async () => {
    const vapi = vapiRef.current;
    vapiRef.current = null;
    if (!vapi) return;
    try {
      vapi.removeAllListeners();
      await vapi.stop();
    } catch (error) {
      console.warn("Vapi stop:", error);
    }
  };

  // Leaving the page ends the call without running the finish flow.
  useEffect(
    () => () => {
      finishingRef.current = true;
      stopCall();
    },
    []
  );

  const finish = useCallback(async () => {
    if (finishingRef.current) return;
    finishingRef.current = true;

    setIsLive(false);
    setIsAiSpeaking(false);
    setIsUserSpeaking(false);
    setStatus("Session ended");
    const toastId = toast.loading("Processing results...");

    try {
      await stopCall();
      await api.post(`/voice/${interviewId}/complete`);
      await api.post(`/feedback/${interviewId}`);
      toast.success("Interview completed", { id: toastId });
      navigate(`/feedback/${interviewId}`);
    } catch (error) {
      if (error.response?.status === 422) {
        // The candidate never answered, so there is nothing to grade.
        toast.error(error.response.data.message, { id: toastId, duration: 6000 });
        navigate("/dashboard");
      } else {
        toast.error("Couldn't generate feedback. You can retry from the feedback page.", { id: toastId });
        navigate(`/feedback/${interviewId}`);
      }
    }
  }, [interviewId, navigate]);

  // Save one finished line of speech. Partial (in-progress) transcripts are skipped.
  const saveTranscript = useCallback(
    (message) => {
      if (message.transcriptType && message.transcriptType !== "final") return;
      const text = message.transcript?.trim();
      if (!text) return;

      api
        .post(`/voice/${interviewId}/transcript`, {
          speaker: message.role === "assistant" ? "AI" : "User",
          text,
        })
        .catch((error) => console.warn("Failed to save transcript line:", error));
    },
    [interviewId]
  );

  const attachListeners = (vapi) => {
    vapi.on("call-start", () => {
      setIsLive(true);
      setIsConnecting(false);
      setStatus("Interview in progress");
    });

    vapi.on("call-end", finish); // the AI hung up after the last question

    vapi.on("speech-start", () => setIsAiSpeaking(true));
    vapi.on("speech-end", () => setIsAiSpeaking(false));

    vapi.on("message", (message) => {
      if (message?.type === "speech-update" && message.role === "user") {
        setIsUserSpeaking(message.status === "started");
      }
      if (message?.type === "transcript") saveTranscript(message);
    });

    vapi.on("error", (error) => {
      const text = errorText(error, "Voice session error");
      setIsConnecting(false);
      // "Meeting has ended" is a normal end-of-call signal, not a real error.
      if (/meeting (has )?ended/i.test(text)) return;
      console.warn("Vapi error:", text);
      setStatus("Connection error");
      toast.error(text.slice(0, 120));
    });
  };

  const start = async () => {
    const toastId = toast.loading("Starting voice interview...");
    setIsConnecting(true);
    finishingRef.current = false;
    await stopCall();

    try {
      // The server builds the interviewer prompt and returns only an assistant ID.
      const { data } = await api.post(`/voice/${interviewId}/start`);
      const publicKey = import.meta.env.VITE_VAPI_PUBLIC_KEY || data.vapiPublicKey;
      if (!publicKey) throw new Error("Missing Vapi public key (VITE_VAPI_PUBLIC_KEY).");
      if (typeof VapiClient !== "function") throw new Error("Vapi SDK failed to load");

      const vapi = new VapiClient(publicKey, undefined, { avoidEval: true }, { startAudioOff: false });
      vapiRef.current = vapi;
      attachListeners(vapi);
      setStatus("Connecting...");

      await vapi.start(data.assistantId);

      // Turn off the browser-side noise filter, which can cut off quiet speech.
      vapi.getDailyCallObject?.()?.updateInputSettings?.({ audio: { processor: { type: "none" } } });
      toast.success("Voice interview started", { id: toastId });
    } catch (error) {
      const text = errorText(error, "Could not start interview");
      console.warn("Vapi start error:", text);
      toast.error(text.slice(0, 120), { id: toastId });
      setIsConnecting(false);
      setStatus("Failed to connect");
    }
  };

  return { start, finish, status, isConnecting, isLive, isAiSpeaking, isUserSpeaking };
}
