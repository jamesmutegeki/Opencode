import { render, screen } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";

import { HomePage } from "@/pages/home-page";

vi.mock("@/lib/grain", () => ({ createGrainTile: vi.fn(() => null) }));

describe("HomePage", () => {
  it("presents the residence name in the hero", () => {
    render(<HomePage />);

    expect(screen.getByText(/james stone residence/i)).toBeInTheDocument();
    expect(screen.getByRole("link", { name: "Skip to main content" })).toHaveAttribute(
      "href",
      "#main-content",
    );
  });
});
