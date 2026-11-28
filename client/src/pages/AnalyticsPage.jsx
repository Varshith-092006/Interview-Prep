import {
  LineChart,
  Line,
  BarChart,
  Bar,
  RadarChart,
  Radar,
  PolarGrid,
  PolarAngleAxis,
  PolarRadiusAxis,
  XAxis,
  YAxis,
  Tooltip,
  CartesianGrid,
  ResponsiveContainer,
} from "recharts";
import Skeleton from "react-loading-skeleton";
import useFetch from "../hooks/useFetch";
import { Card, EmptyState, Page, PageHeader } from "../components/ui";

const axisProps = { tick: { fill: "#666", fontSize: 11 }, axisLine: false, tickLine: false };
const grid = <CartesianGrid strokeDasharray="3 3" stroke="rgba(255,255,255,0.04)" />;

const StatCard = ({ label, value, color, note }) => (
  <div className="glass rounded-2xl p-6 border border-white/[0.04]">
    <p className="text-xs text-gray-500 mb-2 uppercase tracking-wider">{label}</p>
    <p className={`text-3xl md:text-4xl font-bold ${color}`}>{value}</p>
    {note && <p className="text-xs text-gray-600 mt-2">{note}</p>}
  </div>
);

const ChartTooltip = ({ active, payload, label }) =>
  active && payload?.length ? (
    <div className="glass-strong rounded-lg px-4 py-3 text-xs">
      <p className="text-gray-400 mb-1">{label}</p>
      <p className="font-semibold text-white">{payload[0].value}</p>
    </div>
  ) : null;

const AnalyticsPage = () => {
  const { data: stats, loading } = useFetch("/analytics", (res) => res.analytics, "Failed to load analytics");

  if (loading) {
    return (
      <Page>
        <Skeleton height={50} className="mb-10" />
        <Skeleton height={400} borderRadius={16} />
      </Page>
    );
  }

  if (!stats) {
    return <EmptyState icon="📊" title="Analytics Unavailable" text="Please try again later." />;
  }

  const improvement = stats.improvement || 0;

  return (
    <Page>
      <PageHeader
        eyebrow="Insights"
        title="Analytics"
        subtitle="Track performance and identify improvement areas."
      />

      <div className="grid sm:grid-cols-2 xl:grid-cols-4 gap-4 mb-10">
        <StatCard label="Total Interviews" value={stats.totalInterviews} color="text-violet-400" />
        <StatCard label="Average Score" value={`${stats.averageScore}/10`} color="text-cyan-400" />
        <StatCard label="Best Score" value={`${stats.bestScore}/10`} color="text-pink-400" />
        <StatCard label="Most Practiced" value={stats.mostPracticedMode || "N/A"} color="text-green-400" />
      </div>

      {stats.scoredInterviews === 0 ? (
        <div className="glass rounded-2xl p-10 text-center">
          <div className="text-5xl mb-4 opacity-30">📊</div>
          <h2 className="text-2xl font-bold mb-3">No Graded Interviews Yet</h2>
          <p className="text-gray-500 text-sm">Complete an interview to see your score trends.</p>
        </div>
      ) : (
        <>
          <Card delay={0.2} className="p-6 md:p-8 mb-8">
            <h2 className="text-lg font-semibold mb-1">Score Trends</h2>
            <p className="text-xs text-gray-500 mb-8">Your last 20 graded interviews (out of 10)</p>
            <div className="w-full h-[300px] md:h-[400px]">
              <ResponsiveContainer width="100%" height="100%">
                <LineChart data={stats.recentScores}>
                  {grid}
                  <XAxis dataKey="date" {...axisProps} />
                  <YAxis domain={[0, 10]} {...axisProps} />
                  <Tooltip content={<ChartTooltip />} />
                  <Line
                    type="monotone"
                    dataKey="score"
                    stroke="#8b5cf6"
                    strokeWidth={2}
                    dot={{ fill: "#8b5cf6", r: 4 }}
                  />
                </LineChart>
              </ResponsiveContainer>
            </div>
          </Card>

          <div className="grid lg:grid-cols-2 gap-6 mb-8">
            <Card delay={0.3} className="p-6 md:p-8">
              <h2 className="text-lg font-semibold mb-1">Topic Performance</h2>
              <p className="text-xs text-gray-500 mb-5">Average score per interview mode</p>
              <div className="w-full h-[300px]">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart data={stats.topicAnalytics}>
                    {grid}
                    <XAxis dataKey="mode" {...axisProps} tick={{ fill: "#666", fontSize: 10 }} />
                    <YAxis domain={[0, 10]} {...axisProps} />
                    <Tooltip content={<ChartTooltip />} />
                    <Bar dataKey="score" fill="#8b5cf6" radius={[6, 6, 0, 0]} />
                  </BarChart>
                </ResponsiveContainer>
              </div>
            </Card>

            <Card delay={0.35} className="p-6 md:p-8">
              <h2 className="text-lg font-semibold mb-1">Skill Radar</h2>
              <p className="text-xs text-gray-500 mb-5">Average AI feedback scores (out of 10)</p>
              <div className="w-full h-[300px]">
                <ResponsiveContainer width="100%" height="100%">
                  <RadarChart data={stats.radarData}>
                    <PolarGrid stroke="rgba(255,255,255,0.06)" />
                    <PolarAngleAxis dataKey="skill" tick={{ fill: "#666", fontSize: 10 }} />
                    <PolarRadiusAxis angle={30} domain={[0, 10]} tick={false} axisLine={false} />
                    <Radar dataKey="score" stroke="#8b5cf6" fill="#8b5cf6" fillOpacity={0.2} />
                    <Tooltip content={<ChartTooltip />} />
                  </RadarChart>
                </ResponsiveContainer>
              </div>
            </Card>
          </div>

          <div className="grid md:grid-cols-2 gap-4">
            <StatCard
              label="Improvement"
              value={`${improvement > 0 ? "+" : ""}${improvement} pts`}
              color={improvement < 0 ? "text-red-400" : "text-green-400"}
              note="First graded interview vs. latest (out of 10)"
            />
            <StatCard label="Sessions Completed" value={stats.completedInterviews} color="text-violet-400" />
          </div>
        </>
      )}
    </Page>
  );
};

export default AnalyticsPage;
