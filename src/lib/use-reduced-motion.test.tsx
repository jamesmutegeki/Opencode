import { act, renderHook } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { useReducedMotion } from "./use-reduced-motion";

const REDUCED_MOTION_QUERY = "(prefers-reduced-motion: reduce)";
const originalMatchMedia = window.matchMedia;

interface MatchMediaController {
  readonly matchMedia: ReturnType<typeof vi.fn>;
  emit: (matches: boolean) => void;
}

function installMatchMedia(initialMatches: boolean): MatchMediaController {
  const listeners = new Set<(event: MediaQueryListEvent) => void>();
  const matchMedia = vi.fn().mockImplementation((query: string) => ({
    matches: initialMatches,
    media: query,
    onchange: null,
    addEventListener: vi.fn((_type: string, listener: (event: MediaQueryListEvent) => void) => {
      listeners.add(listener);
    }),
    removeEventListener: vi.fn((_type: string, listener: (event: MediaQueryListEvent) => void) => {
      listeners.delete(listener);
    }),
    dispatchEvent: vi.fn(),
  }));

  Object.defineProperty(window, "matchMedia", {
    configurable: true,
    writable: true,
    value: matchMedia,
  });

  return {
    matchMedia,
    emit: (matches) => {
      act(() => {
        for (const listener of listeners) {
          listener({ matches } as MediaQueryListEvent);
        }
      });
    },
  };
}

afterEach(() => {
  Object.defineProperty(window, "matchMedia", {
    configurable: true,
    writable: true,
    value: originalMatchMedia,
  });
  vi.restoreAllMocks();
});

describe("useReducedMotion", () => {
  it("reads the reduced-motion media query", () => {
    const controller = installMatchMedia(true);

    const { result } = renderHook(() => useReducedMotion());

    expect(controller.matchMedia).toHaveBeenCalledWith(REDUCED_MOTION_QUERY);
    expect(result.current).toBe(true);
  });

  it("reacts when the media query changes", () => {
    const controller = installMatchMedia(false);
    const { result } = renderHook(() => useReducedMotion());

    controller.emit(true);
    expect(result.current).toBe(true);

    controller.emit(false);
    expect(result.current).toBe(false);
  });

  it("removes its change listener on unmount", () => {
    const controller = installMatchMedia(false);
    const { unmount } = renderHook(() => useReducedMotion());
    const mediaQuery = controller.matchMedia.mock.results[0].value;

    unmount();

    expect(mediaQuery.removeEventListener).toHaveBeenCalledWith("change", expect.any(Function));
  });

  it("returns false when matchMedia is unavailable", () => {
    Object.defineProperty(window, "matchMedia", {
      configurable: true,
      writable: true,
      value: undefined,
    });

    const { result } = renderHook(() => useReducedMotion());

    expect(result.current).toBe(false);
  });
});
