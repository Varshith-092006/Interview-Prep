import { useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import toast from "react-hot-toast";
import api from "../services/api";
import useAuthStore from "../store/authStore";
import AuthLayout from "../components/AuthLayout";
import { PasswordInput, PrimaryButton } from "../components/ui";
import { inputClass } from "../constants";

const RegisterPage = () => {
  const navigate = useNavigate();
  const setAuth = useAuthStore((state) => state.setAuth);

  const [form, setForm] = useState({ name: "", email: "", password: "" });
  const [loading, setLoading] = useState(false);

  const handleChange = (e) => setForm({ ...form, [e.target.name]: e.target.value });

  const handleSubmit = async (e) => {
    e.preventDefault();
    setLoading(true);
    try {
      const { data } = await api.post("/auth/register", form);
      setAuth(data.user, data.token);
      toast.success("Account created successfully");
      navigate("/dashboard");
    } catch (error) {
      toast.error(error.response?.data?.message || "Registration failed");
    } finally {
      setLoading(false);
    }
  };

  return (
    <AuthLayout
      title="Create account"
      subtitle="Start preparing with AI-powered interviews."
      glow="bg-cyan-600/10"
    >
      <form onSubmit={handleSubmit} className="space-y-4">
        <input
          name="name"
          placeholder="Full Name"
          value={form.name}
          onChange={handleChange}
          className={inputClass}
          required
        />
        <input
          type="email"
          name="email"
          placeholder="Email"
          value={form.email}
          onChange={handleChange}
          className={inputClass}
          required
        />
        <PasswordInput
          name="password"
          placeholder="Password (min. 8 characters)"
          value={form.password}
          onChange={handleChange}
          minLength={8}
          required
        />
        <PrimaryButton type="submit" loading={loading} loadingText="Creating...">
          Create Account
        </PrimaryButton>
      </form>

      <p className="text-gray-500 text-center mt-8 text-sm">
        Already have an account?{" "}
        <Link to="/login" className="text-violet-400 hover:text-violet-300 transition">
          Sign in
        </Link>
      </p>
    </AuthLayout>
  );
};

export default RegisterPage;
