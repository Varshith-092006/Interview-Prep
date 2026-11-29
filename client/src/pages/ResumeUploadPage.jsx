import { useState } from "react";
import { motion } from "framer-motion";
import toast from "react-hot-toast";
import api from "../services/api";
import usePolling from "../hooks/usePolling";
import { Card, Page, PageHeader, PrimaryButton } from "../components/ui";

const MAX_SIZE_MB = 5;
const ALLOWED_EXT = [".pdf", ".docx"];

// Same rules the server enforces, checked early for a faster error message.
const validateFile = (file) => {
  const name = file.name.toLowerCase();
  if (!ALLOWED_EXT.some((ext) => name.endsWith(ext))) return "Only PDF or DOCX files are supported";
  if (file.size > MAX_SIZE_MB * 1024 * 1024) return `File is too large (max ${MAX_SIZE_MB} MB)`;
  return null;
};

const Section = ({ title, children }) => (
  <div className="glass-strong rounded-xl p-6">
    <h2 className="text-base font-semibold mb-4">{title}</h2>
    {children}
  </div>
);

const Tags = ({ items, style }) => (
  <div className="flex flex-wrap gap-2">
    {items.map((item, i) => (
      <span key={i} className={`px-3 py-1.5 rounded-lg text-xs font-medium border ${style}`}>
        {item}
      </span>
    ))}
  </div>
);

const ScoreBar = ({ score = 0 }) => {
  const color = score >= 80 ? "bg-green-400" : score >= 60 ? "bg-yellow-400" : "bg-red-400";
  return (
    <div className="w-full h-2 rounded-full bg-white/[0.06] overflow-hidden">
      <motion.div
        initial={{ width: 0 }}
        animate={{ width: `${Math.min(score, 100)}%` }}
        transition={{ duration: 1.5, ease: "easeOut" }}
        className={`h-full rounded-full ${color}`}
      />
    </div>
  );
};

// The AI analysis shown after a successful upload.
const AnalysisResult = ({ analysis }) => (
  <motion.div initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} className="mt-10 space-y-6">
    <div className="glass-strong rounded-xl p-6">
      <div className="flex items-center justify-between mb-4">
        <h2 className="text-base font-semibold">ATS Score</h2>
        <span className="text-3xl font-bold gradient-text">{analysis.atsScore}</span>
      </div>
      <ScoreBar score={analysis.atsScore} />
    </div>

    {analysis.skills.length > 0 && (
      <Section title="Skills">
        <Tags items={analysis.skills} style="bg-violet-500/10 text-violet-300 border-violet-500/15" />
      </Section>
    )}

    {analysis.technologies.length > 0 && (
      <Section title="Technologies">
        <Tags items={analysis.technologies} style="bg-cyan-500/10 text-cyan-300 border-cyan-500/15" />
      </Section>
    )}

    {analysis.experience.length > 0 && (
      <Section title="Experience">
        <div className="space-y-4">
          {analysis.experience.map((exp, i) => (
            <div key={i} className="border-l-2 border-violet-500/30 pl-4 py-1">
              <h3 className="text-sm font-semibold">{exp.role}</h3>
              <p className="text-xs text-gray-400 mb-2">
                {exp.company} • {exp.duration}
              </p>
              <ul className="space-y-1">
                {exp.description.map((line, j) => (
                  <li key={j} className="text-xs text-gray-300 list-disc ml-4 leading-relaxed">
                    {line}
                  </li>
                ))}
              </ul>
            </div>
          ))}
        </div>
      </Section>
    )}

    {analysis.projects.length > 0 && (
      <Section title="Projects">
        <div className="grid md:grid-cols-2 gap-4">
          {analysis.projects.map((project, i) => (
            <div key={i} className="bg-white/[0.03] border border-white/[0.06] rounded-lg p-4">
              <h3 className="text-sm font-semibold text-cyan-300 mb-1.5">{project.name}</h3>
              <p className="text-xs text-gray-400 leading-relaxed">{project.summary}</p>
            </div>
          ))}
        </div>
      </Section>
    )}

    <div className="grid md:grid-cols-2 gap-4">
      {analysis.strengths.length > 0 && (
        <Section title="Strengths">
          <ul className="space-y-2">
            {analysis.strengths.map((s, i) => (
              <li key={i} className="text-sm text-gray-300 flex gap-2">
                <span className="text-green-400 shrink-0">✓</span> {s}
              </li>
            ))}
          </ul>
        </Section>
      )}
      {analysis.weaknesses.length > 0 && (
        <Section title="Weaknesses">
          <ul className="space-y-2">
            {analysis.weaknesses.map((w, i) => (
              <li key={i} className="text-sm text-gray-300 flex gap-2">
                <span className="text-red-400 shrink-0">✗</span> {w}
              </li>
            ))}
          </ul>
        </Section>
      )}
    </div>
  </motion.div>
);

const ResumeUploadPage = () => {
  const [file, setFile] = useState(null);
  const [uploading, setUploading] = useState(false);
  const [dragActive, setDragActive] = useState(false);
  const [resumeId, setResumeId] = useState(null);

  // Analysis runs in the background on the server; poll until it is ready or failed.
  const { data } = usePolling(resumeId ? `/resumes/${resumeId}` : null, {
    isDone: (res) => res.resume?.status !== "processing",
  });
  const resume = resumeId ? data?.resume : null;
  const analyzing = uploading || resume?.status === "processing" || (resumeId && !resume);
  const analysis = resume?.status === "ready" ? { ...resume.parsedData, atsScore: resume.atsScore } : null;

  const selectFile = (selected) => {
    if (!selected) return;
    const error = validateFile(selected);
    if (error) return toast.error(error);
    setFile(selected);
    setResumeId(null);
  };

  const handleUpload = async () => {
    setUploading(true);
    try {
      const formData = new FormData();
      formData.append("resume", file);
      const { data } = await api.post("/resumes", formData);
      setResumeId(data.resume._id);
    } catch (error) {
      toast.error(error.response?.data?.message || "Resume upload failed");
    } finally {
      setUploading(false);
    }
  };

  return (
    <Page width="max-w-3xl">
      <PageHeader
        eyebrow="Resume"
        title="Upload Resume"
        subtitle="Get an AI-powered ATS analysis and personalized interview questions."
        color="text-cyan-400"
      />

      <Card delay={0.1} className="p-6 md:p-8">
        {/* Drop zone */}
        <div
          onDragOver={(e) => {
            e.preventDefault();
            setDragActive(true);
          }}
          onDragLeave={() => setDragActive(false)}
          onDrop={(e) => {
            e.preventDefault();
            setDragActive(false);
            selectFile(e.dataTransfer.files?.[0]);
          }}
          className={`border-2 border-dashed rounded-xl p-10 md:p-14 text-center transition ${
            dragActive
              ? "border-violet-500/50 bg-violet-500/5"
              : "border-white/[0.08] hover:border-white/[0.15]"
          }`}
        >
          <div className="text-4xl mb-4 opacity-40">📄</div>
          <p className="text-sm text-gray-400 mb-2">
            Drag & drop your resume, or{" "}
            <label className="text-violet-400 cursor-pointer hover:underline">
              browse
              <input
                type="file"
                accept=".pdf,.docx"
                onChange={(e) => selectFile(e.target.files[0])}
                className="hidden"
              />
            </label>
          </p>
          <p className="text-xs text-gray-600">PDF or DOCX, up to {MAX_SIZE_MB} MB</p>

          {file && (
            <div className="mt-6 px-4 py-2.5 rounded-lg bg-white/[0.04] border border-white/[0.08] inline-flex items-center gap-2">
              <span className="text-violet-400">📎</span>
              <span className="text-sm text-gray-300 truncate max-w-[250px]">{file.name}</span>
            </div>
          )}
        </div>

        <PrimaryButton
          onClick={handleUpload}
          disabled={!file || analyzing}
          loading={analyzing}
          loadingText="Analyzing..."
          className="mt-6 py-4"
        >
          Upload & Analyze
        </PrimaryButton>

        {resume?.status === "failed" && (
          <div className="mt-6 p-4 rounded-xl bg-red-500/10 border border-red-500/20 text-red-300 text-sm">
            {resume.error || "We couldn't analyze this resume."}
          </div>
        )}

        {analysis && <AnalysisResult analysis={analysis} />}
      </Card>
    </Page>
  );
};

export default ResumeUploadPage;
