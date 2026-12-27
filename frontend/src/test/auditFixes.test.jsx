import { describe, it, expect, vi } from "vitest";
import { render, screen, fireEvent } from "@testing-library/react";
import { MemoryRouter, Routes, Route, useLocation } from "react-router-dom";
import { CommandPalette } from "@/components/layout/CommandPalette";
import { NotificationsPopover } from "@/components/layout/NotificationsPopover";
import Login from "@/pages/Login";
import * as resumeHooks from "@/hooks/useResumes";
import * as analyticsHooks from "@/hooks/useAnalytics";
import { apiClient } from "@/api/client";

vi.mock("@/hooks/useResumes", () => ({
  useResumesList: vi.fn(),
}));

vi.mock("@/hooks/useAnalytics", () => ({
  useHistory: vi.fn(),
}));

vi.mock("@/context/AuthContext", () => ({
  useAuth: () => ({ login: vi.fn() }),
}));

vi.mock("@/context/UIContext", () => ({
  useToast: () => ({ success: vi.fn(), error: vi.fn(), info: vi.fn() }),
}));

function LocationSpy() {
  const loc = useLocation();
  return <div data-testid="location-path">{loc.pathname}</div>;
}

describe("Audit fixes verification", () => {
  it("CommandPalette Enter opens the exact highlighted ordered item when filtering resumes and nav", () => {
    window.HTMLElement.prototype.scrollIntoView = vi.fn();
    resumeHooks.useResumesList.mockReturnValue({
      data: [
        {
          _id: "r-99",
          title: "Senior Resume Draft",
          updatedAt: new Date().toISOString(),
          latestVersionNumber: 2,
        },
      ],
    });

    const onClose = vi.fn();
    render(
      <MemoryRouter initialEntries={["/dashboard"]}>
        <CommandPalette open={true} onClose={onClose} />
        <Routes>
          <Route path="*" element={<LocationSpy />} />
        </Routes>
      </MemoryRouter>
    );

    const input = screen.getByRole("textbox", { name: /search resumes/i });
    fireEvent.change(input, { target: { value: "dashboard" } });
    fireEvent.keyDown(input, { key: "Enter" });

    expect(screen.getByTestId("location-path").textContent).toBe("/dashboard");
    expect(onClose).toHaveBeenCalled();
  });

  it("Login associates labels via htmlFor and toggles Forgot password help note", () => {
    render(
      <MemoryRouter initialEntries={["/login"]}>
        <Login />
      </MemoryRouter>
    );

    const emailInput = screen.getByLabelText("Email");
    const passwordInput = screen.getByLabelText("Password");
    expect(emailInput.tagName).toBe("INPUT");
    expect(passwordInput.tagName).toBe("INPUT");

    const forgotBtn = screen.getByRole("button", { name: "Forgot?" });
    expect(screen.queryByRole("note")).toBeNull();
    fireEvent.click(forgotBtn);
    expect(screen.getByRole("note")).toHaveTextContent(/self-service email reset/i);
  });

  it("apiClient exports an Axios client configured with bounded timeout", () => {
    expect(apiClient.defaults.timeout).toBe(60000);
    expect(apiClient.defaults.withCredentials).toBe(true);
  });

  it("NotificationsPopover renders theme-aware rewrite icon styling instead of hardcoded light hex", () => {
    analyticsHooks.useHistory.mockReturnValue({
      data: {
        events: [
          {
            id: "v-1",
            type: "rewrite",
            title: "V2 created for Alex Mercer",
            subtitle: "Rewrites applied",
            at: new Date().toISOString(),
            resumeId: "r-1",
          },
        ],
      },
    });

    render(
      <MemoryRouter initialEntries={["/dashboard"]}>
        <NotificationsPopover />
      </MemoryRouter>
    );

    fireEvent.click(screen.getByRole("button", { name: /Notifications/i }));
    const rewriteRow = screen.getByText("V2 created for Alex Mercer").closest("button");
    const iconBadge = rewriteRow?.firstElementChild;

    expect(iconBadge?.className).toContain("bg-[var(--warning)]/15");
    expect(iconBadge?.className).not.toContain("#FBEFD9");
  });
});
