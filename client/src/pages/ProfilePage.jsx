import { useState } from "react";
import toast from "react-hot-toast";
import Skeleton from "react-loading-skeleton";
import api from "../services/api";
import useAuthStore from "../store/authStore";
import { Card, Page, Spinner } from "../components/ui";

const fieldInputClass =
  "w-full bg-white/5 border border-white/10 rounded-lg px-3 py-1.5 text-sm text-white focus:outline-none focus:border-violet-500/50";

// One labelled box that shows a value, or an input while editing.
const Field = ({ label, name, type = "text", value, editing, onChange }) => (
  <div className="bg-white/[0.02] border border-white/5 rounded-xl p-4">
    <span className="block text-xs text-gray-500 mb-1">{label}</span>
    {editing ? (
      <input type={type} name={name} value={value} onChange={onChange} className={fieldInputClass} />
    ) : (
      <span className="text-sm text-gray-200">{value}</span>
    )}
  </div>
);

const ProfilePage = () => {
  const { user, setUser } = useAuthStore();
  const [editing, setEditing] = useState(false);
  const [form, setForm] = useState({ name: "", email: "" });
  const [saving, setSaving] = useState(false);

  // App.jsx loads the user after a refresh; show a skeleton until then.
  if (!user) {
    return (
      <Page width="max-w-2xl">
        <Skeleton height={400} borderRadius={16} />
      </Page>
    );
  }

  const startEditing = () => {
    setForm({ name: user.name, email: user.email });
    setEditing(true);
  };

  const handleSave = async () => {
    setSaving(true);
    try {
      const { data } = await api.put("/auth/me", form);
      setUser(data.user);
      setEditing(false);
      toast.success("Profile updated");
    } catch (error) {
      toast.error(error.response?.data?.message || "Failed to update profile");
    } finally {
      setSaving(false);
    }
  };

  const handleChange = (e) => setForm({ ...form, [e.target.name]: e.target.value });

  return (
    <Page width="max-w-2xl">
      <Card className="p-8">
        <h1 className="text-2xl font-semibold mb-8">Your Profile</h1>

        <div className="flex flex-col md:flex-row items-center md:items-start text-center md:text-left gap-6 mb-10">
          <div className="w-24 h-24 shrink-0 rounded-full bg-gradient-to-br from-violet-500/20 to-cyan-500/20 border border-white/10 flex items-center justify-center text-3xl font-bold">
            {user.name?.charAt(0).toUpperCase() || "U"}
          </div>
          <div>
            <h2 className="text-xl font-medium mb-1">{user.name}</h2>
            <p className="text-gray-400 text-sm">{user.email}</p>
          </div>
        </div>

        <h3 className="text-sm font-semibold text-gray-300 uppercase tracking-wider border-t border-white/5 pt-8 mb-6">
          Account Details
        </h3>
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          <Field
            label="Full Name"
            name="name"
            value={editing ? form.name : user.name}
            editing={editing}
            onChange={handleChange}
          />
          <Field
            label="Email Address"
            name="email"
            type="email"
            value={editing ? form.email : user.email}
            editing={editing}
            onChange={handleChange}
          />
        </div>

        <div className="mt-10 border-t border-white/5 pt-8 flex justify-end gap-3">
          {editing ? (
            <>
              <button
                onClick={() => setEditing(false)}
                disabled={saving}
                className="px-6 py-2.5 rounded-xl border border-white/10 text-sm font-medium text-gray-400 hover:text-white hover:bg-white/5 transition disabled:opacity-50"
              >
                Cancel
              </button>
              <button
                onClick={handleSave}
                disabled={saving}
                className="px-6 py-2.5 rounded-xl bg-violet-600 text-sm font-medium hover:bg-violet-500 transition disabled:opacity-50 flex items-center gap-2"
              >
                {saving && <Spinner className="border-white/30 border-t-white" />}
                {saving ? "Saving..." : "Save Changes"}
              </button>
            </>
          ) : (
            <button
              onClick={startEditing}
              className="px-6 py-2.5 rounded-xl bg-white/5 border border-white/10 text-sm font-medium hover:bg-white/10 transition"
            >
              Edit Profile
            </button>
          )}
        </div>
      </Card>
    </Page>
  );
};

export default ProfilePage;
