# James Stone Residence website design

Status: Approved by James on December 14, 2026.

## Context

The James Stone Residence site will live in `D:\projects\residence`. When planning began, the directory contained a local Claude settings file and no application code, dependency manifest, source tree, or Git repository. The approved specification is now tracked in the project's initial Git commit. The implementation will start with a clean Vite, React, and TypeScript project while preserving the existing `.claude` directory.

The visual source is the public `Stone House Scroll Hero - Villa Film` component on 21st.dev. James approved a faithful reconstruction from that public reference. The source component itself is available to 21st.dev account holders, so the implementation will reproduce the observable behavior and use the reference's public CDN assets rather than copying unavailable source code.

Reference page: <https://21st.dev/@systra-tools/components/stone-house-scroll-hero>

Reference preview: <https://cdn.21st.dev/systra-tools/stone-house-scroll-hero/default/bundle.1796993406975-07d794b9-6acc-4a5e-a6f7-d97c101a24d2.html>

## Approved decisions

| Decision | Approved result |
| --- | --- |
| Workspace | Use `D:\projects\residence` |
| Brand | Use `James Stone Residence` |
| Location | Use generic coastal wording without naming a real location |
| Dates CTA | Open an inquiry dialog |
| Inquiry submission | Validate and show a local confirmation; do not transmit data |
| Assets | Keep the supplied `cdn.21st.dev` film, audio, and still URLs |
| Build approach | Reconstruct the full scroll-scrubbed experience |

## Goals

- Recreate the reference's scroll-driven film, staged typography, optional ambient sound, property introduction, and four-room sticky sequence.
- Give the experience a clear `James Stone Residence` identity while keeping the coastal, stone, shade, and air theme.
- Use shadcn/ui, Tailwind CSS, and TypeScript with accessible controls and clear project boundaries.
- Keep the site usable on narrow screens and when the visitor has reduced motion enabled.
- Provide unit, component, and end-to-end tests, plus setup and deployment documentation.

## Out of scope

- A server endpoint that receives inquiry form data
- Email delivery, CRM integration, analytics, cookies, or a content management system
- Local copies of the supplied film, audio, or still files
- A claim that the generic location copy identifies James's actual property
- Support for browsers that cannot play the supplied MP4 or WebM film

## Asset inventory

All remote media remains on `cdn.21st.dev`. The README records this dependency, and `src/lib/residence-data.ts` contains the full URL inventory.

### Film

- MP4: `https://cdn.21st.dev/assets/mirror/01/017004afe0dc52afeb6159a3010f446361e896494c8637257e4e0d91092914ac.mp4`
- WebM: `https://cdn.21st.dev/assets/mirror/4c/4c594a34f2035ac399de31da4c17607a0f8a8600cad555451525ded5bb3f8a5c.webm`
- Poster: `https://cdn.21st.dev/assets/mirror/95/95c4186c76ab5d51e83e0c8ba312f095ef5d0e01e452a775752bd717fe8a4108.webp`
- Reduced-motion still: `https://cdn.21st.dev/assets/mirror/5e/5e3468966ae011262943ae095525fd2c599d358d364644081cba993be3f6aaf1.webp`

### Residence stills

- Steps: `https://cdn.21st.dev/assets/mirror/d0/d05fd26427cda1b18c53104b7cc0fb7ca1ef0f5bf0cd9d72ec764935bda71ec3.webp`
- Main room: `https://cdn.21st.dev/assets/mirror/4b/4b2b5e40828b5e0ac6f0fb1a22ea64c0f6bea75842fe9e236c134cb365171df7.webp`
- Terrace: `https://cdn.21st.dev/assets/mirror/71/719598a3fcf6cb3f7eebe9dfa2fdeb86536775d56411fb997e8406e2034b9734.webp`
- Pool: `https://cdn.21st.dev/assets/mirror/cf/cfd49212284fdb853f85d5fcc480b65c05a5f89b60f4632d62b4675551a74029.webp`

### Ambient sound

Five looping layers control the continuous soundscape. Two shorter tracks provide intermittent calls, and one track marks the arrival at the interior scene.

- Birds: `https://cdn.21st.dev/assets/mirror/7a/7af382ed61b923aa25a9e8440ebb1612f78fc381113433a1584695442f67ee93.mp3`
- Forest: `https://cdn.21st.dev/assets/mirror/90/90742736a1d3cd3ae77a81769743c5b862bad466d4ec0d5b93382c9bffbccc8c.mp3`
- Surf: `https://cdn.21st.dev/assets/mirror/66/6681e5dfb057ab1909691b2e160fdc3d23814333816ac0ace7a4b69e6c68b610.mp3`
- Water: `https://cdn.21st.dev/assets/mirror/60/6007a02e1f8e559126c9c8f86f06f63b3a2f57cd1c6dc6ad1a52c0241468892e.mp3`
- Room: `https://cdn.21st.dev/assets/mirror/30/309081f512bb443e92c1296013146c579b45334d30ac70ad58e323823c95898f.mp3`
- Intermittent call A: `https://cdn.21st.dev/assets/mirror/1a/1aee8e33751c07a4b1d46d08c0955d4eb7f3f40e705c5caea0e8a8e16ea62518.mp3`
- Intermittent call B: `https://cdn.21st.dev/assets/mirror/d4/d4b6bf9be056f8e8516ab1a83c6d5bc733be7a885b83968484685935c32a0f1d.mp3`
- Interior cue: `https://cdn.21st.dev/assets/mirror/b6/b66c7b3c317c14bf0bb09be17ee7795b27e5d8b699270422e56204dbd101ec2b.mp3`

## Technology and structure

The application will use Vite, React, and TypeScript. Tailwind CSS provides global layout and design tokens. shadcn/ui supplies accessible primitives, Framer Motion handles discrete entrances and sticky gallery transitions, and Lucide React supplies icons.

The project will include Zod and React Hook Form for inquiry validation. Vitest and React Testing Library will cover unit and component behavior. Playwright will cover the critical visitor journey.

The source tree will use these boundaries:

```text
src/
  components/
    residence/
      inquiry-dialog.tsx
      residence-gallery.tsx
      stone-house-scroll-hero.tsx
      residence-scroll-hero.module.css
    ui/
      button.tsx
      dialog.tsx
      form.tsx
      input.tsx
      label.tsx
      textarea.tsx
  lib/
    residence-data.ts
    scroll-timeline.ts
    utils.ts
  pages/
    home-page.tsx
  test/
    setup.ts
```

shadcn/ui expects reusable primitives under `src/components/ui`. Keeping that folder separate makes it clear which code is a local primitive that the project can edit and which code belongs to the residence feature. The `@/*` alias in `tsconfig.json` and `vite.config.ts` will let imports use `@/components/...` without long relative paths.

## Content

The site will use this copy unless testing exposes a readability problem:

- Brand: `James Stone Residence`
- Residence label: `Private residence`
- Location label: `Leeward Coast`
- Opening line: `Built from the ground itself.`
- Chapter one: `01 / Material`, `One material. A hundred ways to hold light.`, `Local stone`
- Chapter two: `02 / Shade`
- Chapter three: `03 / Elements`, with `Stone / Mass`, `Shadow / Filter`, and `Air / Void`
- Chapter four: `04 / Light`, `Between stone and light.`
- Closing line: `Made for the heat.`
- Closing statement: `A house shaped by stone, shade and air.`

The property introduction will say that the house was shaped by the site. It will describe a ridge, deep roof shade, and sliding glass that opens to sea air without naming a place.

The property facts will be:

- Place: `A private coastal retreat`
- Material: `Local stone, dark timber, glass`
- Climate: `Deep shade, sea air`
- Orientation: `West, toward the sunset`

The residence sequence will retain the room names Steps, Main room, Terrace, and Pool. Their descriptions will refer to cut stone steps, a timber roof, sliding glass, a stone terrace, and an infinity pool.

## Interaction design

### Film sequence

A `780svh` segment holds a `100svh` sticky frame on desktop. A shorter `620svh` segment is used on narrow screens. Normalized scroll progress drives the video's `currentTime` across the 19.85-second source film. Smooth interpolation prevents visible jumps between keyframes.

The frame uses the supplied MP4 and WebM sources, the supplied poster, a dark base color, a generated grain tile, and a gradient that joins the film to the next section. Copy is placed in fractions of the film frame so it remains aligned when the viewport crop changes.

Discrete copy transitions use Framer Motion. Continuous frame updates use `requestAnimationFrame` and write only the styles that changed. The component will stop the animation loop, observers, and media work when it unmounts.

### Sound

The sound control starts muted. A visitor must press it before the Web Audio API may start. The control provides a pressed state and readable text for sound on and sound off.

Five loops gain and lose volume as the film moves through the ridge, forest, room, and pool. A low-pass filter muffles outdoor layers during the interior scene. Intermittent calls and the interior cue play at their reference points. Audio suspends when the hero leaves the viewport or the browser tab is hidden.

### Property introduction and rooms

The property introduction follows the film. A four-column fact grid becomes two columns on tablets and one column on small screens. The residence sequence then uses a sticky stage. Each still rises over the previous still, while the active room name and description update beside it. The description uses `aria-live="polite"` so assistive technology receives the change.

### Inquiry dialog

The `Ask about dates` button opens a shadcn/ui dialog. The form contains:

- Name
- Email address
- Arrival date
- Departure date
- Number of guests
- Notes

React Hook Form and Zod validate required fields, email format, guest count from 1 through 20, and departure after arrival. Invalid fields receive inline messages and focus moves to the first invalid control when validation fails.

A valid submission replaces the form with a confirmation that states that the demonstration does not send the inquiry. The dialog provides a close action and returns focus to the trigger.

## Data flow

The scroll container produces one normalized progress value. That value feeds three consumers:

1. The film timeline converts progress into a video time.
2. The copy timeline converts progress into opacity, position, blur, and visibility values.
3. The sound timeline converts film time into layer gains and filter frequency.

The room gallery uses Framer Motion's scroll progress to derive a continuous step value. The nearest step determines the active name and description.

## Failure handling

- If the film fails to load, the poster and base background remain visible and the text stays readable.
- If an audio file cannot be fetched or decoded, the sound control stays safe and the rest of the hero continues to work.
- If the browser does not support the Web Audio API, the sound control reports that sound is unavailable.
- If a form field fails validation, submission stops and the field receives an inline message.
- If the inquiry is valid, the local confirmation state appears without a network request.
- Unsupported media browsers receive a readable poster-based hero rather than a broken media element.

## Accessibility and performance

- The page uses landmarks, ordered headings, a logical reading order, and descriptive image alternatives.
- All controls work with a keyboard and have a visible focus state.
- The inquiry dialog traps focus while open and has an accessible title and description.
- `prefers-reduced-motion` replaces the scroll sequence with a held frame and a static room gallery.
- Audio never starts without a visitor action.
- The film preloads metadata and the stills below the fold use lazy loading and asynchronous decoding.
- The implementation limits continuous style writes and removes listeners, observers, animation frames, and audio nodes during cleanup.
- The remote asset dependency is documented so a future owner can replace the media without changing component behavior.

## Security

This release is a static client application and has no server, database, account system, or inquiry transmission. It will not store submitted inquiry data. User input is validated with Zod, React escapes rendered text, and the implementation will not use `dangerouslySetInnerHTML`. No secret or API key belongs in the repository. Remote media requests use HTTPS.

## Testing plan

### Unit tests

- Timeline interpolation returns the expected value between keyframes.
- Progress and media time stay within their bounds.
- Reduced-motion selection follows the media query.
- Inquiry schema rejects missing fields, malformed email addresses, invalid guest counts, and reversed dates.
- Inquiry schema accepts a valid request.

### Component tests

- The sound control changes its label and pressed state.
- The film overlay reflects the current progress.
- The active room name and description update as the gallery advances.
- The inquiry dialog opens, reports validation errors, and shows the confirmation after valid input.
- The film and gallery fall back when reduced motion is enabled.

### End-to-end tests

- The home page loads without a page error.
- A visitor can reach and open the inquiry dialog.
- Invalid input blocks submission and displays field errors.
- Valid input reaches the local confirmation state.
- The sound control can be operated by keyboard.
- Desktop and mobile layouts expose the main content and primary CTA.

### Visual checks

Compare the desktop hero, mobile hero, property introduction, and residence gallery with the public reference. Check the reduced-motion view and the final production build. Record viewport sizes and any accepted differences in the review notes.

## Documentation

The README will cover:

- Prerequisites and installation
- Local development, linting, tests, E2E tests, and production build
- Project structure
- The `@/*` path alias
- Why shadcn/ui primitives live in `src/components/ui`
- Media provenance and the `cdn.21st.dev` dependency
- The inquiry form's local-only behavior
- Accessibility and reduced-motion support
- Deployment notes for a static host

The README and all user-facing copy will pass the humanizer, unslop, and remove-ai-marks workflows before delivery.

## Delivery sequence

1. Initialize the Vite, React, and TypeScript project and Git repository.
2. Configure Tailwind CSS, shadcn/ui, the `@/*` alias, linting, and test runners.
3. Add timeline and validation tests before their implementations.
4. Build the data layer, film sequence, sound control, property introduction, residence gallery, and inquiry dialog.
5. Run formatting, linting, type checks, unit tests, Playwright tests, and the production build.
6. Perform code, security, accessibility, and visual reviews, then fix confirmed findings.
7. Write and clean the README, record verification results, and prepare the final sign-off summary.

## Acceptance criteria

- The site presents `James Stone Residence` and generic coastal copy without the original property name.
- Scrolling the hero scrubs the supplied film through the full sequence and keeps the staged copy readable.
- The sound control is keyboard operable, starts only after a visitor action, and follows the reference mix.
- The four residence rooms advance in a sticky stage and update their active descriptions.
- `Ask about dates` opens an accessible, validated inquiry dialog with a local-only confirmation.
- The site has a usable reduced-motion experience and a readable narrow-screen layout.
- No inquiry data is transmitted or stored in this release.
- Unit, component, E2E, lint, type-check, and production-build checks pass.
- The README explains setup, project structure, shadcn/ui placement, media provenance, accessibility, and deployment.
