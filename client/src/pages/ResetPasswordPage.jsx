import { useState } from "react";
import { Link, useNavigate, useParams } from "react-router-dom";
import toast from "react-hot-toast";
import api from "../services/api";
import AuthLayout from "../components/AuthLayout";
import { PasswordInput, PrimaryButton } from "../components/ui";

// Opened from the link in the password-reset email: /reset-password/:token
const ResetPasswordPage = () => {
  const { token } = useParams();
  const navigate = useNavigate();

  const [password, setPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [loading, setLoading] = useState(false);

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (password !== confirmPassword) {
      toast.error("Passwords do not match");
      return;
    }

    setLoading(true);
    try {
      await api.post(`/auth/reset-password/${token}`, { password });
      toast.success("Password reset! You can now log in.");
      navigate("/login");
    } catch (error) {
      toast.error(error.response?.data?.message || "Failed to reset password");
    } finally {
      setLoading(false);
    }
  };

  return (
    <AuthLayout title="Set New Password" subtitle="Enter your new password below.">
      <form onSubmit={handleSubmit} className="space-y-4">
        <PasswordInput
          placeholder="New Password"
          value={password}
          onChange={(e) => setPassword(e.target.value)}
          minLength={8}
          required
        />
        <PasswordInput
          placeholder="Confirm New Password"
          value={confirmPassword}
          onChange={(e) => setConfirmPassword(e.target.value)}
          minLength={8}
          required
        />
        <PrimaryButton type="submit" loading={loading} loadingText="Resetting..." className="mt-2">
          Save New Password
        </PrimaryButton>
      </form>

      <p className="text-gray-500 text-center mt-8 text-sm">
        Remembered your password?{" "}
        <Link to="/login" className="text-violet-400 hover:text-violet-300 transition">
          Sign in
        </Link>
      </p>
    </AuthLayout>
  );
};

export default ResetPasswordPage;
