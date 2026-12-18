# James Stone Residence

A single-page residence site built around a scroll-scrubbed film, an optional ambient soundtrack, and a sticky four-room gallery.

The page uses React, TypeScript, Tailwind CSS, shadcn/ui, and Framer Motion. It follows the approved design in [`docs/superpowers/specs/2026-12-14-james-stone-residence-design.md`](docs/superpowers/specs/2026-12-14-james-stone-residence-design.md).

## What the site includes

- A 780svh desktop hero and a 620svh mobile hero that scrub a 19.85-second film through four chapters.
- An opt-in Web Audio mix with five loops, two intermittent calls, a filtered interior transition, and an interior cue.
- A responsive property introduction and four-column fact grid.
- A sticky gallery for Steps, Main room, Terrace, and Pool, with polite announcements for the active room.
- A validated `Ask about dates` dialog that confirms locally without sending or storing form data.
- A held still and static gallery for visitors who prefer reduced motion.

## Stack

- React 19, TypeScript 6, and Vite 8
- Tailwind CSS 4 and shadcn/ui primitives
- Framer Motion for scroll-linked motion
- React Hook Form and Zod for the inquiry form
- Lucide React for icons
- Albert Sans for body copy and Instrument Serif for display text
- Vitest, React Testing Library, Playwright, and Axe for verification

## Run it locally

Use Node.js 20.19+ or 22.12+.

```bash
npm install
npm run dev
```

Vite prints the local URL, normally `http://localhost:5173`.

## Commands

```bash
npm run dev             # Start the development server
npm run build           # Type-check and build the static site
npm run preview         # Serve the production build locally
npm run lint            # Lint application and test sources
npm run typecheck       # Run the TypeScript project check
npm run test            # Run unit and component tests
npm run test:coverage   # Run tests with the 80% coverage gates
npm run test:e2e        # Build, then run Playwright tests
npm run test:e2e:ui     # Open the Playwright test runner
npm run format          # Format the application sources with Prettier
npm run format:check    # Check application formatting without writing files
npm run verify          # Run lint, type-check, coverage, build, and E2E checks
```

## Project structure

```text
src/
├── components/
│   ├── residence/
│   │   ├── inquiry-dialog.tsx
│   │   ├── property-intro.tsx
│   │   ├── residence-gallery.tsx
│   │   ├── sound-toggle.tsx
│   │   ├── stone-house-scroll-hero.tsx
│   │   └── *.module.css
│   └── ui/                  # shadcn/ui primitives
├── lib/
│   ├── grain.ts             # Generated film-grain tile
│   ├── inquiry-schema.ts    # Zod inquiry validation
│   ├── residence-audio.ts   # Web Audio graph and lifecycle
│   ├── residence-data.ts    # Content and media URLs
│   ├── scroll-timeline.ts   # Film, copy, and room timelines
│   └── use-reduced-motion.ts
├── pages/
│   └── home-page.tsx
├── test/
│   └── setup.ts
├── index.css
└── main.tsx
```

### shadcn/ui placement

Reusable shadcn/ui primitives live in `src/components/ui`. Residence-specific components live in `src/components/residence`. The folder split keeps editable UI primitives distinct from the site's own components.

The `@/*` alias is configured in `tsconfig.json` and `vite.config.ts`. It maps the project root to `src`, so imports can use paths such as `@/components/ui/button` and `@/lib/residence-data`.

## Media

The film, still images, and soundtrack are served from `cdn.21st.dev`. The site keeps the supplied MP4 and WebM sources, poster, reduced-motion still, four room images, five ambient loops, two intermittent calls, and the interior cue.

This avoids copying large media files into the repository, but the deployed site depends on that CDN. If the URLs change, update the media constants in `src/lib/residence-data.ts`; the components do not need to change.

## Inquiry data

The inquiry form is a front-end demonstration. Zod validates the fields in the browser, and React displays any errors beside the relevant controls. A valid form switches to a local confirmation view.

The release has no server endpoint, database, or account system. Submitted values are not transmitted or written to browser storage.

## Accessibility

- The page uses landmarks, ordered headings, descriptive image alternatives, and visible keyboard focus.
- The inquiry dialog traps focus, labels each control, reports validation errors, and restores focus when it closes.
- The gallery identifies the current room with `aria-current="step"` and announces its description with `aria-live="polite"`.
- Sound remains off until the visitor starts it.
- Reduced-motion visitors receive a static hero and room gallery.
- Playwright runs Axe checks in desktop and mobile Chromium projects.

## Deployment

`npm run build` writes the static site to `dist/`. Deploy that directory to any static host. The host only needs to serve `index.html` and the files under `dist/assets`.

The production build is a client-only application, so it does not need server-side runtime configuration or secrets.

## License

Private project. All rights reserved.
