// Small reusable UI pieces used across pages.

import { useState } from "react";
import { motion } from "framer-motion";
import { Eye, EyeOff } from "lucide-react";
import { inputClass } from "../constants";

// The "P" brand mark.
export const Logo = ({ size = "w-8 h-8 text-xs" }) => (
  <div
    className={`${size} rounded-lg bg-gradient-to-br from-violet-500 to-cyan-500 flex items-center justify-center font-bold`}
  >
    P
  </div>
);

// Rotating loading circle.
export const Spinner = ({ className = "border-gray-400 border-t-black" }) => (
  <motion.div
    animate={{ rotate: 360 }}
    transition={{ duration: 1, repeat: Infinity, ease: "linear" }}
    className={`w-4 h-4 border-2 rounded-full ${className}`}
  />
);

// Full-width white button that shows a spinner while `loading`.
export const PrimaryButton = ({ loading, loadingText, children, className = "", ...props }) => (
  <button
    disabled={loading}
    className={`w-full bg-white text-black py-3.5 rounded-xl font-semibold text-sm hover:bg-gray-100 transition disabled:opacity-50 flex items-center justify-center gap-2 ${className}`}
    {...props}
  >
    {loading ? (
      <>
        <Spinner />
        {loadingText}
      </>
    ) : (
      children
    )}
  </button>
);

// Password field with a show/hide toggle.
export const PasswordInput = (props) => {
  const [visible, setVisible] = useState(false);
  return (
    <div className="relative">
      <input type={visible ? "text" : "password"} className={inputClass} {...props} />
      <button
        type="button"
        onClick={() => setVisible(!visible)}
        aria-label={visible ? "Hide password" : "Show password"}
        className="absolute right-4 top-1/2 -translate-y-1/2 text-gray-400 hover:text-white transition"
      >
        {visible ? <EyeOff size={18} /> : <Eye size={18} />}
      </button>
    </div>
  );
};

// Small label + big title + subtitle at the top of a page.
export const PageHeader = ({ eyebrow, title, subtitle, color = "text-violet-400" }) => (
  <motion.div initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.5 }}>
    <p className={`text-xs uppercase tracking-[0.2em] ${color} mb-3`}>{eyebrow}</p>
    <h1 className="text-3xl md:text-4xl font-bold mb-2">{title}</h1>
    <p className="text-gray-500 text-sm mb-10">{subtitle}</p>
  </motion.div>
);

// Dark page wrapper with the grid background.
export const Page = ({ children, width = "max-w-7xl" }) => (
  <div className="min-h-screen bg-black text-white pt-24 pb-20 px-6">
    <div className="absolute inset-0 grid-pattern opacity-30 pointer-events-none" />
    <div className={`relative ${width} mx-auto`}>{children}</div>
  </div>
);

// Fade-in card with the glass style.
export const Card = ({ children, className = "", delay = 0 }) => (
  <motion.div
    initial={{ opacity: 0, y: 20 }}
    animate={{ opacity: 1, y: 0 }}
    transition={{ duration: 0.5, delay }}
    className={`glass rounded-2xl ${className}`}
  >
    {children}
  </motion.div>
);

// Centered icon + title + text, for "nothing here" states.
export const EmptyState = ({ icon, title, text, children }) => (
  <div className="min-h-screen bg-black text-white flex items-center justify-center px-6">
    <div className="text-center">
      <div className="text-5xl mb-4 opacity-30">{icon}</div>
      <h2 className="text-2xl font-bold mb-2">{title}</h2>
      <p className="text-gray-500 text-sm mb-6">{text}</p>
      {children}
    </div>
  </div>
);
