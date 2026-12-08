# Systems Universe

`/universe` is an opt-in, full-screen view of the portfolio's systems. The published projects sit
in a constellation around an orchestration core. A system with a documented architecture
unfolds into its pipeline, and you can step through that pipeline stage by stage. Like the
[hero scene](hero-scene.md), it is a progressive enhancement. The HTML side panel and static
diagrams are the complete experience, and capable devices get a 3D scene on top of them. The
page is reached only from explicit links ("Enter the Systems Universe" under the hero, the footer,
and "Explore this architecture in 3D" on case studies that have one), never from the main
navigation.

## Files

| File                                                                                                            | Role                                                                                               |
| --------------------------------------------------------------------------------------------------------------- | -------------------------------------------------------------------------------------------------- |
| [`app/(immersive)/universe/page.tsx`](<../app/(immersive)/universe/page.tsx>)                                   | The route: cached project data, the selection from the URL, metadata and indexing                  |
| [`lib/universe/types.ts`](../lib/universe/types.ts)                                                             | The `scene_config` contract: stage kinds, edge variants, layouts, limits, the caption              |
| [`lib/universe/schema.ts`](../lib/universe/schema.ts)                                                           | Validation, used by the editor, the save action and every public read                              |
| [`lib/universe/layout.ts`](../lib/universe/layout.ts)                                                           | Procedural layout: ranks and lanes from the edges, label sides, landscape and portrait             |
| [`lib/universe/selection.ts`](../lib/universe/selection.ts)                                                     | `?project=…&stage=…`: parsing with fallbacks, and building links                                   |
| [`lib/universe/tier.ts`](../lib/universe/tier.ts)                                                               | Which tier a device gets, or why it gets none; resolution caps, frame rates, the step-down rule    |
| [`components/universe/universe-experience.tsx`](../components/universe/universe-experience.tsx)                 | The page's client component: capability check, selection, focus, announcements, fallbacks          |
| [`components/universe/universe-panel.tsx`](../components/universe/universe-panel.tsx)                           | The side panel: the systems list, and the open system's stages as a form that works without JS     |
| [`components/universe/pipeline-diagram.tsx`](../components/universe/pipeline-diagram.tsx)                       | The static SVG pipeline, drawn from the same layout as the 3D scene                                |
| [`components/universe/universe-scene.tsx`](../components/universe/universe-scene.tsx)                           | The lazily loaded canvas: camera director, frame pacing, labels, pointer and context-loss handling |
| [`components/universe/universe-world.tsx`](../components/universe/universe-world.tsx)                           | The core, haze, dust and connectors of the overview                                                |
| [`components/universe/universe-pipeline.tsx`](../components/universe/universe-pipeline.tsx)                     | One project's stage modules, flow tubes and packets                                                |
| [`components/universe/universe-materials.ts`](../components/universe/universe-materials.ts)                     | Colours and the custom shaders                                                                     |
| [`components/universe/universe-effects.tsx`](../components/universe/universe-effects.tsx)                       | Post-processing for the full tier, in its own chunk                                                |
| [`components/admin/scene-config-editor.tsx`](../components/admin/scene-config-editor.tsx)                       | The project editor's "3D architecture" section                                                     |
| [`app/admin/(portal)/projects/[id]/universe/page.tsx`](<../app/admin/(portal)/projects/[id]/universe/page.tsx>) | The private 3D preview of one project, drafts included                                             |
| [`supabase/migrations/20261208150000_scene_config.sql`](../supabase/migrations/20261208150000_scene_config.sql) | The `projects.scene_config` column and its shape check                                             |

## The page and its URL

The selection lives in the URL: `/universe?project=emma&stage=rerank`. The server reads it, so a
deep link renders the right system and stage before any JavaScript runs, and every button in the
panel is a form submission that works without JavaScript. With JavaScript, the page handles those
clicks itself and keeps the URL in step with `history.replaceState`. Back and Exit therefore leave
the universe instead of stepping through every stage you looked at.

Unknown values fall back quietly: an unknown project shows the overview, an unknown stage shows
the project with no stage selected, and a project without a 3D architecture shows the overview,
where its card links to the case study.

The route lives in its own `(immersive)` group for two reasons. It needs the full viewport, so the
site header and footer are left out. And it reads `searchParams` on the server, which the public
group's static-only rule doesn't allow. The page renders whole for each request
(`instant = false`), with no streamed loading state: a region streamed in after the first HTML
only appears with JavaScript, and the selection has to be visible without it. The project data is
still cached like every other public page (`getUniverseProjects`, tagged with the projects tag),
so that render is quick.

**The Settings switch.** Settings → Pages → "Link to the Systems Universe" adds the three links and
the sitemap entry, and lets search engines index the page. Switched off, the page still works for
anyone with the URL but carries `noindex`.

## How it loads

1. **Server-rendered first.** The side panel and a static picture are plain HTML and SVG: the
   constellation poster in the overview, and the pipeline diagram once a system is open. This is
   the whole experience without JavaScript or WebGL, and every visitor sees it first.
2. **Capability check.** After hydration, when the browser is idle (at most 400 ms later, because
   the visitor came for the 3D view), the page picks a tier or the static view (below). The
   visitor's own choice wins: the "3D" button in the top bar turns the scene off, and that choice
   is kept in this browser (`localStorage`).
3. **Lazy load.** Only then does the page request the scene's code (three.js, React Three Fiber,
   GSAP). The full tier also loads its post-processing as a separate chunk. A short "Loading 3D…"
   note shows meanwhile; the panel works throughout.
4. **Hand-over.** When the first frame is drawn, the canvas fades in over the static picture. On
   the full tier that first frame waits for the post-processing and runs all of it, depth of field
   included, so every shader has compiled while the picture still covers the canvas: no hitch and
   no bloom popping in after the fade. With motion allowed, the constellation then assembles, or a
   deep-linked pipeline unfolds into place.
5. **Fallbacks.** If the code fails to load or the canvas throws, the static view stays, with the
   note "3D unavailable: it couldn't start". If the WebGL context is lost, the static picture
   returns ("3D paused: the graphics were reset") and no frames are asked for until the context
   comes back. After a third loss, the static view stays for the rest of the visit.

The page's root shows the state for tests and debugging: `data-scene` (`pending`, `static`,
`loading`, `live`, `lost`), `data-tier` (`pending`, `static`, `full`, `reduced`) and `data-motion`
(`full`, `reduced`).

## Tiers

| Tier      | When                                                                                                   | Detail                                                                                                          | Max pixel ratio | Frame rate (idle / streaming) |
| --------- | ------------------------------------------------------------------------------------------------------ | --------------------------------------------------------------------------------------------------------------- | --------------- | ----------------------------- |
| `full`    | Viewport ≥ 1024 px and a desktop-class GPU                                                             | Bloom on the brightest parts, depth of field while a system is open, a vignette; 220 dust motes; finer geometry | 2               | 30 / 60 fps                   |
| `reduced` | Any other device with hardware WebGL: phones, tablets, integrated and mobile GPUs                      | No post-processing, 110 dust motes, coarser geometry, colours kept below the bloom range                        | 1.5             | 30 / 30 fps                   |
| static    | Save-Data, < 2 GB memory, ≤ 2 CPU cores, no WebGL 2, a software renderer, or the visitor turned 3D off | The panel and diagrams                                                                                          | —               | —                             |

Integrated and mobile GPUs (Intel, Mali, Adreno, PowerVR, VideoCore, Immortalis, and Safari's
generic "Apple GPU") start at `reduced`. Apple silicon reports its chip (for example "Apple M2")
and counts as desktop-class. Unlike the hero, a small screen alone does not mean static: someone
who opens the universe on a phone asked for it, and gets the reduced tier.

"Streaming" means an open system's packets are moving; the overview's connector pulses run at the
idle rate.

**Stepping down.** The scene renders at 60 fps for its first 4 seconds, during transitions, while
you orbit, and on the full tier while packets stream, and it measures frame pacing whenever it
does. On the full tier, a median frame gap above 22 ms (about 45 fps), or an average above 33 ms
(30 fps), drops the page to the reduced tier, once. The median ignores the odd hitch, such as a
shader compiling; the average catches a GPU that falls behind, when the browser lets most frames
through quickly and then stalls on one for a long time; it leaves out the single longest gap, so one
hitch can't tip it either. Both are taken over 45 frames, or over 1.5 s (at least three frames) on a
device so slow that 45 frames would take longer. Until that first check has run, the scene keeps
drawing at the full rate however long frames take, so even a very slow device is judged within
seconds. On the reduced tier, a median above
28 ms or an average above 50 ms lowers the pixel ratio by a quarter instead, at most three times. Neither steps back up during the visit. This does the job of
drei's `PerformanceMonitor` inside the scene's own frame ticker, the one place that knows whether
frames are being drawn at the full rate. An on-demand scene idling at 30 fps would otherwise look
slow to a monitor that only counts frames.

## Interaction

| Action                                  | What happens                                                                                                                                                                             |
| --------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Pointer on a node                       | The node brightens, the others dim, and its card in the panel is highlighted                                                                                                             |
| Click a node, or its button in the list | The constellation recedes (and blurs, on the full tier), the camera moves to the system, its stages assemble along their edges, and packets start to stream from the input to the output |
| A system without a 3D architecture      | Keeps its glyph in the constellation; its card links to the case study instead of unfolding                                                                                              |
| Click a stage, its label or its button  | The camera leans a little towards it, keeping the whole pipeline in view; the other stages dim, and the panel shows its description                                                      |
| Drag (with a system open)               | Orbits within ±25° sideways and ±15° up and down; a drag never counts as a click                                                                                                         |
| Scroll wheel (with a system open)       | Zooms in or out within a fixed range                                                                                                                                                     |
| Click on empty space                    | Clears the stage focus                                                                                                                                                                   |
| Escape                                  | Folds the system away and returns focus to its button in the list; a second Escape moves focus to Exit                                                                                   |
| Exit                                    | Back to the previous page if it was on this site, otherwise home                                                                                                                         |
| Reduced motion                          | No intro, flights or streaming packets. Changes are cuts behind a 160 ms crossfade, the flow is drawn as still dotted paths, and stage focus keeps the camera still                      |
| Tab hidden                              | No frames are drawn                                                                                                                                                                      |

**Keyboard and screen readers.** The panel is the primary interface: every system and stage is a
button in document order, with `aria-current="step"` on the selected stage. Opening a system moves
focus to its heading, and a polite live region announces each change ("EMMA: architecture
unfolded, 11 stages", "Stage 7 of 11: Cross-encoder rerank. …"). The canvas and its labels are
`aria-hidden`, because the panel carries the same content. The static diagram is an image with a
text alternative that names the stage count, the first and last stage, and any alert branch.

**Labels.** Stage names are DOM text over the canvas, so they stay sharp. The layout gives each
label a side. It goes above or below its module, on the side away from the main path, unless a
module in the same column is too close there, and where two labels would face each other across
one gap, one moves to its free side. A stage in a stack of parallel stages, boxed in above and
below, gets its label beside it, and no label above or below may hang into the row such a label
runs along. A label above or below may be as wide as the gap to its nearest neighbour in the same
row; one beside its module may reach the next module in its row, and the camera keeps room for it
at the edges of the view. Labels wrap onto two lines. Where even that is too tight, only the stage
number shows, matching the numbered list in the panel, and when the rows are that crowded (a
phone, or a long pipeline in a small window) every label shows its number only. The focused or
hovered stage always shows its full name, drawn on top and kept inside the canvas. The static
diagram places its labels the same way and wraps names onto up to three lines. Its portrait
version, drawn small above the panel on phones, shows large stage numbers only, and every label
has a halo in the background colour so a path behind it never cuts through the text.

**Shape as well as colour.** Each stage kind has its own form in 3D and in the diagram: an input is
a pair of rings, processing a square, a model a hexagon, a data store a stack, a gate a diamond, an
output a pentagon, a tool a circle. Alert branches are dashed and use the one alert colour,
`--color-alert` (`#f2b45a`: 10.7:1 on the page background and 8.8:1 on raised surfaces). It marks
escalation paths and nothing else. Every unfolded view carries the caption "Illustrative
visualization of the system's documented architecture — not live data."

## Adding a system's architecture

Each project has a "3D architecture" section in its editor at `/admin/projects/<id>`. It holds the
project's `scene_config` as JSON:

```json
{
  "version": 1,
  "metaphor": "generic",
  "accent": "teal",
  "layout": "linear",
  "stages": [
    {
      "id": "request",
      "label": "Request",
      "kind": "input",
      "description": "What enters the system."
    },
    {
      "id": "model",
      "label": "Model",
      "kind": "model",
      "description": "What happens here."
    },
    {
      "id": "answer",
      "label": "Answer",
      "kind": "output",
      "description": "What the system returns."
    }
  ],
  "edges": [
    { "from": "request", "to": "model" },
    { "from": "model", "to": "answer" }
  ]
}
```

- **Positions are always computed.** You list stages and edges, and `lib/universe/layout.ts` places
  them, in landscape and in portrait, and gives each label a side. The editor draws the same
  layout as a diagram while you type. Short stage names read best: a name too long for its room
  shows as its number, and the panel always lists it in full.
- **Rules.** 2–16 stages and 1–32 edges. Stage ids use lowercase letters, numbers and single
  hyphens (they appear in URLs). Every edge must join two different, existing stages, every stage
  needs an edge, and the edges must not form a loop. Edge variants are `primary` (the default),
  `branch` and `alert`. `metaphor` picks the system's glyph in the constellation.
- **Checked three times.** The editor checks on every keystroke, the save action checks again, and
  public pages validate on read. A row edited by hand that no longer validates shows as a system
  without an architecture instead of breaking the page. The database also checks the basic shape
  and keeps the config under 32 KB.
- **Metrics.** A stage may show a metric only when its `claimId` is a claims-ledger entry marked
  publishable with a recorded run. None are yet, so no metric can be saved (decision D9).
- **Preview.** "Preview in 3D" opens `/admin/projects/<id>/universe`, the real universe with only
  this project in it, drafts included. It is private like the case-study preview and shows the
  saved version.
- **Removing.** Saving an empty field removes the architecture; the project then links straight to
  its case study.

## The pipelines and their sources

Each flagship has a pipeline. Every stage restates what that project's case study says, quoted
below with the case study's section, and the claims behind them are verified in the claims ledger
(an internal evidence audit, cited here by id only; "—" marks a stage that names a part of the
system without a ledger claim of its own). Where a stage's place in the order, or a detail in its
description, comes from the project's repository rather than its case study, the table says so and
names the file. The configs are in [`supabase/seed.sql`](../supabase/seed.sql), which fills each
one only when the column is empty, so an edit made in the admin is never overwritten.

No stage shows a metric: none of the systems has a recorded evaluation run that the ledger marks
publishable (decision D9).

### Agent Compute Fabric

Linear, on two lines. Agents and developers come in separately and meet at the host agent;
snapshots branch off the microVM. The stage order follows the case study's Architecture section,
and the repository confirms the confinement check's place: the host agent reads the VMM's
confinement back right after the jailer launches it, kills it on any mismatch, and checks again
once the guest is up, before the start succeeds (`execution/host-agent/src/backend/firecracker/backend.rs`).

| #   | Stage                         | Kind       | Case-study source (section)                                                                                                                                                                                                                                            | Claim                                  |
| --- | ----------------------------- | ---------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | -------------------------------------- |
| 1   | Agent                         | Input      | "Agents that write code eventually need to run it, and generated code is untrusted by definition: it can be wrong, it can be steered by a prompt injection" (Problem and context)                                                                                      | acf-01                                 |
| 2   | MCP server                    | Tool       | "Agents reach the sandboxes through the MCP server, which exposes 16 tools, so an agent drives them through the same protocol it uses for its other tools." (Agent and workflow design)                                                                                | acf-07                                 |
| 3   | Developer                     | Input      | "Developers use the REST API, the SDKs, or the CLI" (Agent and workflow design)                                                                                                                                                                                        | acf-07                                 |
| 4   | REST API, SDKs and CLI        | Processing | "a REST API described by an OpenAPI document and checked by a conformance suite, … Python and TypeScript SDKs (not yet published to a package registry), and a CLI" (Architecture)                                                                                     | acf-07, acf-08                         |
| 5   | Rust host agent               | Processing | "The host agent is written in Rust and drives Firecracker through its API." (Architecture). Its description adds: "The platform layer (REST API, MCP server, SDKs) has so far only run against an in-memory host, not end-to-end against real microVMs." (Limitations) | acf-01; acf-10 only as this limitation |
| 6   | Write-ahead journal           | Data store | "Every lifecycle operation is written to a write-ahead journal first. After a crash, a recovery decision table decides what happens to each sandbox from its last journaled state" (Architecture)                                                                      | acf-04                                 |
| 7   | Jailer                        | Gate       | "Each microVM is started under the jailer: chroot, a PID namespace, cgroup v2, a per-VM user id, and seccomp." (Architecture)                                                                                                                                          | acf-02                                 |
| 8   | Confinement check             | Gate       | "After start-up the agent reads the applied confinement back from /proc and verifies it; a test forbids running with seccomp disabled." (Architecture)                                                                                                                 | acf-02                                 |
| 9   | Firecracker microVM           | Processing | "Run every sandbox inside a Firecracker microVM, never directly on the host." (Goals and constraints); "A microVM gives each run its own kernel behind hardware virtualisation." (Problem and context)                                                                 | acf-01                                 |
| 10  | Snapshot and restore (branch) | Data store | "Sandboxes can also be snapshotted and restored." (Architecture)                                                                                                                                                                                                       | acf-05                                 |
| 11  | Network policy                | Gate       | "Networking is either none or an allowlist." (Architecture)                                                                                                                                                                                                            | acf-03                                 |
| 12  | Egress relay                  | Output     | "Allowlisted traffic is redirected with nftables to a relay that only forwards to permitted destinations." (Architecture)                                                                                                                                              | acf-03                                 |

Left out on purpose:

- **The conformance suite as a stage of its own.** It checks the REST API against its OpenAPI
  contract rather than sitting in a request's path, so stage 4 names it.
- **The test suites and the black-box isolation run.** They check the system rather than sit in it.

### EMMA

Linear, on two lines, with the emergency detector's alert branch.

| #   | Stage                     | Kind       | Case-study source (section)                                                                                                                                                                                 | Claim   |
| --- | ------------------------- | ---------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------- |
| 1   | Caller audio              | Input      | "Callers speak to a LangGraph agent through a real-time voice pipeline" (Overview)                                                                                                                          | emma-05 |
| 2   | Voice activity detection  | Processing | "Voice activity detection with webrtcvad lets callers interrupt (barge-in)." (Architecture)                                                                                                                 | emma-05 |
| 3   | Speech to text            | Model      | "transcribes speech with Whisper Large-v3 via the Groq API" (Architecture)                                                                                                                                  | emma-05 |
| 4   | Emergency detector        | Gate       | "The graph's entry node is the safety gate. It runs a three-layer emergency detector — deterministic keyword and phrase checks plus semantic similarity — before anything else" (Agent and workflow design) | emma-03 |
| 5   | Escalation (alert branch) | Output     | "so an urgent call is escalated before any LLM call is made" (Agent and workflow design)                                                                                                                    | emma-03 |
| 6   | Tenant-isolated retrieval | Data store | "Retrieval is tenant-isolated in Qdrant. Documents are chunked by section, embedded with MiniLM" (Architecture)                                                                                             | emma-02 |
| 7   | Cross-encoder rerank      | Model      | "the candidates are reranked with a cross-encoder (bge-reranker-v2-m3)" (Architecture)                                                                                                                      | emma-02 |
| 8   | Answer drafting           | Model      | "Calls that pass the gate go to retrieval and answer drafting." (Agent and workflow design)                                                                                                                 | emma-04 |
| 9   | Verification              | Model      | "a second LLM call that checks the drafted answer against the retrieved context and may rewrite it. This is an LLM self-check, not a guarantee of faithfulness." (Agent and workflow design)                | emma-04 |
| 10  | Text to speech            | Model      | "speaks the reply with Kokoro TTS" (Architecture)                                                                                                                                                           | emma-05 |
| 11  | Spoken reply              | Output     | "lets callers interrupt (barge-in)" (Architecture)                                                                                                                                                          | emma-05 |

Left out on purpose:

- **A separate "LangGraph router" stage.** The case study documents the agent's entry node as the
  safety gate and no separate router, so stage 4 carries the agent's entry.
- **The monitoring dashboard and tracing.** They watch the pipeline rather than sit in it.

### KoyalAI

Linear, on three lines, with the emergency detector's alert branch. The case study names the
graph's parts without giving their order, so the order is the graph's own, from the repository's
`backend/agents/graph.py`. Details marked "Repository" come from the agents that graph wires up.

| #   | Stage                   | Kind       | Case-study source (section)                                                                                                                                                                                                                                                                                                                                                        | Claim                    |
| --- | ----------------------- | ---------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------ |
| 1   | Phone call              | Input      | "Calls arrive and leave through LiveKit SIP, with handlers for inbound calls and an outbound dialer for campaigns." (Architecture); "Calls have only been tested in a local, simulated environment; the SIP number is a placeholder." (Limitations)                                                                                                                                | koyal-02                 |
| 2   | Speech to text          | Model      | "Speech is transcribed and synthesised with Sarvam AI." (Architecture)                                                                                                                                                                                                                                                                                                             | —                        |
| 3   | Language detection      | Processing | "The detected language is updated on every utterance, so the agent follows a caller who switches languages mid-call." (Agent and workflow design). Repository: the graph's first node                                                                                                                                                                                              | koyal-06                 |
| 4   | Input guardrails        | Gate       | "NeMo input and output guardrails" (Agent and workflow design)                                                                                                                                                                                                                                                                                                                     | —                        |
| 5   | Emergency detector      | Gate       | "A multilingual emergency detector recognises distress in Hindi, English, and Hinglish" (Agent and workflow design)                                                                                                                                                                                                                                                                | koyal-05                 |
| 6   | Escalation (alert)      | Output     | "and answers with an escalation response in the caller's language" (Agent and workflow design); "Escalation stops at a spoken response: transfer to a human over SIP is not implemented." (Limitations)                                                                                                                                                                            | koyal-05, detection only |
| 7   | Translation bridge      | Processing | "a translation bridge" (Agent and workflow design). Repository: it translates the caller's words into English                                                                                                                                                                                                                                                                      | —                        |
| 8   | Cross-lingual retrieval | Data store | "Retrieval uses LaBSE, a language-agnostic sentence encoder, with vectors in Qdrant and isolation per tenant, so a Hindi question can match an English document and each tenant searches only its own data." (Architecture). Repository: in this pipeline it searches with the English translation, or the original words when there is none (`backend/agents/retrieval_agent.py`) | koyal-03                 |
| 9   | Answer drafting         | Model      | "The configured language model is Llama 3.3 70B hosted on Groq." (Architecture). Repository: the graph's response node drafts an English answer from the retrieved context                                                                                                                                                                                                         | koyal-07                 |
| 10  | Verification            | Model      | "retrieval, and verification" (Agent and workflow design). Repository: a second LLM call that checks the answer against the context, and is advisory: the reply continues either way (`backend/agents/verification_agent.py`)                                                                                                                                                      | —                        |
| 11  | Reply translation       | Processing | "a translation bridge" (Agent and workflow design). Repository: the answer is translated back into the caller's language                                                                                                                                                                                                                                                           | —                        |
| 12  | Output guardrails       | Gate       | "NeMo input and output guardrails" (Agent and workflow design)                                                                                                                                                                                                                                                                                                                     | —                        |
| 13  | Text to speech          | Model      | "Speech is transcribed and synthesised with Sarvam AI." (Architecture)                                                                                                                                                                                                                                                                                                             | —                        |
| 14  | Spoken reply            | Output     | "Calls arrive and leave through LiveKit SIP" (Architecture)                                                                                                                                                                                                                                                                                                                        | koyal-02                 |

Left out on purpose:

- **The guardrails' refusal path.** A turn the input guardrails block ends there with a polite
  refusal (repository). The drawing keeps one alert branch, for emergencies, as the case study
  describes.
- **Prometheus, Grafana, Langfuse and the Redis cost counters.** They watch the pipeline rather
  than sit in it.
- **A handoff to a human.** It isn't implemented; escalation stops at a spoken response.

### Iris

A fan-out: one agent loop calling five tool servers, with the experimental marketplace server as a
branch.

| #   | Stage                                  | Kind       | Case-study source (section)                                                                                                                                                                                                           | Claim                    |
| --- | -------------------------------------- | ---------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------ |
| 1   | Streamlit interface                    | Input      | "Agents are described in JSON configuration and created through a FastAPI backend, with a Streamlit interface on top." (Architecture). Repository: agents are chatted with there too (`frontend/app.py`)                              | iris-03                  |
| 2   | FastAPI backend                        | Processing | "created through a FastAPI backend" (Architecture). Repository: its chat route passes each message to the agent it is for (`agent/api/main.py`)                                                                                       | iris-03                  |
| 3   | LangGraph agent                        | Model      | "A LangGraph agent loads the tools exposed by the MCP servers and runs a tool-calling loop: the model picks a tool, the call goes to the server that provides it, and the result comes back to the graph" (Agent and workflow design) | iris-01                  |
| 4   | MCP client                             | Processing | "Agents connect to all of them through LangChain's MultiServerMCPClient." (Architecture)                                                                                                                                              | iris-01                  |
| 5–8 | Discord, Telegram, Finance, Web search | Tool       | "Each integration is its own FastMCP server: Discord, Telegram, finance, web search" (Architecture)                                                                                                                                   | iris-01                  |
| 9   | RAG                                    | Tool       | "and a RAG server backed by ChromaDB with MiniLM embeddings" (Architecture)                                                                                                                                                           | iris-01, iris-06         |
| 10  | Marketplace (branch)                   | Tool       | "Version 3 adds an experimental marketplace MCP server through which one agent can delegate work to another." (Agent and workflow design)                                                                                             | iris-04, as experimental |
| 11  | Answer                                 | Output     | "the result comes back to the graph until the agent can answer" (Agent and workflow design)                                                                                                                                           | iris-01                  |

Left out on purpose:

- **The loop back to the agent.** A tool's result returns to the graph, which may call another
  tool before it answers. A pipeline here can't contain a loop, so the results flow on to the
  answer, and the answer stage's description says the loop continues until the agent can answer.
- **Containers, the Kubernetes manifests and the KinD script.** They are how the services run, not
  stages a request passes through.

### Multi-Agentic PDF RAG

Converging: uploads and questions are two inputs that meet at retrieval.

| #   | Stage               | Kind       | Case-study source (section)                                                                                                                                                                                                                        | Claim  |
| --- | ------------------- | ---------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------ |
| 1   | PDF upload          | Input      | "A FastAPI backend handles uploads and questions, and a Streamlit front end provides the interface." (Architecture)                                                                                                                                | rag-01 |
| 2   | Ingestion agent     | Processing | "an ingestion agent extracts and chunks PDF text" (Architecture)                                                                                                                                                                                   | rag-04 |
| 3   | Embedding agent     | Model      | "an embedding agent encodes chunks with SentenceTransformers into Qdrant" (Architecture)                                                                                                                                                           | rag-04 |
| 4   | Qdrant              | Data store | "encodes chunks with SentenceTransformers into Qdrant" (Architecture)                                                                                                                                                                              | rag-04 |
| 5   | Question            | Input      | "A FastAPI backend handles uploads and questions" (Architecture)                                                                                                                                                                                   | rag-01 |
| 6   | Retrieval agent     | Processing | "a retrieval agent finds the most relevant chunks" (Architecture)                                                                                                                                                                                  | rag-04 |
| 7   | Answer agent        | Model      | "an answer agent writes the response with a Groq-hosted Llama model" (Architecture); "Only the answer agent calls a language model" (Agent and workflow design); "Answers depend on a single model call, with no verification step." (Limitations) | rag-04 |
| 8   | Answer with sources | Output     | "The Show Sources panel in the interface lists each retrieved chunk with its file, page, snippet, and score, so an answer can be traced back to the text it used." (Agent and workflow design)                                                     | rag-08 |

Left out on purpose:

- **The shared context manager.** It carries state between the steps rather than being one.
- **Docker Compose,** which runs the system as three services.

A project added later starts without a pipeline: its card links to its case study until one is
added in the admin, with the same checks.

## Rendering budget

Measured on the development machine against a production build. Headless Chromium only has
software WebGL (SwiftShader), so for the scene it was made to report a hardware renderer: the
scene then really renders, in software. The plan's budgets are in brackets.

| Measure                                            | Value                                                                                                                                                              |
| -------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| Scene code, lazy, this page only (≤ ~350 KB)       | 281 KB transferred (gzip), ≈ 1 MB uncompressed, in 3 chunks                                                                                                        |
| Post-processing, lazy, full tier only              | 17 KB transferred                                                                                                                                                  |
| Page JavaScript before the scene                   | 173 KB transferred: the shared bundle every page loads, plus the panel                                                                                             |
| Home and case-study pages (no increase)            | Unchanged: within 0.1 KB of the earlier build on every core page, no universe code loads, and the links to the universe never prefetch it                          |
| Panel usable on a phone, Slow 4G, 4× CPU (≤ 2.5 s) | At first paint, 1.0–1.2 s, because its buttons are plain forms; hydration completes at 2.1–2.4 s                                                                   |
| Load to first 3D frame                             | Reduced tier, phone viewport: 0.9–1.0 s. Full tier, 1440 × 900: 1.2–1.5 s (2.4 s on a cold first load), with every effect compiled. Both include the code download |
| Draw calls per frame                               | Full tier: 64 in the overview, 124 with EMMA open (depth of field draws the scene a second time for depth). Reduced tier: 47 and 71                                |
| Triangles per frame                                | Full tier: ≈ 22,500 and ≈ 39,200. Reduced tier: ≈ 16,200 and ≈ 28,200                                                                                              |
| Frame rate                                         | 30 fps in the overview and on the reduced tier; 60 on the full tier while packets stream; 60 on any tier for the first 4 s, during transitions and while orbiting  |
| Frames while hidden                                | 0                                                                                                                                                                  |
| Frames with reduced motion                         | Only when something changes                                                                                                                                        |

The frame-rate budgets (a sustained 50 fps on a desktop GPU at the full tier, 30 fps on a
mid-range Android phone at the reduced tier) need real hardware; see the last section.

How the budget is kept:

- **On-demand frames.** `frameloop="demand"` and a small ticker, as in the hero. The ticker stops
  while the tab is hidden and never runs with reduced motion.
- **No React work per frame.** Transitions are GSAP timelines over plain objects (the scene state
  and a camera rig); one controller writes the camera, and objects read the state in `useFrame`.
  React renders only when the selection changes. Stage labels are DOM text, positioned each frame
  by writing `transform` directly.
- **One pipeline at a time.** Only the open system's modules and tubes exist; folding it away
  disposes its geometry.
- **Few draw calls.** Packets, connector pulses and the dotted reduced-motion paths are instanced
  meshes, and the dust is a single points object.
- **Post-processing only where it pays.** Bloom, depth of field and vignette run on the full tier
  only, from a separate chunk. Depth of field is switched off while no system is open; it runs
  once, in the hidden first frame, only so its shaders are compiled before the scene is shown.
  Without float render targets, the chain falls back to 8-bit buffers without multisampling.

## Choices made

- **Post-processing without the React wrapper.** The full tier uses the `postprocessing` library
  directly: one composer, created once, with depth of field switched off while nothing is open and
  a fallback for GPUs without float render targets. It is the only new dependency.
- **One camera controller, no camera library.** GSAP timelines move a small camera rig, and a
  single component writes the camera each frame. Orbiting is limited to the angles above, so a
  full controls library isn't needed.
- **One frame loop.** The canvas stays on `frameloop="demand"`, and the ticker decides the rate.
  That covers both "idle" and "always while flows are visible" without switching modes.
- **Systems without a 3D architecture** keep their glyph in the constellation, so the overview shows
  every system, but they link to their case studies instead of unfolding. The constellation has five
  places, as in the hero; if more projects are published, the panel lists them all and the first
  five in the site's project order appear in 3D.
- **No sound.** Audio was optional and isn't built, so nothing on the page can play sound.

## Testing

- `tests/unit/universe.test.ts`: the schema and its messages, every seeded pipeline, the layout in
  both orientations and where its labels go, URL parsing and links, the tier rules and static
  reasons, and the overview nodes.
- `supabase/tests/database/06_scene_config.test.sql`: the shape check and who can read or write the
  column.
- `tests/e2e/universe.spec.ts`, on desktop and a Pixel 7 profile. Without the scene: the whole flow
  without JavaScript, deep links and their fallbacks, the static view without WebGL and with
  Save-Data, the keyboard path, Back and Exit, and the universe code staying off other pages. With
  the scene: selection and stage labels, deep links, streaming packets, the step-down on a slow
  device, context loss and recovery, the 3D switch, and reduced motion.
- `tests/e2e/admin-cms.spec.ts`: the editor's checks, saving, the private preview, removing a
  config, a published project without one (no 3D link on its case study; the universe links to the
  case study instead), and the Settings switch adding and removing the links, the sitemap entry and
  `noindex`.

To see each mode by hand in Chrome: DevTools → Rendering → "Emulate CSS prefers-reduced-motion"
for reduced motion, the "3D" button for the static view, and a narrow window or DevTools' device
mode for the reduced tier's layout (the tier itself follows the GPU, so a desktop with a
dedicated GPU stays `full` until the window is under 1024 px).

## Still to check on real devices

Headless Chromium renders WebGL in software, so it proves behaviour, not speed. Before the links
are switched on, the scene should be checked on:

- a desktop with a dedicated GPU: the full tier with bloom and depth of field, holding at least
  50 fps while packets stream, without stepping down;
- a laptop with integrated graphics: the reduced tier from the start;
- a mid-range Android phone: the reduced tier at 30 fps, and whether the resolution steps down.
