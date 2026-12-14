"use client";

import * as React from "react";
import { motion, useMotionValue, useSpring, useScroll, useTransform } from "framer-motion";
import { Volume2, VolumeX } from "lucide-react";
import styles from "./residence-scroll-hero.module.css";
import {
  BRAND,
  RESIDENCE_LABEL,
  LOCATION_LABEL,
  OPENING_LINE,
  CLOSING_LINE,
  CLOSING_STATEMENT,
  CHAPTERS,
  FILM,
  AUDIO_LAYERS,
} from "@/lib/residence-data";
import {
  progressToTime,
  isReducedMotion,
  createReducedMotionObserver,
  createIntersectionObserver,
  createVisibilityObserver,
} from "@/lib/scroll-timeline";

function ScrollHero() {
  const containerRef = React.useRef<HTMLDivElement>(null);
  const frameRef = React.useRef<HTMLDivElement>(null);
  const videoRef = React.useRef<HTMLVideoElement>(null);
  const posterRef = React.useRef<HTMLImageElement>(null);
  const reducedMotionFrameRef = React.useRef<HTMLDivElement>(null);

  const [reducedMotion, setReducedMotion] = React.useState(false);
  const [videoLoaded, setVideoLoaded] = React.useState(false);
  const [audioContext, setAudioContext] = React.useState<AudioContext | null>(null);
  const [audioNodes, setAudioNodes] = React.useState<Map<string, AudioBufferSourceNode | GainNode | BiquadFilterNode>>(new Map());
  const [soundEnabled, setSoundEnabled] = React.useState(false);
  const [audioUnavailable, setAudioUnavailable] = React.useState(false);

  const scrollProgress = useMotionValue(0);
  const videoTime = useMotionValue(0);
  const springProgress = useSpring(scrollProgress, { stiffness: 100, damping: 30 });

  const { scrollYProgress } = useScroll({
    target: containerRef,
    offset: ["start start", "end start"],
  });

  const brandOpacity = useTransform(scrollYProgress, [0, 0.05], [1, 0]);
  const residenceLabelOpacity = useTransform(scrollYProgress, [0, 0.05], [1, 0]);
  const locationLabelOpacity = useTransform(scrollYProgress, [0, 0.05], [1, 0]);
  const openingOpacity = useTransform(scrollYProgress, [0.02, 0.1, 0.22, 0.28], [0, 1, 1, 0]);

  const chapter0NumberOpacity = useTransform(scrollYProgress, [0.05, 0.1, 0.22, 0.28], [0, 1, 1, 0]);
  const chapter0HeadlineOpacity = useTransform(scrollYProgress, [0.08, 0.15, 0.25, 0.3], [0, 1, 1, 0]);
  const chapter0SublineOpacity = useTransform(scrollYProgress, [0.12, 0.2, 0.28, 0.35], [0, 1, 1, 0]);

  const chapter1NumberOpacity = useTransform(scrollYProgress, [0.25, 0.3, 0.45, 0.5], [0, 1, 1, 0]);

  const chapter2NumberOpacity = useTransform(scrollYProgress, [0.5, 0.55, 0.7, 0.75], [0, 1, 1, 0]);
  const chapter2HeadlineOpacity = useTransform(scrollYProgress, [0.53, 0.6, 0.7, 0.75], [0, 1, 1, 0]);
  const chapter2SublineOpacity = useTransform(scrollYProgress, [0.57, 0.65, 0.72, 0.78], [0, 1, 1, 0]);
  const chapter2Subline2Opacity = useTransform(scrollYProgress, [0.6, 0.68, 0.75, 0.8], [0, 1, 1, 0]);

  const chapter3NumberOpacity = useTransform(scrollYProgress, [0.75, 0.8, 0.9, 0.95], [0, 1, 1, 0]);
  const chapter3HeadlineOpacity = useTransform(scrollYProgress, [0.78, 0.85, 0.92, 0.98], [0, 1, 1, 0]);

  const closingOpacity = useTransform(scrollYProgress, [0.9, 0.95, 1, 1], [0, 1, 1, 0]);
  const statementOpacity = useTransform(scrollYProgress, [0.93, 0.98, 1, 1], [0, 1, 1, 0]);

  const playOneShot = React.useCallback(
    (_name: string, buffer: AudioBuffer, gainNode: GainNode) => {
      if (!audioContext) return;
      const source = audioContext.createBufferSource();
      source.buffer = buffer;
      source.connect(gainNode);
      source.start(0);
    },
    [audioContext]
  );

  const updateAudio = React.useCallback(
    (time: number) => {
      if (!audioContext || audioNodes.size === 0) return;
      const progress = time / FILM.duration;

      for (const layer of AUDIO_LAYERS.loops) {
        const gainNode = audioNodes.get(`${layer.name}Gain`) as GainNode | undefined;
        if (!gainNode) continue;

        if (progress >= layer.start && progress <= layer.end) {
          const localProgress = (progress - layer.start) / (layer.end - layer.start);
          const targetGain = layer.name === "room" ? 0.4 : 0.3;
          gainNode.gain.linearRampToValueAtTime(targetGain * localProgress, audioContext.currentTime + 0.1);
        } else {
          gainNode.gain.linearRampToValueAtTime(0, audioContext.currentTime + 0.1);
        }
      }

      const filter = audioNodes.get("filter") as BiquadFilterNode | undefined;
      if (filter && progress >= 0.6 && progress <= 0.85) {
        filter.frequency.linearRampToValueAtTime(800, audioContext.currentTime + 0.1);
      } else if (filter) {
        filter.frequency.linearRampToValueAtTime(20000, audioContext.currentTime + 0.1);
      }

      for (const shot of AUDIO_LAYERS.intermittent) {
        const buffer = audioNodes.get(shot.name) as AudioBuffer | undefined;
        if (!buffer) continue;
        if (Math.abs(progress - shot.time) < 0.005) {
          const masterGain = audioNodes.get("master") as GainNode | undefined;
          if (masterGain) playOneShot(shot.name, buffer, masterGain);
        }
      }

      if (Math.abs(progress - AUDIO_LAYERS.interiorCue.time) < 0.005) {
        const buffer = audioNodes.get(AUDIO_LAYERS.interiorCue.name) as AudioBuffer | undefined;
        const masterGain = audioNodes.get("master") as GainNode | undefined;
        if (buffer && masterGain) playOneShot(AUDIO_LAYERS.interiorCue.name, buffer, masterGain);
      }
    },
    [audioContext, audioNodes, playOneShot]
  );

  const resumeAudio = React.useCallback(() => {
    if (audioContext?.state === "suspended") {
      audioContext.resume();
    }
  }, [audioContext]);

  const suspendAudio = React.useCallback(() => {
    if (audioContext?.state === "running") {
      audioContext.suspend();
    }
  }, [audioContext]);

  React.useEffect(() => {
    const unsubscribe = scrollYProgress.on("change", (v) => {
      scrollProgress.set(Math.max(0, Math.min(1, v)));
    });
    return unsubscribe;
  }, [scrollYProgress, scrollProgress]);

  React.useEffect(() => {
    const unsub = videoTime.on("change", (t) => {
      if (videoRef.current && !videoRef.current.paused) {
        videoRef.current.currentTime = t;
      }
      updateAudio(t);
    });
    return unsub;
  }, [videoTime, updateAudio]);

  React.useEffect(() => {
    const unsub = springProgress.on("change", (v) => {
      videoTime.set(progressToTime(v, FILM.duration));
    });
    return unsub;
  }, [springProgress, videoTime]);

  const reducedMotionStateRef = React.useRef(isReducedMotion());
  React.useEffect(() => {
    reducedMotionStateRef.current = isReducedMotion();
    setReducedMotion(reducedMotionStateRef.current);
    return createReducedMotionObserver((reduced) => {
      reducedMotionStateRef.current = reduced;
      setReducedMotion(reduced);
    });
  }, []);

  React.useEffect(() => {
    const frame = frameRef.current;
    if (!frame) return;
    return createIntersectionObserver(frame, (visible) => {
      if (videoRef.current) {
        if (visible && soundEnabled) {
          videoRef.current.play().catch(() => {});
          resumeAudio();
        } else {
          videoRef.current.pause();
          suspendAudio();
        }
      }
    });
  }, [soundEnabled, resumeAudio, suspendAudio]);

  React.useEffect(() => {
    return createVisibilityObserver((visible) => {
      if (videoRef.current) {
        if (visible && soundEnabled) {
          videoRef.current.play().catch(() => {});
          resumeAudio();
        } else {
          videoRef.current.pause();
          suspendAudio();
        }
      }
    });
  }, [soundEnabled, resumeAudio, suspendAudio]);

  const initAudio = React.useCallback(async () => {
    if (typeof AudioContext === "undefined") {
      setAudioUnavailable(true);
      return;
    }
    const ctx = new AudioContext();
    setAudioContext(ctx);

    const nodes = new Map<string, AudioBufferSourceNode | GainNode | BiquadFilterNode>();
    const buffers: Map<string, AudioBuffer> = new Map();

    try {
      for (const layer of AUDIO_LAYERS.loops) {
        const response = await fetch(layer.url);
        const arrayBuffer = await response.arrayBuffer();
        const buffer = await ctx.decodeAudioData(arrayBuffer);
        buffers.set(layer.name, buffer);
      }
      for (const layer of AUDIO_LAYERS.intermittent) {
        const response = await fetch(layer.url);
        const arrayBuffer = await response.arrayBuffer();
        const buffer = await ctx.decodeAudioData(arrayBuffer);
        buffers.set(layer.name, buffer);
      }
      const response = await fetch(AUDIO_LAYERS.interiorCue.url);
      const arrayBuffer = await response.arrayBuffer();
      const buffer = await ctx.decodeAudioData(arrayBuffer);
      buffers.set(AUDIO_LAYERS.interiorCue.name, buffer);
    } catch {
      setAudioUnavailable(true);
      return;
    }

    const masterGain = ctx.createGain();
    masterGain.gain.value = 0.6;
    masterGain.connect(ctx.destination);
    nodes.set("master", masterGain);

    const filter = ctx.createBiquadFilter();
    filter.type = "lowpass";
    filter.frequency.value = 20000;
    filter.connect(masterGain);
    nodes.set("filter", filter);

    for (const layer of AUDIO_LAYERS.loops) {
      const gain = ctx.createGain();
      gain.gain.value = 0;
      gain.connect(filter);
      nodes.set(`${layer.name}Gain`, gain);
      const source = ctx.createBufferSource();
      source.buffer = buffers.get(layer.name)!;
      source.loop = true;
      source.connect(gain);
      source.start(0);
      nodes.set(`${layer.name}Source`, source);
    }

    setAudioNodes(nodes);
  }, []);

  const toggleSound = React.useCallback(async () => {
    if (!soundEnabled) {
      if (!audioContext) {
        await initAudio();
      }
      if (audioContext?.state === "suspended") {
        await audioContext.resume();
      }
      if (videoRef.current) {
        await videoRef.current.play().catch(() => {});
      }
      setSoundEnabled(true);
    } else {
      if (videoRef.current) videoRef.current.pause();
      suspendAudio();
      setSoundEnabled(false);
    }
  }, [soundEnabled, audioContext, initAudio, suspendAudio]);

  React.useEffect(() => {
    if (!videoRef.current) return;
    const video = videoRef.current;
    video.muted = true;
    video.playsInline = true;
    video.preload = "metadata";

    const handleLoadedData = () => setVideoLoaded(true);

    video.addEventListener("loadeddata", handleLoadedData);

    return () => {
      video.removeEventListener("loadeddata", handleLoadedData);
    };
  }, []);

  if (reducedMotion) {
    return (
      <div className={styles.reducedMotionFrame} ref={reducedMotionFrameRef} role="region" aria-label="Residence hero, reduced motion">
        <img
          ref={posterRef}
          src={FILM.reducedMotionStill}
          alt=""
          className={styles.reducedMotionImage}
          aria-hidden="true"
        />
        <div className={styles.reducedMotionBrand}>{BRAND}</div>
        <h1 className={styles.reducedMotionOpening}>{OPENING_LINE}</h1>
        <p className={styles.reducedMotionClosing}>{CLOSING_LINE}</p>
        <p className={styles.reducedMotionStatement}>{CLOSING_STATEMENT}</p>
      </div>
    );
  }

  return (
    <div
      ref={containerRef}
      className={`${styles.hero} ${styles.heroDesktop}`}
      role="region"
      aria-label="James Stone Residence scroll experience"
    >
      <div ref={frameRef} className={styles.frame}>
        <div className={styles.videoWrapper} aria-hidden="true">
          <video
            ref={videoRef}
            className={`${styles.video} ${videoLoaded ? styles.videoLoaded : ""}`}
            poster={FILM.poster}
            playsInline
            muted
            preload="metadata"
            aria-hidden="true"
          >
            <source src={FILM.webm} type="video/webm" />
            <source src={FILM.mp4} type="video/mp4" />
          </video>
          <img
            ref={posterRef}
            src={FILM.poster}
            alt=""
            className={styles.poster}
            aria-hidden="true"
          />
          <div className={styles.grain} aria-hidden="true" />
          <div className={styles.gradientOverlay} aria-hidden="true" />
        </div>

        <div className={styles.copyLayer} style={{ top: 0, left: 0, right: 0, bottom: 0 }} aria-hidden="true">
          <motion.div className={styles.brandCopy} style={{ opacity: brandOpacity }}>
            {BRAND}
          </motion.div>
          <motion.div className={styles.residenceLabel} style={{ opacity: residenceLabelOpacity }}>
            {RESIDENCE_LABEL}
          </motion.div>
          <motion.div className={styles.locationLabel} style={{ opacity: locationLabelOpacity }}>
            {LOCATION_LABEL}
          </motion.div>

          <motion.p className={styles.openingLine} style={{ opacity: openingOpacity }}>
            {OPENING_LINE}
          </motion.p>

          <motion.p className={styles.chapterNumber} style={{ opacity: chapter0NumberOpacity }}>
            {CHAPTERS[0].number}
          </motion.p>
          <motion.p className={styles.chapterHeadline} style={{ opacity: chapter0HeadlineOpacity }}>
            {CHAPTERS[0].headline}
          </motion.p>
          <motion.p className={styles.chapterSubline} style={{ opacity: chapter0SublineOpacity }}>
            {CHAPTERS[0].subline}
          </motion.p>

          <motion.p className={styles.chapterNumber} style={{ opacity: chapter1NumberOpacity }}>
            {CHAPTERS[1].number}
          </motion.p>

          <motion.p className={styles.chapterNumber} style={{ opacity: chapter2NumberOpacity }}>
            {CHAPTERS[2].number}
          </motion.p>
          <motion.p className={styles.chapterHeadline} style={{ opacity: chapter2HeadlineOpacity }}>
            {CHAPTERS[2].headline}
          </motion.p>
          <motion.p className={styles.chapterSubline} style={{ opacity: chapter2SublineOpacity }}>
            {CHAPTERS[2].subline}
          </motion.p>
          <motion.p className={styles.chapterSubline2} style={{ opacity: chapter2Subline2Opacity }}>
            {CHAPTERS[2].subline2}
          </motion.p>

          <motion.p className={styles.chapterNumber} style={{ opacity: chapter3NumberOpacity }}>
            {CHAPTERS[3].number}
          </motion.p>
          <motion.p className={styles.chapterHeadline} style={{ opacity: chapter3HeadlineOpacity }}>
            {CHAPTERS[3].headline}
          </motion.p>

          <motion.p className={styles.closingLine} style={{ opacity: closingOpacity }}>
            {CLOSING_LINE}
          </motion.p>
          <motion.p className={styles.closingStatement} style={{ opacity: statementOpacity }}>
            {CLOSING_STATEMENT}
          </motion.p>
        </div>
      </div>

      <button
        className={`${styles.soundControl} ${soundEnabled ? styles.soundControlPressed : ""}`}
        onClick={toggleSound}
        disabled={audioUnavailable}
        aria-pressed={soundEnabled}
        aria-label={soundEnabled ? "Turn off ambient sound" : "Turn on ambient sound"}
        aria-disabled={audioUnavailable}
        title={audioUnavailable ? "Sound unavailable in this browser" : ""}
      >
        <span className={styles.soundIcon} aria-hidden="true">
          {soundEnabled ? <Volume2 size={16} /> : <VolumeX size={16} />}
        </span>
        <span>{soundEnabled ? "Sound on" : audioUnavailable ? "Sound unavailable" : "Sound off"}</span>
      </button>
    </div>
  );
}

export function StoneHouseScrollHero() {
  return <ScrollHero />;
}