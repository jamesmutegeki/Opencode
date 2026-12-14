# James Stone Residence

A scroll-driven cinematic website for a private coastal residence. Built with React, TypeScript, Tailwind CSS, and Framer Motion.

## Overview

This project recreates the Stone House Scroll Hero experience from 21st.dev as a complete, accessible single-page application. The site features:

- **Scroll-scrubbed film hero** — A 780svh desktop (620svh mobile) scroll sequence that drives a 19.85-second film through 4 thematic chapters
- **Ambient soundscape** — 5 looping audio layers with crossfades, low-pass filtering, and intermittent bird calls
- **Property introduction** — A responsive fact grid describing the residence
- **Residence gallery** — A sticky four-room sequence (Steps, Main Room, Terrace, Pool) with live region updates
- **Inquiry dialog** — Accessible form with Zod validation and local-only confirmation

## Tech Stack

- **Framework**: React 19 + TypeScript 6 + Vite 8
- **Styling**: Tailwind CSS 4 + shadcn/ui primitives
- **Animation**: Framer Motion 15 (scroll-driven animations, spring physics)
- **Forms**: React Hook Form + Zod 4 validation
- **Icons**: Lucide React
- **Fonts**: Geist Variable (via @fontsource-variable)
- **Testing**: Vitest + React Testing Library (unit/component), Playwright (E2E)
- **Linting**: ESLint + TypeScript ESLint + Prettier

## Project Structure

```
src/
├── components/
│   ├── residence/          # Residence feature components
│   │   ├── stone-house-scroll-hero.tsx   # Main scroll-driven hero
│   │   ├── residence-gallery.tsx         # Sticky room gallery
│   │   ├── property-intro.tsx            # Property fact grid
│   │   ├── inquiry-dialog.tsx            # Inquiry form dialog
│   │   └── residence-scroll-hero.module.css
│   └── ui/                 # shadcn/ui reusable primitives
│       ├── button.tsx
│       ├── dialog.tsx
│       ├── form.tsx
│       ├── input.tsx
│       ├── label.tsx
│       └── textarea.tsx
├── lib/
│   ├── residence-data.ts   # Content & asset URLs
│   ├── scroll-timeline.ts  # Scroll/timeline utilities
│   └── utils.ts            # cn() helper
├── pages/
│   └── home-page.tsx       # Main page composition
├── test/
│   └── setup.ts            # Vitest setup (matchMedia polyfill)
├── main.tsx                # App entry point
└── index.css               # Global styles + Tailwind
```

## Design Decisions

### shadcn/ui in `src/components/ui`

Reusable UI primitives live under `src/components/ui` following shadcn conventions. This separates project-editable primitives from the residence feature components in `src/components/residence`. The `@/*` path alias (configured in `tsconfig.json` and `vite.config.ts`) enables clean imports like `@/components/ui/button`.

### Asset Strategy

All media assets remain on `cdn.21st.dev`:
- Film: MP4 + WebM sources, poster, reduced-motion still
- 4 residence stills (WebP)
- 8 audio layers (MP3): 5 loops, 2 intermittent calls, 1 interior cue

This keeps the repository lightweight but introduces a runtime dependency on that CDN.

### Accessibility

- Semantic landmarks (`main`, `footer`, `section[aria-labelledby]`, `section[aria-label]`)
- `prefers-reduced-motion` replaces scroll sequence with static frame
- Audio never autoplays; requires explicit user action
- Focus management in dialog; `aria-live="polite"` for room descriptions
- Keyboard-operable controls with visible focus states

## Getting Started

### Prerequisites

- Node.js 20+
- npm 10+

### Installation

```bash
npm install
```

### Development

```bash
npm run dev          # Start Vite dev server
npm run build        # Production build (typecheck + Vite build)
npm run preview      # Preview production build locally
```

### Testing

```bash
npm run test         # Unit/component tests (Vitest)
npm run test:watch   # Watch mode
npm run test:coverage # With coverage report
npm run test:e2e     # End-to-end tests (Playwright)
npm run test:e2e:ui  # Playwright UI mode
```

### Code Quality

```bash
npm run lint         # ESLint (max-warnings 0)
npm run typecheck    # TypeScript build check
npm run format       # Prettier write
npm run format:check # Prettier check
npm run verify       # Full pipeline: lint + typecheck + test + build + e2e
```

## Acceptance Criteria

- Site presents "James Stone Residence" with generic coastal copy
- Scrolling scrubs film through full sequence with readable staged copy
- Sound control is keyboard-operable, starts only after user action, follows reference mix
- Four residence rooms advance in sticky stage with active descriptions
- "Ask about dates" opens accessible, validated inquiry dialog with local-only confirmation
- Usable reduced-motion experience and narrow-screen layout
- No inquiry data transmitted or stored
- All lint, typecheck, test, build, and e2e checks pass

## Deployment

The production build outputs to `dist/` as a static site. Deploy to any static host (Vercel, Netlify, Cloudflare Pages, GitHub Pages, etc.):

```bash
npm run build
# Deploy dist/ folder
```

Ensure the host serves `index.html` for all routes (SPA fallback).

## License

Private project. All rights reserved.