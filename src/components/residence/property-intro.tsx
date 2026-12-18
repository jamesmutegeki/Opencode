"use client";

import { Compass, Layers3, MapPin, Wind } from "lucide-react";

import { PROPERTY_FACTS, PROPERTY_INTRO } from "@/lib/residence-data";
import styles from "./property-intro.module.css";

const FACT_ICONS = [MapPin, Layers3, Wind, Compass] as const;

export function PropertyIntro() {
  return (
    <section className={styles.propertyIntro} aria-labelledby="property-intro-heading">
      <header className={styles.introGrid}>
        <div>
          <p className={styles.eyebrow}>The property</p>
          <h2 id="property-intro-heading" className={styles.title}>
            {PROPERTY_INTRO.title}
          </h2>
        </div>
        <p className={styles.description}>{PROPERTY_INTRO.description}</p>
      </header>

      <dl className={styles.facts} aria-label="Property facts">
        {PROPERTY_FACTS.map((fact, index) => {
          const Icon = FACT_ICONS[index];
          return (
            <div key={fact.label} className={styles.fact}>
              <Icon size={22} strokeWidth={1.3} aria-hidden="true" />
              <dt>{fact.label}</dt>
              <dd>{fact.value}</dd>
            </div>
          );
        })}
      </dl>
    </section>
  );
}
