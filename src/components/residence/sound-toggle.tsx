import { Volume2, VolumeX } from "lucide-react";

import styles from "./residence-scroll-hero.module.css";

export type SoundStatus = "off" | "loading" | "on" | "unavailable";

export interface SoundToggleProps {
  status: SoundStatus;
  onToggle: () => void;
  className?: string;
}

const STATUS_LABELS: Record<SoundStatus, string> = {
  off: "Sound off",
  loading: "Loading sound",
  on: "Sound on",
  unavailable: "Sound unavailable",
};

export function SoundToggle({ status, onToggle, className }: SoundToggleProps) {
  const isOn = status === "on";
  const isUnavailable = status === "unavailable";
  const isDisabled = status === "loading" || isUnavailable;
  const accessibleName =
    status === "unavailable"
      ? "Ambient sound unavailable"
      : status === "loading"
        ? "Loading ambient sound"
        : isOn
          ? "Turn off ambient sound"
          : "Turn on ambient sound";

  return (
    <button
      type="button"
      data-testid="sound-toggle"
      className={`${styles.soundControl} ${className ?? ""}`}
      onClick={onToggle}
      disabled={isDisabled}
      aria-pressed={isOn}
      data-state={status}
    >
      <span className={styles.soundIcon} aria-hidden="true">
        {isOn ? <Volume2 size={15} /> : <VolumeX size={15} />}
      </span>
      <span>{STATUS_LABELS[status]}</span>
      <span className="sr-only">{accessibleName}</span>
    </button>
  );
}
