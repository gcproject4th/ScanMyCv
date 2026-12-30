import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";
import { render, waitFor } from "@testing-library/react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { MemoryRouter } from "react-router-dom";
import { HowItWorks } from "@/components/landing/HowItWorks";
import { AuthProvider } from "@/context/AuthContext";
import { authApi } from "@/api/auth";

vi.mock("@/api/auth", () => ({
  authApi: {
    me: vi.fn(),
    login: vi.fn(),
    register: vi.fn(),
    logout: vi.fn(),
    updateProfile: vi.fn(),
    deleteAccount: vi.fn(),
  },
}));

describe("Lighthouse regression guards", () => {
  const originalPath = window.location.pathname;

  beforeEach(() => {
    localStorage.clear();
    vi.clearAllMocks();
  });

  afterEach(() => {
    window.history.replaceState({}, "", originalPath);
  });

  it("HowItWorks contains no buttons without an accessible name", () => {
    const { container } = render(
      <MemoryRouter>
        <HowItWorks />
      </MemoryRouter>
    );

    const buttons = Array.from(container.querySelectorAll("button"));
    for (const btn of buttons) {
      const label =
        btn.getAttribute("aria-label") ||
        btn.getAttribute("aria-labelledby") ||
        btn.getAttribute("title") ||
        btn.textContent?.trim();
      expect(Boolean(label)).toBe(true);
    }
  });

  it("AuthProvider skips speculative /auth/me on / when no token is stored", async () => {
    window.history.replaceState({}, "", "/");
    const qc = new QueryClient();

    render(
      <QueryClientProvider client={qc}>
        <AuthProvider>
          <div>Landing</div>
        </AuthProvider>
      </QueryClientProvider>
    );

    await waitFor(() => {
      expect(authApi.me).not.toHaveBeenCalled();
    });
  });

  it("AuthProvider calls /auth/me on / when a session token is present", async () => {
    window.history.replaceState({}, "", "/");
    localStorage.setItem("scanmycv_token", "valid-session-token");
    authApi.me.mockResolvedValue({ user: { _id: "u1", name: "Daksh" } });
    const qc = new QueryClient();

    render(
      <QueryClientProvider client={qc}>
        <AuthProvider>
          <div>Landing</div>
        </AuthProvider>
      </QueryClientProvider>
    );

    await waitFor(() => {
      expect(authApi.me).toHaveBeenCalledTimes(1);
    });
  });
});
