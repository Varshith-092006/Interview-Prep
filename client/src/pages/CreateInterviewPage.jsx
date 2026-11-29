import { useState } from "react";
import { useNavigate } from "react-router-dom";
import toast from "react-hot-toast";
import Skeleton from "react-loading-skeleton";
import api from "../services/api";
import useFetch from "../hooks/useFetch";
import { Card, Page, PageHeader, PrimaryButton } from "../components/ui";
import { MODES, DIFFICULTIES, SENIORITIES, inputClass, labelClass } from "../constants";

// A labelled <select> built from a list of options.
const Select = ({ label, name, value, options, onChange }) => (
  <div>
    <label className={labelClass}>{label}</label>
    <select name={name} value={value} onChange={onChange} className={inputClass}>
      {options.map((o) => (
        <option key={o}>{o}</option>
      ))}
    </select>
  </div>
);

const CreateInterviewPage = () => {
  const navigate = useNavigate();
  const { data: resumes, loading: resumesLoading } = useFetch(
    "/resumes",
    (res) => res.resumes,
    "Failed to load resumes"
  );

  const [form, setForm] = useState({
    role: "",
    seniority: "Junior",
    difficulty: "Medium",
    mode: "Technical",
    totalQuestions: 5,
    resumeId: "",
  });
  const [creating, setCreating] = useState(false);

  const handleChange = (e) => setForm({ ...form, [e.target.name]: e.target.value });

  const handleCreate = async () => {
    const role = form.role.trim();
    const totalQuestions = Number(form.totalQuestions);

    if (!role) return toast.error("Please enter a role");
    if (!Number.isInteger(totalQuestions) || totalQuestions < 1 || totalQuestions > 20) {
      return toast.error("Questions must be a whole number from 1 to 20");
    }

    setCreating(true);
    try {
      const { data } = await api.post("/interviews", { ...form, role, totalQuestions });
      navigate(`/interview/${data.interview._id}`);
    } catch (error) {
      toast.error(error.response?.data?.message || "Interview creation failed");
      setCreating(false);
    }
  };

  return (
    <Page width="max-w-3xl">
      <PageHeader
        eyebrow="Voice Interview"
        title="Create Interview"
        subtitle="Configure your AI voice interview session."
      />

      <Card delay={0.1} className="p-6 md:p-8 space-y-6">
        <div>
          <label className={labelClass}>Resume (optional, personalizes the questions)</label>
          {resumesLoading ? (
            <Skeleton height={50} borderRadius={12} />
          ) : (
            <select name="resumeId" value={form.resumeId} onChange={handleChange} className={inputClass}>
              <option value="">Continue without resume</option>
              {(resumes || [])
                .filter((r) => !r.status || r.status === "ready")
                .map((r) => (
                  <option key={r._id} value={r._id}>
                    {r.originalName} — ATS {r.atsScore}
                  </option>
                ))}
            </select>
          )}
        </div>

        <div>
          <label className={labelClass}>Target Role</label>
          <input
            name="role"
            value={form.role}
            onChange={handleChange}
            placeholder="e.g., Full Stack Developer"
            className={inputClass}
          />
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          <Select
            label="Seniority"
            name="seniority"
            value={form.seniority}
            options={SENIORITIES}
            onChange={handleChange}
          />
          <Select
            label="Difficulty"
            name="difficulty"
            value={form.difficulty}
            options={DIFFICULTIES}
            onChange={handleChange}
          />
          <Select label="Mode" name="mode" value={form.mode} options={MODES} onChange={handleChange} />
          <div>
            <label className={labelClass}>Questions</label>
            <input
              type="number"
              min={1}
              max={20}
              name="totalQuestions"
              value={form.totalQuestions}
              onChange={handleChange}
              className={inputClass}
            />
          </div>
        </div>

        <PrimaryButton onClick={handleCreate} loading={creating} loadingText="Preparing..." className="py-4">
          🎙️ Start Voice Interview
        </PrimaryButton>
      </Card>
    </Page>
  );
};

export default CreateInterviewPage;
