import { describe, it, expect, vi } from "vitest";
import { render, screen } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import { Sidebar } from "@/components/layout/Sidebar";

vi.mock("@/context/AuthContext", () => ({
  useAuth: () => ({
    user: { name: "Daksh", email: "daksh@example.com" },
    logout: vi.fn(),
  }),
}));

vi.mock("@/routes", () => ({
  prefetchRoute: {},
}));

describe("Sidebar logo alignment", () => {
  it("matches the collapsed brand link width to the 48px AILogo so it centers cleanly", () => {
    render(
      <MemoryRouter initialEntries={["/dashboard"]}>
        <Sidebar />
      </MemoryRouter>
    );

    const brandLink = screen.getByTitle("ScanMyCV Home");
    const logoWrapper = brandLink.firstElementChild;

    expect(brandLink.className).toContain("w-12");
    expect(brandLink.className).not.toContain("w-14");
    expect(logoWrapper?.className).toContain("w-12");
  });
});
