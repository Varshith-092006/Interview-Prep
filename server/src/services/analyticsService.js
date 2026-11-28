// Turns a user's interviews + feedback reports into dashboard statistics.

const { MODES } = require("../constants");

const round1 = (n) => Math.round(n * 10) / 10;
const average = (nums) => (nums.length ? round1(nums.reduce((a, b) => a + b, 0) / nums.length) : 0);

// `interviews` must be sorted oldest first.
const buildAnalytics = (interviews, feedbacks) => {
  // Only interviews with a feedback report count as scored, so unfinished
  // or ungraded interviews (score 0) don't drag the averages down.
  const gradedIds = new Set(feedbacks.map((f) => String(f.interview)));
  const scored = interviews.filter((i) => gradedIds.has(String(i._id)));
  const scores = scored.map((i) => i.score || 0);

  const modeCounts = {};
  interviews.forEach((i) => {
    modeCounts[i.mode] = (modeCounts[i.mode] || 0) + 1;
  });
  const mostPracticedMode = interviews.length
    ? MODES.reduce((best, mode) => ((modeCounts[mode] || 0) > (modeCounts[best] || 0) ? mode : best))
    : null;

  return {
    totalInterviews: interviews.length,
    completedInterviews: interviews.filter((i) => i.status === "Completed").length,
    scoredInterviews: scored.length,
    averageScore: average(scores),
    bestScore: scores.length ? Math.max(...scores) : 0,
    mostPracticedMode,

    // Score trend: the last 20 graded interviews.
    recentScores: scored.slice(-20).map((i) => ({
      date: new Date(i.createdAt).toLocaleDateString("en-US", { month: "short", day: "numeric" }),
      score: i.score || 0,
      mode: i.mode,
    })),

    topicAnalytics: MODES.map((mode) => {
      const ofMode = scored.filter((i) => i.mode === mode);
      return { mode, score: average(ofMode.map((i) => i.score || 0)), count: ofMode.length };
    }),

    // Points gained from the first graded interview to the latest one.
    improvement: scores.length >= 2 ? round1(scores[scores.length - 1] - scores[0]) : 0,

    // Real skill dimensions, averaged from the AI feedback reports.
    radarData: [
      { skill: "Technical", score: average(feedbacks.map((f) => f.technicalScore || 0)) },
      { skill: "Communication", score: average(feedbacks.map((f) => f.communicationScore || 0)) },
      { skill: "Confidence", score: average(feedbacks.map((f) => f.confidenceScore || 0)) },
    ],
  };
};

module.exports = { buildAnalytics };
