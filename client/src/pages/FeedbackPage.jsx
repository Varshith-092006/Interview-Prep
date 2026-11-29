import { useState } from "react";
import { useParams } from "react-router-dom";
import { motion } from "framer-motion";
import toast from "react-hot-toast";
import Skeleton from "react-loading-skeleton";
import api from "../services/api";
import usePolling from "../hooks/usePolling";
import { Card, EmptyState, Page, PageHeader, PrimaryButton, Spinner } from "../components/ui";

// Circular 0–10 score indicator.
const ScoreRing = ({ score = 0, label, color }) => {
  const circumference = 2 * Math.PI * 42;
  const offset = circumference - (Math.min(score, 10) / 10) * circumference;

  return (
    <div className="flex flex-col items-center gap-3">
      <div className="relative w-28 h-28">
        <svg className="w-full h-full -rotate-90" viewBox="0 0 100 100">
          <circle cx="50" cy="50" r="42" stroke="rgba(255,255,255,0.05)" strokeWidth="4" fill="none" />
          <motion.circle
            cx="50"
            cy="50"
            r="42"
            stroke={color}
            strokeWidth="4"
            fill="none"
            strokeLinecap="round"
            strokeDasharray={circumference}
            initial={{ strokeDashoffset: circumference }}
            animate={{ strokeDashoffset: offset }}
            transition={{ duration: 1.5, ease: "easeOut" }}
          />
        </svg>
        <span className="absolute inset-0 flex items-center justify-center text-2xl font-bold">{score}</span>
      </div>
      <span className="text-xs font-medium text-gray-400">{label}</span>
    </div>
  );
};

// A titled list with a colored dot and an icon per item.
const BulletList = ({ title, items = [], dot, icon, iconColor, emptyText }) => (
  <div>
    <div className="flex items-center gap-2 mb-4">
      <span className={`w-2 h-2 rounded-full ${dot}`} />
      <h2 className="text-base font-semibold">{title}</h2>
    </div>
    <ul className="space-y-2.5">
      {items.length === 0 && <li className="text-sm text-gray-500">{emptyText}</li>}
      {items.map((item, i) => (
        <li key={i} className="text-sm text-gray-300 leading-6 flex gap-2">
          <span className={`${iconColor} shrink-0`}>{icon}</span>
          {item}
        </li>
      ))}
    </ul>
  </div>
);

const FeedbackPage = () => {
  const { id } = useParams();
  // Grading runs in the background on the server; poll while it is pending.
  const { data, setData, loading, restart } = usePolling(`/feedback/${id}`, {
    isDone: (res) => res.status !== "pending",
    interval: 3000,
  });
  const [retrying, setRetrying] = useState(false);
  const feedback = data?.feedback;
  const status = data?.status;

  // Queue grading again, e.g. after it failed.
  const retry = async () => {
    setRetrying(true);
    try {
      await api.post(`/feedback/${id}`);
      setData({ status: "pending" });
      restart();
    } catch (error) {
      toast.error(error.response?.data?.message || "Could not start grading");
    } finally {
      setRetrying(false);
    }
  };

  if (loading) {
    return (
      <Page width="max-w-5xl">
        <Skeleton height={50} className="mb-10" />
        <Skeleton height={180} borderRadius={16} className="mb-6" />
        <Skeleton height={120} borderRadius={16} count={3} className="mb-4" />
      </Page>
    );
  }

  if (status === "pending") {
    return (
      <EmptyState
        icon="⏳"
        title="Grading your interview"
        text="Our AI is reviewing your answers. This usually takes under a minute, and this page updates on its own."
      >
        <div className="flex justify-center">
          <Spinner className="border-white/20 border-t-white" />
        </div>
      </EmptyState>
    );
  }

  if (status === "no_answers") {
    return <EmptyState icon="🔇" title="Nothing to grade" text={data.message} />;
  }

  if (!feedback) {
    return (
      <EmptyState
        icon="📋"
        title={status === "failed" ? "Grading failed" : "No report yet"}
        text={data?.message || "This interview may not have been completed yet."}
      >
        <PrimaryButton onClick={retry} loading={retrying} loadingText="Starting..." className="px-6">
          Generate feedback
        </PrimaryButton>
      </EmptyState>
    );
  }

  return (
    <Page width="max-w-5xl">
      <PageHeader
        eyebrow="Report"
        title="Interview Feedback"
        subtitle="AI-generated evaluation of your performance."
      />

      <Card delay={0.1} className="p-8 mb-8">
        <div className="flex flex-wrap justify-center gap-12">
          <ScoreRing score={feedback.technicalScore} label="Technical" color="#8b5cf6" />
          <ScoreRing score={feedback.communicationScore} label="Communication" color="#22d3ee" />
          <ScoreRing score={feedback.confidenceScore} label="Confidence" color="#ec4899" />
        </div>
      </Card>

      {feedback.overallFeedback && (
        <Card delay={0.2} className="p-6 md:p-8 mb-6">
          <h2 className="text-lg font-semibold mb-4">Overall Feedback</h2>
          <p className="text-sm text-gray-300 leading-7">{feedback.overallFeedback}</p>
        </Card>
      )}

      <div className="grid md:grid-cols-2 gap-4 mb-6">
        <Card delay={0.25} className="p-6">
          <BulletList
            title="Strengths"
            items={feedback.strengths}
            dot="bg-green-400"
            icon="✓"
            iconColor="text-green-400"
            emptyText="No strengths listed"
          />
        </Card>
        <Card delay={0.3} className="p-6">
          <BulletList
            title="Weaknesses"
            items={feedback.weaknesses}
            dot="bg-red-400"
            icon="✗"
            iconColor="text-red-400"
            emptyText="No weaknesses listed"
          />
        </Card>
      </div>

      {feedback.recommendations?.length > 0 && (
        <Card delay={0.35} className="p-6 mb-10">
          <BulletList
            title="Recommendations"
            items={feedback.recommendations}
            dot="bg-cyan-400"
            icon="→"
            iconColor="text-cyan-400"
          />
        </Card>
      )}

      <h2 className="text-xl font-bold mb-6">Per Question Analysis</h2>
      <div className="space-y-4">
        {(feedback.perQuestionFeedback || []).map((q, index) => (
          <details key={q._id || index} className="glass rounded-2xl overflow-hidden group">
            <summary className="p-6 cursor-pointer flex items-center justify-between hover:bg-white/[0.02] transition">
              <div className="flex items-center gap-4">
                <span className="text-xs font-mono text-gray-500 w-6">
                  {String(index + 1).padStart(2, "0")}
                </span>
                <span className="text-sm font-medium line-clamp-1">{q.question}</span>
              </div>
              <div className="flex items-center gap-3 shrink-0 ml-4">
                <span className="px-3 py-1 rounded-lg text-[11px] font-medium bg-violet-500/10 text-violet-400 border border-violet-500/20">
                  {q.score || 0}/10
                </span>
                <span className="text-gray-500 group-open:rotate-180 transition-transform">▾</span>
              </div>
            </summary>

            <div className="px-6 pb-6 space-y-5 border-t border-white/[0.04] pt-5">
              <div>
                <p className="text-xs uppercase tracking-wider text-cyan-400 mb-2">Your Answer</p>
                <p className="text-sm text-gray-300 leading-6">
                  {q.answerTranscript || "No answer recorded."}
                </p>
              </div>
              {q.feedback && (
                <div>
                  <p className="text-xs uppercase tracking-wider text-violet-400 mb-2">AI Feedback</p>
                  <p className="text-sm text-gray-300 leading-6">{q.feedback}</p>
                </div>
              )}
              <div className="grid md:grid-cols-2 gap-4">
                {q.strengths?.length > 0 && (
                  <BulletList
                    title="Strengths"
                    items={q.strengths}
                    dot="bg-green-400"
                    icon="✓"
                    iconColor="text-green-400"
                  />
                )}
                {(q.improvements?.length ? q.improvements : q.weaknesses)?.length > 0 && (
                  <BulletList
                    title="Improvements"
                    items={q.improvements?.length ? q.improvements : q.weaknesses}
                    dot="bg-red-400"
                    icon="→"
                    iconColor="text-red-400"
                  />
                )}
              </div>
            </div>
          </details>
        ))}
      </div>
    </Page>
  );
};

export default FeedbackPage;
