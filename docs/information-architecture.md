# Information Architecture, User Flows, and Wireframes

**Status:** Approved · **Depends on:** product brief, decisions D1–D10 · **Feeds:** the visual design, the content schema, the public pages and the admin CMS

---

## 1. Sitemap

```text
PUBLIC (primary nav: Work · About · Contact · [Résumé])
/                              Home: hero · selected work · technical focus · about preview · contact CTA
/projects                      Work directory: search · filter · sort · featured card + grid
/projects/[slug]               Case study (5 at launch)
/about                         Bio · education · technical focus · current interests
/resume                        PDF download + HTML summary
/contact                       Contact methods + form
/privacy                       Contact-form data notice (footer link)
/universe                      Opt-in immersive mode (footer + hero + project-page links, never primary nav)
/404                           Not found

HIDDEN UNTIL REAL CONTENT EXISTS (site_settings flag; route returns 404 while hidden)
/experience                    Employment / internship / contract entries (D2)
/writing                       Technical writing (candidate: Mathematics for AI Research)

ADMIN (never linked publicly; all require admin role)
/admin/login
/admin                          Dashboard
/admin/projects  ·  /admin/projects/new  ·  /admin/projects/[id]  ·  /admin/projects/[id]/preview
/admin/profile  ·  /admin/experience  ·  /admin/education  ·  /admin/skills
/admin/social-links  ·  /admin/media  ·  /admin/messages  ·  /admin/settings
```

## 2. User journeys

### 2.1 Recruiter (target: under 90 seconds, no 3D interaction required)

```mermaid
flowchart LR
    A[Land on /] --> B{Role clear from hero?}
    B -->|Yes| C[Scan selected work cards]
    C --> D[Open one case study]
    D --> E[Check repo link]
    D --> F[Résumé]
    C --> F
    F --> G[/contact or email/]
    A -->|Résumé button in header| F
```

Acceptance: from `/`, the résumé is one click away (header), a case study is one click away (cards), contact is at most two clicks away — all without touching the canvas.

### 2.2 Hiring manager (target: 10 minutes, depth)

`/` → `/projects/agent-compute-fabric` (featured) → read Architecture → Decisions → Evaluation/Limitations → follow repo link → back to `/projects` → filter by capability (e.g. "Voice") → second case study → optional `/universe?project=<slug>` from the case-study page → contact.

### 2.3 Returning visitor

- Direct link to `/projects/<slug>` (shared in a message) → reads → "Related projects" → next case study.
- `/projects?q=mcp` — search state lives in the URL and is shareable.

### 2.4 Admin (owner)

```mermaid
flowchart TD
    L[/admin/login/] --> D[Dashboard]
    D --> P[Projects list]
    P --> N[New project: draft]
    N --> M[Upload/attach media + alt text]
    M --> V[Private preview]
    V --> K{Publish checklist passes?}
    K -->|No| N
    K -->|Yes| C[Confirm publish dialog]
    C --> R[Public route revalidated]
    D --> I[Inbox]
    I --> X[Open message: marks read] --> Y[Archive / restore]
    D --> S[Skills / experience / education / settings]
```

## 3. Page-state matrix

| Route              | Loading                                    | Empty                                         | Error                                                              | Draft              | Published | Archived        | Success            | Not found          |
| ------------------ | ------------------------------------------ | --------------------------------------------- | ------------------------------------------------------------------ | ------------------ | --------- | --------------- | ------------------ | ------------------ |
| `/`                | Static shell; 3D poster until canvas ready | n/a (≥1 published project required to launch) | Section-level fallback; page still renders                         | —                  | ✓         | —               | —                  | —                  |
| `/projects`        | Static                                     | "No projects match" + clear-filters action    | Retry message                                                      | Never listed       | ✓         | Never listed    | —                  | —                  |
| `/projects/[slug]` | Static (prerendered)                       | —                                             | Error boundary with retry                                          | Admin preview only | ✓         | 404             | —                  | Real 404 via proxy |
| `/about`           | Static                                     | Education always present; interests optional  | —                                                                  | —                  | ✓         | —               | —                  | —                  |
| `/resume`          | Static                                     | "Résumé being updated" if no PDF set          | —                                                                  | —                  | ✓         | —               | —                  | —                  |
| `/contact`         | Static                                     | —                                             | Inline field errors; submit failure banner (never claims delivery) | —                  | —         | —               | Confirmation panel | —                  |
| `/experience`      | —                                          | Route hidden (404) while no entries           | —                                                                  | Entry-level drafts | ✓         | —               | —                  | 404 while hidden   |
| `/universe`        | ≤ 1 s capability check, then HTML baseline | —                                             | WebGL failure → HTML baseline                                      | —                  | ✓         | —               | —                  | —                  |
| `/admin/*`         | Skeleton tables                            | "No projects yet — create one" / "Inbox zero" | Toast + inline detail                                              | Badge              | Badge     | Badge + restore | Toast              | Admin 404          |

## 4. Content specifications

### 4.1 Project card

| Field          | Rule                                                        |
| -------------- | ----------------------------------------------------------- |
| Cover visual   | Real screenshot or custom diagram; 16:10; alt text required |
| Category       | ≤ 3 words (e.g. "Agent infrastructure")                     |
| Title          | Project name                                                |
| Tagline        | ≤ 160 chars; problem → approach; no metrics (D9)            |
| Tags           | 3–5 technologies the case study explains                    |
| Evidence point | Optional; architecture fact or verified test count          |
| Actions        | "View case study" (primary); repo link if public            |

### 4.2 Case-study narrative order

1. **Overview** — tagline, role/ownership statement, stack, links.
2. **Problem and context** — who it's for, why it's hard.
3. **Goals and constraints.**
4. **Architecture** — diagram + prose (pipeline stages from the audit).
5. **Agent / workflow design** — graph nodes, tools, safety gates.
6. **Key technical decisions** — decision, alternatives, trade-off.
7. **Evaluation and evidence** — what was tested and how; explicit "not formally evaluated yet" where true.
8. **Limitations and lessons** — honest failure modes and next steps.
9. **Links** — repository, demo/video, "Explore this architecture in 3D".

### 4.3 Technical focus groups (homepage + `/about`)

Agent infrastructure & orchestration · Voice & multimodal · Retrieval & knowledge systems · Backend, evaluation & observability. Each group lists tools **linked to the case study that demonstrates them**; no proficiency bars.

## 5. Keyboard flows

- **Global:** Tab order = skip link → wordmark → nav links → Résumé → main content → footer. Skip link targets `#main`.
- **Home:** hero CTAs → project controls for the constellation (HTML list, mirrors nodes) → project cards in visual order.
- **Projects:** search input → filter chips (`aria-pressed`) → sort select → result count announced via polite live region → cards.
- **Case study:** in-page table of contents (sticky on desktop) → sections → links.
- **Mobile menu:** trigger is a `<button aria-expanded>`; focus moves into the panel; Esc closes; focus returns to the trigger.
- **Admin:** every list row action reachable by keyboard; destructive actions open a confirm dialog with focus on Cancel.

## 6. SEO per route

| Route                           | Title pattern                                                        | Indexed | Notes                                       |
| ------------------------------- | -------------------------------------------------------------------- | ------- | ------------------------------------------- |
| `/`                             | `Taufeeq Ahmad — AI Engineer · Agentic AI · Full-Stack AI Developer` | Yes     | OG image of the constellation poster        |
| `/projects`                     | `Work · Taufeeq Ahmad`                                               | Yes     |                                             |
| `/projects/[slug]`              | `<Project> · Taufeeq Ahmad`                                          | Yes     | Per-project OG image; description = tagline |
| `/about`, `/resume`, `/contact` | `<Page> · Taufeeq Ahmad`                                             | Yes     |                                             |
| `/privacy`                      | `Privacy · Taufeeq Ahmad`                                            | Yes     |                                             |
| `/universe`                     | `Systems Universe · Taufeeq Ahmad`                                   | Yes     | HTML baseline is the indexed content        |
| `/admin/*`                      | —                                                                    | **No**  | `robots: noindex`, disallowed in robots.txt |

Structured data: `Person` (name, url, sameAs GitHub/LinkedIn, alumniOf university). No `worksFor`/organization claims (no employment yet).

## 7. Content schema draft (input to the database schema)

Mirrors plan §4.1 with additions from the product-brief and immersive-mode decisions:

```ts
type ProjectStatus = "draft" | "published" | "archived";

type Project = {
  id: string;
  slug: string;
  status: ProjectStatus;
  featured: boolean;
  sortOrder: number;
  title: string;
  category: string;
  tagline: string;
  ownership: string; // "Solo project" / contribution statement
  problem: string;
  goals: string;
  architecture: string;
  workflow: string;
  decisions: string;
  evaluation: string;
  limitations: string;
  lessons: string;
  techStack: string[];
  tags: string[];
  capabilityGroups: string[];
  coverPath: string | null;
  coverAlt: string | null;
  repoUrl: string | null;
  demoUrl: string | null;
  videoUrl: string | null;
  evidencePoint: string | null; // must cite a ledger claimId in admin
  sceneConfig: SceneConfig | null; // immersive /universe mode
  publishedAt: string | null;
  createdAt: string;
  updatedAt: string;
};
```

Added vs plan v1.1: `category`, `ownership`, `goals`, `coverAlt`, `videoUrl`, `capabilityGroups`, `evidencePoint`. The database migrations decide final column types and constraints.

## 8. Wireframes

Home (desktop and mobile) is specified in [visual-design-spec.md §5](visual-design-spec.md), with v1.1's featured-card change. Additional layouts:

### 8.1 Home — Selected work (desktop, v1.1)

```text
SELECTED ENGINEERING WORK
Five systems. Different problems. One systems-oriented approach.
┌───────────────────────────────────────────────────────────────────────┐
│ [ ACF ARCHITECTURE VISUAL ]        AGENT INFRASTRUCTURE              │
│                                    Agent Compute Fabric              │
│                                    Firecracker microVM sandbox for   │
│                                    agent-generated code …            │
│                                    [Rust] [Firecracker] [MCP] …      │
│                                    View case study →   GitHub ↗      │
└───────────────────────────────────────────────────────────────────────┘
┌──────────────────────────────────┐ ┌──────────────────────────────────┐
│ EMMA                             │ │ KoyalAI                          │
└──────────────────────────────────┘ └──────────────────────────────────┘
┌──────────────────────────────────┐ ┌──────────────────────────────────┐
│ Iris                             │ │ Multi-Agentic PDF RAG            │
└──────────────────────────────────┘ └──────────────────────────────────┘
```

### 8.2 Case study (desktop)

```text
Work / EMMA                                                   (breadcrumb)
VOICE AI · SAFETY
EMMA
A multi-tenant voice receptionist prototype that escalates emergencies
before any LLM call.
Solo project · 2026 · [GitHub ↗] [Explore in 3D →]
[ FastAPI ] [ LangGraph ] [ LiveKit ] [ Qdrant ] [ Kokoro ]
────────────────────────────────────────────────────────────────────────
┌ On this page ┐  ┌──────────────────────────────────────────────────┐
│ Overview     │  │ [ ARCHITECTURE DIAGRAM — full width, captioned ] │
│ Problem      │  └──────────────────────────────────────────────────┘
│ Architecture │  ## Problem and context
│ Agent design │  Body text, 55–68 ch measure …
│ Decisions    │  ## Architecture …
│ Evaluation   │  ## Key decisions  (decision / alternatives / trade-off)
│ Limitations  │  ## Evaluation and evidence
│ Links        │  ## Limitations and lessons
└──────────────┘  ← Previous project            Next project →
```

Mobile: breadcrumb → header block → tags wrap → collapsible "On this page" → single column.

### 8.3 Admin — Project editor (laptop)

```text
┌ Sidebar ─────┐ ┌──────────────────────────────────────────────────────┐
│ Dashboard    │ │ Projects / EMMA                 [Draft]  [Preview] [Publish…]
│ Projects  ●  │ │ ┌ Basics ─────────────────────────────────────────┐ │
│ Profile      │ │ │ Title · Slug (auto, editable, collision check)  │ │
│ Experience   │ │ │ Category · Tagline (160) · Featured ☐ · Order   │ │
│ Education    │ │ └─────────────────────────────────────────────────┘ │
│ Skills       │ │ ┌ Case study ─────────────────────────────────────┐ │
│ Social links │ │ │ Problem · Goals · Architecture · Workflow ·     │ │
│ Media        │ │ │ Decisions · Evaluation · Limitations · Lessons  │ │
│ Messages (3) │ │ └─────────────────────────────────────────────────┘ │
│ Settings     │ │ ┌ Media ┐ ┌ Links ┐ ┌ Scene config ┐                 │
│              │ │ Publish checklist: ✓ title ✓ summary ✗ cover alt …  │
│ Sign out     │ │                       Unsaved changes • [Save draft] │
└──────────────┘ └──────────────────────────────────────────────────────┘
```

### 8.4 Admin — Inbox

```text
Messages      [Unread 3] [Read] [Archived]        Search […………]
┌──────────────────────────────┐ ┌───────────────────────────────────┐
│ ● Jane D. · Job opportunity  │ │ Jane D. <jane@…>                   │
│   "We're hiring an AI eng…"  │ │ Reason: Job opportunity · 2h ago   │
│   2h                         │ │                                    │
│ ○ Sam K. · Collaboration     │ │ Message body (rendered as text)    │
│   1d                         │ │                                    │
└──────────────────────────────┘ │ [Mark unread] [Archive]  mailto ↗  │
                                 └───────────────────────────────────┘
```

Mobile/tablet: list and detail become separate views with a back control.

## 9. Acceptance check

| Criterion (from the plan)                                      | Status                                  |
| -------------------------------------------------------------- | --------------------------------------- |
| All required routes and journeys represented                   | ✓ §1–2                                  |
| Recruiter reaches project, résumé, contact without 3D          | ✓ §2.1                                  |
| Mobile wireframes avoid hover-only controls                    | ✓ §5, design spec §9                    |
| Admin workflows include draft preview and publish confirmation | ✓ §2.4, §8.3                            |
| Empty states do not invent experience or research              | ✓ §3 (`/experience`, `/writing` hidden) |
