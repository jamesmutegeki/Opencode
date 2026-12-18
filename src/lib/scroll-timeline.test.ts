import { afterEach, describe, expect, it, vi } from "vitest";

import {
  FILM_DURATION,
  INTERIOR_CUE_TIME,
  calculateScrollProgress,
  copyStateFromProgress,
  createIntersectionObserver,
  createReducedMotionObserver,
  createVisibilityObserver,
  filmTimeFromProgress,
  interpolateKeyframes,
  isReducedMotion,
  nearestRoomIndex,
  progressToTime,
  soundMixFromTime,
} from "@/lib/scroll-timeline";

describe("calculateScrollProgress", () => {
  it("clamps progress to the segment's scrollable travel", () => {
    const geometry = {
      scrollTop: 0,
      segmentTop: 100,
      segmentHeight: 1_000,
      viewportHeight: 200,
    };

    expect(calculateScrollProgress({ ...geometry, scrollTop: 50 })).toBe(0);
    expect(calculateScrollProgress({ ...geometry, scrollTop: 100 })).toBe(0);
    expect(calculateScrollProgress({ ...geometry, scrollTop: 500 })).toBe(0.5);
    expect(calculateScrollProgress({ ...geometry, scrollTop: 900 })).toBe(1);
    expect(calculateScrollProgress({ ...geometry, scrollTop: 1_100 })).toBe(1);
    expect(calculateScrollProgress({ ...geometry, scrollTop: Number.NaN })).toBe(0);
  });

  it("returns zero when the segment has no scrollable travel", () => {
    expect(
      calculateScrollProgress({
        scrollTop: 500,
        segmentTop: 100,
        segmentHeight: 400,
        viewportHeight: 400,
      }),
    ).toBe(0);
  });
});

describe("interpolateKeyframes", () => {
  it("does not mutate readonly keyframe inputs", () => {
    const keyframes = Object.freeze([
      Object.freeze({ progress: 0, value: 0 }),
      Object.freeze({ progress: 1, value: 10 }),
    ]);
    const original = JSON.stringify(keyframes);

    expect(interpolateKeyframes(0.5, keyframes)).toBe(5);
    expect(JSON.stringify(keyframes)).toBe(original);
  });

  it("handles empty, before-first, and after-last keyframes", () => {
    expect(interpolateKeyframes(0.5, [])).toBe(0);
    expect(
      interpolateKeyframes(-1, [
        { progress: 0.2, value: 4 },
        { progress: 0.8, value: 8 },
      ]),
    ).toBe(4);
    expect(
      interpolateKeyframes(1, [
        { progress: 0.2, value: 4 },
        { progress: 0.8, value: 8 },
      ]),
    ).toBe(8);
  });
});

describe("filmTimeFromProgress", () => {
  it("matches the reference keyframes", () => {
    expect(filmTimeFromProgress(0)).toBeCloseTo(0, 5);
    expect(filmTimeFromProgress(0.25)).toBeCloseTo(5.7, 5);
    expect(filmTimeFromProgress(0.48)).toBeCloseTo(10.9, 5);
    expect(filmTimeFromProgress(0.555)).toBeCloseTo(11.2, 5);
    expect(filmTimeFromProgress(0.625)).toBeCloseTo(11.45, 5);
    expect(filmTimeFromProgress(0.96)).toBeCloseTo(FILM_DURATION, 5);
    expect(filmTimeFromProgress(1)).toBeCloseTo(FILM_DURATION, 5);
  });

  it("stays bounded and moves forward as progress increases", () => {
    let previousTime = -1;

    for (let progress = -0.2; progress <= 1.2; progress += 0.01) {
      const time = filmTimeFromProgress(progress);
      expect(time).toBeGreaterThanOrEqual(0);
      expect(time).toBeLessThanOrEqual(FILM_DURATION);
      expect(time).toBeGreaterThanOrEqual(previousTime);
      previousTime = time;
    }
  });

  it("maps the film duration through the reference keyframes", () => {
    expect(progressToTime(0.25, FILM_DURATION)).toBeCloseTo(5.7, 5);
  });
});

describe("copyStateFromProgress", () => {
  it("keeps every copy value within a visible opacity range", () => {
    for (let progress = 0; progress <= 1; progress += 0.01) {
      const state = copyStateFromProgress(progress);
      expect(Object.isFrozen(state)).toBe(true);
      for (const value of Object.values(state)) {
        expect(value).toBeGreaterThanOrEqual(0);
        expect(value).toBeLessThanOrEqual(1);
      }
    }
  });

  it("activates the expected chapters", () => {
    expect(copyStateFromProgress(0.08).opening).toBeGreaterThan(0.8);
    expect(copyStateFromProgress(0.28).stoneNumber).toBeGreaterThan(0.8);
    expect(copyStateFromProgress(0.42).shadow).toBeGreaterThan(0.8);
    expect(copyStateFromProgress(0.56).stoneWord).toBeCloseTo(0.3, 5);
    expect(copyStateFromProgress(0.81).light).toBeGreaterThan(0.8);
    expect(copyStateFromProgress(0.96).closingText).toBeGreaterThan(0.8);
  });

  it("allows the element words to overlap while keeping them bounded", () => {
    const state = copyStateFromProgress(0.57);

    expect(state.stoneWord).toBeGreaterThan(0);
    expect(state.shadowWord).toBeGreaterThan(0);
    expect(state.stoneWord).toBeLessThanOrEqual(1);
    expect(state.shadowWord).toBeLessThanOrEqual(1);
  });
});

describe("soundMixFromTime", () => {
  it("matches the reference mix at key moments", () => {
    expect(soundMixFromTime(0)).toEqual({
      birds: 1,
      forest: 0.55,
      surf: 0.35,
      water: 0,
      room: 0.1,
      muffled: 0,
    });

    expect(soundMixFromTime(10)).toEqual({
      birds: 0.3,
      forest: 0.25,
      surf: 0.08,
      water: 0,
      room: 0.9,
      muffled: 1,
    });

    expect(soundMixFromTime(FILM_DURATION)).toEqual({
      birds: 0.6,
      forest: 0.4,
      surf: 0.85,
      water: 0.9,
      room: 0.15,
      muffled: 0,
    });
  });

  it("keeps every layer gain bounded", () => {
    for (let time = 0; time <= FILM_DURATION; time += 0.05) {
      const mix = soundMixFromTime(time);
      expect(Object.isFrozen(mix)).toBe(true);
      for (const value of Object.values(mix)) {
        expect(value).toBeGreaterThanOrEqual(0);
        expect(value).toBeLessThanOrEqual(1);
      }
    }
  });

  it("uses the reference interior cue threshold", () => {
    expect(INTERIOR_CUE_TIME).toBe(11.92);
  });
});

describe("nearestRoomIndex", () => {
  it("uses the midpoint between adjacent rooms", () => {
    expect(nearestRoomIndex(0)).toBe(0);
    expect(nearestRoomIndex(0.16)).toBe(0);
    expect(nearestRoomIndex(0.17)).toBe(1);
    expect(nearestRoomIndex(0.5)).toBe(2);
    expect(nearestRoomIndex(0.84)).toBe(3);
    expect(nearestRoomIndex(1)).toBe(3);
  });

  it("keeps a single-room gallery on its only step", () => {
    expect(nearestRoomIndex(0.75, 1)).toBe(0);
    expect(nearestRoomIndex(0.75, 0)).toBe(0);
  });
});

describe("environment observers", () => {
  afterEach(() => {
    vi.restoreAllMocks();
    vi.unstubAllGlobals();
  });

  it("reads and observes the reduced-motion preference", () => {
    const listeners = new Set<(event: MediaQueryListEvent) => void>();
    const mediaQuery = {
      matches: true,
      media: "(prefers-reduced-motion: reduce)",
      addEventListener: vi.fn((_type: string, listener: (event: MediaQueryListEvent) => void) => {
        listeners.add(listener);
      }),
      removeEventListener: vi.fn(
        (_type: string, listener: (event: MediaQueryListEvent) => void) => {
          listeners.delete(listener);
        },
      ),
    } as unknown as MediaQueryList;
    vi.spyOn(window, "matchMedia").mockReturnValue(mediaQuery);

    expect(isReducedMotion()).toBe(true);
    const callback = vi.fn();
    const stop = createReducedMotionObserver(callback);

    expect(callback).toHaveBeenCalledWith(true);
    const listener = listeners.values().next().value;
    expect(listener).toBeTypeOf("function");
    listener?.({ matches: false } as MediaQueryListEvent);
    expect(callback).toHaveBeenLastCalledWith(false);

    stop();
    expect(mediaQuery.removeEventListener).toHaveBeenCalledOnce();
  });

  it("degrades safely when reduced-motion or observer APIs are unavailable", () => {
    vi.spyOn(window, "matchMedia").mockReturnValue(undefined as unknown as MediaQueryList);
    expect(isReducedMotion()).toBe(false);
    const stopReducedMotion = createReducedMotionObserver(vi.fn());
    expect(stopReducedMotion).toBeTypeOf("function");

    vi.stubGlobal("IntersectionObserver", undefined);
    const stopIntersection = createIntersectionObserver(document.body, vi.fn());
    expect(stopIntersection).toBeTypeOf("function");
    expect(createIntersectionObserver(null, vi.fn())).toBeTypeOf("function");

    vi.stubGlobal("document", undefined);
    expect(createVisibilityObserver(vi.fn())).toBeTypeOf("function");
  });

  it("reports intersection and document visibility changes", () => {
    const observe = vi.fn();
    const disconnect = vi.fn();
    let observerCallback: IntersectionObserverCallback | undefined;
    class FakeIntersectionObserver {
      constructor(callback: IntersectionObserverCallback) {
        observerCallback = callback;
      }

      readonly observe = observe;
      readonly disconnect = disconnect;
      readonly takeRecords = vi.fn(() => []);
      readonly root = null;
      readonly rootMargin = "";
      readonly thresholds = [0];
    }
    vi.stubGlobal("IntersectionObserver", FakeIntersectionObserver);

    const onIntersection = vi.fn();
    const stopIntersection = createIntersectionObserver(document.body, onIntersection);

    observerCallback?.(
      [{ isIntersecting: true } as IntersectionObserverEntry],
      {} as IntersectionObserver,
    );
    expect(onIntersection).toHaveBeenCalledWith(true);
    expect(observe).toHaveBeenCalledWith(document.body);

    stopIntersection();
    expect(disconnect).toHaveBeenCalledOnce();

    const onVisibility = vi.fn();
    const stopVisibility = createVisibilityObserver(onVisibility);
    expect(onVisibility).toHaveBeenCalledWith(true);

    Object.defineProperty(document, "hidden", { configurable: true, value: true });
    document.dispatchEvent(new Event("visibilitychange"));
    expect(onVisibility).toHaveBeenLastCalledWith(false);
    stopVisibility();
  });
});
