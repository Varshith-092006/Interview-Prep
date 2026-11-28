import { useEffect } from "react";
import { BrowserRouter, Route, Routes } from "react-router-dom";
import api from "./services/api";
import useAuthStore from "./store/authStore";
import Navbar from "./components/Navbar";
import ProtectedRoute from "./components/ProtectedRoute";

import LandingPage from "./pages/LandingPage";
import LoginPage from "./pages/LoginPage";
import RegisterPage from "./pages/RegisterPage";
import ResetPasswordPage from "./pages/ResetPasswordPage";
import DashboardPage from "./pages/DashboardPage";
import ResumeUploadPage from "./pages/ResumeUploadPage";
import CreateInterviewPage from "./pages/CreateInterviewPage";
import InterviewPage from "./pages/InterviewPage";
import FeedbackPage from "./pages/FeedbackPage";
import AnalyticsPage from "./pages/AnalyticsPage";
import ProfilePage from "./pages/ProfilePage";

const PUBLIC_ROUTES = [
  { path: "/", page: <LandingPage /> },
  { path: "/login", page: <LoginPage /> },
  { path: "/register", page: <RegisterPage /> },
  { path: "/reset-password/:token", page: <ResetPasswordPage /> },
];

// These pages require login.
const PRIVATE_ROUTES = [
  { path: "/dashboard", page: <DashboardPage /> },
  { path: "/resume-upload", page: <ResumeUploadPage /> },
  { path: "/create-interview", page: <CreateInterviewPage /> },
  { path: "/interview/:id", page: <InterviewPage /> },
  { path: "/feedback/:id", page: <FeedbackPage /> },
  { path: "/analytics", page: <AnalyticsPage /> },
  { path: "/profile", page: <ProfilePage /> },
];

// After a page refresh only the token survives (in localStorage), so reload the
// user's profile once. An invalid token gets logged out by the api interceptor.
const useRestoreUser = () => {
  const { token, user, setUser } = useAuthStore();

  useEffect(() => {
    if (!token || user) return;
    let cancelled = false;
    api
      .get("/auth/me")
      .then(({ data }) => !cancelled && setUser(data.user))
      .catch((error) => console.error("Failed to restore session:", error));
    return () => {
      cancelled = true;
    };
  }, [token, user, setUser]);
};

const App = () => {
  useRestoreUser();

  return (
    <BrowserRouter>
      <Navbar />
      <Routes>
        {PUBLIC_ROUTES.map(({ path, page }) => (
          <Route key={path} path={path} element={page} />
        ))}
        {PRIVATE_ROUTES.map(({ path, page }) => (
          <Route key={path} path={path} element={<ProtectedRoute>{page}</ProtectedRoute>} />
        ))}
      </Routes>
    </BrowserRouter>
  );
};

export default App;
