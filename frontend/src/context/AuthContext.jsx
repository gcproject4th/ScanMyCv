import { createContext, useContext, useEffect, useState, useCallback } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { authApi } from "@/api/auth";

const AuthContext = createContext(null);

export function AuthProvider({ children }) {
  const [user, setUser] = useState(null);
  const [loading, setLoading] = useState(true);
  const [sessionChecked, setSessionChecked] = useState(false);
  const queryClient = useQueryClient();

  const refresh = useCallback(async () => {
    try {
      const data = await authApi.me();
      setUser(data.user ?? null);
    } catch {
      setUser(null);
    } finally {
      setSessionChecked(true);
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    let hasToken;
    try {
      hasToken = Boolean(localStorage.getItem("scanmycv_token"));
    } catch {
      hasToken = false;
    }

    // Avoid firing a speculative 401 console error for guests on the marketing landing page;
    // protected routes still trigger refresh() once if a cookie-only session exists.
    if (!hasToken && typeof window !== "undefined" && window.location.pathname === "/") {
      setLoading(false);
      return;
    }

    refresh();
  }, [refresh]);

  const login = useCallback(async (credentials) => {
    const data = await authApi.login(credentials);
    if (data.token) {
      localStorage.setItem("scanmycv_token", data.token);
    }
    setUser(data.user);
    setSessionChecked(true);
    // Clear old query cache to avoid showing stale data from a previous session
    queryClient.clear();
    return data.user;
  }, [queryClient]);

  const register = useCallback(async (payload) => {
    const data = await authApi.register(payload);
    if (data.token) {
      localStorage.setItem("scanmycv_token", data.token);
    }
    setUser(data.user);
    setSessionChecked(true);
    queryClient.clear();
    return data.user;
  }, [queryClient]);

  const updateProfile = useCallback(async (payload) => {
    const data = await authApi.updateProfile(payload);
    setUser(data.user);
    return data.user;
  }, []);

  const logout = useCallback(() => {
    // 1. Optimistic synchronous session cleanup: instant UI responsiveness
    try {
      localStorage.removeItem("scanmycv_token");
    } catch {
      // Gracefully handle storage errors in restricted contexts
    }
    setUser(null);
    queryClient.clear();

    // 2. Non-blocking background session invalidation on server
    return authApi.logout().catch((err) => {
      console.warn("Background logout sync:", err?.message || err);
    });
  }, [queryClient]);

  const deleteAccount = useCallback(async () => {
    await authApi.deleteAccount();
    try {
      localStorage.removeItem("scanmycv_token");
    } catch {
      // Gracefully handle storage errors
    }
    setUser(null);
    queryClient.clear();
  }, [queryClient]);

  return (
    <AuthContext.Provider
      value={{ user, loading, sessionChecked, login, register, logout, refresh, updateProfile, deleteAccount }}
    >
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error("useAuth must be used inside AuthProvider");
  return ctx;
}
