"use client";

import {
  motion,
  useMotionValueEvent,
  useScroll,
  useTransform,
  type MotionValue,
} from "framer-motion";
import { ArrowDownRight } from "lucide-react";
import * as React from "react";

import { SoundToggle, type SoundStatus } from "@/components/residence/sound-toggle";
import { createGrainTile, type GrainTile } from "@/lib/grain";
import {
  createResidenceAudio,
  type ResidenceAudioEngine,
  type ResidenceAudioStatus,
} from "@/lib/residence-audio";
import {
  AUDIO_ASSETS,
  BRAND,
  CLOSING_LINE,
  CLOSING_STATEMENT,
  FILM,
  LOCATION_LABEL,
  OPENING_LINE,
  RESIDENCE_LABEL,
} from "@/lib/residence-data";
import {
  copyStateFromProgress,
  createIntersectionObserver,
  createVisibilityObserver,
  filmTimeFromProgress,
  soundMixFromTime,
} from "@/lib/scroll-timeline";
import { useReducedMotion } from "@/lib/use-reduced-motion";
import styles from "./residence-scroll-hero.module.css";

const DETAILS_ID = "stone-house-details";
const FILM_TIME_TOLERANCE_SECONDS = 0.04;

function isSoundControlDisabled(status: SoundStatus): boolean {
  return status === "loading" || status === "unavailable";
}

function soundStatusFromEngine(status: ResidenceAudioStatus): SoundStatus {
  if (status === "enabling") return "loading";
  if (status === "enabled") return "on";
  if (status === "unavailable" || status === "error" || status === "disposed") {
    return "unavailable";
  }
  return "off";
}

function isAudioActive(inViewport: boolean, documentVisible: boolean): boolean {
  return inViewport && documentVisible;
}

function syncVideoTime(video: HTMLVideoElement | null, time: number): void {
  if (!video) return;
  if (video.readyState < HTMLMediaElement.HAVE_METADATA) return;
  if (video.seeking) return;
  if (Math.abs(video.currentTime - time) <= FILM_TIME_TOLERANCE_SECONDS) return;
  video.currentTime = time;
}

function ReducedMotionHero() {
  return (
    <section className={styles.reducedMotionHero} aria-labelledby="residence-hero-heading">
      <img
        data-testid="reduced-motion-still"
        className={styles.reducedMotionImage}
        src={FILM.reducedMotionStill}
        alt="Stone residence and infinity pool overlooking a green coastal landscape"
      />
      <div className={styles.reducedMotionOverlay} aria-hidden="true" />
      <div className={styles.reducedMotionContent}>
        <p className={styles.reducedMotionBrand}>{BRAND}</p>
        <h1 id="residence-hero-heading" className={styles.reducedMotionHeading}>
          {OPENING_LINE}
        </h1>
        <p className={styles.reducedMotionClosing}>{CLOSING_LINE}</p>
        <p className={styles.reducedMotionStatement}>{CLOSING_STATEMENT}</p>
        <a className={styles.exploreLink} href={`#${DETAILS_ID}`}>
          <span>Explore the house</span>
          <ArrowDownRight size={18} strokeWidth={1.5} aria-hidden="true" />
        </a>
      </div>
    </section>
  );
}

interface HeroMediaProps {
  filmFailed: boolean;
  grain: GrainTile | null;
  onFilmError: () => void;
  videoRef: React.RefObject<HTMLVideoElement | null>;
}

function HeroMedia({ filmFailed, grain, onFilmError, videoRef }: HeroMediaProps) {
  return (
    <div className={styles.mediaLayer}>
      <video
        ref={videoRef}
        data-testid="residence-film"
        className={`${styles.video} ${filmFailed ? styles.videoFailed : ""}`}
        poster={FILM.poster}
        playsInline
        muted
        preload="metadata"
        aria-label="A camera flight over a coastal stone residence and its infinity pool"
        onError={onFilmError}
      >
        <source src={FILM.mp4} type="video/mp4" />
        <source src={FILM.webm} type="video/webm" />
      </video>
      <img
        data-testid="residence-poster"
        src={FILM.poster}
        alt=""
        className={`${styles.poster} ${filmFailed ? styles.posterVisible : ""}`}
        aria-hidden="true"
      />
      <div
        className={styles.grain}
        style={
          grain
            ? {
                backgroundImage: `url("${grain.url}")`,
                backgroundSize: `${grain.size}px ${grain.size}px`,
              }
            : undefined
        }
        aria-hidden="true"
      />
      <div className={styles.gradientOverlay} aria-hidden="true" />
    </div>
  );
}

function HeroLabels({ scrollYProgress }: { scrollYProgress: MotionValue<number> }) {
  const copyState = useTransform(scrollYProgress, copyStateFromProgress);
  const brandOpacity = useTransform(copyState, (state) => state.brand);
  const privateNoteOpacity = useTransform(copyState, (state) => state.privateNote);
  const placeOpacity = useTransform(copyState, (state) => state.place);

  return (
    <>
      <motion.div className={styles.brandCopy} style={{ opacity: brandOpacity }}>
        {BRAND}
      </motion.div>
      <motion.div
        className={styles.privateNote}
        style={{ opacity: privateNoteOpacity }}
        aria-hidden="true"
      >
        {RESIDENCE_LABEL}
      </motion.div>
      <motion.div
        className={styles.placeLabel}
        style={{ opacity: placeOpacity }}
        aria-hidden="true"
      >
        {LOCATION_LABEL}
      </motion.div>
    </>
  );
}

interface HeroChapterCopyProps {
  filmFailed: boolean;
  houseCtaVisible: boolean;
  scrollYProgress: MotionValue<number>;
}

function HeroChapterCopy({ filmFailed, houseCtaVisible, scrollYProgress }: HeroChapterCopyProps) {
  const copyState = useTransform(scrollYProgress, copyStateFromProgress);
  const openingOpacity = useTransform(copyState, (state) => state.opening);
  const stoneNumberOpacity = useTransform(copyState, (state) => state.stoneNumber);
  const stoneSentenceOpacity = useTransform(copyState, (state) => state.stoneSentence);
  const stoneNoteOpacity = useTransform(copyState, (state) => state.stoneNote);
  const shadowOpacity = useTransform(copyState, (state) => state.shadow);
  const elementHeadingOpacity = useTransform(copyState, (state) => state.elementHeading);
  const stoneWordOpacity = useTransform(copyState, (state) => state.stoneWord);
  const shadowWordOpacity = useTransform(copyState, (state) => state.shadowWord);
  const airWordOpacity = useTransform(copyState, (state) => state.airWord);
  const lightOpacity = useTransform(copyState, (state) => state.light);
  const closingBrandOpacity = useTransform(copyState, (state) => state.closingBrand);
  const closingTextOpacity = useTransform(copyState, (state) => state.closingText);
  const houseCtaOpacity = useTransform(copyState, (state) => state.houseCta);

  return (
    <>
      {filmFailed ? (
        <h1 className={styles.openingLine}>
          {"Built from "}
          <br />
          {"the ground itself."}
        </h1>
      ) : (
        <motion.h1 className={styles.openingLine} style={{ opacity: openingOpacity }}>
          {"Built from "}
          <br />
          {"the ground itself."}
        </motion.h1>
      )}

      <motion.div className={`${styles.copyBlock} ${styles.materialBlock}`} aria-hidden="true">
        <motion.span className={styles.smallLabel} style={{ opacity: stoneNumberOpacity }}>
          01 / Material
        </motion.span>
        <motion.p className={styles.stoneSentence} style={{ opacity: stoneSentenceOpacity }}>
          One material.
          <br />
          A hundred ways
          <br />
          to hold light.
        </motion.p>
        <motion.span
          className={`${styles.smallLabel} ${styles.stoneNote}`}
          style={{ opacity: stoneNoteOpacity }}
        >
          Local stone
        </motion.span>
      </motion.div>

      <motion.div className={`${styles.copyBlock} ${styles.shadeBlock}`} aria-hidden="true">
        <motion.span className={styles.smallLabel} style={{ opacity: shadowOpacity }}>
          02 / Shade
        </motion.span>
      </motion.div>

      <motion.div className={`${styles.copyBlock} ${styles.elementBlock}`} aria-hidden="true">
        <motion.span className={styles.smallLabel} style={{ opacity: elementHeadingOpacity }}>
          03 / Elements
        </motion.span>
        <motion.div
          className={`${styles.wordBlock} ${styles.stoneWord}`}
          style={{ opacity: stoneWordOpacity }}
        >
          <strong>Stone</strong>
          <span>Mass</span>
        </motion.div>
        <motion.div
          className={`${styles.wordBlock} ${styles.shadowWord}`}
          style={{ opacity: shadowWordOpacity }}
        >
          <strong>Shadow</strong>
          <span>Filter</span>
        </motion.div>
        <motion.div
          className={`${styles.wordBlock} ${styles.airWord}`}
          style={{ opacity: airWordOpacity }}
        >
          <strong>Air</strong>
          <span>Void</span>
        </motion.div>
      </motion.div>

      <motion.div className={`${styles.copyBlock} ${styles.lightBlock}`} aria-hidden="true">
        <motion.span className={styles.smallLabel} style={{ opacity: lightOpacity }}>
          04 / Light
        </motion.span>
        <motion.p className={styles.lightSentence} style={{ opacity: lightOpacity }}>
          Between stone
          <br />
          and light.
        </motion.p>
      </motion.div>

      <motion.div className={`${styles.copyBlock} ${styles.closingBlock}`} aria-hidden="true">
        <motion.span className={styles.smallLabel} style={{ opacity: closingBrandOpacity }}>
          {LOCATION_LABEL}
        </motion.span>
        <motion.p className={styles.closingLine} style={{ opacity: closingTextOpacity }}>
          {CLOSING_LINE}
        </motion.p>
        <motion.p className={styles.closingStatement} style={{ opacity: closingTextOpacity }}>
          {CLOSING_STATEMENT}
        </motion.p>
      </motion.div>

      <motion.a
        className={`${styles.houseCta} ${houseCtaVisible ? "" : styles.ctaHidden}`}
        href={`#${DETAILS_ID}`}
        aria-label="Explore the house"
        aria-hidden={!houseCtaVisible}
        tabIndex={houseCtaVisible ? 0 : -1}
        style={{ opacity: houseCtaOpacity }}
      >
        <span>Explore the house</span>
        <ArrowDownRight size={22} strokeWidth={1.25} aria-hidden="true" />
      </motion.a>
    </>
  );
}

interface SoundInvitationProps {
  onToggle: () => void;
  opacity: MotionValue<number>;
  status: SoundStatus;
  visible: boolean;
}

function SoundInvitation({ onToggle, opacity, status, visible }: SoundInvitationProps) {
  const buttonRef = React.useRef<HTMLButtonElement>(null);
  const isOn = status === "on";

  React.useEffect(() => {
    if (!visible && document.activeElement === buttonRef.current) {
      buttonRef.current?.blur();
    }
  }, [visible]);

  return (
    <motion.button
      ref={buttonRef}
      type="button"
      data-testid="sound-invitation"
      className={styles.invitation}
      style={{ opacity }}
      onClick={onToggle}
      disabled={!visible || isSoundControlDisabled(status)}
      aria-hidden={!visible}
      aria-pressed={isOn}
      tabIndex={visible ? 0 : -1}
    >
      <span className={styles.waves} data-on={isOn} aria-hidden="true">
        <i />
        <i />
        <i />
        <i />
        <i />
      </span>
      <span>
        <small>Ambient sound</small>
        <span className={styles.invitationWord}>{isOn ? "Turn sound off" : "Turn sound on"}</span>
      </span>
    </motion.button>
  );
}

interface ResidenceSoundController {
  status: SoundStatus;
  syncFilmTime: (filmTime: number) => void;
  syncProgress: (progress: number) => void;
  toggleSound: () => Promise<void>;
}

function useResidenceSound(
  frameRef: React.RefObject<HTMLDivElement | null>,
): ResidenceSoundController {
  const audioEngineRef = React.useRef<ResidenceAudioEngine | null>(null);
  const currentFilmTimeRef = React.useRef(0);
  const currentProgressRef = React.useRef(0);
  const isInViewportRef = React.useRef(true);
  const isDocumentVisibleRef = React.useRef(true);
  const mountedRef = React.useRef(true);
  const [status, setStatus] = React.useState<SoundStatus>("off");

  const handleEngineStatus = React.useCallback((engineStatus: ResidenceAudioStatus) => {
    if (!mountedRef.current) return;
    setStatus(soundStatusFromEngine(engineStatus));
  }, []);

  React.useEffect(() => {
    mountedRef.current = true;

    return () => {
      mountedRef.current = false;
      audioEngineRef.current?.dispose();
      audioEngineRef.current = null;
    };
  }, []);

  React.useEffect(() => {
    const updateAudioActivity = () => {
      const active = isAudioActive(isInViewportRef.current, isDocumentVisibleRef.current);
      audioEngineRef.current?.setActive(active);
    };

    const stopIntersectionObserver = createIntersectionObserver(frameRef.current, (visible) => {
      isInViewportRef.current = visible;
      updateAudioActivity();
    });
    const stopVisibilityObserver = createVisibilityObserver((visible) => {
      isDocumentVisibleRef.current = visible;
      updateAudioActivity();
    });

    return () => {
      stopIntersectionObserver();
      stopVisibilityObserver();
    };
  }, [frameRef]);

  const syncFilmTime = React.useCallback((filmTime: number) => {
    currentFilmTimeRef.current = filmTime;
    const engine = audioEngineRef.current;
    engine?.applyMix(soundMixFromTime(filmTime));
    engine?.setFilmTime(filmTime);
  }, []);

  const syncProgress = React.useCallback((progress: number) => {
    currentProgressRef.current = progress;
    audioEngineRef.current?.setProgress(progress);
  }, []);

  const toggleSound = React.useCallback(async () => {
    if (isSoundControlDisabled(status)) return;

    if (status === "on") {
      audioEngineRef.current?.disable();
      setStatus("off");
      return;
    }

    setStatus("loading");
    const engine =
      audioEngineRef.current ??
      createResidenceAudio({
        assets: {
          loops: AUDIO_ASSETS.loops,
          intermittent: AUDIO_ASSETS.intermittent,
          interiorCue: AUDIO_ASSETS.interiorCue,
        },
        onStatusChange: handleEngineStatus,
      });
    audioEngineRef.current = engine;

    const result = await engine.enable();
    if (!mountedRef.current) return;

    if (result.ok) {
      const filmTime = currentFilmTimeRef.current;
      engine.applyMix(soundMixFromTime(filmTime));
      engine.setFilmTime(filmTime);
      engine.setProgress(currentProgressRef.current);
      engine.setActive(isAudioActive(isInViewportRef.current, isDocumentVisibleRef.current));
      setStatus("on");
      return;
    }

    setStatus("unavailable");
  }, [handleEngineStatus, status]);

  return { status, syncFilmTime, syncProgress, toggleSound };
}

function ScrollHero() {
  const containerRef = React.useRef<HTMLDivElement>(null);
  const frameRef = React.useRef<HTMLDivElement>(null);
  const videoRef = React.useRef<HTMLVideoElement>(null);
  const sound = useResidenceSound(frameRef);

  const [filmFailed, setFilmFailed] = React.useState(false);
  const [grain] = React.useState<GrainTile | null>(() => createGrainTile());
  const [houseCtaVisible, setHouseCtaVisible] = React.useState(false);
  const [invitationVisible, setInvitationVisible] = React.useState(true);

  const { scrollYProgress } = useScroll({
    target: containerRef,
    offset: ["start start", "end start"],
  });
  const filmTime = useTransform(scrollYProgress, filmTimeFromProgress);

  const invitationOpacity = useTransform(
    scrollYProgress,
    (progress) => copyStateFromProgress(progress).invitation,
  );

  useMotionValueEvent(filmTime, "change", (time) => {
    syncVideoTime(videoRef.current, time);
    sound.syncFilmTime(time);
  });

  useMotionValueEvent(scrollYProgress, "change", (progress) => {
    const copyState = copyStateFromProgress(progress);
    const nextHouseCtaVisible = copyState.houseCta > 0.02;
    const nextInvitationVisible = copyState.invitation > 0.01;
    setHouseCtaVisible((current) =>
      current === nextHouseCtaVisible ? current : nextHouseCtaVisible,
    );
    setInvitationVisible((current) =>
      current === nextInvitationVisible ? current : nextInvitationVisible,
    );
    sound.syncProgress(progress);
  });

  return (
    <div
      ref={containerRef}
      className={styles.hero}
      role="region"
      aria-label="James Stone Residence scroll experience"
    >
      <div ref={frameRef} className={styles.frame}>
        <HeroMedia
          filmFailed={filmFailed}
          grain={grain}
          onFilmError={() => setFilmFailed(true)}
          videoRef={videoRef}
        />

        <HeroLabels scrollYProgress={scrollYProgress} />

        <SoundToggle
          status={sound.status}
          onToggle={() => void sound.toggleSound()}
          className={styles.soundControlPosition}
        />

        <SoundInvitation
          onToggle={() => void sound.toggleSound()}
          opacity={invitationOpacity}
          status={sound.status}
          visible={invitationVisible}
        />

        <HeroChapterCopy
          filmFailed={filmFailed}
          houseCtaVisible={houseCtaVisible}
          scrollYProgress={scrollYProgress}
        />
      </div>
    </div>
  );
}

export function StoneHouseScrollHero() {
  const reducedMotion = useReducedMotion();

  return reducedMotion ? <ReducedMotionHero /> : <ScrollHero />;
}
