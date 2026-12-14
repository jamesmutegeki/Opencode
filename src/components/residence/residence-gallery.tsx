"use client";

import * as React from "react";
import { motion, useScroll, useTransform, MotionValue } from "framer-motion";
import { RESIDENCE_ROOMS } from "@/lib/residence-data";

function RoomItem({
  room,
  y,
  opacity,
}: {
  room: (typeof RESIDENCE_ROOMS)[0];
  y: MotionValue<number>;
  opacity: MotionValue<number>;
}) {
  return (
    <motion.div
      className="absolute inset-0"
      style={{ y, opacity }}
      initial={false}
    >
      <img
        src={room.image}
        alt={room.alt}
        className="w-full h-full object-cover"
        loading="lazy"
        decoding="async"
      />
    </motion.div>
  );
}

function ResidenceGallery() {
  const containerRef = React.useRef<HTMLDivElement>(null);
  const { scrollYProgress } = useScroll({
    target: containerRef,
    offset: ["start end", "end start"],
  });

  const roomCount = 4;

  const y0 = useTransform(scrollYProgress, [0 - 0.2, 0, 0 + 0.2], [100, 0, -100]);
  const y1 = useTransform(scrollYProgress, [1 / 3 - 0.2, 1 / 3, 1 / 3 + 0.2], [100, 0, -100]);
  const y2 = useTransform(scrollYProgress, [2 / 3 - 0.2, 2 / 3, 2 / 3 + 0.2], [100, 0, -100]);
  const y3 = useTransform(scrollYProgress, [1 - 0.2, 1, 1 + 0.2], [100, 0, -100]);

  const opacity0 = useTransform(scrollYProgress, [0 - 0.15, 0, 0 + 0.15], [0, 1, 0]);
  const opacity1 = useTransform(scrollYProgress, [1 / 3 - 0.15, 1 / 3, 1 / 3 + 0.15], [0, 1, 0]);
  const opacity2 = useTransform(scrollYProgress, [2 / 3 - 0.15, 2 / 3, 2 / 3 + 0.15], [0, 1, 0]);
  const opacity3 = useTransform(scrollYProgress, [1 - 0.15, 1, 1 + 0.15], [0, 1, 0]);

  const yValues: MotionValue<number>[] = [y0, y1, y2, y3];
  const opacityValues: MotionValue<number>[] = [opacity0, opacity1, opacity2, opacity3];

  const [activeRoom, setActiveRoom] = React.useState(0);
  const activeIndexRef = React.useRef(0);

  React.useEffect(() => {
    const unsub = scrollYProgress.on("change", (v) => {
      const index = Math.min(Math.floor(v * (roomCount - 1) + 0.5), roomCount - 1);
      if (index !== activeIndexRef.current) {
        activeIndexRef.current = index;
      }
    });
    return unsub;
  }, [scrollYProgress, roomCount]);

  React.useEffect(() => {
    const timer = setInterval(() => {
      setActiveRoom(activeIndexRef.current);
    }, 50);
    return () => clearInterval(timer);
  }, []);

  return (
    <section
      ref={containerRef}
      className="relative w-full"
      style={{ height: "400vh" }}
      aria-label="Residence gallery"
    >
      <div className="sticky top-0 h-screen w-full flex" style={{ zIndex: 10 }}>
        <div className="relative w-1/2 h-full" aria-hidden="true">
          {RESIDENCE_ROOMS.map((room, i) => (
            <RoomItem
              key={room.name}
              room={room}
              y={yValues[i]}
              opacity={opacityValues[i]}
            />
          ))}
        </div>

        <div className="w-1/2 h-full flex items-center justify-center p-12" style={{ zIndex: 20 }}>
          <div className="max-w-md" role="region" aria-live="polite" aria-label="Room description">
            <motion.h2
              className="font-heading text-2xl md:text-3xl font-medium tracking-tight"
              animate={{ opacity: [0, 1, 0], y: [20, 0, -20] }}
              transition={{ duration: 0.4 }}
            >
              {RESIDENCE_ROOMS[activeRoom].name}
            </motion.h2>
            <motion.p
              className="mt-4 text-muted-foreground leading-relaxed"
              animate={{ opacity: [0, 1, 0], y: [10, 0, -10] }}
              transition={{ duration: 0.4, delay: 0.1 }}
            >
              {RESIDENCE_ROOMS[activeRoom].description}
            </motion.p>
          </div>
        </div>
      </div>
    </section>
  );
}

export { ResidenceGallery };