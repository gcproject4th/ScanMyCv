import { describe, it, expect, vi } from "vitest";
import { render, screen } from "@testing-library/react";
import { MemoryRouter, Route, Routes } from "react-router-dom";
import { VersionStack } from "@/components/dashboard/VersionStack";
import { ScoreBreakdown } from "@/components/analysis/ScoreBreakdown";
import { HeroDashboardPreview } from "@/components/landing/HeroDashboardPreview";
import { Card } from "@/components/ui/Card";
import { PageHeader } from "@/components/layout/PageHeader";
import { AppShell } from "@/components/layout/AppShell";

vi.mock("@/context/AuthContext", () => ({
  useAuth: () => ({
    user: { name: "Daksh", email: "daksh@example.com" },
    logout: vi.fn(),
  }),
}));

vi.mock("@/context/ThemeContext", () => ({
  useTheme: () => ({ theme: "dark", toggle: vi.fn() }),
}));

vi.mock("@/hooks/useAnalytics", () => ({
  useHistory: () => ({ data: { events: [] } }),
}));

vi.mock("@/hooks/useResumes", () => ({
  useResumesList: () => ({ data: [] }),
}));

vi.mock("@/routes", () => ({
  prefetchRoute: {},
}));

describe("Mobile responsiveness layout contracts", () => {
  it("stacks VersionStack vertically on mobile before restoring row layout on sm+", () => {
    const versions = [
      { id: "v1", label: "V1", score: 74, title: "V1 — Upload" },
      { id: "v2", label: "V2", score: 96, title: "V2 — Rewrite pass" },
      { id: "v3", label: "V3", score: 96, title: "V3 — Rewrite pass" },
    ];

    render(
      <MemoryRouter>
        <VersionStack versions={versions} resumeId="r1" resumeTitle="Backendengineer" />
      </MemoryRouter>
    );

    const v1Pill = screen.getByText("V1").closest("div")?.parentElement;
    expect(v1Pill?.className).toContain("w-full");
    expect(v1Pill?.className).toContain("sm:flex-1");
    expect(v1Pill?.className).toContain("min-w-0");

    const progressionContainer = v1Pill?.parentElement;
    expect(progressionContainer?.className).toContain("flex-col");
    expect(progressionContainer?.className).toContain("sm:flex-row");
    expect(progressionContainer?.className).toContain("sm:items-stretch");
  });

  it("uses a 2-column ScoreBreakdown metric grid on small phones", () => {
    const { container } = render(
      <ScoreBreakdown
        breakdown={{ keywords: 20, formatting: 22, impact: 18, clarity: 24 }}
      />
    );

    const grid = container.querySelector(".grid");
    expect(grid?.className).toContain("grid-cols-2");
    expect(grid?.className).toContain("sm:grid-cols-4");
  });

  it("adds overflow-x-clip, safe bottom-bar clearance, and min-w-0 containment in AppShell and Card", () => {
    const { container } = render(
      <MemoryRouter initialEntries={["/dashboard"]}>
        <Routes>
          <Route element={<AppShell />}>
            <Route
              path="/dashboard"
              element={
                <>
                  <PageHeader title="Dashboard" actions={<button type="button">Action</button>} />
                  <Card>Content</Card>
                </>
              }
            />
          </Route>
        </Routes>
      </MemoryRouter>
    );

    const outerWrapper = container.firstElementChild;
    const main = container.querySelector("main");
    const card = screen.getByText("Content");

    expect(outerWrapper?.className).toContain("overflow-x-clip");
    expect(main?.className).toContain("px-4");
    expect(main?.className).toContain("pb-[calc(5.5rem+env(safe-area-inset-bottom))]");
    expect(card.className).toContain("min-w-0");
  });

  it("stacks HeroDashboardPreview cards cleanly below sm instead of overlapping", () => {
    const { container } = render(<HeroDashboardPreview />);
    const root = container.firstElementChild;
    expect(root?.className).toContain("flex-col");
    expect(root?.className).toContain("sm:block");
  });
});
