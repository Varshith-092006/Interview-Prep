// Global login state. The token is kept in localStorage so it survives a refresh;
// the user profile is reloaded from /auth/me by App.jsx.

import { create } from "zustand";

const readToken = () => {
  try {
    return localStorage.getItem("token");
  } catch {
    return null;
  }
};

const useAuthStore = create((set) => ({
  user: null,
  token: readToken(),

  setAuth: (user, token) => {
    localStorage.setItem("token", token);
    set({ user, token });
  },

  setUser: (user) => set({ user }),

  logout: () => {
    localStorage.removeItem("token");
    set({ user: null, token: null });
  },
}));

export default useAuthStore;
