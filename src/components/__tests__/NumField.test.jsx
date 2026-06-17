import { describe, it, expect, vi } from "vitest";
import { render, screen, fireEvent } from "@testing-library/react";
import { NumField } from "../NumField";

describe("NumField", () => {
  it("renders an input field", () => {
    render(<NumField value={100} onChange={vi.fn()} />);
    const input = screen.getByRole("spinbutton");
    expect(input).toBeInTheDocument();
    expect(input).toHaveAttribute("type", "number");
  });

  it("displays the value correctly", () => {
    render(<NumField value={100.5} onChange={vi.fn()} />);
    expect(screen.getByRole("spinbutton")).toHaveValue(100.5);
  });

  it("calls onChange with parsed number on blur", () => {
    const onChange = vi.fn();
    render(<NumField value={100} onChange={onChange} />);

    const input = screen.getByRole("spinbutton");
    fireEvent.change(input, { target: { value: "150.5" } });
    fireEvent.blur(input);

    expect(onChange).toHaveBeenCalledWith(150.5);
  });

  it("calls onChange with 0 for invalid input on blur", () => {
    const onChange = vi.fn();
    render(<NumField value={100} onChange={onChange} />);

    const input = screen.getByRole("spinbutton");
    fireEvent.change(input, { target: { value: "abc" } });
    fireEvent.blur(input);

    expect(onChange).toHaveBeenCalledWith(0);
  });

  it("displays suffix when provided", () => {
    render(<NumField value={100} onChange={vi.fn()} suffix="EGP" />);
    expect(screen.getByText("EGP")).toBeInTheDocument();
  });

  it("applies custom className", () => {
    const { container } = render(
      <NumField value={100} onChange={vi.fn()} className="custom-class" />,
    );
    expect(container.firstChild).toHaveClass("custom-class");
  });

  it("updates display when value prop changes", () => {
    const { rerender } = render(<NumField value={100} onChange={vi.fn()} />);
    expect(screen.getByRole("spinbutton")).toHaveValue(100);

    rerender(<NumField value={200} onChange={vi.fn()} />);
    expect(screen.getByRole("spinbutton")).toHaveValue(200);
  });

  it("has correct step attribute for decimals", () => {
    const { rerender } = render(
      <NumField value={100} onChange={vi.fn()} decimals={2} />,
    );
    expect(screen.getByRole("spinbutton")).toHaveAttribute("step", "0.01");

    rerender(<NumField value={100} onChange={vi.fn()} decimals={0} />);
    expect(screen.getByRole("spinbutton")).toHaveAttribute("step", "1");
  });
});
