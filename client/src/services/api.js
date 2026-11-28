// Axios instance for the backend. Adds the login token to every request and
// logs the user out automatically if the server says the token is invalid.

import axios from "axios";
import useAuthStore from "../store/authStore";

const api = axios.create({
  baseURL: import.meta.env.VITE_API_URL, // e.g. http://localhost:5000/api
});

api.interceptors.request.use((config) => {
  const token = useAuthStore.getState().token;
  if (token) config.headers.Authorization = `Bearer ${token}`;
  return config;
});

api.interceptors.response.use(
  (response) => response,
  (error) => {
    // A 401 from login/register just means wrong credentials, not an expired session.
    const isLoginCall = /^\/auth\/(login|register|forgot|reset)/.test(error.config?.url || "");
    if (error.response?.status === 401 && !isLoginCall && useAuthStore.getState().token) {
      useAuthStore.getState().logout(); // ProtectedRoute then redirects to /login
    }
    return Promise.reject(error);
  }
);

export default api;
