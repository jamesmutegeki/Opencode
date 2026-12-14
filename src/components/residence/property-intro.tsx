"use client";

import { PROPERTY_INTRO, PROPERTY_FACTS } from "@/lib/residence-data";

export function PropertyIntro() {
  return (
    <section className="py-20 md:py-32 px-6" aria-labelledby="property-intro-heading">
      <div className="max-w-6xl mx-auto">
        <header className="mb-12 md:mb-16 text-center">
          <h2 id="property-intro-heading" className="font-heading text-3xl md:text-4xl lg:text-5xl font-medium tracking-tight">
            {PROPERTY_INTRO.title}
          </h2>
          <p className="mt-6 text-lg md:text-xl text-muted-foreground max-w-2xl mx-auto leading-relaxed">
            {PROPERTY_INTRO.description}
          </p>
        </header>

        <dl className="grid gap-8 sm:grid-cols-2 lg:grid-cols-4" aria-label="Property facts">
          {PROPERTY_FACTS.map((fact) => (
            <div key={fact.label} className="text-center">
              <dt className="font-heading text-sm font-medium tracking-wider uppercase text-muted-foreground">
                {fact.label}
              </dt>
              <dd className="mt-2 font-heading text-lg md:text-xl font-medium leading-snug">
                {fact.value}
              </dd>
            </div>
          ))}
        </dl>
      </div>
    </section>
  );
}