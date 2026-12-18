import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import {
  createResidenceAudio,
  type ResidenceAudioAssets,
  type ResidenceAudioMix,
} from "./residence-audio";

const assets: ResidenceAudioAssets = {
  loops: {
    birds: "https://audio.test/birds.mp3",
    forest: "https://audio.test/forest.mp3",
    surf: "https://audio.test/surf.mp3",
    water: "https://audio.test/water.mp3",
    room: "https://audio.test/room.mp3",
  },
  intermittent: [
    {
      name: "callA",
      time: 0.15,
      url: "https://audio.test/call-a.mp3",
    },
    {
      name: "callB",
      time: 0.55,
      url: "https://audio.test/call-b.mp3",
    },
  ],
  interiorCue: "https://audio.test/interior.mp3",
};

const mix: ResidenceAudioMix = {
  birds: 1,
  forest: 0.5,
  surf: 0,
  water: 0.25,
  room: 0.5,
  muffled: 1,
};

class FakeAudioParam {
  value = 0;
  readonly targets: number[] = [];

  setTargetAtTime(target: number) {
    this.value = target;
    this.targets.push(target);
    return this;
  }
}

class FakeAudioNode {
  readonly connect = vi.fn((node: FakeAudioNode) => node);
  readonly disconnect = vi.fn();
}

class FakeGainNode extends FakeAudioNode {
  readonly gain = new FakeAudioParam();
}

class FakeBiquadFilterNode extends FakeAudioNode {
  type = "";
  readonly frequency = new FakeAudioParam();
  readonly Q = new FakeAudioParam();
}

class FakeAudioBufferSourceNode extends FakeAudioNode {
  buffer: AudioBuffer | null = null;
  loop = false;
  readonly start = vi.fn();
  readonly stop = vi.fn(() => {
    if (FakeAudioContext.failSourceStop) {
      throw new Error("source already stopped");
    }
  });
  onended: (() => void) | null = null;
}

class FakeAudioContext {
  static instances: FakeAudioContext[] = [];
  static failDecoding = false;
  static failDecodeSynchronously = false;
  static failResume = false;
  static failSuspend = false;
  static failClose = false;
  static failSourceStop = false;
  static initialState: AudioContextState = "running";
  static suspendGate: Promise<void> | null = null;

  state: AudioContextState = FakeAudioContext.initialState;
  currentTime = 0;
  readonly destination = new FakeAudioNode();
  readonly gains: FakeGainNode[] = [];
  readonly filters: FakeBiquadFilterNode[] = [];
  readonly sources: FakeAudioBufferSourceNode[] = [];

  constructor() {
    FakeAudioContext.instances.push(this);
  }

  readonly createGain = vi.fn(() => {
    const gain = new FakeGainNode();
    this.gains.push(gain);
    return gain;
  });

  readonly createBiquadFilter = vi.fn(() => {
    const filter = new FakeBiquadFilterNode();
    this.filters.push(filter);
    return filter;
  });

  readonly createBufferSource = vi.fn(() => {
    const source = new FakeAudioBufferSourceNode();
    this.sources.push(source);
    return source;
  });

  readonly decodeAudioData = vi.fn((data: ArrayBuffer) => {
    if (FakeAudioContext.failDecodeSynchronously) {
      throw new Error("private decoder detail");
    }
    if (FakeAudioContext.failDecoding) {
      return Promise.reject(new Error("private decoder detail"));
    }
    return Promise.resolve({ data, duration: 1 } as unknown as AudioBuffer);
  });

  readonly resume = vi.fn(async () => {
    if (FakeAudioContext.failResume) throw new Error("resume failed");
    this.state = "running";
  });

  readonly suspend = vi.fn(async () => {
    if (FakeAudioContext.failSuspend) throw new Error("suspend failed");
    const gate = FakeAudioContext.suspendGate;
    if (gate) await gate;
    this.state = "suspended";
  });

  readonly close = vi.fn(async () => {
    if (FakeAudioContext.failClose) throw new Error("close failed");
    this.state = "closed";
  });
}

function installFetch() {
  const bytes = new ArrayBuffer(8);
  const fetchMock = vi.fn(
    async () =>
      ({
        ok: true,
        arrayBuffer: vi.fn(async () => bytes),
      }) as unknown as Response,
  );
  vi.stubGlobal("fetch", fetchMock);
  return fetchMock;
}

function getContext(): FakeAudioContext {
  const context = FakeAudioContext.instances.at(-1);
  if (!context) throw new Error("Expected a fake AudioContext to have been created");
  return context;
}

describe("createResidenceAudio", () => {
  beforeEach(() => {
    FakeAudioContext.instances.length = 0;
    FakeAudioContext.failDecoding = false;
    FakeAudioContext.failDecodeSynchronously = false;
    FakeAudioContext.failResume = false;
    FakeAudioContext.failSuspend = false;
    FakeAudioContext.failClose = false;
    FakeAudioContext.failSourceStop = false;
    FakeAudioContext.initialState = "running";
    FakeAudioContext.suspendGate = null;
    vi.stubGlobal("AudioContext", FakeAudioContext);
  });

  afterEach(() => {
    vi.useRealTimers();
    vi.unstubAllGlobals();
  });

  it("creates nothing until sound is explicitly enabled", async () => {
    const fetchMock = installFetch();
    const engine = createResidenceAudio({ assets });

    expect(engine.status).toBe("idle");
    expect(FakeAudioContext.instances).toHaveLength(0);
    expect(fetchMock).not.toHaveBeenCalled();

    const result = await engine.enable();

    expect(result).toEqual({ ok: true, status: "enabled" });
    expect(FakeAudioContext.instances).toHaveLength(1);
    expect(fetchMock).toHaveBeenCalledTimes(8);
  });

  it("reports unavailable without creating a context when Web Audio is unsupported", async () => {
    const fetchMock = installFetch();
    vi.stubGlobal("AudioContext", undefined);
    const engine = createResidenceAudio({ assets });

    const result = await engine.enable();

    expect(result).toEqual({
      ok: false,
      status: "unavailable",
      message: "Ambient sound is not supported in this browser.",
    });
    expect(engine.status).toBe("unavailable");
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it("shares one load operation across concurrent enable requests", async () => {
    installFetch();
    const engine = createResidenceAudio({ assets });

    const [first, second] = await Promise.all([engine.enable(), engine.enable()]);

    expect(first.ok).toBe(true);
    expect(second.ok).toBe(true);
    expect(FakeAudioContext.instances).toHaveLength(1);
  });

  it("reuses an enabled graph and safely ignores pre-enable commands", async () => {
    installFetch();
    const engine = createResidenceAudio({ assets });

    engine.applyMix(mix);
    engine.setFilmTime(Number.NaN);
    engine.setActive(false);
    engine.disable();

    const firstResult = await engine.enable();
    const secondResult = await engine.enable();

    expect(firstResult).toEqual({ ok: true, status: "enabled" });
    expect(secondResult).toEqual({ ok: true, status: "enabled" });
    expect(FakeAudioContext.instances).toHaveLength(1);
  });

  it("keeps repeated unavailable and disposed states safe", async () => {
    vi.stubGlobal("AudioContext", undefined);
    const unavailableEngine = createResidenceAudio({ assets });
    await unavailableEngine.enable();
    await unavailableEngine.enable();
    expect(unavailableEngine.status).toBe("unavailable");

    vi.stubGlobal("AudioContext", FakeAudioContext);
    const disposedEngine = createResidenceAudio({ assets });
    disposedEngine.dispose();
    const result = await disposedEngine.enable();
    expect(result).toEqual({
      ok: false,
      status: "disposed",
      message: "Ambient sound has been disposed.",
    });
  });

  it("decodes remote MP3 buffers and builds the enabled loop graph", async () => {
    const fetchMock = installFetch();
    const engine = createResidenceAudio({ assets });

    await engine.enable();
    const context = getContext();

    expect(fetchMock).toHaveBeenCalledTimes(8);
    expect(context.decodeAudioData).toHaveBeenCalledTimes(8);
    expect(context.createGain).toHaveBeenCalledTimes(6);
    expect(context.createBiquadFilter).toHaveBeenCalledTimes(1);
    expect(context.createBufferSource).toHaveBeenCalledTimes(5);
    expect(context.filters[0].type).toBe("lowpass");
    expect(context.sources.every((source) => source.loop)).toBe(true);
    for (const source of context.sources) {
      expect(source.start).toHaveBeenCalledOnce();
    }
  });

  it("rejects non-success audio responses without exposing the status", async () => {
    vi.stubGlobal(
      "fetch",
      vi.fn(
        async () =>
          ({
            ok: false,
            status: 503,
            arrayBuffer: vi.fn(),
          }) as unknown as Response,
      ),
    );
    const engine = createResidenceAudio({ assets });

    const result = await engine.enable();

    expect(result).toEqual({
      ok: false,
      status: "error",
      message: "Ambient sound could not be loaded.",
    });
  });

  it("handles a decoder that throws before returning a promise", async () => {
    installFetch();
    FakeAudioContext.failDecodeSynchronously = true;
    const engine = createResidenceAudio({ assets });

    const result = await engine.enable();

    expect(result.status).toBe("error");
    expect(getContext().close).toHaveBeenCalledOnce();
  });

  it("reports an error when the audio context cannot resume", async () => {
    installFetch();
    FakeAudioContext.initialState = "suspended";
    FakeAudioContext.failResume = true;
    const engine = createResidenceAudio({ assets });

    const result = await engine.enable();

    expect(result.status).toBe("error");
    expect(engine.status).toBe("error");
  });

  it.each(["fetch", "decode"] as const)(
    "stays disabled with a safe error when loading fails during %s",
    async (failure) => {
      const fetchMock = installFetch();
      if (failure === "fetch") {
        fetchMock.mockRejectedValueOnce(new Error("private network detail"));
      } else {
        FakeAudioContext.failDecoding = true;
      }
      const engine = createResidenceAudio({ assets });

      const result = await engine.enable();
      const context = getContext();

      expect(result).toEqual({
        ok: false,
        status: "error",
        message: "Ambient sound could not be loaded.",
      });
      expect(engine.status).toBe("error");
      expect(context.close).toHaveBeenCalledOnce();
      expect(context.createBufferSource).not.toHaveBeenCalled();
    },
  );

  it("applies the mix to loop gains and the low-pass cutoff", async () => {
    installFetch();
    const engine = createResidenceAudio({ assets });
    await engine.enable();
    const context = getContext();

    engine.applyMix(mix);

    expect(context.gains[1].gain.targets.at(-1)).toBeCloseTo(0.9);
    expect(context.gains[2].gain.targets.at(-1)).toBeCloseTo(0.35);
    expect(context.gains[3].gain.targets.at(-1)).toBe(0);
    expect(context.gains[4].gain.targets.at(-1)).toBeCloseTo(0.125);
    expect(context.gains[5].gain.targets.at(-1)).toBeCloseTo(0.375);
    expect(context.filters[0].frequency.targets.at(-1)).toBeCloseTo(900);
  });

  it("clamps invalid and out-of-range mix values", async () => {
    installFetch();
    const engine = createResidenceAudio({ assets });
    await engine.enable();
    const context = getContext();

    engine.applyMix({
      birds: Number.NaN,
      forest: Number.POSITIVE_INFINITY,
      surf: -1,
      water: 2,
      room: 0,
      muffled: Number.NaN,
    });

    expect(context.gains[1].gain.targets.at(-1)).toBe(0);
    expect(context.gains[2].gain.targets.at(-1)).toBe(0);
    expect(context.gains[3].gain.targets.at(-1)).toBe(0);
    expect(context.gains[4].gain.targets.at(-1)).toBe(0.5);
    expect(context.filters[0].frequency.targets.at(-1)).toBe(16_000);
  });

  it("reactivates the existing graph after sound is disabled", async () => {
    installFetch();
    const engine = createResidenceAudio({ assets });
    await engine.enable();
    const context = getContext();

    engine.disable();
    expect(engine.status).toBe("disabled");
    context.state = "suspended";

    const result = await engine.enable();

    expect(result).toEqual({ ok: true, status: "enabled" });
    expect(context.resume).toHaveBeenCalledOnce();
    expect(FakeAudioContext.instances).toHaveLength(1);
  });

  it("plays intermittent calls when scroll progress crosses their thresholds", async () => {
    installFetch();
    const engine = createResidenceAudio({ assets });
    await engine.enable();
    const context = getContext();

    engine.setProgress(0.14);
    engine.setProgress(0.16);
    expect(context.createBufferSource).toHaveBeenCalledTimes(6);
    expect(context.sources[5].start).toHaveBeenCalledOnce();

    engine.setProgress(0.54);
    engine.setProgress(0.56);
    expect(context.createBufferSource).toHaveBeenCalledTimes(7);
    expect(context.sources[6].start).toHaveBeenCalledOnce();

    engine.setProgress(0.56);
    expect(context.createBufferSource).toHaveBeenCalledTimes(7);
  });

  it("fires the interior cue on threshold crossings and permits a retrigger", async () => {
    installFetch();
    const engine = createResidenceAudio({ assets });
    await engine.enable();
    const context = getContext();

    engine.setFilmTime(11.91);
    engine.setFilmTime(11.92);

    expect(context.createBufferSource).toHaveBeenCalledTimes(6);
    expect(context.sources[5].start).toHaveBeenCalledOnce();

    engine.setFilmTime(11.92);
    expect(context.createBufferSource).toHaveBeenCalledTimes(6);

    engine.setFilmTime(11.91);
    engine.setFilmTime(11.92);
    expect(context.createBufferSource).toHaveBeenCalledTimes(7);
    expect(context.sources[6].start).toHaveBeenCalledOnce();

    context.sources[6].onended?.();
    expect(context.sources[6].disconnect).toHaveBeenCalledOnce();
  });

  it("mutes and suspends while inactive, then resumes when active", async () => {
    vi.useFakeTimers();
    installFetch();
    const engine = createResidenceAudio({ assets });
    await engine.enable();
    const context = getContext();
    const masterGain = context.gains[0];

    engine.setActive(false);

    expect(masterGain.gain.targets.at(-1)).toBe(0);
    await vi.advanceTimersByTimeAsync(1200);
    expect(context.suspend).toHaveBeenCalledOnce();

    engine.setActive(true);
    await vi.advanceTimersByTimeAsync(0);

    expect(context.resume).toHaveBeenCalledOnce();
    expect(masterGain.gain.targets.at(-1)).toBe(1);
  });

  it("reactivates audio after a pending suspension completes", async () => {
    vi.useFakeTimers();
    installFetch();
    const engine = createResidenceAudio({ assets });
    await engine.enable();
    const context = getContext();
    let releaseSuspend: () => void = () => {};
    FakeAudioContext.suspendGate = new Promise<void>((resolve) => {
      releaseSuspend = resolve;
    });

    engine.setActive(false);
    await vi.advanceTimersByTimeAsync(1200);
    engine.setActive(true);
    releaseSuspend();
    await vi.advanceTimersByTimeAsync(0);

    expect(context.resume).toHaveBeenCalledOnce();
    expect(context.state).toBe("running");
  });

  it("reports an automatic resume failure through the status callback", async () => {
    installFetch();
    const onStatusChange = vi.fn();
    const engine = createResidenceAudio({ assets, onStatusChange });
    await engine.enable();
    const context = getContext();
    context.state = "suspended";
    FakeAudioContext.failResume = true;

    engine.setActive(true);

    await vi.waitFor(() => expect(engine.status).toBe("error"));
    expect(onStatusChange).toHaveBeenLastCalledWith("error");
  });

  it("keeps disposal safe when the browser rejects source and context cleanup", async () => {
    installFetch();
    const engine = createResidenceAudio({ assets });
    await engine.enable();
    FakeAudioContext.failSourceStop = true;
    FakeAudioContext.failClose = true;

    expect(() => engine.dispose()).not.toThrow();
    expect(() => engine.dispose()).not.toThrow();
    expect(engine.status).toBe("disposed");
  });

  it("keeps a failed suspension from surfacing as an unhandled rejection", async () => {
    vi.useFakeTimers();
    installFetch();
    const engine = createResidenceAudio({ assets });
    await engine.enable();
    const context = getContext();
    const masterGain = context.gains[0];
    FakeAudioContext.failSuspend = true;

    engine.setActive(false);
    await vi.advanceTimersByTimeAsync(1200);

    expect(context.suspend).toHaveBeenCalledOnce();
    expect(engine.status).toBe("error");

    engine.setActive(true);
    expect(masterGain.gain.targets.at(-1)).toBe(0);
    expect(engine.status).toBe("error");
  });

  it("releases sources, nodes, timers, and the context on disposal", async () => {
    vi.useFakeTimers();
    installFetch();
    const engine = createResidenceAudio({ assets });
    await engine.enable();
    const context = getContext();
    engine.setActive(false);

    engine.dispose();
    vi.runAllTimers();

    expect(vi.getTimerCount()).toBe(0);
    for (const source of context.sources) {
      expect(source.stop).toHaveBeenCalledOnce();
      expect(source.disconnect).toHaveBeenCalledOnce();
    }
    for (const gain of context.gains) {
      expect(gain.disconnect).toHaveBeenCalledOnce();
    }
    expect(context.filters[0].disconnect).toHaveBeenCalledOnce();
    expect(context.close).toHaveBeenCalledOnce();
    expect(engine.status).toBe("disposed");
  });
});
