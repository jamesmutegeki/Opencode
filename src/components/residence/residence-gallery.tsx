"use client";

import {
  motion,
  useMotionValueEvent,
  useScroll,
  useSpring,
  useTransform,
  type MotionValue,
} from "framer-motion";
import * as React from "react";

import { RESIDENCE_ROOMS } from "@/lib/residence-data";
import { clamp, nearestRoomIndex, smoothstep } from "@/lib/scroll-timeline";
import { useReducedMotion } from "@/lib/use-reduced-motion";
import styles from "./residence-gallery.module.css";

const GALLERY_ID = "stone-house-details";
const ROOM_COUNT = RESIDENCE_ROOMS.length;

type Room = (typeof RESIDENCE_ROOMS)[number];

function sheetRise(step: number, roomIndex: number): number {
  if (roomIndex <= 0) return 1;
  return smoothstep(clamp((step - (roomIndex - 1) - 0.22) / 0.6, 0, 1));
}

function StaticGallery() {
  return (
    <section
      id={GALLERY_ID}
      data-testid="static-residence-gallery"
      className={styles.staticGallery}
      aria-labelledby="static-gallery-heading"
    >
      <p id="static-gallery-heading" className={styles.eyebrow}>
        The residence
      </p>
      <div className={styles.staticGrid}>
        {RESIDENCE_ROOMS.map((room) => (
          <figure key={room.name} className={styles.staticFigure}>
            <img
              src={room.image}
              alt={room.alt}
              loading="lazy"
              decoding="async"
              className={styles.staticImage}
            />
            <figcaption className={styles.staticCaption}>
              <h2>{room.name}</h2>
              <p>{room.description}</p>
            </figcaption>
          </figure>
        ))}
      </div>
    </section>
  );
}

function RoomSheet({
  room,
  roomIndex,
  step,
}: {
  room: Room;
  roomIndex: number;
  step: MotionValue<number>;
}) {
  const isLast = roomIndex === ROOM_COUNT - 1;
  const sheetY = useTransform(step, (value) => {
    const rise = sheetRise(value, roomIndex);
    const nextRise = isLast ? 0 : sheetRise(value, roomIndex + 1);
    return `${((1 - rise) * 100 - nextRise * 14).toFixed(3)}%`;
  });
  const imageY = useTransform(step, (value) => {
    const rise = sheetRise(value, roomIndex);
    return `${(-(1 - rise) * 68).toFixed(3)}%`;
  });
  const imageScale = useTransform(step, (value) => {
    const rise = sheetRise(value, roomIndex);
    return 1.1 - rise * 0.1;
  });
  const shadowOpacity = useTransform(step, (value) => {
    if (isLast) return 0;
    return sheetRise(value, roomIndex + 1) * 0.55;
  });

  return (
    <motion.div className={styles.sheet} style={{ y: sheetY, zIndex: roomIndex }}>
      <motion.img
        src={room.image}
        alt={room.alt}
        loading="lazy"
        decoding="async"
        className={styles.sheetImage}
        style={{ y: imageY, scale: imageScale }}
      />
      <motion.span
        className={styles.sheetShadow}
        style={{ opacity: shadowOpacity }}
        aria-hidden="true"
      />
    </motion.div>
  );
}

function ScrollGallery() {
  const containerRef = React.useRef<HTMLElement>(null);
  const [activeRoom, setActiveRoom] = React.useState(0);

  const { scrollYProgress } = useScroll({
    target: containerRef,
    offset: ["start start", "end end"],
  });
  const smoothedProgress = useSpring(scrollYProgress, {
    stiffness: 170,
    damping: 32,
    mass: 0.4,
    restDelta: 0.0004,
  });
  const step = useTransform(smoothedProgress, (progress) => progress * (ROOM_COUNT - 1));

  useMotionValueEvent(scrollYProgress, "change", (progress) => {
    const nextRoom = nearestRoomIndex(progress, ROOM_COUNT);
    setActiveRoom((current) => (current === nextRoom ? current : nextRoom));
  });

  return (
    <section
      ref={containerRef}
      id={GALLERY_ID}
      data-testid="scroll-residence-gallery"
      className={styles.scrollGallery}
      aria-labelledby="scroll-gallery-heading"
      tabIndex={-1}
    >
      <div className={styles.stage}>
        <div className={styles.windowPane}>
          {RESIDENCE_ROOMS.map((room, roomIndex) => (
            <RoomSheet key={room.name} room={room} roomIndex={roomIndex} step={step} />
          ))}
        </div>

        <div className={styles.index}>
          <p id="scroll-gallery-heading" className={styles.eyebrow}>
            The residence
          </p>
          <ol className={styles.names} aria-label="Residence rooms">
            {RESIDENCE_ROOMS.map((room, roomIndex) => {
              const isActive = roomIndex === activeRoom;
              return (
                <li
                  key={room.name}
                  className={styles.name}
                  data-active={isActive}
                  aria-current={isActive ? "step" : undefined}
                >
                  <small>0{roomIndex + 1}</small>
                  <h2>{room.name}</h2>
                </li>
              );
            })}
          </ol>
          <div className={styles.description} role="status" aria-live="polite" aria-atomic="false">
            {RESIDENCE_ROOMS.map((room, roomIndex) => (
              <p
                key={room.name}
                data-active={roomIndex === activeRoom}
                aria-hidden={roomIndex !== activeRoom}
              >
                {room.description}
              </p>
            ))}
          </div>
        </div>
      </div>
    </section>
  );
}

export function ResidenceGallery() {
  const reducedMotion = useReducedMotion();
  return reducedMotion ? <StaticGallery /> : <ScrollGallery />;
}
