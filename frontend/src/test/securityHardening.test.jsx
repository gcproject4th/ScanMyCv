import { describe, it, expect, vi } from "vitest";
import { render, screen } from "@testing-library/react";
import { MemoryRouter, Route, Routes } from "react-router-dom";
import { safeHttpUrl, safeEmail } from "@/lib/utils";
import Export from "@/pages/Export";
import * as resumeHooks from "@/hooks/useResumes";

vi.mock("@/context/AuthContext", () => ({
  useAuth: () => ({ user: { _id: "u1", name: "Daksh", email: "daksh@test.com" }, loading: false }),
}));

vi.mock("@/context/UIContext", () => ({
  useToast: () => ({ success: vi.fn(), error: vi.fn(), info: vi.fn() }),
}));

vi.mock("@/hooks/useResumes", () => ({
  useResume: vi.fn(),
  useFullVersion: vi.fn(),
}));

describe("Security hardening helpers & Export XSS guard", () => {
  it("allows only http/https URLs and rejects javascript:, data:, and vbscript:", () => {
    expect(safeHttpUrl("https://github.com/daksh")).toBe("https://github.com/daksh");
    expect(safeHttpUrl("http://example.com/cv")).toBe("http://example.com/cv");
    expect(safeHttpUrl("linkedin.com/in/daksh")).toBe("https://linkedin.com/in/daksh");
    expect(safeHttpUrl("javascript:alert(1)")).toBe("");
    expect(safeHttpUrl("JAVASCRIPT:alert(1)")).toBe("");
    expect(safeHttpUrl("data:text/html,<script>alert(1)</script>")).toBe("");
    expect(safeHttpUrl("vbscript:msgbox(1)")).toBe("");
  });

  it("validates email addresses before building mailto links", () => {
    expect(safeEmail("daksh@example.com")).toBe("daksh@example.com");
    expect(safeEmail("bad@example.com\r\nbcc:victim@test.com")).toBe("");
    expect(safeEmail("not-an-email")).toBe("");
  });

  it("renders unsafe javascript: resume links as plain text instead of clickable anchors", () => {
    resumeHooks.useResume.mockReturnValue({
      isLoading: false,
      error: null,
      data: {
        resume: { _id: "r1", title: "CV", currentVersion: "v1" },
        versions: [{ _id: "v1", label: "V1", sourceType: "upload" }],
      },
    });
    resumeHooks.useFullVersion.mockReturnValue({
      isLoading: false,
      error: null,
      data: {
        _id: "v1",
        label: "V1",
        sourceType: "upload",
        parsedSections: {
          basics: {
            name: "Alice",
            email: "alice@example.com",
            links: [
              { label: "EvilLink", url: "javascript:alert(document.cookie)" },
              { label: "GitHub", url: "https://github.com/alice" },
            ],
          },
        },
      },
    });

    render(
      <MemoryRouter initialEntries={["/resumes/r1/export"]}>
        <Routes>
          <Route path="/resumes/:id/export" element={<Export />} />
        </Routes>
      </MemoryRouter>
    );

    const evilEl = screen.getByText("EvilLink");
    expect(evilEl.tagName).toBe("SPAN");
    expect(evilEl.closest("a")).toBeNull();

    const ghEl = screen.getByRole("link", { name: "GitHub" });
    expect(ghEl.getAttribute("href")).toBe("https://github.com/alice");
    expect(ghEl.getAttribute("rel")).toContain("noopener");
  });
});
