import { useState } from "react";
import { useNavigate } from "react-router-dom";
import { motion } from "framer-motion";
import toast from "react-hot-toast";
import Skeleton from "react-loading-skeleton";
import api from "../services/api";
import useFetch from "../hooks/useFetch";
import { Page, PageHeader } from "../components/ui";
import { MODES, DIFFICULTIES } from "../constants";

const filterClass =
  "bg-white/[0.03] border border-white/[0.08] rounded-xl px-4 py-3 text-sm text-white outline-none focus:border-violet-500/40 transition-all duration-300";

const STATUS_STYLES = {
  Completed: "bg-green-500/10 text-green-400 border-green-500/20",
  Active: "bg-yellow-500/10 text-yellow-400 border-yellow-500/20",
  Pending: "bg-gray-500/10 text-gray-400 border-gray-500/20",
};

const SORTERS = {
  latest: (a, b) => new Date(b.createdAt) - new Date(a.createdAt),
  oldest: (a, b) => new Date(a.createdAt) - new Date(b.createdAt),
  highestScore: (a, b) => (b.score || 0) - (a.score || 0),
};

const DashboardPage = () => {
  const navigate = useNavigate();
  const {
    data: interviews,
    setData: setInterviews,
    loading,
  } = useFetch("/interviews", (res) => res.interviews, "Failed to load interviews");

  const [search, setSearch] = useState("");
  const [status, setStatus] = useState("All");
  const [difficulty, setDifficulty] = useState("All");
  const [mode, setMode] = useState("All");
  const [sortBy, setSortBy] = useState("latest");

  const toggleBookmark = async (e, id) => {
    e.stopPropagation(); // don't open the card
    try {
      const { data } = await api.put(`/interviews/${id}/bookmark`);
      setInterviews((prev) => prev.map((i) => (i._id === id ? { ...i, bookmarked: data.bookmarked } : i)));
    } catch {
      toast.error("Bookmark failed");
    }
  };

  // Finished interviews open their report; unfinished ones resume the interview.
  const openInterview = (interview) =>
    navigate(interview.status === "Completed" ? `/feedback/${interview._id}` : `/interview/${interview._id}`);

  if (loading) {
    return (
      <Page>
        <Skeleton height={50} className="mb-10" />
        <div className="grid md:grid-cols-2 xl:grid-cols-3 gap-4">
          {[...Array(6)].map((_, i) => (
            <Skeleton key={i} height={160} borderRadius={16} />
          ))}
        </div>
      </Page>
    );
  }

  const visible = (interviews || [])
    .filter(
      (i) =>
        i.role?.toLowerCase().includes(search.toLowerCase()) &&
        (status === "All" || i.status === status) &&
        (difficulty === "All" || i.difficulty === difficulty) &&
        (mode === "All" || i.mode === mode)
    )
    .sort(SORTERS[sortBy]);

  return (
    <Page>
      <div className="flex flex-col md:flex-row justify-between gap-6 md:items-start">
        <PageHeader eyebrow="Overview" title="Dashboard" subtitle="Track your AI interview progress." />
        <button
          onClick={() => navigate("/create-interview")}
          className="px-6 py-3 rounded-xl bg-white text-black text-sm font-semibold hover:bg-gray-100 transition self-start mb-8 md:mb-0"
        >
          + New Interview
        </button>
      </div>

      {/* Filters */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3 mb-8">
        <input
          placeholder="Search role..."
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          className={filterClass}
        />
        <select value={status} onChange={(e) => setStatus(e.target.value)} className={filterClass}>
          <option value="All">All Status</option>
          {Object.keys(STATUS_STYLES).map((s) => (
            <option key={s}>{s}</option>
          ))}
        </select>
        <select value={difficulty} onChange={(e) => setDifficulty(e.target.value)} className={filterClass}>
          <option value="All">All Difficulty</option>
          {DIFFICULTIES.map((d) => (
            <option key={d}>{d}</option>
          ))}
        </select>
        <select value={mode} onChange={(e) => setMode(e.target.value)} className={filterClass}>
          <option value="All">All Modes</option>
          {MODES.map((m) => (
            <option key={m}>{m}</option>
          ))}
        </select>
        <select value={sortBy} onChange={(e) => setSortBy(e.target.value)} className={filterClass}>
          <option value="latest">Latest</option>
          <option value="oldest">Oldest</option>
          <option value="highestScore">Highest Score</option>
        </select>
      </div>

      {visible.length === 0 && (
        <div className="glass rounded-2xl p-16 text-center">
          <div className="text-5xl mb-4 opacity-30">🎙️</div>
          <h2 className="text-2xl font-bold mb-3">No Interviews Found</h2>
          <p className="text-gray-500 text-sm mb-6">Start your first AI voice interview.</p>
          <button
            onClick={() => navigate("/create-interview")}
            className="px-6 py-3 rounded-xl bg-white text-black text-sm font-semibold hover:bg-gray-100 transition"
          >
            Create Interview
          </button>
        </div>
      )}

      {/* Interview cards */}
      <div className="grid md:grid-cols-2 xl:grid-cols-3 gap-4">
        {visible.map((interview, index) => (
          <motion.div
            key={interview._id}
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.4, delay: index * 0.05 }}
            onClick={() => openInterview(interview)}
            className="glass rounded-2xl p-6 cursor-pointer hover:bg-white/[0.04] transition border border-white/[0.04] hover:border-white/[0.08]"
          >
            <div className="flex justify-between items-start mb-5">
              <div>
                <span className="inline-block mb-3 px-3 py-1 rounded-lg text-[11px] font-medium bg-violet-500/10 text-violet-400 border border-violet-500/20">
                  🎙️ {interview.mode}
                </span>
                <h2 className="text-lg font-semibold mb-1">{interview.role}</h2>
                <p className="text-xs text-gray-500">
                  {interview.difficulty} · {interview.seniority}
                </p>
              </div>
              <button
                onClick={(e) => toggleBookmark(e, interview._id)}
                aria-label={interview.bookmarked ? "Remove bookmark" : "Bookmark interview"}
                className="text-xl opacity-50 hover:opacity-100 transition"
              >
                {interview.bookmarked ? "⭐" : "☆"}
              </button>
            </div>

            <div className="flex items-center justify-between pt-4 border-t border-white/[0.04]">
              <span
                className={`px-3 py-1 rounded-lg text-[11px] font-medium border ${STATUS_STYLES[interview.status]}`}
              >
                {interview.status}
              </span>
              {interview.score > 0 && (
                <span className="text-sm font-semibold text-violet-400">{interview.score}/10</span>
              )}
              <span className="text-[11px] text-gray-600">
                {new Date(interview.createdAt).toLocaleDateString()}
              </span>
            </div>
          </motion.div>
        ))}
      </div>
    </Page>
  );
};

export default DashboardPage;
