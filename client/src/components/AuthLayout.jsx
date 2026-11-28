import { motion } from "framer-motion";
import { Logo } from "./ui";

// Centered card used by the login, register and reset-password pages.
const AuthLayout = ({ title, subtitle, glow = "bg-violet-600/10", children }) => (
  <div className="min-h-screen flex items-center justify-center bg-black px-6 pt-20">
    <div className="absolute inset-0 grid-pattern opacity-30" />
    <div
      className={`absolute top-1/3 left-1/2 -translate-x-1/2 -translate-y-1/2 w-[500px] h-[500px] rounded-full ${glow} blur-[200px]`}
    />

    <motion.div
      initial={{ opacity: 0, y: 30 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.6 }}
      className="relative w-full max-w-md glass rounded-2xl p-8 md:p-10"
    >
      <div className="flex items-center gap-2.5 mb-8">
        <Logo />
        <span className="text-lg font-semibold">PrepWise</span>
      </div>

      <h1 className="text-2xl font-bold mb-1">{title}</h1>
      <p className="text-gray-500 text-sm mb-8">{subtitle}</p>

      {children}
    </motion.div>
  </div>
);

export default AuthLayout;
