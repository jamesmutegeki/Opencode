export const RESIDENCE_AUDIO_LOOP_NAMES = ["birds", "forest", "surf", "water", "room"] as const;

export type ResidenceAudioLoopName = (typeof RESIDENCE_AUDIO_LOOP_NAMES)[number];

export interface ResidenceAudioIntermittentCue {
  readonly name: string;
  readonly time: number;
  readonly url: string;
}

export interface ResidenceAudioAssets {
  loops: Record<ResidenceAudioLoopName, string>;
  intermittent: readonly ResidenceAudioIntermittentCue[];
  interiorCue: string;
}

export interface ResidenceAudioConfig {
  assets: ResidenceAudioAssets;
  readonly onStatusChange?: (status: ResidenceAudioStatus) => void;
}

export interface ResidenceAudioMix {
  birds: number;
  forest: number;
  surf: number;
  water: number;
  room: number;
  muffled: number;
}

export type ResidenceAudioStatus =
  "idle" | "enabling" | "enabled" | "disabled" | "unavailable" | "error" | "disposed";

export type ResidenceAudioEnableResult =
  | { ok: true; status: "enabled" }
  | {
      ok: false;
      status: "unavailable" | "error" | "disposed";
      message: string;
    };

export interface ResidenceAudioEngine {
  readonly status: ResidenceAudioStatus;
  enable(): Promise<ResidenceAudioEnableResult>;
  disable(): void;
  applyMix(mix: ResidenceAudioMix): void;
  setFilmTime(filmTime: number): void;
  setProgress(progress: number): void;
  setActive(active: boolean): void;
  dispose(): void;
}

const INTERIOR_CUE_TIME = 11.92;
const FILTER_OPEN_FREQUENCY = 16_000;
const FILTER_MUFFLED_FREQUENCY = 900;
const SUSPEND_DELAY_MS = 1_200;

const LOOP_MAX_GAINS: Record<ResidenceAudioLoopName, number> = {
  birds: 0.9,
  forest: 0.7,
  surf: 0.45,
  water: 0.5,
  room: 0.75,
};

type AudioContextFactory = new () => AudioContext;

type AudioBuffers = {
  loops: Map<ResidenceAudioLoopName, AudioBuffer>;
  intermittent: Map<string, AudioBuffer>;
  interiorCue: AudioBuffer;
};

const UNAVAILABLE_MESSAGE = "Ambient sound is not supported in this browser.";
const LOAD_ERROR_MESSAGE = "Ambient sound could not be loaded.";
const DISPOSED_MESSAGE = "Ambient sound has been disposed.";

function getAudioContextFactory(): AudioContextFactory | undefined {
  const scope = globalThis as typeof globalThis & {
    webkitAudioContext?: AudioContextFactory;
  };
  return scope.AudioContext ?? scope.webkitAudioContext;
}

function clampUnit(value: number): number {
  if (!Number.isFinite(value)) return 0;
  return Math.min(Math.max(value, 0), 1);
}

async function closeContext(context: AudioContext): Promise<void> {
  await context.close().catch(() => undefined);
}

async function decodeAudioData(context: AudioContext, data: ArrayBuffer): Promise<AudioBuffer> {
  return new Promise((resolve, reject) => {
    try {
      const promise = context.decodeAudioData(data, resolve, reject);
      promise.then(resolve, reject);
    } catch (error) {
      reject(error);
    }
  });
}

async function loadRemoteBuffer(context: AudioContext, url: string): Promise<AudioBuffer> {
  const response = await fetch(url);
  if (!response.ok) {
    throw new Error(`Audio request failed with status ${response.status}`);
  }
  const data = await response.arrayBuffer();
  return decodeAudioData(context, data);
}

class ResidenceAudioController implements ResidenceAudioEngine {
  private currentStatus: ResidenceAudioStatus = "idle";
  private context: AudioContext | null = null;
  private masterGain: GainNode | null = null;
  private filter: BiquadFilterNode | null = null;
  private readonly loopGains = new Map<ResidenceAudioLoopName, GainNode>();
  private readonly loopSources = new Map<ResidenceAudioLoopName, AudioBufferSourceNode>();
  private readonly oneShotSources = new Set<AudioBufferSourceNode>();
  private readonly intermittentBuffers = new Map<string, AudioBuffer>();
  private interiorCueBuffer: AudioBuffer | null = null;
  private enabled = false;
  private active = true;
  private disposed = false;
  private lastFilmTime = 0;
  private lastProgress = 0;
  private hasProgress = false;
  private suspendTimer: ReturnType<typeof setTimeout> | null = null;
  private contextTransition: Promise<void> = Promise.resolve();
  private enablePromise: Promise<ResidenceAudioEnableResult> | null = null;
  private readonly config: ResidenceAudioConfig;

  constructor(config: ResidenceAudioConfig) {
    this.config = config;
  }

  get status(): ResidenceAudioStatus {
    return this.currentStatus;
  }

  private setStatus(status: ResidenceAudioStatus): void {
    if (this.currentStatus === status) return;
    this.currentStatus = status;
    this.config.onStatusChange?.(status);
  }

  private queueContextTransition(operation: () => Promise<void>): Promise<void> {
    const transition = this.contextTransition.then(operation);
    this.contextTransition = transition.catch(() => {});
    return transition;
  }

  private async resumeAudioContext(): Promise<void> {
    const context = this.context;
    if (!context || this.disposed) return;
    if (context.state === "suspended") await context.resume();
  }

  private async suspendAudioContext(): Promise<void> {
    const context = this.context;
    if (!context || this.disposed) return;
    if (context.state === "running") await context.suspend();
  }

  private handleContextTransitionError(): void {
    this.enabled = false;
    this.masterGain?.gain.setTargetAtTime(0, this.currentTime(), 0);
    this.setStatus("error");
  }

  async enable(): Promise<ResidenceAudioEnableResult> {
    if (this.disposed) {
      return { ok: false, status: "disposed", message: DISPOSED_MESSAGE };
    }
    if (this.currentStatus === "enabled") {
      return { ok: true, status: "enabled" };
    }
    if (this.currentStatus === "unavailable") {
      return { ok: false, status: "unavailable", message: UNAVAILABLE_MESSAGE };
    }
    if (this.enablePromise) return this.enablePromise;

    this.enablePromise = this.enableInternal().finally(() => {
      this.enablePromise = null;
    });
    return this.enablePromise;
  }

  disable(): void {
    if (this.disposed || !this.enabled) return;
    this.enabled = false;
    this.setStatus("disabled");
    this.masterGain?.gain.setTargetAtTime(0, this.currentTime(), 0.2);
    this.scheduleSuspend();
  }

  applyMix(mix: ResidenceAudioMix): void {
    if (this.disposed || !this.enabled || !this.context) return;

    const now = this.currentTime();
    for (const name of RESIDENCE_AUDIO_LOOP_NAMES) {
      const gain = this.loopGains.get(name);
      if (!gain) continue;
      const target = clampUnit(mix[name]) * LOOP_MAX_GAINS[name];
      gain.gain.setTargetAtTime(target, now, 0.35);
    }

    const muffled = clampUnit(mix.muffled);
    const cutoff =
      FILTER_OPEN_FREQUENCY * Math.pow(FILTER_MUFFLED_FREQUENCY / FILTER_OPEN_FREQUENCY, muffled);
    this.filter?.frequency.setTargetAtTime(cutoff, now, 0.35);
  }

  setFilmTime(filmTime: number): void {
    if (this.disposed || !Number.isFinite(filmTime)) return;

    const crossedInteriorCue =
      this.lastFilmTime < INTERIOR_CUE_TIME && filmTime >= INTERIOR_CUE_TIME;
    this.lastFilmTime = filmTime;

    if (crossedInteriorCue && this.enabled && this.active) {
      this.playInteriorCue();
    }
  }

  setProgress(progress: number): void {
    if (this.disposed || !Number.isFinite(progress)) return;

    const nextProgress = clampUnit(progress);
    if (!this.hasProgress) {
      this.lastProgress = nextProgress;
      this.hasProgress = true;
      return;
    }

    const previousProgress = this.lastProgress;
    this.lastProgress = nextProgress;
    if (!this.enabled || !this.active) return;

    for (const cue of this.config.assets.intermittent) {
      const threshold = clampUnit(cue.time);
      const crossedForward = previousProgress < threshold && nextProgress >= threshold;
      const crossedBackward = previousProgress > threshold && nextProgress <= threshold;
      if (crossedForward || crossedBackward) {
        this.playIntermittentCue(cue.name);
      }
    }
  }

  setActive(active: boolean): void {
    if (this.disposed) return;
    this.active = active;
    this.clearSuspendTimer();

    if (!this.enabled || !this.context || !this.masterGain) return;

    if (active) {
      void this.queueContextTransition(() => this.resumeAudioContext())
        .then(() => {
          if (this.disposed || !this.enabled || !this.active) return;
          this.masterGain?.gain.setTargetAtTime(1, this.currentTime(), 0.2);
        })
        .catch(() => this.handleContextTransitionError());
      return;
    }

    this.masterGain.gain.setTargetAtTime(0, this.currentTime(), 0.2);
    this.scheduleSuspend();
  }

  dispose(): void {
    if (this.disposed) return;
    this.disposed = true;
    this.enabled = false;
    this.setStatus("disposed");
    this.clearSuspendTimer();

    for (const source of this.loopSources.values()) {
      this.releaseSource(source);
    }
    for (const source of this.oneShotSources) {
      this.releaseSource(source);
    }
    for (const gain of this.loopGains.values()) {
      gain.disconnect();
    }
    this.filter?.disconnect();
    this.masterGain?.disconnect();

    this.loopSources.clear();
    this.loopGains.clear();
    this.oneShotSources.clear();
    this.intermittentBuffers.clear();
    this.interiorCueBuffer = null;

    const context = this.context;
    this.context = null;
    this.masterGain = null;
    this.filter = null;
    if (context) void closeContext(context);
  }

  private async enableInternal(): Promise<ResidenceAudioEnableResult> {
    const AudioContextConstructor = getAudioContextFactory();
    if (!AudioContextConstructor) {
      this.setStatus("unavailable");
      return { ok: false, status: "unavailable", message: UNAVAILABLE_MESSAGE };
    }

    if (this.context && this.masterGain) {
      return this.activateExistingGraph();
    }

    this.setStatus("enabling");
    let context: AudioContext | null = null;

    try {
      context = new AudioContextConstructor();
      this.context = context;
      const buffers = await this.loadBuffers(context);
      if (this.disposed) {
        return { ok: false, status: "disposed", message: DISPOSED_MESSAGE };
      }

      this.buildGraph(context, buffers);
      await this.queueContextTransition(() => this.resumeAudioContext());
      if (this.disposed) {
        return { ok: false, status: "disposed", message: DISPOSED_MESSAGE };
      }

      this.enabled = true;
      this.setStatus("enabled");
      if (this.active) {
        this.masterGain?.gain.setTargetAtTime(1, this.currentTime(), 0.6);
      } else {
        this.masterGain?.gain.setTargetAtTime(0, this.currentTime(), 0.2);
        this.scheduleSuspend();
      }
      return { ok: true, status: "enabled" };
    } catch {
      if (this.disposed) {
        return { ok: false, status: "disposed", message: DISPOSED_MESSAGE };
      }

      this.releaseGraph();
      this.context = null;
      this.setStatus("error");
      if (context) await closeContext(context);
      return { ok: false, status: "error", message: LOAD_ERROR_MESSAGE };
    }
  }

  private async activateExistingGraph(): Promise<ResidenceAudioEnableResult> {
    const context = this.context;
    if (!context) {
      return { ok: false, status: "error", message: LOAD_ERROR_MESSAGE };
    }

    try {
      await this.queueContextTransition(() => this.resumeAudioContext());
      if (this.disposed) {
        return { ok: false, status: "disposed", message: DISPOSED_MESSAGE };
      }
      this.enabled = true;
      this.setStatus("enabled");
      const target = this.active ? 1 : 0;
      this.masterGain?.gain.setTargetAtTime(target, this.currentTime(), 0.2);
      if (!this.active) this.scheduleSuspend();
      return { ok: true, status: "enabled" };
    } catch {
      this.setStatus("error");
      return { ok: false, status: "error", message: LOAD_ERROR_MESSAGE };
    }
  }

  private async loadBuffers(context: AudioContext): Promise<AudioBuffers> {
    const loopEntries = await Promise.all(
      RESIDENCE_AUDIO_LOOP_NAMES.map(async (name) => {
        const buffer = await loadRemoteBuffer(context, this.config.assets.loops[name]);
        return [name, buffer] as const;
      }),
    );
    const intermittentEntries = await Promise.all(
      this.config.assets.intermittent.map(async (cue) => {
        const buffer = await loadRemoteBuffer(context, cue.url);
        return [cue.name, buffer] as const;
      }),
    );
    const interiorCue = await loadRemoteBuffer(context, this.config.assets.interiorCue);
    return {
      loops: new Map(loopEntries),
      intermittent: new Map(intermittentEntries),
      interiorCue,
    };
  }

  private buildGraph(context: AudioContext, buffers: AudioBuffers): void {
    const masterGain = context.createGain();
    masterGain.gain.value = 0;
    masterGain.connect(context.destination);

    const filter = context.createBiquadFilter();
    filter.type = "lowpass";
    filter.frequency.value = FILTER_OPEN_FREQUENCY;
    filter.Q.value = 0.4;
    filter.connect(masterGain);

    for (const name of RESIDENCE_AUDIO_LOOP_NAMES) {
      const gain = context.createGain();
      gain.gain.value = 0;
      gain.connect(name === "room" ? masterGain : filter);

      const source = context.createBufferSource();
      source.buffer = buffers.loops.get(name) ?? null;
      source.loop = true;
      source.connect(gain);
      source.start(0);

      this.loopGains.set(name, gain);
      this.loopSources.set(name, source);
    }

    this.masterGain = masterGain;
    this.filter = filter;
    this.intermittentBuffers.clear();
    for (const [name, buffer] of buffers.intermittent) {
      this.intermittentBuffers.set(name, buffer);
    }
    this.interiorCueBuffer = buffers.interiorCue;
  }

  private playIntermittentCue(name: string): void {
    const context = this.context;
    const masterGain = this.masterGain;
    const buffer = this.intermittentBuffers.get(name);
    if (!context || !masterGain || !buffer) return;

    const source = context.createBufferSource();
    source.buffer = buffer;
    source.connect(masterGain);
    this.oneShotSources.add(source);
    source.onended = () => {
      source.disconnect();
      this.oneShotSources.delete(source);
    };
    source.start(0);
  }

  private playInteriorCue(): void {
    const context = this.context;
    const masterGain = this.masterGain;
    const buffer = this.interiorCueBuffer;
    if (!context || !masterGain || !buffer) return;

    const source = context.createBufferSource();
    source.buffer = buffer;
    source.connect(masterGain);
    this.oneShotSources.add(source);
    source.onended = () => {
      source.disconnect();
      this.oneShotSources.delete(source);
    };
    source.start(0);
  }

  private releaseSource(source: AudioBufferSourceNode): void {
    try {
      source.stop();
    } catch {
      source.disconnect();
      return;
    }
    source.disconnect();
  }

  private releaseGraph(): void {
    for (const source of this.loopSources.values()) {
      this.releaseSource(source);
    }
    for (const source of this.oneShotSources) {
      this.releaseSource(source);
    }
    for (const gain of this.loopGains.values()) {
      gain.disconnect();
    }
    this.filter?.disconnect();
    this.masterGain?.disconnect();
    this.loopSources.clear();
    this.loopGains.clear();
    this.oneShotSources.clear();
    this.intermittentBuffers.clear();
  }

  private scheduleSuspend(): void {
    this.clearSuspendTimer();
    this.suspendTimer = setTimeout(() => {
      this.suspendTimer = null;
      if (this.disposed || !this.context) return;
      if (this.enabled && this.active) return;
      void this.queueContextTransition(() => this.suspendAudioContext()).catch(() => {
        this.handleContextTransitionError();
      });
    }, SUSPEND_DELAY_MS);
  }

  private clearSuspendTimer(): void {
    if (this.suspendTimer === null) return;
    clearTimeout(this.suspendTimer);
    this.suspendTimer = null;
  }

  private currentTime(): number {
    return this.context?.currentTime ?? 0;
  }
}

export function createResidenceAudio(config: ResidenceAudioConfig): ResidenceAudioEngine {
  return new ResidenceAudioController(config);
}
