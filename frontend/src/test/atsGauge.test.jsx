import { describe, it, expect } from "vitest";
import { render, screen } from "@testing-library/react";
import { AtsGauge } from "@/components/dashboard/AtsGauge";

describe("AtsGauge", () => {
  it("keeps readout labels inside the SVG coordinate system above the delta pill", () => {
    const { container } = render(<AtsGauge score={94} delta={-3} />);

    const gaugeSvg = screen.getByRole("img", { name: /ATS score 94 out of 100/i });
    const label = screen.getByText("ATS SCORE");
    const sublabel = screen.getByText("out of 100");
    const deltaPill = screen.getByText(/-3 vs last analysis/i);

    expect(gaugeSvg).toContainElement(label);
    expect(gaugeSvg).toContainElement(sublabel);
    expect(gaugeSvg).not.toContainElement(deltaPill);
    expect(container.querySelector("linearGradient")?.id).toBeTruthy();
  });

  it("assigns unique SVG gradient IDs when multiple gauges render together", () => {
    const { container } = render(
      <>
        <AtsGauge score={90} delta={2} />
        <AtsGauge score={75} delta={0} />
      </>
    );

    const ids = Array.from(container.querySelectorAll("linearGradient")).map((el) => el.id);
    expect(ids).toHaveLength(2);
    expect(new Set(ids).size).toBe(2);
  });
});
