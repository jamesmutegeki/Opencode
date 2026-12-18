import { fireEvent, render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, describe, expect, it, vi } from "vitest";

import { StoneHouseScrollHero } from "@/components/residence/stone-house-scroll-hero";
import { FILM } from "@/lib/residence-data";

vi.mock("@/lib/grain", () => ({ createGrainTile: vi.fn(() => null) }));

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

afterEach(() => {
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
});

describe("StoneHouseScrollHero", () => {
  it("renders the film, opening heading, and muted sound control", () => {
    setReducedMotion(false);
    render(<StoneHouseScrollHero />);

    expect(screen.getByRole("heading", { level: 1 })).toHaveTextContent(
      "Built from the ground itself.",
    );
    expect(screen.getByText("James Stone Residence")).toBeInTheDocument();

    const video = screen.getByTestId("residence-film");
    expect(video).toHaveAttribute("poster", FILM.poster);
    expect(video).toHaveAttribute("preload", "metadata");
    expect(video).toHaveProperty("muted", true);
    expect(video.querySelector('source[type="video/webm"]')).toHaveAttribute("src", FILM.webm);
    expect(video.querySelector('source[type="video/mp4"]')).toHaveAttribute("src", FILM.mp4);

    expect(screen.getByRole("button", { name: /Turn on ambient sound/ })).toHaveAttribute(
      "aria-pressed",
      "false",
    );
  });

  it("does not fetch audio before the visitor enables sound", () => {
    setReducedMotion(false);
    const fetchSpy = vi.spyOn(globalThis, "fetch");
    render(<StoneHouseScrollHero />);

    expect(fetchSpy).not.toHaveBeenCalled();
  });

  it("reports unavailable audio without breaking the hero", async () => {
    setReducedMotion(false);
    vi.stubGlobal("AudioContext", undefined);
    const user = userEvent.setup();
    render(<StoneHouseScrollHero />);

    await user.click(screen.getByRole("button", { name: /Turn on ambient sound/ }));

    expect(await screen.findByText("Sound unavailable")).toBeInTheDocument();
    expect(screen.getByRole("heading", { level: 1 })).toBeInTheDocument();
  });

  it("keeps the readable poster when the film fails", () => {
    setReducedMotion(false);
    render(<StoneHouseScrollHero />);

    fireEvent.error(screen.getByTestId("residence-film"));

    expect(screen.getByTestId("residence-poster")).toBeVisible();
    expect(screen.getByRole("heading", { level: 1 })).toBeVisible();
  });

  it("uses a held still and house link for reduced motion", () => {
    setReducedMotion(true);
    render(<StoneHouseScrollHero />);

    expect(screen.queryByTestId("residence-film")).not.toBeInTheDocument();
    expect(screen.queryByRole("button", { name: /ambient sound/i })).not.toBeInTheDocument();
    expect(screen.getByTestId("reduced-motion-still")).toHaveAttribute(
      "src",
      FILM.reducedMotionStill,
    );
    expect(screen.getByRole("link", { name: "Explore the house" })).toHaveAttribute(
      "href",
      "#stone-house-details",
    );
  });

  it("does not throw when the media query API is unavailable", () => {
    vi.stubGlobal("matchMedia", undefined);
    expect(() => render(<StoneHouseScrollHero />)).not.toThrow();
  });
});
