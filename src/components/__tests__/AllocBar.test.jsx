import { describe, it, expect } from "vitest";
import { render } from "@testing-library/react";
import { AllocBar } from "../AllocBar";

describe("AllocBar", () => {
  it("renders the progress bar container", () => {
    const { container } = render(
      <AllocBar currentPct={0.5} targetPct={0.5} color="amber" />,
    );
    expect(container.firstChild).toHaveClass("rounded-full");
    expect(container.firstChild).toHaveClass("bg-slate-800");
  });

  it("displays current allocation at correct width", () => {
    const { container } = render(
      <AllocBar currentPct={0.5} targetPct={0.5} color="amber" />,
    );
    const bar = container.querySelector(".bg-amber-500");
    expect(bar).toHaveStyle({ width: "50%" });
  });

  it("displays target marker at correct position", () => {
    const { container } = render(
      <AllocBar currentPct={0.3} targetPct={0.5} color="amber" />,
    );
    const marker = container.querySelector(".bg-slate-300");
    expect(marker).toHaveStyle({ left: "50%" });
  });

  it("applies opacity when over allocated", () => {
    const { container } = render(
      <AllocBar currentPct={0.6} targetPct={0.5} color="amber" />,
    );
    const bar = container.querySelector(".bg-amber-500");
    expect(bar).toHaveClass("opacity-60");
  });

  it("clamps current percentage to 0-1 range", () => {
    const { container } = render(
      <AllocBar currentPct={1.5} targetPct={0.5} color="amber" />,
    );
    const bar = container.querySelector(".bg-amber-500");
    expect(bar).toHaveStyle({ width: "100%" });
  });

  it("supports different colors", () => {
    const { container: amber } = render(
      <AllocBar currentPct={0.5} targetPct={0.5} color="amber" />,
    );
    expect(amber.querySelector(".bg-amber-500")).toBeInTheDocument();

    const { container: blue } = render(
      <AllocBar currentPct={0.5} targetPct={0.5} color="violet" />,
    );
    expect(blue.querySelector(".bg-violet-500")).toBeInTheDocument();
  });
});
