import { act, render, screen, within } from "@testing-library/react";
import { motionValue, useScroll } from "framer-motion";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { ResidenceGallery } from "@/components/residence/residence-gallery";

vi.mock("framer-motion", async (importOriginal) => {
  const actual = await importOriginal<typeof import("framer-motion")>();
  return {
    ...actual,
    useScroll: vi.fn(),
  };
});

const mockedUseScroll = vi.mocked(useScroll);

function setReducedMotion(matches: boolean) {
  vi.spyOn(window, "matchMedia").mockImplementation(
    (query: string) =>
      ({
        matches: query.includes("prefers-reduced-motion") && matches,
        media: query,
        onchange: null,
        addEventListener: vi.fn(),
        removeEventListener: vi.fn(),
        dispatchEvent: vi.fn(),
        addListener: vi.fn(),
        removeListener: vi.fn(),
      }) as MediaQueryList,
  );
}

describe("ResidenceGallery", () => {
  beforeEach(() => {
    mockedUseScroll.mockReset();
  });

  afterEach(() => {
    vi.restoreAllMocks();
  });

  it("marks the first room as the current step and announces its description", () => {
    setReducedMotion(false);
    const progress = motionValue(0);
    mockedUseScroll.mockReturnValue({ scrollYProgress: progress } as ReturnType<typeof useScroll>);

    render(<ResidenceGallery />);

    const roomList = screen.getByRole("list", { name: "Residence rooms" });
    const rooms = within(roomList).getAllByRole("listitem");

    expect(rooms).toHaveLength(4);
    expect(rooms[0]).toHaveAttribute("aria-current", "step");
    expect(rooms[1]).not.toHaveAttribute("aria-current");
    expect(screen.getByRole("status")).toHaveAttribute("aria-live", "polite");
  });

  it("moves the current step when gallery progress advances", () => {
    setReducedMotion(false);
    const progress = motionValue(0);
    mockedUseScroll.mockReturnValue({ scrollYProgress: progress } as ReturnType<typeof useScroll>);

    render(<ResidenceGallery />);

    act(() => progress.set(2 / 3));

    const roomList = screen.getByRole("list", { name: "Residence rooms" });
    const rooms = within(roomList).getAllByRole("listitem");

    expect(rooms[0]).not.toHaveAttribute("aria-current");
    expect(rooms[2]).toHaveAttribute("aria-current", "step");
  });

  it("uses a static four-room gallery when reduced motion is preferred", () => {
    setReducedMotion(true);

    render(<ResidenceGallery />);

    expect(screen.getByTestId("static-residence-gallery")).toBeInTheDocument();
    expect(screen.queryByTestId("scroll-residence-gallery")).not.toBeInTheDocument();
    expect(screen.getAllByRole("figure")).toHaveLength(4);
    expect(screen.getByRole("heading", { name: "Steps" })).toBeInTheDocument();
    expect(screen.getByRole("heading", { name: "Pool" })).toBeInTheDocument();
  });
});
