export function lerp(a: number, b: number, t: number): number {
  return a + (b - a) * t;
}

export function clamp(value: number, min: number, max: number): number {
  return Math.min(Math.max(value, min), max);
}

export function smoothstep(t: number): number {
  return t * t * (3 - 2 * t);
}

export function interpolateKeyframes(
  progress: number,
  keyframes: { progress: number; value: number }[]
): number {
  if (progress <= keyframes[0].progress) return keyframes[0].value;
  if (progress >= keyframes[keyframes.length - 1].progress) {
    return keyframes[keyframes.length - 1].value;
  }

  for (let i = 0; i < keyframes.length - 1; i++) {
    const current = keyframes[i];
    const next = keyframes[i + 1];
    if (progress >= current.progress && progress <= next.progress) {
      const localProgress = (progress - current.progress) / (next.progress - current.progress);
      return lerp(current.value, next.value, smoothstep(localProgress));
    }
  }

  return keyframes[keyframes.length - 1].value;
}

export function progressToTime(progress: number, duration: number): number {
  return clamp(progress * duration, 0, duration);
}

export function isReducedMotion(): boolean {
  if (typeof window === "undefined") return false;
  return window.matchMedia("(prefers-reduced-motion: reduce)").matches;
}

export function createReducedMotionObserver(
  callback: (reduced: boolean) => void
): () => void {
  if (typeof window === "undefined") return () => {};

  const mediaQuery = window.matchMedia("(prefers-reduced-motion: reduce)");
  const handler = () => callback(mediaQuery.matches);
  mediaQuery.addEventListener("change", handler);
  callback(mediaQuery.matches);
  return () => mediaQuery.removeEventListener("change", handler);
}

export function createIntersectionObserver(
  element: Element | null,
  callback: (isIntersecting: boolean) => void,
  options?: IntersectionObserverInit
): () => void {
  if (!element || typeof IntersectionObserver === "undefined") return () => {};

  const observer = new IntersectionObserver(
    ([entry]) => callback(entry.isIntersecting),
    { threshold: 0, ...options }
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