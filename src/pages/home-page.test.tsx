import { render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";

import { HomePage } from "@/pages/home-page";

describe("HomePage", () => {
  it("presents the residence name in the hero", () => {
    render(<HomePage />);

    expect(screen.getByText(/james stone residence/i)).toBeInTheDocument();
  });
});
