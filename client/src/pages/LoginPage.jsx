import { useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import toast from "react-hot-toast";
import api from "../services/api";
import useAuthStore from "../store/authStore";
import AuthLayout from "../components/AuthLayout";
import { PasswordInput, PrimaryButton } from "../components/ui";
import { inputClass } from "../constants";

// Sign-in form, which can switch to a "forgot password" form.
const LoginPage = () => {
  const navigate = useNavigate();
  const setAuth = useAuthStore((state) => state.setAuth);

  const [form, setForm] = useState({ email: "", password: "" });
  const [loading, setLoading] = useState(false);
  const [forgotMode, setForgotMode] = useState(false);
  const [resetSent, setResetSent] = useState(false);

  const handleChange = (e) => setForm({ ...form, [e.target.name]: e.target.value });

  const handleSubmit = async (e) => {
    e.preventDefault();
    setLoading(true);
    try {
      if (forgotMode) {
        await api.post("/auth/forgot-password", { email: form.email });
        setResetSent(true);
      } else {
        const { data } = await api.post("/auth/login", form);
        setAuth(data.user, data.token);
        toast.success("Login successful");
        navigate("/dashboard");
      }
    } catch (error) {
      toast.error(error.response?.data?.message || "Something went wrong");
    } finally {
      setLoading(false);
    }
  };

  const backToLogin = () => {
    setForgotMode(false);
    setResetSent(false);
  };

  return (
    <AuthLayout
      title={forgotMode ? "Reset Password" : "Welcome back"}
      subtitle={
        forgotMode
          ? "Enter your email to receive a password reset link."
          : "Sign in to continue your preparation."
      }
    >
      {resetSent ? (
        <div className="space-y-6">
          <div className="p-4 rounded-xl bg-green-500/10 border border-green-500/20 text-green-400 text-sm">
            If an account exists for <strong>{form.email}</strong>, a reset link is on its way. Please check
            your inbox.
          </div>
          <button
            onClick={backToLogin}
            className="w-full bg-white/5 text-white border border-white/10 py-3.5 rounded-xl font-semibold text-sm hover:bg-white/10 transition"
          >
            Back to Login
          </button>
        </div>
      ) : (
        <form onSubmit={handleSubmit} className="space-y-4">
          <input
            type="email"
            name="email"
            placeholder="Email"
            value={form.email}
            onChange={handleChange}
            className={inputClass}
            required
          />

          {!forgotMode && (
            <div>
              <PasswordInput
                name="password"
                placeholder="Password"
                value={form.password}
                onChange={handleChange}
                required
              />
              <div className="flex justify-end mt-2">
                <button
                  type="button"
                  onClick={() => setForgotMode(true)}
                  className="text-xs text-violet-400 hover:text-violet-300 transition"
                >
                  Forgot password?
                </button>
              </div>
            </div>
          )}

          <PrimaryButton
            type="submit"
            loading={loading}
            loadingText={forgotMode ? "Sending..." : "Signing in..."}
            className="mt-2"
          >
            {forgotMode ? "Send Reset Link" : "Sign In"}
          </PrimaryButton>

          {forgotMode && (
            <button
              type="button"
              onClick={backToLogin}
              className="w-full text-gray-400 py-2 text-sm hover:text-white transition"
            >
              Back to Login
            </button>
          )}
        </form>
      )}

      {!forgotMode && (
        <p className="text-gray-500 text-center mt-8 text-sm">
          Don't have an account?{" "}
          <Link to="/register" className="text-violet-400 hover:text-violet-300 transition">
            Create one
          </Link>
        </p>
      )}
    </AuthLayout>
  );
};

export default LoginPage;
