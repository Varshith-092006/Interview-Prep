import { useEffect, useState } from "react";
import { useParams } from "react-router-dom";
import { motion } from "framer-motion";
import useVoiceInterview from "../hooks/useVoiceInterview";
import SpeakerOrb from "../components/SpeakerOrb";
import { Logo, Spinner } from "../components/ui";

const WAVE_COUNT = 48;

// Random variation for the waveform bars, computed once (not on every render).
const WAVE_JITTER = Array.from({ length: WAVE_COUNT }, () => ({
  height: Math.random() * 12,
  duration: 0.4 + Math.random() * 0.3,
}));

const formatTime = (seconds) =>
  `${String(Math.floor(seconds / 60)).padStart(2, "0")}:${String(seconds % 60).padStart(2, "0")}`;

// Counts seconds while `running` is true.
const useTimer = (running) => {
  const [seconds, setSeconds] = useState(0);
  useEffect(() => {
    if (!running) return;
    const id = setInterval(() => setSeconds((s) => s + 1), 1000);
    return () => clearInterval(id);
  }, [running]);
  return seconds;
};

// Full-screen voice interview room. The call logic lives in useVoiceInterview.
const InterviewPage = () => {
  const { id } = useParams();
  const { start, finish, status, isConnecting, isLive, isAiSpeaking, isUserSpeaking } = useVoiceInterview(id);
  const elapsed = useTimer(isLive);
  const someoneSpeaking = isAiSpeaking || isUserSpeaking;

  return (
    <div className="fixed inset-0 bg-black overflow-hidden">
      {/* Background glow that grows when someone speaks */}
      <div className="absolute inset-0">
        <div className="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 w-[800px] h-[800px]">
          <motion.div
            animate={{
              scale: isAiSpeaking ? 1.3 : isUserSpeaking ? 1.1 : 1,
              opacity: someoneSpeaking ? 0.2 : 0.08,
            }}
            transition={{ duration: 1.5, ease: "easeInOut" }}
            className="absolute inset-0 rounded-full bg-gradient-to-br from-violet-600/30 to-cyan-600/20 blur-[120px]"
          />
        </div>
        <div className="absolute inset-0 grid-pattern opacity-30" />
      </div>

      {/* Top bar: logo + call timer */}
      <div className="absolute top-0 inset-x-0 z-20 flex items-center justify-between px-6 md:px-10 py-5">
        <div className="flex items-center gap-3">
          <Logo size="w-7 h-7 text-[10px]" />
          <span className="text-sm font-medium text-gray-400 hidden sm:block">PrepWise AI</span>
        </div>
        {isLive && (
          <div className="flex items-center gap-2 px-3 py-1.5 rounded-full bg-red-500/10 border border-red-500/20">
            <span className="w-2 h-2 rounded-full bg-red-400 animate-pulse" />
            <span className="text-xs text-red-400 font-medium">{formatTime(elapsed)}</span>
          </div>
        )}
      </div>

      <div className="relative z-10 flex flex-col items-center justify-center h-full px-6">
        <motion.p
          key={status}
          initial={{ opacity: 0, y: -10 }}
          animate={{ opacity: 1, y: 0 }}
          className="text-xs uppercase tracking-[0.3em] text-gray-500 mb-10"
        >
          {status}
        </motion.p>

        <div className="flex items-center justify-center gap-12 md:gap-24 mb-16">
          <SpeakerOrb
            icon="🤖"
            name="AI Interviewer"
            speaking={isAiSpeaking}
            idleText="Waiting"
            color="violet"
          />
          <SpeakerOrb
            icon="👤"
            name="You"
            speaking={isUserSpeaking}
            idleText="Listening"
            color="cyan"
            spin={-1}
          />
        </div>

        {/* Decorative voice waveform */}
        <div className="flex items-center justify-center gap-[3px] h-10 mb-12">
          {WAVE_JITTER.map((jitter, i) => (
            <motion.div
              key={i}
              animate={{
                height: !isLive
                  ? 4
                  : someoneSpeaking
                    ? [4, 8 + Math.sin(i * 0.5) * 24 + jitter.height, 4]
                    : [4, 6, 4],
              }}
              transition={{ duration: jitter.duration, repeat: Infinity, delay: i * 0.02, ease: "easeInOut" }}
              className={`w-[2px] min-h-[4px] rounded-full transition-colors duration-500 ${
                isAiSpeaking ? "bg-violet-400/70" : isUserSpeaking ? "bg-cyan-400/70" : "bg-white/10"
              }`}
            />
          ))}
        </div>

        {isLive ? (
          <button
            onClick={finish}
            className="px-10 py-4 rounded-2xl bg-red-500/10 border border-red-500/20 text-red-400 font-semibold text-sm hover:bg-red-500/20 transition flex items-center gap-3"
          >
            <span className="w-3 h-3 rounded-sm bg-red-400" />
            End Interview
          </button>
        ) : (
          <button
            onClick={start}
            disabled={isConnecting}
            className="px-10 py-4 rounded-2xl bg-white text-black font-semibold text-sm hover:bg-gray-100 transition disabled:opacity-50 flex items-center gap-3"
          >
            {isConnecting ? (
              <>
                <Spinner className="border-black/20 border-t-black" />
                Connecting...
              </>
            ) : (
              "🎙️ Start Interview"
            )}
          </button>
        )}
      </div>

      <div className="absolute bottom-0 inset-x-0 h-32 bg-gradient-to-t from-black to-transparent pointer-events-none z-10" />
    </div>
  );
};

export default InterviewPage;
