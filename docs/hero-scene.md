# Hero scene: Systems Constellation

The home page's hero shows the five flagship projects as nodes around an orchestration core
([design spec §6–§11](visual-design-spec.md#6-hero-3d-scene-specification)). The scene is a
progressive enhancement: everyone first gets a complete static version, and only capable devices
then load the 3D scene on top of it. These notes cover how it loads, what it costs, and how it is
tested.

## Files

| File                                                                                        | Role                                                                                                     |
| ------------------------------------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------- |
| [`lib/projects/constellation.ts`](../lib/projects/constellation.ts)                         | The layout: node slots, the shared frame, label anchors, connector curves, camera fit                    |
| [`lib/projects/scene-tier.ts`](../lib/projects/scene-tier.ts)                               | Which tier a device gets, or none; resolution caps, idle frame rates, parallax strength                  |
| [`components/home/constellation-poster.tsx`](../components/home/constellation-poster.tsx)   | The static SVG constellation (server-rendered)                                                           |
| [`components/home/systems-constellation.tsx`](../components/home/systems-constellation.tsx) | The hero's client component: capability check, lazy loading, labels, project links, preview panel        |
| [`components/home/constellation-scene.tsx`](../components/home/constellation-scene.tsx)     | The lazily loaded canvas: frame scheduling, visibility, GSAP intro and scroll exit, WebGL context events |
| [`components/home/constellation-objects.tsx`](../components/home/constellation-objects.tsx) | The 3D core, nodes, connectors and particles                                                             |

## How it loads

1. **Server-rendered first.** The poster, the node labels, the list of project links ("Systems in
   the constellation") and the preview panel are plain HTML and SVG. This is the whole experience
   without JavaScript or WebGL, and it is what every visitor sees first. The headline, navigation
   and calls to action never wait for the scene. When motion is allowed, the poster assembles in a
   short CSS intro alongside the hero text: the light, the core, the connectors, then the nodes
   ([motion notes](motion.md)).
2. **Capability check.** After hydration, when the browser is idle (at most 2 s later), the hero
   decides whether this device gets the scene and at which tier (below). Most of the check is free;
   the one cost is a throwaway WebGL 2 context, created and released straight away, to read the
   renderer's name.
3. **Lazy load.** Only then does `next/dynamic` (`ssr: false`) request the scene's code: three.js,
   React Three Fiber and GSAP. No other page loads it.
4. **Hand-over.** When the first frame has been drawn, the canvas fades in over the poster
   (`--motion-reveal`). The two show the same drawing in the same place, so the change reads as
   the poster coming alive. Pulses then leave the core in a short stagger (`--motion-scene`).
5. **Fallbacks.** If the code fails to load or the canvas throws, an error boundary keeps the
   poster. If the WebGL context is lost, the poster returns until the context is restored; after
   a third loss the poster stays for the rest of the visit.

`data-scene` on the scene box shows the state (`poster`, `loading`, `live`, `lost`) and
`data-tier` the outcome of the check (`pending`, `static`, or a tier).

## Tiers

| Tier      | When                                                                                  | Detail                                                            | Max pixel ratio | Idle frame rate | Pointer parallax |
| --------- | ------------------------------------------------------------------------------------- | ----------------------------------------------------------------- | --------------- | --------------- | ---------------- |
| `full`    | viewport ≥ 1024 px                                                                    | 90 particles, full tessellation                                   | 2               | 30 fps          | full (±0.18)     |
| `reduced` | 768–1023 px                                                                           | 50 particles, ¾ tessellation                                      | 1.5             | 30 fps          | 60%              |
| `compact` | 381–767 px                                                                            | 24 particles, ½ tessellation, a 2 × 2 × 2 lattice, half the depth | 1.5             | 20 fps          | none             |
| static    | ≤ 380 px, Save-Data, < 2 GB memory, ≤ 2 CPU cores, no WebGL 2, or a software renderer | The poster                                                        | —               | —               | —                |

Software renderers (SwiftShader, llvmpipe, Microsoft Basic Render Driver) draw WebGL on the CPU,
which would make an idle animation expensive, so they count as "no GPU". Parallax also needs a
fine pointer that can hover, so touch screens never get it.

## One layout, three renderers

The poster, the canvas and the HTML labels all draw from `lib/projects/constellation.ts`:

- the **frame**, a 6.7 × 5 world-unit rectangle around the constellation and its labels, is the
  poster's `viewBox` (SVG "meet");
- the **camera** backs off until the same rectangle fits the canvas (`fitDistance`), so the scene
  frames exactly like the poster at any size;
- the **labels** and selection reticles sit in a CSS box of the frame's aspect ratio, fitted with
  container-query units (`.constellation-frame`), at percentages of the frame.

The labels are DOM text (`aria-hidden`; the project list carries the names), so they stay sharp and
never live inside WebGL. The pointer parallax looks at the frame's centre, which keeps nodes within
a pixel of their labels while the camera moves.

## Interaction (spec §7)

| State                    | What happens                                                                                                                                         |
| ------------------------ | ---------------------------------------------------------------------------------------------------------------------------------------------------- |
| Pointer on a node        | The node grows a little and brightens inside a dashed reticle, a pulse runs along its connector, other nodes dim, and the panel previews the project |
| Keyboard focus on a link | The same highlight and preview, with the link's focus ring, and the camera eases a little towards the node; Enter opens the case study               |
| Tap or click on a node   | Opens the case study                                                                                                                                 |
| Escape                   | Clears the preview                                                                                                                                   |
| Reduced motion           | No intro, idle motion, parallax or scroll exit; highlights change instantly                                                                          |
| Off screen or tab hidden | No frames are drawn                                                                                                                                  |

The preview stays while the pointer or focus is still inside the constellation, so the panel's
"View case study" link can be reached. The reticle and the link's dot mark the selection by shape,
not only by colour. The panel has a fixed height: the hero is vertically centred, so a growing
panel would nudge the headline.

## Rendering budget

Measured on the development machine with headless Chromium and software WebGL (SwiftShader),
against a production build:

| Measure                               | Value                                                                                  |
| ------------------------------------- | -------------------------------------------------------------------------------------- |
| Scene code (lazy, home page only)     | ≈ 290 KB transferred (gzip), ≈ 1 MB uncompressed, in 2–3 chunks                        |
| Home page JavaScript without it       | ≈ 170 KB transferred                                                                   |
| Draw calls per frame                  | 46                                                                                     |
| Triangles per frame                   | ≈ 20,600 (`full`), ≈ 10,800 (`compact`)                                                |
| Frames while idle                     | 30 per second (`full`), 20 (`compact`); 60 while the pointer moves and for 0.8 s after |
| Frames while off screen or hidden     | 0                                                                                      |
| Frames while idle with reduced motion | 0 (a frame is drawn only when something changes)                                       |
| Load to first frame                   | ≈ 1.1–1.5 s locally, including the code download and shader compilation                |

How the budget is kept:

- **On-demand frames.** The canvas uses `frameloop="demand"`. A small ticker asks for frames only
  while the scene is visible (IntersectionObserver, `visibilitychange`), at the idle rate above.
  Next.js hides the home page with `<Activity>` after a navigation; the ticker's effect is cleaned
  up then, and the scene keeps its state for the way back.
- **No React work per frame.** Animation writes to three.js objects from `useFrame`; React renders
  only when the preview changes, and the canvas contents are memoised, so a hover never re-renders
  the 3D tree.
- **Resolution.** The pixel ratio is capped per tier and steps down by a quarter (to 1 at most) when
  the median frame gap over 90 frames exceeds 28 ms.
- **Cheap materials.** Unlit materials for lines and glows, a few standard materials for the glassy
  and metal parts, no shadows, no post-processing, no textures beyond one 64 px sprite drawn at
  runtime. Repeated cells, tool nodes and document points are instanced.
- **Scroll exit without layout work.** GSAP fades the scene's layer and drives an `exit` value that
  the scene applies to its own group (scale 1 → 0.92, at most 6° of turn). The canvas element is
  never transformed: React Three Fiber measures it, and a CSS scale would reallocate its drawing
  buffer on every scroll step. The HTML labels shrink to match.

Still to do: the spec asks for a check on a mid-range Android phone. Headless Chromium cannot stand
in for a real mobile GPU, so that check needs a physical device.

## Testing

- `tests/unit/constellation.test.ts`: the layout (slot order, links, tags, margins), the camera fit
  at several aspect ratios, the connector geometry, and every tier rule.
- `tests/e2e/hero-scene.spec.ts`, on desktop and on a Pixel 7 profile: the static fallback without
  WebGL, without JavaScript and at 360 px; the keyboard path and its focus ring; the 3D code staying
  off other pages; the live scene loading after the text; each node previewing (desktop) or opening
  (touch) the right case study; context loss and recovery; the scroll exit; reduced motion.

Headless Chromium only has software WebGL, so by default every test sees the poster. Tests that
need the 3D scene make WebGL report a hardware renderer; the scene then really renders, in software.
To see each mode by hand in Chrome: DevTools → Rendering → "Emulate CSS prefers-reduced-motion"
for reduced motion; a viewport of 380 px or less, or Settings → System → "Use graphics acceleration
when available" off (WebGL then runs in software), for the poster.

## Known library notice

React Three Fiber 9.8 still creates a `THREE.Clock`, which three.js r187 marks as deprecated. The
scene drops that one console notice through three's `setConsoleFunction` and passes every other
message through unchanged.
