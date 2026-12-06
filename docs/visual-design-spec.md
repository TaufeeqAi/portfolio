# Taufeeq Ahmad — Portfolio Visual Design Specification

**Version:** 1.1  
**Status:** Phase 2 design baseline  
**Changelog:** v1.1 — five flagships (D8), no launch metrics (D9), two visual-intensity levels with sci-fi `/universe` (D5), hybrid navigation (D1), contact form fields (D3), five-node constellation layout, Agent Compute Fabric node metaphor, featured-card grid.  
**Primary audience:** Recruiters and engineering hiring managers hiring AI Engineers, Agentic AI Engineers, and Full-Stack AI Developers  
**Visual direction:** AI Systems Universe — premium, dark, technically grounded, immersive but recruiter-first

---

## 1. Design objective

Create a memorable personal portfolio that communicates three things quickly:

1. **Professional identity:** AI Engineer · Agentic AI · Full-Stack AI Developer.
2. **Engineering evidence:** five substantial project case studies covering agent infrastructure (sandboxed code execution), voice AI, multilingual AI, RAG, multi-agent orchestration, and MCP tooling.
3. **Working style:** someone who can reason about complete systems—not only prompt an LLM—including backend services, retrieval, orchestration, safety, evaluation, observability, and deployment.

The immersive 3D experience is the site's visual signature. It is not the content architecture. Recruiters must be able to understand the profile, open projects, inspect evidence, and download the résumé without learning how to operate a 3D environment.

### Explicit positioning constraints

- Do not imply conventional industry employment or invent an employment timeline.
- Do not present unpublished research as publications or completed research output.
- Do not add an empty Publications or Research page at launch.
- Use **Selected Projects** or **Engineering Work**, not **Professional Experience**, for project-led evidence.
- Research interests may appear as a small, clearly labelled subsection in About. A full research profile can be enabled later when there are genuine papers, preprints, experiments, or substantial research artifacts.
- **No performance or quality metrics at launch (D9).** Metrics return only when backed by a committed evaluation script and recorded results, published with test setup, sample size, measurement method, and limitations. Verified test counts and architecture facts may be shown.

---

## 2. Brand and art direction

### Brand idea

**The AI Systems Universe**: a visual metaphor for an engineer building connected AI systems. A central orchestration core is connected to five project constellations. Each constellation has a distinct visual language, while all belong to the same coherent system.

### Two intensity levels (D5)

| Level                | Where                                   | Treatment                                                                                                                                         |
| -------------------- | --------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------- |
| **Restrained**       | Homepage hero, all content pages        | As specified in this document: one signature scene, editorial layout, minimal glow                                                                |
| **Cinematic sci-fi** | Opt-in `/universe` only (plan Phase 7b) | Custom shaders, holographic materials, data-packet particle flows along real pipeline paths, selective bloom, depth of field, camera fly-throughs |

**Rule for both: sci-fi in craft, not clichés.** Every visual element maps to a real system component, data flow, or documented design decision. Excluded everywhere: dashboards full of fake metrics or telemetry, glitch text, random floating code, decorative terminal windows, custom cursors, autoplaying sound, stock-looking robot imagery, and literal space-game or cockpit framing.

### Personality

- Technically confident, not boastful.
- Curious and systems-oriented.
- Modern and cinematic, but restrained.
- Editorial typography and generous negative space.
- Clear, direct copy; no inflated claims such as “revolutionizing intelligence.”

### Visual principles

1. **One signature scene:** concentrate visual complexity in the hero rather than placing a heavy 3D canvas behind every section.
2. **Readable first:** text and navigation remain ordinary semantic HTML.
3. **Evidence over decoration:** project cards use actual screenshots, architecture diagrams, demos, and repository links where available.
4. **Motion with purpose:** animation explains relationships, hierarchy, or transitions; it should not delay reading.
5. **Consistent restraint:** use one main accent color and one secondary highlight, not a rainbow of glows.

---

## 3. Design tokens

### Color palette

| Token                    | Value                       | Usage                                                                            |
| ------------------------ | --------------------------- | -------------------------------------------------------------------------------- |
| `--color-bg`             | `#080C12`                   | Main page background                                                             |
| `--color-bg-soft`        | `#0B1119`                   | Alternate page section background                                                |
| `--color-surface`        | `#101923`                   | Cards and navigation surfaces                                                    |
| `--color-surface-raised` | `#152230`                   | Hovered cards and floating panels                                                |
| `--color-border`         | `rgba(190, 210, 226, 0.14)` | Fine separators and card borders                                                 |
| `--color-text`           | `#F2F6F8`                   | Main text                                                                        |
| `--color-text-muted`     | `#A2B0BD`                   | Supporting text                                                                  |
| `--color-text-subtle`    | `#7C8B9A`                   | Captions and metadata (v1.1: was `#748392`, which failed AA on `surface-raised`) |
| `--color-accent`         | `#62D6C5`                   | Primary accent, active states, links                                             |
| `--color-accent-soft`    | `rgba(98, 214, 197, 0.12)`  | Accent surfaces and focus backgrounds                                            |
| `--color-secondary`      | `#8DA9FF`                   | Sparse secondary data highlight                                                  |
| `--color-focus`          | `#A8F1E6`                   | Visible keyboard focus ring                                                      |

**Usage rule:** accent teal should occupy a small fraction of the interface. It is for emphasis, selected states, and meaningful 3D energy paths—not large blocks of text or every button.

### Typography

Recommended type system:

- **Display / headings:** Space Grotesk, weights 500–700.
- **Body / interface:** Geist Sans or Inter, weights 400–600.
- **Technical labels / metadata:** Geist Mono, weights 400–500.

Use self-hosted WOFF2 files where licensing and distribution permit, with robust system fallbacks. Do not load unnecessary weights.

| Element            |                          Desktop |                         Mobile | Notes                           |
| ------------------ | -------------------------------: | -----------------------------: | ------------------------------- |
| Hero headline      |   `clamp(3.5rem, 5.2vw, 5.5rem)` | `clamp(2.5rem, 10vw, 3.25rem)` | Tight leading: 0.98–1.05        |
| H2                 | `clamp(2.25rem, 3.2vw, 3.25rem)` |                 `2rem–2.35rem` | Strong section hierarchy        |
| H3                 |                 `1.35rem–1.6rem` |                `1.2rem–1.4rem` | Project names and card headings |
| Body lead          |               `1.125rem–1.25rem` |                `1rem–1.075rem` | Line-height 1.55–1.7            |
| Body               |                 `1rem–1.0625rem` |               `0.9375rem–1rem` | Line-height 1.65–1.75           |
| Eyebrow / metadata |                 `0.72rem–0.8rem` |               `0.7rem–0.75rem` | Uppercase or mono, tracked      |
| Buttons            |                 `0.9rem–0.95rem` |                       `0.9rem` | Medium weight                   |

Keep paragraph line length around 55–68 characters. Do not use all-caps for long content. Avoid ultra-thin fonts on the dark background.

### Spacing and layout

- Base spacing unit: 8 px; allow 4 px increments for fine alignment.
- Desktop content max-width: 1,240 px.
- Wide-screen max-width: 1,320 px.
- Desktop side gutters: 64–80 px; tablet: 32–40 px; mobile: 20–24 px.
- Desktop grid: 12 columns, 20–24 px gutters.
- Card radius: 16–20 px.
- Button radius: 999 px for primary pill; 10–12 px for secondary rectangular controls.
- Use thin borders and subtle surface contrast instead of large shadows.

### Background treatment

- Main background: deep charcoal/navy, not pure black.
- Add a very subtle radial teal/blue light behind the hero scene.
- Add a low-opacity topology grid or fine noise texture only where it helps depth.
- Avoid continuous animated starfields across the entire site.
- Keep project and About sections flatter and quieter so reading feels restful.

---

## 4. Global navigation

### Desktop

A fixed or sticky top navigation, 68–76 px tall, with a faint bottom border and a slightly translucent background after scroll.

**Left:** compact wordmark `TAUFEEQ AHMAD` with a small geometric node mark.  
**Center/right:** `Work`, `About`, `Contact`.  
**Far right:** `Résumé` as the primary navigation action.

Navigation behavior (hybrid model, D1):

- Nav links are real page links: `Work` → `/projects`, `About` → `/about`, `Contact` → `/contact`. They work without JavaScript and from every page.
- On the homepage only, `Work` may intercept to smooth-scroll to the Selected Work section (respecting reduced motion); the URL still updates to a shareable state.
- Technical Focus ("Stack") lives as a homepage section and on `/about`; it is not a top-level nav item.
- Résumé goes to `/resume`, which offers the PDF download and an HTML summary.
- A compact active-section indicator may appear, but avoid a large animated underline that competes with the hero.

### Mobile

- Wordmark on the left.
- Menu icon on the right, with a clearly labelled accessible button.
- Menu opens a full-width or right-side panel with large tap targets.
- Keep `Résumé` visible as a compact action where space permits; otherwise include it as the first menu item.
- Menu closes after navigation and returns focus to the menu trigger.

No custom cursor is required. Do not hijack page scrolling.

---

## 5. Homepage wireframe

### 5.1 Desktop wireframe (1440 px reference)

```text
┌──────────────────────────────────────────────────────────────────────────────┐
│ TAUFEEQ AHMAD          WORK     STACK     ABOUT          [ DOWNLOAD RÉSUMÉ ]  │
├──────────────────────────────────────────────────────────────────────────────┤
│                                                                              │
│  AI ENGINEER  /  AGENTIC AI                         ┌──────────────────────┐ │
│                                                     │                      │ │
│  Building intelligent systems,                     │    3D SYSTEMS        │ │
│  agents, and real-time                              │    CONSTELLATION     │ │
│  AI applications.                                   │                      │ │
│                                                     │  EMMA       KOYO...  │ │
│  I build AI applications across                     │       \   /          │ │
│  agent orchestration, voice                         │    [ CORE ]          │ │
│  interfaces, retrieval systems,                     │       /   \          │ │
│  and backend infrastructure.                        │  RAG        IRIS     │ │
│                                                     │                      │ │
│  [ EXPLORE SELECTED WORK ]  [ DOWNLOAD RÉSUMÉ ]     └──────────────────────┘ │
│                                                                              │
│  Python · LangGraph · FastAPI · Voice AI · RAG · MCP                         │
│                                                      SCROLL TO EXPLORE ↓     │
├──────────────────────────────────────────────────────────────────────────────┤
│  SELECTED ENGINEERING WORK                                                   │
│  Four systems. Different problems. One systems-oriented approach.            │
│                                                                              │
│  ┌──────────────────────────────┐  ┌──────────────────────────────┐          │
│  │ [ EMMA VISUAL / DIAGRAM ]    │  │ [ KOYALAI VISUAL / DIAGRAM ] │          │
│  │ EMMA                         │  │ KoyalAI                      │          │
│  │ Multi-tenant voice AI        │  │ Multilingual voice AI       │          │
│  │ [FastAPI] [LangGraph] ...    │  │ [FastAPI] [Qdrant] ...      │          │
│  │ View case study →            │  │ View case study →           │          │
│  └──────────────────────────────┘  └──────────────────────────────┘          │
│                                                                              │
│  ┌──────────────────────────────┐  ┌──────────────────────────────┐          │
│  │ [ RAG VISUAL / DIAGRAM ]     │  │ [ IRIS VISUAL / DIAGRAM ]    │          │
│  │ Multi-Agent PDF RAG          │  │ Iris                         │          │
│  │ Document retrieval system    │  │ Multi-agent + MCP tooling   │          │
│  │ [FastAPI] [Qdrant] ...       │  │ [LangGraph] [FastMCP] ...   │          │
│  │ View case study →            │  │ View case study →           │          │
│  └──────────────────────────────┘  └──────────────────────────────┘          │
├──────────────────────────────────────────────────────────────────────────────┤
│  TECHNICAL FOCUS                                                             │
│  Agent orchestration | Voice & multimodal | Retrieval | Backend & infra       │
│  Short descriptions and relevant tools grouped by capability.                │
├──────────────────────────────────────────────────────────────────────────────┤
│  ABOUT                                                                       │
│  Data Science graduate. Independent AI systems builder.                      │
│  Short truthful bio + education + current technical interests.                │
│  [ READ ABOUT ME ]                                                           │
├──────────────────────────────────────────────────────────────────────────────┤
│  LET'S BUILD SOMETHING INTELLIGENT.                                          │
│  Email · GitHub · LinkedIn · Résumé                                          │
└──────────────────────────────────────────────────────────────────────────────┘
```

### 5.2 Hero copy

**Eyebrow:** `AI ENGINEER  /  AGENTIC AI  /  FULL-STACK AI`

**Headline:**

> Building intelligent systems, agents, and real-time AI applications.

**Supporting copy:**

> I build AI applications across agent orchestration, voice interfaces, retrieval systems, and backend infrastructure—connecting models, tools, data, and reliable application workflows.

**Primary CTA:** `Explore selected work`  
**Secondary CTA:** `Download résumé`

**Compact technical line:** `Python · LangGraph · FastAPI · Voice AI · RAG · MCP`

Do not put “open to work” in a giant badge. If desired, use a small understated line below the hero actions: `Based in India · Open to AI engineering opportunities`.

### 5.3 Mobile wireframe (390 px reference)

```text
┌──────────────────────────────────┐
│ TAUFEEQ AHMAD              [ ☰ ] │
├──────────────────────────────────┤
│ AI ENGINEER / AGENTIC AI         │
│                                  │
│ Building intelligent             │
│ systems, agents, and              │
│ real-time AI applications.       │
│                                  │
│ I build AI applications across   │
│ agent orchestration, voice,      │
│ retrieval, and backend systems.  │
│                                  │
│ [ EXPLORE MY WORK ]               │
│ [ DOWNLOAD RÉSUMÉ ]               │
│                                  │
│       [ COMPACT 3D SCENE ]        │
│    EMMA   ·  CORE  ·  KOYALAI     │
│       RAG           IRIS          │
│                                  │
│ Python · LangGraph · FastAPI      │
├──────────────────────────────────┤
│ SELECTED ENGINEERING WORK        │
│ Four systems. Different problems.│
│                                  │
│ ┌──────────────────────────────┐ │
│ │ EMMA — project visual        │ │
│ │ Multi-tenant voice AI        │ │
│ │ Key technologies             │ │
│ │ View case study →            │ │
│ └──────────────────────────────┘ │
│ ┌──────────────────────────────┐ │
│ │ KoyalAI — project visual     │ │
│ │ Multilingual voice AI        │ │
│ │ View case study →            │ │
│ └──────────────────────────────┘ │
│ ...other projects...             │
├──────────────────────────────────┤
│ TECHNICAL FOCUS                  │
│ ABOUT                            │
│ CONTACT                          │
└──────────────────────────────────┘
```

On small screens, keep the headline, supporting copy, and at least one CTA visible before the 3D canvas. The scene must not push the primary message below the fold.

---

## 6. Hero 3D scene specification

### Scene name

**Systems Constellation**

### Purpose

Represent the five documented engineering projects as connected systems around a central orchestration core. The scene should communicate architecture and connected components—not make a claim about artificial consciousness, published research, or a literal simulation of an AI brain.

### Composition

A single 3D group centered in the right side of the desktop hero:

- **Central core:** a restrained geometric object made from nested wireframe spheres, a softly emissive inner sphere, and two thin orbital rings. It represents orchestration and system integration.
- **EMMA node:** concentric acoustic rings with a small pulse traveling around the circumference. Represents real-time voice interaction.
- **KoyalAI node:** two interlocking wave bands or paired signal ribbons. Represents multilingual voice pathways.
- **PDF RAG node:** a compact stack of translucent document planes with small indexed points. Represents document ingestion and retrieval.
- **Iris node:** a hub with 5–7 small tool nodes connected by thin lines. Represents agent-to-tool orchestration and MCP.
- **Agent Compute Fabric node:** a lattice of small cubic cells (microVMs) inside a thin wireframe containment cage; one or two cells softly lit at a time (an active sandbox), the cage edges brighten on hover. Represents isolated, jailed execution of agent-generated code. Placed at the bottom of the constellation as the execution layer the other systems rest on.
- **Connections:** five curved, thin tubes or line segments from the core to the project nodes. Use a small travelling light pulse only on hover or during initial reveal.
- **Atmosphere:** sparse particles and a faint radial haze. No dense starfield, no ground plane, and no unrelated floating objects.

### Suggested scene coordinates

All coordinates are local to a single `SystemsGroup` centered at the origin. Nodes sit on a point-down pentagon (ellipse radii 2.4 × 1.5): the voice pair on top, agent and retrieval systems on the sides, compute infrastructure at the base. Adjust after visual composition testing:

| Object               | Angle | Position (x, y, z)     | Approx. relative scale |
| -------------------- | ----- | ---------------------- | ---------------------- |
| Central core         | —     | `(0, 0, 0)`            | `1.0`                  |
| EMMA                 | 126°  | `(-1.41, 1.21, 0.2)`   | `0.52`                 |
| KoyalAI              | 54°   | `(1.41, 1.21, -0.25)`  | `0.54`                 |
| Iris                 | −18°  | `(2.28, -0.46, 0.25)`  | `0.54`                 |
| Agent Compute Fabric | −90°  | `(0, -1.5, 0.1)`       | `0.56`                 |
| PDF RAG              | 198°  | `(-2.28, -0.46, -0.2)` | `0.50`                 |

Node scales are slightly smaller than the four-node layout to keep separation with five nodes. The whole constellation should fit within approximately 5.8 world units wide by 3.8 world units high. Keep the outermost object at least 8–10% inside the canvas frame at the default camera position.

### Materials and lighting

- Core: dark translucent glass-like surface with a subtle teal emissive inner element; avoid expensive refraction in the first version.
- Rings: thin teal/cool-white lines, varying opacity.
- Project objects: mostly matte dark metal or translucent acrylic with selective emissive edges.
- Main light: broad cool-white directional light from upper left.
- Fill: low-intensity blue-gray ambient/hemisphere light.
- Rim: subtle teal point/spot light behind the core.
- Bloom: optional and extremely restrained; do not allow bloom to wash out lines or text.
- Shadows: preferably baked, fake, or disabled for this abstract scene to reduce GPU cost.

### Camera specification

- Camera type: perspective.
- Desktop initial FOV: approximately `34°`.
- Initial position: `(0, 0.15, 9.2)` looking at `(0, 0, 0)`.
- Near/far: `0.1 / 60`.
- Keep the scene predominantly front-facing with slight depth offsets; no aggressive orbit that hides nodes.
- Initial camera roll: `0°`.

**Mouse parallax:**

- Map pointer position to a very small camera rig offset: maximum approximately `±0.18` world units horizontally and `±0.12` vertically.
- Apply smooth damping; do not snap to the cursor.
- Limit yaw/pitch to roughly `±2.5°`.
- When the pointer leaves the canvas, ease back to the neutral camera over 500–800 ms.
- Do not use device gyroscope movement by default.

**Idle motion:**

- Core breathing scale: approximately `1.0 ± 0.012` over 5–7 seconds.
- Outer nodes float by no more than `0.025–0.04` world units.
- Orbital rings rotate very slowly and in different directions.
- Idle animation pauses when the browser tab is hidden or when the scene is outside the active viewport.
- Do not rotate the entire scene continuously at a speed that makes labels or node selection difficult.

**Scroll behavior:**

- Do not pin the page or hijack scrolling.
- As the hero leaves the viewport, smoothly reduce scene opacity and scale it from `1.0` to approximately `0.92`.
- Allow a very small group rotation, no more than approximately `6°` across the hero's scroll range.
- The scene should settle and visually exit; it should not continue occupying the screen while the recruiter reads project case studies.
- GSAP should animate a dedicated progress value or wrapper; R3F should apply that value to the scene. Avoid GSAP and `useFrame` writing to the same transform property independently.

### Canvas placement

Desktop:

- Canvas occupies approximately 54–58% of the hero width.
- Target visual area: 620 × 560 px, responsive with aspect ratio near `1.1:1`.
- Position the central core just right of the visual center so the constellation balances the text column.
- Use DOM-based project labels or focusable controls around the canvas; never bake important labels into the WebGL texture.

Mobile:

- Canvas becomes a compact 320–350 px-high block below hero copy and actions.
- Use a simplified composition: central core plus four smaller project nodes, fewer particles, no bloom, and less depth.
- Labels can be a short HTML list under the canvas or accessible HTML controls overlaid around it.
- Do not rely on hover on touch devices.

### Build approach

Build the first scene procedurally with Three.js geometries and materials. Do not commission or download complex 3D assets for v1. The scene is abstract and can be created from spheres, torus geometries, curves, line segments, planes, and instanced points. This keeps the visual identity custom and makes iteration inexpensive.

---

## 7. Interaction-state specification

Every visual interaction needs a non-3D equivalent and a keyboard path.

| State                        | Visual response                                                                  | Functional response                                                            |
| ---------------------------- | -------------------------------------------------------------------------------- | ------------------------------------------------------------------------------ |
| Initial loading              | Background and core appear; nodes and connectors reveal in a short stagger       | Main heading and CTAs are visible immediately; canvas may load after text      |
| Idle                         | Very subtle breathing and slow ring motion                                       | No input required; no distracting continuous motion                            |
| Pointer move                 | Camera rig responds with subtle parallax                                         | No content changes                                                             |
| Node hover                   | Selected node brightens; connector gains a pulse; other nodes dim slightly       | A small HTML preview panel reveals project title and short descriptor          |
| Node keyboard focus          | Clear focus ring around corresponding HTML control; same node highlight as hover | Enter/Space opens project preview or navigates to case study                   |
| Node tap                     | Selected node gets a short highlight; avoid hover-only behavior                  | Opens an accessible project preview or project page                            |
| Node selected                | Camera may ease a small amount towards the node; scene remains understandable    | `View case study` link becomes available; selection can be dismissed           |
| Canvas unavailable           | Static SVG/WebP composition or compact project constellation illustration        | All project links remain usable                                                |
| Reduced motion               | No autoplay, idle rotation, scroll parallax, or staggered movement               | Content appears in its final state; simple opacity changes only when requested |
| Tab hidden / scene offscreen | Pause frame updates and expensive effects                                        | Resume when active and visible                                                 |

### Project preview panel

The preview should be a normal HTML panel positioned adjacent to the scene, not text rendered inside WebGL.

It contains:

- Project name.
- One-line category/descriptor.
- Up to three technology tags.
- `View case study` link.

Do not put all project details in the hover panel. It is a discovery affordance, not a substitute for the case study.

### Accessibility requirements

- The scene is supplementary. Provide four focusable HTML project controls with meaningful accessible names.
- Keep visible focus indicators.
- All actions must work with keyboard and touch.
- Never communicate selection only through color; use shape, label, and state.
- Respect `prefers-reduced-motion` at application level and inside the R3F scene.
- Ensure text contrast meets WCAG AA targets.
- Provide a skip link and semantic heading order.
- Do not use sound, flashing effects, or forced full-screen experiences.

---

## 8. Below-the-fold homepage sections

### Section A — Selected Engineering Work

Heading: **Selected engineering work**  
Intro: `Five systems. Different problems. One systems-oriented approach.`

Desktop layout: the first project is a **featured full-width card** (image left, text right), followed by a **2 × 2 grid** of the remaining four. Tablet: featured card stacks image-over-text, then 2 columns if each card stays ≥ 340 px wide. Mobile: single column. Each project card should include:

- A genuine screenshot, custom diagram, or carefully designed project visual.
- Project title and concise category.
- A two-line problem/solution summary.
- Three to five relevant technology tags.
- One or two evidence points, when verifiable (architecture facts or test counts — no performance metrics at launch, D9).
- `View case study` as the primary card action.
- GitHub/demo links only when the repository or demo is public and functional.

Initial order:

1. **Agent Compute Fabric** — Firecracker microVM sandbox for agent-generated code _(featured card)_.
2. **EMMA** — Multi-tenant AI voice receptionist prototype with a pre-LLM safety gate.
3. **KoyalAI** — Multilingual (Hindi · English · Hinglish) voice AI platform.
4. **Iris** — Multi-agent platform with custom MCP tooling.
5. **Multi-Agentic PDF RAG** — PDF question answering with source citations.

Do not use "production", "enterprise", or "NHS-deployed" framing for these personal projects.

The case studies should clearly distinguish what was implemented, what was benchmarked, and what remains planned. Avoid describing a personal project as a deployed customer production system unless that is verifiably true.

### Section B — Technical Focus

Use four capability groups, not a giant logo wall:

1. **Agent orchestration:** LangGraph, Agno, LangChain, Google ADK, CrewAI, MCP.
2. **Voice and multimodal applications:** LiveKit, Whisper, Kokoro, Sarvam AI, real-time pipelines.
3. **Retrieval and knowledge systems:** Qdrant, ChromaDB, FAISS, Weaviate, embeddings, reranking.
4. **Backend and infrastructure:** Python, FastAPI, Docker, Kubernetes, Redis, observability and CI/CD.

Only list tools that you can explain and have used. Skill depth should be supported by project links, not represented by arbitrary progress bars or percentages.

### Section C — About

Use a short paragraph, education information, and a restrained “Current interests” list. Do not add a fake professional experience timeline. Use wording such as **Independent AI systems builder** only if it accurately represents the work and time period you can substantiate.

Suggested content hierarchy:

- Short personal introduction.
- B.Tech in Data Science, Maharishi University of Information Technology (2019–2023).
- Engineering interests: agentic systems, voice AI, multimodal systems, world models, and AI safety/alignment.
- Link to résumé and GitHub.

### Section D — Contact

Heading: **Let's build something intelligent.**

Include email, GitHub, LinkedIn, and a simple contact form. Keep the form minimal: name, email, reason (optional select: job opportunity, collaboration, freelance, other), message (D3). Show clear success/error feedback and protect the endpoint from spam.

---

## 9. Responsive behavior

| Viewport       | Layout behavior                                                                        | 3D behavior                                                  |
| -------------- | -------------------------------------------------------------------------------------- | ------------------------------------------------------------ |
| `≥ 1280 px`    | 12-column layout; hero text 5 columns, scene 7 columns                                 | Full constellation, full materials, subtle parallax          |
| `1024–1279 px` | Slightly tighter gutters; hero text 5 columns, scene 7 columns                         | Reduce particle count and post-processing                    |
| `768–1023 px`  | Hero becomes stacked or asymmetric; copy first, scene below/alongside if space permits | Medium scene, no bloom, reduced detail                       |
| `≤ 767 px`     | Single column; title and CTAs before scene; project cards stacked                      | Compact scene, simplified geometry, tap controls             |
| `≤ 380 px`     | Smaller headline, tight but readable spacing, full-width CTAs if needed                | Static/compact composition; no hover or parallax requirement |

### Mobile-specific rules

- Never hide the headline behind the canvas.
- Do not put long navigation labels in the top bar.
- Keep primary CTA at least 44 px high.
- Use at least 16 px body text for key reading content where practical.
- Stack project cards vertically; avoid horizontal carousels for core evidence.
- Avoid sticky elements that consume excessive vertical space.
- Reduce scene complexity and render resolution based on device capability.
- Use a static fallback when WebGL is unavailable or the device is underpowered.

### Tablet-specific rules

- Preserve the desktop navigation if there is enough width; otherwise switch to mobile navigation.
- Avoid squeezing hero text and scene into narrow columns. Stacking is preferable to cramped side-by-side content.
- Keep project cards in two columns only when each remains wide enough for readable descriptions.

---

## 10. Motion system

### Motion principles

- Fast interface feedback; slower scene reveals.
- Use easing that feels deliberate rather than springy everywhere.
- Prefer opacity and transform; avoid animating layout properties.
- Animation must never be required to reveal essential content.

### Suggested timing tokens

| Token               |     Duration | Use                                          |
| ------------------- | -----------: | -------------------------------------------- |
| `--motion-quick`    |   140–180 ms | Button and icon feedback                     |
| `--motion-standard` |   220–320 ms | Hover, focus-adjacent visual changes, panels |
| `--motion-reveal`   |   500–800 ms | Section and hero content reveal              |
| `--motion-scene`    | 900–1,400 ms | Initial constellation reveal                 |
| `--motion-settle`   |   500–800 ms | Camera return to neutral                     |

Use one coordinated hero intro timeline. A suggested order:

1. Background radial light fades in.
2. Central core scales/fades into place.
3. Connector curves reveal.
4. Four nodes appear in a short stagger.
5. Hero eyebrow, headline, paragraph, and CTAs reveal in a readable sequence.

The text should not wait for the 3D animation. It should render immediately and animate only if motion is allowed.

### GSAP and R3F ownership

- GSAP owns DOM animation and a small set of scene progress values.
- R3F owns frame rendering and applies scene values through a single scene controller.
- Avoid two animation systems writing to the same object transform.
- Clean up GSAP timelines and ScrollTriggers on component unmount.
- Do not create new timelines on every React render.

---

## 11. Performance and implementation constraints

The site must feel fast before it feels cinematic.

### 3D performance

- Lazy-load the Canvas and 3D scene after the main text has rendered.
- Use a static poster/fallback so the hero remains visually complete before WebGL loads.
- Use instancing for repeated particles or small nodes.
- Limit particle count; do not use particles merely to fill empty space.
- Keep materials and geometry simple; avoid real-time refraction and expensive post-processing in v1.
- Use adaptive DPR and cap high-density rendering on mobile.
- Stop or reduce frame updates when the canvas is outside the viewport or the tab is hidden.
- Use demand-based rendering where feasible and explicitly invalidate when an interaction requires a frame.
- Test on a mid-range Android device, not only a high-end desktop.

### Web performance goals

Treat these as targets to measure, not claims to publish:

- LCP: aim for ≤ 2.5 s.
- INP: aim for ≤ 200 ms.
- CLS: aim for ≤ 0.1.
- Avoid loading the 3D bundle on project detail pages unless that page genuinely needs it.
- Optimize images to AVIF/WebP and serve responsive sizes.
- Keep the résumé link and primary project links functional even when JavaScript is unavailable.

### SEO and accessibility

- Server-render important portfolio copy and project metadata.
- Use unique page titles and descriptions.
- Add Open Graph images for the homepage and project pages.
- Use semantic headings, landmarks, links, and buttons.
- Give project visuals meaningful alt text; decorative imagery should have empty alt text.
- Ensure focus order follows visual reading order.
- Keep all project content available outside the canvas.

---

## 12. Content and CMS implications

The future Supabase CMS should support the design without forcing content into hardcoded components.

Minimum content entities for v1:

- `profile`: headline, introduction, location label if desired, résumé URL, contact email.
- `projects`: title, slug, tagline, overview, problem, approach, architecture, decisions, evaluation, limitations, stack, image assets, repository/demo URLs, featured flag, publication status, sort order.
- `skills`: name, category, optional supporting project references, sort order.
- `education`: institution, qualification, dates, optional coursework.
- `site_settings`: navigation visibility, section visibility, hero copy, social links.
- `contact_messages`: form submissions.

Future-compatible but hidden until real content exists:

- `publications`.
- `preprints`.
- `research_projects`.
- `experiments`.

Use draft/published states and preview capabilities. Public visitors should only read published content. Admin authorization and database RLS are separate enforcement layers; do not rely on hiding the admin route in the UI as security.

---

## 13. Acceptance criteria for the design phase

The design is ready to implement when all of the following are true:

### Brand and content

- [ ] The hero clearly communicates AI Engineer / Agentic AI / Full-Stack AI Developer.
- [ ] The headline and paragraph are understandable without viewing the 3D scene.
- [ ] No employment, publication, or research accomplishments are invented.
- [ ] The four résumé projects have clear, distinct summaries.
- [ ] Résumé, GitHub, LinkedIn, and contact actions are visible and verified.

### 3D scene

- [ ] The five project nodes are visually distinguishable.
- [ ] The central core and connections communicate one coherent system.
- [ ] The composition fits without clipping at supported desktop sizes.
- [ ] Mouse movement is subtle and never disorients the viewer.
- [ ] Hover, keyboard focus, selection, and touch states are defined.
- [ ] A static fallback communicates the same project destinations.

### Responsive and accessibility

- [ ] At 390 px width, the headline and primary CTA appear before the scene.
- [ ] At 320–380 px, text does not overflow and buttons remain usable.
- [ ] Keyboard users can reach every project and action.
- [ ] Reduced-motion users see the complete content without autoplay movement.
- [ ] Color contrast and focus indicators are checked.

### Performance

- [ ] Main copy renders before the 3D experience loads.
- [ ] The scene can be disabled without breaking navigation or content.
- [ ] Mid-range Android performance is tested.
- [ ] No scroll hijacking, forced pinning, or long intro delays exist.

---

## 14. Recommended implementation sequence after approval

1. Create a static Next.js homepage using the exact content hierarchy and spacing; no WebGL yet.
2. Validate the desktop and mobile layout with real project text and résumé actions.
3. Build the procedural R3F constellation in isolation and tune camera framing.
4. Add keyboard-accessible HTML project controls and preview states.
5. Add GSAP intro and scroll transitions with reduced-motion support.
6. Run device and performance checks before integrating the CMS.
7. Connect dynamic project content and then build the admin interface.

**Design principle to preserve throughout implementation:** the 3D scene earns attention; the projects earn credibility; the writing earns trust.

---

## 15. Component inventory (Phase 2)

Every component lists required states. Hover is never the only way to reveal information.

| Component                              | Used on                | States                                                                 |
| -------------------------------------- | ---------------------- | ---------------------------------------------------------------------- |
| Site header + mobile menu              | All public             | default · scrolled (translucent) · menu open · focus                   |
| Skip link                              | All                    | hidden · focused (visible)                                             |
| Footer                                 | All public             | default                                                                |
| Button — primary (pill, accent fill)   | CTAs                   | default · hover · focus · active · disabled · loading                  |
| Button — secondary (pill, outline)     | CTAs                   | default · hover · focus · active · disabled                            |
| Button — control (10–12 px radius)     | Admin, filters         | default · hover · focus · active · disabled · pressed (`aria-pressed`) |
| Tag / pill                             | Cards, case studies    | static · filter-chip selected/unselected                               |
| Project card                           | Home, `/projects`      | default · hover/focus (raised surface) · featured variant              |
| Section heading + eyebrow              | All                    | —                                                                      |
| Breadcrumb                             | Case study             | —                                                                      |
| Case-study table of contents           | Case study             | default · active section · collapsed (mobile)                          |
| Callout (note / limitation / evidence) | Case study             | info · caution                                                         |
| Figure with caption                    | Case study             | loading (reserved aspect ratio) · loaded · error (alt text shown)      |
| Constellation project control list     | Home hero, `/universe` | default · focus · selected                                             |
| Constellation preview panel            | Home hero              | hidden · visible · dismissed                                           |
| Form field (input, select, textarea)   | Contact, admin         | default · focus · invalid (message + `aria-invalid`) · disabled        |
| Form status banner                     | Contact, admin         | success · error · submitting                                           |
| Dialog (confirm)                       | Admin                  | open (focus trapped, Cancel focused) · closed (focus restored)         |
| Toast                                  | Admin                  | success · error (auto-dismiss ≥ 5 s, pausable)                         |
| Data table / list                      | Admin                  | loading · empty · populated · paginated                                |
| Status badge                           | Admin                  | draft · published · archived · unread · read                           |

Build order: implement with Tailwind + shadcn/ui primitives only where a primitive adds accessibility behavior (dialog, select, toast); keep presentational components hand-written.

## 16. Accessibility checklist (Phase 2 gate, re-verified in Phase 11)

**Contrast** (computed, WCAG 2.2):

| Text token                     | on `bg` | on `surface` | on `surface-raised` |
| ------------------------------ | ------- | ------------ | ------------------- |
| `text` `#F2F6F8`               | 18.02   | 16.29        | 14.82               |
| `text-muted` `#A2B0BD`         | 8.85    | 8.00         | 7.27                |
| `text-subtle` `#7C8B9A` (v1.1) | 5.61    | ≥ 4.6        | 4.62                |
| `accent` `#62D6C5`             | 11.15   | 10.08        | 9.16                |
| `secondary` `#8DA9FF`          | 8.63    | 7.81         | 7.10                |
| `bg` text on `accent` button   | 11.15   | —            | —                   |

All pairs pass AA for normal text (≥ 4.5). `text-subtle` v1.0 (`#748392`) failed on `surface-raised` (4.15) and was replaced.

**Checklist**

- [x] All text tokens ≥ 4.5:1 on every surface they appear on.
- [x] Focus ring token (`focus`, ≥ 12.5:1) is visible on all surfaces; 2 px outline, 3 px offset.
- [ ] Skip link, landmarks (`header`, `nav`, `main`, `footer`), one `h1` per page, ordered headings.
- [ ] Every constellation node has an HTML control with an accessible name; canvas is `aria-hidden`.
- [ ] Selection never communicated by color alone (outline + label + `aria-current`/`aria-pressed`).
- [ ] Mobile menu: `aria-expanded`, Esc closes, focus returns to trigger.
- [ ] Forms: visible labels, programmatic errors (`aria-describedby`), error summary on submit.
- [ ] `prefers-reduced-motion`: no autoplay, parallax, idle rotation, or staggered reveals (implemented globally in CSS; R3F scene must read the same media query).
- [ ] Touch targets ≥ 44 × 44 px for primary actions.
- [ ] No content available only on hover; no flashing > 3/s.
- [ ] Images: meaningful alt; decorative images `alt=""`.

Unchecked items are implementation-time checks (Phases 5–8) verified in Phase 11.

## 17. High-fidelity references

No separate mockup tool is used. High-fidelity references are produced as coded pages (Phase 5) against this spec and reviewed in the browser at 390, 768, 1280 and 1440 px; screenshots of approved states are stored with the release notes. This keeps design and implementation from drifting.
