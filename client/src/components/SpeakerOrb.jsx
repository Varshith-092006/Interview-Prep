import { motion, AnimatePresence } from "framer-motion";

// Color sets for the two speakers on the interview screen.
const THEMES = {
  violet: {
    ring: "border-violet-500/20",
    pulse: "border-violet-500/40",
    active: "bg-gradient-to-br from-violet-600 to-purple-900 border-violet-400",
    glow: "139,92,246",
    label: "text-violet-400",
    sub: "text-violet-300",
  },
  cyan: {
    ring: "border-cyan-500/20",
    pulse: "border-cyan-500/40",
    active: "bg-gradient-to-br from-cyan-600 to-blue-900 border-cyan-400",
    glow: "34,211,238",
    label: "text-cyan-400",
    sub: "text-cyan-300",
  },
};

// Animated circle for one participant that pulses while they are speaking.
const SpeakerOrb = ({ icon, name, speaking, idleText, color = "violet", spin = 1 }) => {
  const t = THEMES[color];

  return (
    <div className="relative flex flex-col items-center">
      {/* Slowly rotating outer ring */}
      <motion.div
        animate={{ rotate: 360 * spin }}
        transition={{ duration: 25, repeat: Infinity, ease: "linear" }}
        className={`absolute inset-[-20px] md:inset-[-30px] rounded-full border ${t.ring}`}
      />

      {/* Expanding pulses while speaking */}
      <AnimatePresence>
        {speaking &&
          [0, 1].map((i) => (
            <motion.div
              key={i}
              initial={{ scale: 0.8, opacity: 0.6 }}
              animate={{ scale: 2, opacity: 0 }}
              exit={{ opacity: 0 }}
              transition={{ duration: 1.5, delay: i * 0.4, repeat: Infinity }}
              className={`absolute inset-0 rounded-full border ${t.pulse}`}
            />
          ))}
      </AnimatePresence>

      <motion.div
        animate={{
          scale: speaking ? [1, 1.05, 1] : 1,
          boxShadow: `0 0 ${speaking ? 60 : 30}px rgba(${t.glow},${speaking ? 0.6 : 0.15})`,
        }}
        transition={{ scale: { duration: 1.2, repeat: speaking ? Infinity : 0, ease: "easeInOut" } }}
        className={`relative w-28 h-28 md:w-40 md:h-40 rounded-full flex items-center justify-center border-2 transition-colors duration-500 ${
          speaking ? t.active : "bg-white/5 border-white/10"
        }`}
      >
        <div className="text-3xl opacity-60">{icon}</div>
      </motion.div>

      <div className="mt-8 flex flex-col items-center gap-1.5">
        <span
          className={`text-xs font-semibold tracking-wider uppercase ${speaking ? t.label : "text-gray-500"}`}
        >
          {name}
        </span>
        <span className={`text-[10px] uppercase tracking-widest ${speaking ? t.sub : "text-gray-600"}`}>
          {speaking ? "Speaking" : idleText}
        </span>
      </div>
    </div>
  );
};

export default SpeakerOrb;
