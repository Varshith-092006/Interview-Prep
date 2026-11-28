import { useState } from "react";
import { Link, useLocation, useNavigate } from "react-router-dom";
import { motion, AnimatePresence } from "framer-motion";
import useAuthStore from "../store/authStore";
import { Logo } from "./ui";

// Links shown when logged in (desktop and mobile use the same list).
const APP_LINKS = [
  { to: "/dashboard", label: "Dashboard" },
  { to: "/create-interview", label: "Interview" },
  { to: "/resume-upload", label: "Resume" },
  { to: "/analytics", label: "Analytics" },
  { to: "/profile", label: "Profile" },
];

const Navbar = () => {
  const navigate = useNavigate();
  const { pathname } = useLocation();
  const [menuOpen, setMenuOpen] = useState(false);
  const token = useAuthStore((state) => state.token);
  const clearAuth = useAuthStore((state) => state.logout);

  // The interview room is full-screen, without the navbar.
  if (pathname.startsWith("/interview/")) return null;

  const closeMenu = () => setMenuOpen(false);
  const logout = () => {
    clearAuth();
    closeMenu();
    navigate("/login");
  };

  const linkClass = (to) =>
    `px-3 py-2 text-sm font-medium transition-colors ${pathname === to ? "text-white" : "text-gray-400 hover:text-white"}`;

  return (
    <>
      <nav className="fixed top-0 left-0 w-full z-50">
        <div className="absolute inset-0 bg-black/60 backdrop-blur-2xl border-b border-white/[0.06]" />

        <div className="relative max-w-7xl mx-auto px-6 lg:px-8 py-4 flex justify-between items-center">
          <Link to="/" onClick={closeMenu} className="flex items-center gap-2.5">
            <Logo />
            <span className="text-lg font-semibold tracking-tight">
              Prep<span className="text-violet-400">Wise</span>
            </span>
          </Link>

          {/* Desktop links */}
          <div className="hidden md:flex items-center gap-1">
            {token ? (
              <>
                {APP_LINKS.map((link) => (
                  <Link key={link.to} to={link.to} className={linkClass(link.to)}>
                    {link.label}
                  </Link>
                ))}
                <button
                  onClick={logout}
                  className="ml-3 px-4 py-2 rounded-xl border border-white/10 text-sm text-gray-400 hover:text-white hover:border-white/20 transition"
                >
                  Logout
                </button>
              </>
            ) : (
              <>
                <Link to="/login" className={linkClass("/login")}>
                  Login
                </Link>
                <Link
                  to="/register"
                  className="ml-2 px-5 py-2 rounded-xl bg-white text-black text-sm font-medium hover:bg-gray-100 transition"
                >
                  Get Started
                </Link>
              </>
            )}
          </div>

          {/* Mobile hamburger */}
          <button
            onClick={() => setMenuOpen(!menuOpen)}
            className="md:hidden flex flex-col gap-1.5 p-2"
            aria-label="Toggle menu"
          >
            <motion.span
              animate={menuOpen ? { rotate: 45, y: 6 } : { rotate: 0, y: 0 }}
              className="block w-5 h-[2px] bg-white"
            />
            <motion.span animate={{ opacity: menuOpen ? 0 : 1 }} className="block w-5 h-[2px] bg-white" />
            <motion.span
              animate={menuOpen ? { rotate: -45, y: -6 } : { rotate: 0, y: 0 }}
              className="block w-5 h-[2px] bg-white"
            />
          </button>
        </div>
      </nav>

      {/* Mobile menu */}
      <AnimatePresence>
        {menuOpen && (
          <motion.div
            initial={{ opacity: 0, y: -10 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -10 }}
            transition={{ duration: 0.2 }}
            className="fixed inset-0 z-40 md:hidden"
          >
            <div className="absolute inset-0 bg-black/80 backdrop-blur-xl" onClick={closeMenu} />
            <div className="relative pt-20 px-6 pb-8 flex flex-col gap-2">
              {token ? (
                <>
                  {APP_LINKS.map((link) => (
                    <Link
                      key={link.to}
                      to={link.to}
                      onClick={closeMenu}
                      className={`block px-4 py-3 text-lg rounded-xl transition ${
                        pathname === link.to ? "text-white bg-white/5" : "text-gray-400 hover:text-white"
                      }`}
                    >
                      {link.label}
                    </Link>
                  ))}
                  <button
                    onClick={logout}
                    className="mt-4 px-4 py-3 text-lg text-red-400 hover:text-red-300 text-left transition"
                  >
                    Logout
                  </button>
                </>
              ) : (
                <>
                  <Link
                    to="/login"
                    onClick={closeMenu}
                    className="block px-4 py-3 text-lg text-gray-300 hover:text-white transition"
                  >
                    Login
                  </Link>
                  <Link
                    to="/register"
                    onClick={closeMenu}
                    className="block px-4 py-3 text-lg text-white bg-violet-600 rounded-xl text-center mt-2"
                  >
                    Get Started
                  </Link>
                </>
              )}
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </>
  );
};

export default Navbar;
