import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it, vi } from "vitest";

import { SoundToggle, type SoundStatus } from "@/components/residence/sound-toggle";

describe("SoundToggle", () => {
  it("starts muted and exposes its pressed state", () => {
    render(<SoundToggle status="off" onToggle={vi.fn()} />);

    const button = screen.getByRole("button", { name: /Turn on ambient sound/ });
    expect(button).toHaveAttribute("aria-pressed", "false");
    expect(button).toHaveTextContent("Sound off");
  });

  it("calls the toggle handler when activated", async () => {
    const user = userEvent.setup();
    const onToggle = vi.fn();
    render(<SoundToggle status="off" onToggle={onToggle} />);

    await user.click(screen.getByRole("button", { name: /Turn on ambient sound/ }));

    expect(onToggle).toHaveBeenCalledOnce();
  });

  it.each([
    ["loading", "Loading sound", true],
    ["on", "Sound on", false],
    ["unavailable", "Sound unavailable", true],
  ] as const)("renders the %s state", (status: SoundStatus, label: string, disabled: boolean) => {
    render(<SoundToggle status={status} onToggle={vi.fn()} />);

    const button = screen.getByRole("button", { name: /ambient sound/i });
    expect(button).toHaveTextContent(label);
    if (disabled) {
      expect(button).toBeDisabled();
    } else {
      expect(button).toBeEnabled();
    }
  });
});
