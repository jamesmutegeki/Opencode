export const FILM_DURATION_SECONDS = 19.85;
export const FILM_DURATION = FILM_DURATION_SECONDS;
export const INTERIOR_CUE_TIME = 11.92;

export interface ScrollGeometry {
  readonly scrollTop: number;
  readonly segmentTop: number;
  readonly segmentHeight: number;
  readonly viewportHeight: number;
}

export interface CopyState {
  readonly invitation: number;
  readonly brand: number;
  readonly privateNote: number;
  readonly place: number;
  readonly opening: number;
  readonly stoneNumber: number;
  readonly stoneSentence: number;
  readonly stoneNote: number;
  readonly shadow: number;
  readonly elementHeading: number;
  readonly stoneWord: number;
  readonly shadowWord: number;
  readonly airWord: number;
  readonly light: number;
  readonly closingBrand: number;
  readonly closingText: number;
  readonly houseCta: number;
}

export interface SoundMix {
  readonly birds: number;
  readonly forest: number;
  readonly surf: number;
  readonly water: number;
  readonly room: number;
  readonly muffled: number;
}

type FilmKeyframe = readonly [progress: number, time: number];
type CurvePoint = readonly [time: number, value: number];

const FILM_KEYFRAMES: readonly FilmKeyframe[] = [
  [0, 0],
  [0.04, 0.35],
  [0.16, 2.5],
  [0.25, 5.7],
  [0.3, 6.25],
  [0.35, 6.9],
  [0.48, 10.9],
  [0.555, 11.2],
  [0.625, 11.45],
  [0.66, 11.85],
  [0.71, 14.2],
  [0.77, 16.1],
  [0.82, 16.9],
  [0.86, 17.6],
  [0.93, 18.75],
  [0.96, FILM_DURATION],
  [1, FILM_DURATION],
];

const SOUND_CURVES: Readonly<Record<keyof SoundMix, readonly CurvePoint[]>> = {
  birds: [
    [0, 1],
    [5.3, 1],
    [6.15, 0.75],
    [7.52, 0.3],
    [12.95, 0.3],
    [15.9, 0.7],
    [FILM_DURATION, 0.6],
  ],
  forest: [
    [0, 0.55],
    [5.3, 0.6],
    [6.15, 0.45],
    [7.52, 0.25],
    [12.95, 0.25],
    [15.9, 0.45],
    [FILM_DURATION, 0.4],
  ],
  surf: [
    [0, 0.35],
    [2.7, 0.2],
    [7.52, 0.08],
    [12.3, 0.08],
    [15.3, 0.4],
    [18.07, 0.8],
    [FILM_DURATION, 0.85],
  ],
  water: [
    [12.3, 0],
    [14.66, 0.5],
    [16.86, 1],
    [FILM_DURATION, 0.9],
  ],
  room: [
    [0, 0.1],
    [6.15, 0.15],
    [7.76, 0.9],
    [12.95, 0.9],
    [15.9, 0.2],
    [FILM_DURATION, 0.15],
  ],
  muffled: [
    [6.45, 0],
    [7.76, 1],
    [12.95, 1],
    [15.3, 0],
  ],
};

export function lerp(a: number, b: number, t: number): number {
  return a + (b - a) * t;
}

export function clamp(value: number, min: number, max: number): number {
  if (Number.isNaN(value)) return min;
  return Math.min(Math.max(value, min), max);
}

export function smoothstep(t: number): number {
  const progress = clamp(t, 0, 1);
  return progress * progress * (3 - 2 * progress);
}

export function calculateScrollProgress({
  scrollTop,
  segmentTop,
  segmentHeight,
  viewportHeight,
}: ScrollGeometry): number {
  const travel = segmentHeight - viewportHeight;
  if (travel <= 0) return 0;
  return clamp((scrollTop - segmentTop) / travel, 0, 1);
}

export function interpolateKeyframes(
  progress: number,
  keyframes: readonly { progress: number; value: number }[],
): number {
  if (keyframes.length === 0) return 0;
  if (progress <= keyframes[0].progress) return keyframes[0].value;
  if (progress >= keyframes[keyframes.length - 1].progress) {
    return keyframes[keyframes.length - 1].value;
  }

  for (let index = 0; index < keyframes.length - 1; index += 1) {
    const current = keyframes[index];
    const next = keyframes[index + 1];
    if (progress >= current.progress && progress <= next.progress) {
      const localProgress = (progress - current.progress) / (next.progress - current.progress);
      return lerp(current.value, next.value, smoothstep(localProgress));
    }
  }

  return keyframes[keyframes.length - 1].value;
}

export function progressToTime(progress: number, duration: number): number {
  if (duration === FILM_DURATION) return filmTimeFromProgress(progress);
  return clamp(progress * duration, 0, duration);
}

function buildFilmTangents(): readonly number[] {
  const slopes = FILM_KEYFRAMES.slice(0, -1).map((keyframe, index) => {
    const next = FILM_KEYFRAMES[index + 1];
    return (next[1] - keyframe[1]) / (next[0] - keyframe[0]);
  });

  const tangents = new Array<number>(FILM_KEYFRAMES.length);
  tangents[0] = slopes[0];
  tangents[tangents.length - 1] = slopes[slopes.length - 1];

  for (let index = 1; index < tangents.length - 1; index += 1) {
    const previousSlope = slopes[index - 1];
    const nextSlope = slopes[index];
    tangents[index] = previousSlope * nextSlope <= 0 ? 0 : (previousSlope + nextSlope) / 2;
  }

  for (let index = 0; index < slopes.length; index += 1) {
    if (slopes[index] === 0) {
      tangents[index] = 0;
      tangents[index + 1] = 0;
      continue;
    }

    const left = tangents[index] / slopes[index];
    const right = tangents[index + 1] / slopes[index];
    const magnitude = left * left + right * right;
    if (magnitude > 9) {
      const scale = 3 / Math.sqrt(magnitude);
      tangents[index] = scale * left * slopes[index];
      tangents[index + 1] = scale * right * slopes[index];
    }
  }

  return tangents;
}

const FILM_TANGENTS = buildFilmTangents();

export function filmTimeFromProgress(progress: number): number {
  const clampedProgress = clamp(progress, 0, 1);
  let segmentIndex = 0;

  while (
    segmentIndex < FILM_KEYFRAMES.length - 2 &&
    clampedProgress > FILM_KEYFRAMES[segmentIndex + 1][0]
  ) {
    segmentIndex += 1;
  }

  const [startProgress, startTime] = FILM_KEYFRAMES[segmentIndex];
  const [endProgress, endTime] = FILM_KEYFRAMES[segmentIndex + 1];
  const span = endProgress - startProgress;
  const localProgress = clamp((clampedProgress - startProgress) / span, 0, 1);
  const localProgressSquared = localProgress * localProgress;
  const localProgressCubed = localProgressSquared * localProgress;

  const startTangent = FILM_TANGENTS[segmentIndex] * span;
  const endTangent = FILM_TANGENTS[segmentIndex + 1] * span;

  return clamp(
    (2 * localProgressCubed - 3 * localProgressSquared + 1) * startTime +
      (localProgressCubed - 2 * localProgressSquared + localProgress) * startTangent +
      (-2 * localProgressCubed + 3 * localProgressSquared) * endTime +
      (localProgressCubed - localProgressSquared) * endTangent,
    0,
    FILM_DURATION,
  );
}

function opacityWindow(
  progress: number,
  enter: readonly [number, number],
  exit?: readonly [number, number],
): number {
  if (progress < enter[0]) return 0;
  if (progress < enter[1]) return smoothstep((progress - enter[0]) / (enter[1] - enter[0]));
  if (!exit) return 1;
  if (progress <= exit[0]) return 1;
  if (progress < exit[1]) return 1 - smoothstep((progress - exit[0]) / (exit[1] - exit[0]));
  return 0;
}

function curveValue(progress: number, curve: readonly CurvePoint[]): number {
  if (progress <= curve[0][0]) return curve[0][1];
  for (let index = 0; index < curve.length - 1; index += 1) {
    const [startTime, startValue] = curve[index];
    const [endTime, endValue] = curve[index + 1];
    if (progress <= endTime) {
      const localProgress = (progress - startTime) / (endTime - startTime);
      return lerp(startValue, endValue, smoothstep(localProgress));
    }
  }
  return curve[curve.length - 1][1];
}

export function copyStateFromProgress(progress: number): CopyState {
  const clampedProgress = clamp(progress, 0, 1);
  const brandOpening = opacityWindow(clampedProgress, [0.004, 0.03], [0.155, 0.2]);
  const brandClosing = opacityWindow(clampedProgress, [0.935, 0.955]);
  const privateNoteOpening = opacityWindow(clampedProgress, [0.028, 0.052], [0.155, 0.2]);
  const privateNoteClosing = opacityWindow(clampedProgress, [0.94, 0.96]);

  return Object.freeze({
    invitation: opacityWindow(clampedProgress, [-1, -0.5], [0.13, 0.175]),
    brand: Math.max(brandOpening, brandClosing),
    privateNote: Math.max(privateNoteOpening, privateNoteClosing),
    place: opacityWindow(clampedProgress, [0.012, 0.04], [0.155, 0.2]),
    opening: opacityWindow(clampedProgress, [0.03, 0.06], [0.125, 0.17]),
    stoneNumber: opacityWindow(clampedProgress, [0.255, 0.275], [0.32, 0.35]),
    stoneSentence: opacityWindow(clampedProgress, [0.26, 0.28], [0.32, 0.35]),
    stoneNote: opacityWindow(clampedProgress, [0.272, 0.292], [0.318, 0.348]),
    shadow: opacityWindow(clampedProgress, [0.385, 0.405], [0.445, 0.475]),
    elementHeading: opacityWindow(clampedProgress, [0.49, 0.51], [0.628, 0.66]),
    stoneWord:
      opacityWindow(clampedProgress, [0.49, 0.51], [0.628, 0.66]) *
      curveValue(clampedProgress, [
        [0.525, 1],
        [0.545, 0.3],
        [0.592, 0.3],
        [0.607, 1],
      ]),
    shadowWord:
      opacityWindow(clampedProgress, [0.525, 0.545], [0.628, 0.66]) *
      curveValue(clampedProgress, [
        [0.56, 1],
        [0.58, 0.3],
        [0.592, 0.3],
        [0.607, 1],
      ]),
    airWord: opacityWindow(clampedProgress, [0.56, 0.58], [0.628, 0.66]),
    light: opacityWindow(clampedProgress, [0.785, 0.805], [0.835, 0.865]),
    closingBrand: opacityWindow(clampedProgress, [0.93, 0.95]),
    closingText: opacityWindow(clampedProgress, [0.94, 0.96]),
    houseCta: opacityWindow(clampedProgress, [0.945, 0.965]),
  });
}

export function soundMixFromTime(time: number): SoundMix {
  const clampedTime = clamp(time, 0, FILM_DURATION);
  return Object.freeze({
    birds: curveValue(clampedTime, SOUND_CURVES.birds),
    forest: curveValue(clampedTime, SOUND_CURVES.forest),
    surf: curveValue(clampedTime, SOUND_CURVES.surf),
    water: curveValue(clampedTime, SOUND_CURVES.water),
    room: curveValue(clampedTime, SOUND_CURVES.room),
    muffled: curveValue(clampedTime, SOUND_CURVES.muffled),
  });
}

export function nearestRoomIndex(progress: number, roomCount = 4): number {
  if (roomCount <= 1) return 0;
  const clampedProgress = clamp(progress, 0, 1);
  return clamp(Math.round(clampedProgress * (roomCount - 1)), 0, roomCount - 1);
}

export function isReducedMotion(): boolean {
  if (typeof window === "undefined" || typeof window.matchMedia !== "function") return false;
  return window.matchMedia("(prefers-reduced-motion: reduce)")?.matches ?? false;
}

export function createReducedMotionObserver(callback: (reduced: boolean) => void): () => void {
  if (typeof window === "undefined" || typeof window.matchMedia !== "function") {
    return () => {};
  }

  const mediaQuery = window.matchMedia("(prefers-reduced-motion: reduce)");
  if (!mediaQuery) return () => {};
  const handler = (event: MediaQueryListEvent) => callback(event.matches);
  mediaQuery.addEventListener("change", handler);
  callback(mediaQuery.matches);
  return () => mediaQuery.removeEventListener("change", handler);
}

export function createIntersectionObserver(
  element: Element | null,
  callback: (isIntersecting: boolean) => void,
  options?: IntersectionObserverInit,
): () => void {
  if (!element || typeof IntersectionObserver === "undefined") return () => {};

  const observer = new IntersectionObserver(
    (entries) => callback(entries[0]?.isIntersecting ?? false),
    { threshold: 0, ...options },
  );
  observer.observe(element);
  return () => observer.disconnect();
}

export function createVisibilityObserver(callback: (visible: boolean) => void): () => void {
  if (typeof document === "undefined") return () => {};

  const handler = () => callback(!document.hidden);
  document.addEventListener("visibilitychange", handler);
  callback(!document.hidden);
  return () => document.removeEventListener("visibilitychange", handler);
}
