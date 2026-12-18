import { act, render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { motionValue, useScroll } from "framer-motion";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { StoneHouseScrollHero } from "@/components/residence/stone-house-scroll-hero";
import type { ResidenceAudioStatus } from "@/lib/residence-audio";

const audioStatusListeners = vi.hoisted(() => [] as Array<(status: ResidenceAudioStatus) => void>);

const audioEngine = {
  status: "idle" as const,
  enable: vi.fn(async () => ({ ok: true as const, status: "enabled" as const })),
  disable: vi.fn(),
  applyMix: vi.fn(),
  setFilmTime: vi.fn(),
  setProgress: vi.fn(),
  setActive: vi.fn(),
  dispose: vi.fn(),
};

vi.mock("@/lib/grain", () => ({ createGrainTile: vi.fn(() => null) }));

vi.mock("@/lib/residence-audio", () => ({
  createResidenceAudio: vi.fn(
    (config: { onStatusChange?: (status: ResidenceAudioStatus) => void }) => {
      if (config.onStatusChange) audioStatusListeners.push(config.onStatusChange);
      return audioEngine;
    },
  ),
}));

vi.mock("framer-motion", async (importOriginal) => {
  const actual = await importOriginal<typeof import("framer-motion")>();
  return { ...actual, useScroll: vi.fn() };
});

const mockedUseScroll = vi.mocked(useScroll);

function setNormalMotion() {
  vi.spyOn(window, "matchMedia").mockImplementation(
    (query: string) =>
      ({
        matches: false,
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

describe("StoneHouseScrollHero audio and CTA states", () => {
  beforeEach(() => {
    setNormalMotion();
    audioEngine.enable.mockClear();
    audioEngine.disable.mockClear();
    audioEngine.applyMix.mockClear();
    audioEngine.setFilmTime.mockClear();
    audioEngine.setProgress.mockClear();
    audioEngine.setActive.mockClear();
    audioEngine.dispose.mockClear();
    audioStatusListeners.length = 0;
    mockedUseScroll.mockReturnValue({
      scrollYProgress: motionValue(0),
    } as ReturnType<typeof useScroll>);
  });

  afterEach(() => {
    vi.restoreAllMocks();
  });

  it("turns sound on and off without an autoplay request", async () => {
    const user = userEvent.setup();
    render(<StoneHouseScrollHero />);

    const soundControl = screen.getByRole("button", { name: /Turn on ambient sound/ });
    await user.click(soundControl);

    expect(audioEngine.enable).toHaveBeenCalledOnce();
    expect(audioEngine.applyMix).toHaveBeenCalled();
    expect(audioEngine.setFilmTime).toHaveBeenCalled();
    expect(audioEngine.setProgress).toHaveBeenCalled();
    expect(audioEngine.setActive).toHaveBeenCalled();
    expect(screen.getByRole("button", { name: /Turn off ambient sound/ })).toHaveAttribute(
      "aria-pressed",
      "true",
    );
    expect(screen.getByText("Turn sound off")).toBeInTheDocument();

    await user.click(screen.getByRole("button", { name: /Turn off ambient sound/ }));

    expect(audioEngine.disable).toHaveBeenCalledOnce();
    expect(screen.getByRole("button", { name: /Turn on ambient sound/ })).toHaveAttribute(
      "aria-pressed",
      "false",
    );
  });

  it("disposes the audio engine when the hero unmounts", async () => {
    const user = userEvent.setup();
    const view = render(<StoneHouseScrollHero />);

    await user.click(screen.getByTestId("sound-toggle"));
    view.unmount();

    expect(audioEngine.dispose).toHaveBeenCalledOnce();
  });

  it("removes the faded sound invitation from the tab order and accessibility tree", async () => {
    const progress = motionValue(0);
    mockedUseScroll.mockReturnValue({
      scrollYProgress: progress,
    } as ReturnType<typeof useScroll>);
    const user = userEvent.setup();
    render(<StoneHouseScrollHero />);

    const invitation = screen.getByTestId("sound-invitation");
    expect(invitation).toHaveAccessibleName("Ambient sound Turn sound on");
    expect(invitation).toHaveAttribute("aria-hidden", "false");
    expect(invitation).toHaveAttribute("tabindex", "0");

    await user.click(invitation);
    expect(invitation).toHaveAccessibleName("Ambient sound Turn sound off");

    act(() => progress.set(0.2));
    await waitFor(() => expect(invitation).toHaveAttribute("aria-hidden", "true"));
    expect(invitation).toHaveAttribute("tabindex", "-1");
    expect(invitation).toBeDisabled();
    expect(
      screen.queryByRole("button", { name: /Ambient sound Turn sound/ }),
    ).not.toBeInTheDocument();
  });

  it("shows an engine failure in the sound controls", async () => {
    const user = userEvent.setup();
    render(<StoneHouseScrollHero />);

    await user.click(screen.getByTestId("sound-toggle"));
    expect(audioStatusListeners).toHaveLength(1);

    act(() => audioStatusListeners[0]?.("error"));

    await waitFor(() =>
      expect(screen.getByTestId("sound-toggle")).toHaveTextContent("Sound unavailable"),
    );
    expect(screen.getByTestId("sound-toggle")).toBeDisabled();
    expect(screen.getByTestId("sound-toggle")).toHaveAttribute("aria-pressed", "false");
  });

  it("keeps later chapter copy hidden until its scroll chapter", async () => {
    const progress = motionValue(0);
    mockedUseScroll.mockReturnValue({
      scrollYProgress: progress,
    } as ReturnType<typeof useScroll>);
    render(<StoneHouseScrollHero />);

    const lightSentence = screen.getByText(/Between stone/);
    const closingLine = screen.getByText("Made for the heat.");

    expect(lightSentence).toHaveStyle({ opacity: "0" });
    expect(closingLine).toHaveStyle({ opacity: "0" });

    act(() => progress.set(0.81));
    await waitFor(() => expect(lightSentence).toHaveStyle({ opacity: "1" }));

    act(() => progress.set(0.97));
    await waitFor(() => expect(closingLine).toHaveStyle({ opacity: "1" }));
  });

  it("reveals the house link only near the end of the hero", () => {
    const progress = motionValue(0);
    mockedUseScroll.mockReturnValue({
      scrollYProgress: progress,
    } as ReturnType<typeof useScroll>);
    render(<StoneHouseScrollHero />);

    const houseLink = screen.getByText("Explore the house").closest("a");
    expect(houseLink).not.toBeNull();
    expect(houseLink).toHaveAttribute("aria-hidden", "true");
    expect(houseLink).toHaveAttribute("tabindex", "-1");

    act(() => progress.set(0.96));

    expect(houseLink).toHaveAttribute("aria-hidden", "false");
    expect(houseLink).toHaveAttribute("tabindex", "0");
  });
});
