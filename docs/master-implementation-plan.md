# Personal Portfolio Platform — Master Implementation Plan

**Version:** 1.1  
**Status:** Implementation blueprint  
**Changelog:** v1.1 — added Phase 7b (Immersive Systems Universe, `/universe`), `scene_config` content field, sci-fi visual direction for the opt-in immersive mode, and related milestone/risk/DoD updates; fixed contact-form phase reference in Phase 5.  
**Product concept:** AI Systems Universe / Systems Constellation  
**Primary audience:** Recruiters, hiring managers, engineering leads, and technical collaborators  
**Primary positioning:** AI Engineer · Agentic AI · Full-Stack AI Developer  
**Architecture:** Next.js + React + TypeScript + React Three Fiber + GSAP + Supabase + Vercel  
**Budget constraint:** Free/open-source-first; no credit-card-dependent infrastructure by design

---

## 0. Executive Summary

Build a premium, recruiter-facing personal portfolio that demonstrates engineering capability through clear project evidence and a memorable visual identity. The experience combines an editorial portfolio layout with a restrained interactive 3D environment called **Systems Constellation**.

The portfolio is a content-driven web application, not a static one-off landing page. Its content must be manageable through a protected admin portal so that new projects, case studies, experience entries, skills, education records, social links, media, and site settings can be added or edited without changing application code.

The public site remains fully usable without WebGL, animation, or JavaScript-heavy 3D features. Three.js enhances exploration; it must never become the only way to find content. Project details, resume access, contact information, and navigation remain conventional HTML content.

### 0.1 Product outcomes

1. Explain who the portfolio owner is and the kind of engineering work they do within the first screen.
2. Make four initial flagship projects easy to discover and inspect: EMMA, KoyalAI, Agentic PDF RAG, and Iris.
3. Show credible engineering depth through case studies: problem, constraints, system design, decisions, implementation, evaluation, limitations, and evidence.
4. Provide a secure admin workflow for maintaining the site as projects and professional experience grow.
5. Provide a working contact workflow that stores messages safely and makes them manageable from the admin portal.
6. Deliver an accessible, responsive, fast, SEO-friendly site that works on mobile and lower-powered devices.
7. Keep the infrastructure simple enough to run without a paid server or dedicated backend service.

### 0.2 Explicit exclusions

The following are **out of scope** for this version:

- AI chatbot or portfolio assistant.
- Retrieval-augmented generation (RAG), embeddings, vector database, semantic chat, or document retrieval service.
- LLM or agent inference APIs, model hosting, voice interaction, or computer-use workflows.
- A separate FastAPI backend solely for this portfolio.
- Automatic publication of GitHub repositories without manual review.
- An empty publications/research section presented as though publications already exist.
- Decorative 3D interactions that block ordinary navigation or make the page unusable on mobile.

The architecture can later accommodate research pages or publications as normal content modules. That does not require an AI service.

### 0.3 Product principles

- **Evidence before spectacle:** the project evidence is the product; the 3D experience is its presentation layer.
- **Progressive enhancement:** all essential content and actions work without WebGL and reduced-motion animation.
- **Truthful positioning:** do not imply employment, publications, production adoption, or independently verified metrics where evidence is absent.
- **Content ownership:** site content and media must be exportable and not locked into a proprietary page builder.
- **Secure by default:** admin-only writes, published-only public reads, server-side authorization, validated input, and no secret keys in client bundles.
- **Small operational surface:** one web application, one managed Postgres project, and no unnecessary backend infrastructure.
- **Performance budgets are design constraints:** 3D assets and animation must not overwhelm content delivery.

---

## 1. SIR Phase Structure

Every implementation phase uses this consistent structure:

- **S — Scope:** objective, inclusions, exclusions, dependencies, and expected output.
- **I — Implementation:** ordered engineering tasks, data contracts, design decisions, and technical notes.
- **R — Review and acceptance:** tests, evidence, and explicit completion criteria.

A phase is complete only when its acceptance criteria pass. Work may be split into smaller tickets, but every ticket should map to a phase and a deliverable.

---

## 2. Target Experience and Information Architecture

### 2.1 Public routes

| Route              | Purpose                                    | Required content                                                                                                                                             |
| ------------------ | ------------------------------------------ | ------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| `/`                | Primary landing page                       | Hero, short positioning statement, selected projects, skills snapshot, about preview, contact CTA                                                            |
| `/projects`        | Project directory                          | Search/filter/sort, featured projects, project cards                                                                                                         |
| `/projects/[slug]` | Project case study                         | Full project narrative, architecture, stack, visuals, outcomes, limitations, links                                                                           |
| `/about`           | Background and direction                   | Education, technical interests, working approach, career context stated accurately                                                                           |
| `/experience`      | Work and relevant experience               | Timeline; initially may contain no employment entries, while project work remains separately categorized                                                     |
| `/resume`          | Resume access                              | Downloadable current PDF and a readable HTML alternative or summary                                                                                          |
| `/contact`         | Contact page                               | Contact methods and validated contact form                                                                                                                   |
| `/privacy`         | Privacy information                        | What the contact form collects and how messages are handled                                                                                                  |
| `/universe`        | Opt-in immersive 3D exploration (Phase 7b) | Full-screen Systems Universe with unfoldable project architectures; complete HTML baseline listing projects and pipeline stages; never in primary navigation |
| `/404`             | Not-found experience                       | Clear route back to projects/home                                                                                                                            |

Do not publish empty pages merely to fill navigation. If an experience page has no valid entries, either show a concise honest message or keep that route out of the primary navigation until meaningful content exists.

### 2.2 Admin routes

All admin routes are protected and must be inaccessible to unauthenticated users.

| Route                  | Purpose                                                                    |
| ---------------------- | -------------------------------------------------------------------------- |
| `/admin/login`         | Admin authentication                                                       |
| `/admin`               | Overview dashboard                                                         |
| `/admin/profile`       | Name, headline, summary, location, profile photo, resume                   |
| `/admin/projects`      | Project listing and lifecycle management                                   |
| `/admin/projects/new`  | Create project                                                             |
| `/admin/projects/[id]` | Edit project and case-study content                                        |
| `/admin/experience`    | Work, internship, contract, volunteer, and relevant experience CRUD        |
| `/admin/education`     | Education CRUD                                                             |
| `/admin/skills`        | Skill categories, items, proficiency wording, and order                    |
| `/admin/social-links`  | GitHub, LinkedIn, email, and other verified links                          |
| `/admin/media`         | Media library and asset metadata                                           |
| `/admin/messages`      | Contact inbox: unread, read, archived                                      |
| `/admin/settings`      | Site title, navigation visibility, theme tokens, SEO defaults, resume file |

Research projects, preprints, publications, and technical writing can be introduced as optional content modules when real content is available. They must not be represented as existing accomplishments prematurely.

### 2.3 Navigation and page hierarchy

Primary navigation: **Projects · About · Experience · Resume · Contact**. The logo/name returns home. Admin is never part of public navigation.

The landing page should prioritize:

1. Identity and role positioning.
2. A clear primary action such as “Explore projects.”
3. Selected project cards that are also accessible without interacting with the 3D scene.
4. A concise technical capability summary.
5. About/education preview.
6. Contact CTA.

---

## 3. Visual and Interaction Direction

### 3.1 Visual concept: AI Systems Universe

A premium dark editorial design with a restrained technical atmosphere. The visual language should suggest complex systems and orchestration without looking like a generic neon cyberpunk template.

- Background: deep charcoal / near-black, not pure black everywhere.
- Accent: restrained teal/cyan with a secondary cool blue.
- Typography: Space Grotesk for display/section headings and Geist or a close readable sans-serif for body/UI.
- Layout: clear typographic hierarchy, generous whitespace, a consistent grid, and strong project imagery.
- Surfaces: subtle borders, low-contrast panels, controlled highlights, and limited glass-like effects.
- Avoid: excessive glow, illegible thin text, constant movement, giant decorative numbers, and visual effects that reduce contrast.

**Two intensity levels.** Content pages and the homepage hero stay restrained, as above. The opt-in `/universe` mode (Phase 7b) goes further into a **cinematic, futuristic sci-fi** treatment — custom shaders, holographic materials, data-packet particle flows, selective bloom, camera fly-throughs — under one rule: _sci-fi in craft, not clichés._ Every visual element maps to a real system component or data flow. Fake HUD telemetry, glitch text, typing terminals, custom cursors, and autoplaying sound remain excluded everywhere.

### 3.2 Systems Constellation 3D scene

The 3D environment represents the portfolio's engineering systems as a connected constellation.

**Core composition**

- A central orchestration core representing the portfolio owner’s engineering practice.
- Four primary nodes for the initial flagship projects:
  - **EMMA:** acoustic rings or voice-wave structures.
  - **KoyalAI:** layered multilingual signal paths or intersecting language streams.
  - **Agentic PDF RAG:** document planes, retrieval paths, and evidence nodes.
  - **Iris:** an agent hub with connected MCP/tool nodes.
- Thin connection lines communicate relationships but must not imply that the projects are one deployed system.
- Additional project nodes can be added later through content configuration, but the initial scene should not become a crowded galaxy.

**Interaction model**

- Idle: subtle slow movement; no aggressive perpetual motion.
- Pointer movement: small camera/parallax response with capped displacement.
- Hover/focus: highlight a node and its connection; show a concise HTML information panel.
- Click/keyboard activation: navigate to the corresponding project case study or trigger a clear project preview with a visible route to the full page.
- Scroll: optional transition from hero composition to a calmer project overview; never trap scroll.
- Mobile: use a simplified composition or static visual with accessible project cards. Do not force a dense interactive 3D scene onto small screens.

**Key rule:** every project node must have an equivalent semantic HTML project card/link. Canvas must not be the only source of project titles or navigation.

### 3.3 GSAP motion language

Use motion to establish hierarchy and provide continuity, not to animate every element.

- Hero entrance: restrained title/subtitle reveal and one scene introduction.
- Section entry: subtle opacity/position transitions.
- Project cards: small hover/focus response with reduced-motion alternative.
- Page navigation: short transitions that do not delay navigation or block browser history.
- ScrollTrigger: use sparingly and ensure sections remain readable if animation fails.

Respect `prefers-reduced-motion`. Avoid scroll hijacking, long pinned sections, and animation dependencies for content visibility.

---

## 4. Technical Architecture

### 4.1 Stack

| Concern              | Selected technology                                                                                                                                 |
| -------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------- |
| Framework            | Next.js App Router                                                                                                                                  |
| Language             | TypeScript, strict mode                                                                                                                             |
| UI                   | React, Tailwind CSS, shadcn/ui                                                                                                                      |
| 3D                   | Three.js, `@react-three/fiber`, `@react-three/drei`; `@react-three/postprocessing` and optionally `camera-controls` for `/universe` only (Phase 7b) |
| Animation            | GSAP, ScrollTrigger, `@gsap/react`                                                                                                                  |
| Database             | Supabase Postgres                                                                                                                                   |
| Auth                 | Supabase Auth                                                                                                                                       |
| Storage              | Supabase Storage                                                                                                                                    |
| Server integration   | Next.js Route Handlers / Server Actions where appropriate                                                                                           |
| Validation           | Zod                                                                                                                                                 |
| Forms                | React Hook Form where client-side form complexity warrants it                                                                                       |
| Icons                | Lucide React                                                                                                                                        |
| Unit/component tests | Vitest and React Testing Library                                                                                                                    |
| Browser E2E          | Playwright                                                                                                                                          |
| Hosting              | Vercel Hobby for eligible personal use                                                                                                              |
| CI                   | GitHub Actions or Vercel Git integration                                                                                                            |

Avoid introducing Redux or a large global state framework unless a real cross-page state requirement appears. Prefer server components for content retrieval and client components only for interaction-heavy areas.

### 4.2 High-level architecture

```mermaid
flowchart TB
    Visitor[Public Visitor] --> Web[Next.js Public Website]
    Admin[Portfolio Owner] --> Auth[Supabase Auth]
    Auth --> AdminUI[Protected Next.js Admin]
    Web --> PublicRead[Published Content Queries]
    AdminUI --> ServerOps[Server-side Admin Operations]
    ServerOps --> AuthZ[Admin Authorization + Validation]
    AuthZ --> DB[(Supabase PostgreSQL)]
    PublicRead --> RLS[Row-Level Security]
    RLS --> DB
    AdminUI --> Storage[Supabase Storage]
    Web --> Storage
    Contact[Public Contact Form] --> ContactAPI[Next.js Contact Route]
    ContactAPI --> Validation[Validation + Abuse Controls]
    Validation --> Messages[(Contact Messages)]
    Messages --> DB
    Scene[Lazy-loaded R3F Scene] --> Web
```

### 4.3 Application boundaries

- Public pages read only published/visible content.
- Admin UI uses authenticated server-side sessions.
- Every mutation re-checks authorization on the server; hiding admin buttons is not authorization.
- Database RLS policies are the final access-control boundary for exposed Supabase tables.
- Browser code may contain the Supabase publishable/anon key only when RLS makes public access safe. Never expose the service-role key, database password, or other privileged secrets.
- Contact form submissions go through a server endpoint, not a privileged client-side database write.
- 3D/animation components are client-side enhancements, dynamically imported where useful.
- The site must not depend on a continuously running custom server process.

### 4.4 Suggested repository structure

```text
portfolio/
├── app/
│   ├── (public)/
│   │   ├── page.tsx
│   │   ├── projects/page.tsx
│   │   ├── projects/[slug]/page.tsx
│   │   ├── about/page.tsx
│   │   ├── experience/page.tsx
│   │   ├── resume/route.ts
│   │   ├── contact/page.tsx
│   │   └── privacy/page.tsx
│   ├── admin/
│   │   ├── login/page.tsx
│   │   ├── layout.tsx
│   │   ├── page.tsx
│   │   ├── projects/...
│   │   ├── experience/...
│   │   ├── education/...
│   │   ├── skills/...
│   │   ├── media/...
│   │   ├── messages/...
│   │   └── settings/...
│   ├── api/contact/route.ts
│   ├── layout.tsx
│   ├── globals.css
│   ├── sitemap.ts
│   └── robots.ts
├── components/
│   ├── layout/
│   ├── navigation/
│   ├── projects/
│   ├── forms/
│   ├── admin/
│   ├── three/
│   └── ui/
├── features/
│   ├── projects/
│   ├── profile/
│   ├── experience/
│   ├── contact/
│   └── media/
├── lib/
│   ├── supabase/
│   ├── auth/
│   ├── validation/
│   ├── security/
│   ├── seo/
│   └── utils/
├── public/
│   ├── fonts/
│   ├── images/
│   ├── models/
│   └── documents/
├── supabase/
│   ├── migrations/
│   ├── seed.sql
│   └── policies/
├── tests/
│   ├── unit/
│   ├── integration/
│   └── e2e/
├── docs/
│   ├── architecture.md
│   ├── content-guide.md
│   ├── security-model.md
│   └── deployment-runbook.md
├── .env.example
├── next.config.ts
├── package.json
└── README.md
```

The actual repository can evolve, but preserve clear boundaries between public pages, admin features, 3D components, and server-side integration.

---

# 5. Multiphase Implementation Roadmap

## Phase 0 — Product Charter, Evidence Audit, and Success Criteria

### S — Scope

Establish what the site must communicate, what evidence exists, and how success will be judged. This prevents the visual design from getting ahead of the content.

Initial project set:

1. EMMA — Multi-Tenant NHS AI Voice Receptionist.
2. KoyalAI — Multilingual Enterprise Voice AI Platform.
3. Multi-Agentic PDF RAG Q&A System.
4. Iris — Multi-Agent System with MCP Tooling.

The project titles, stack, and any performance/quality metrics must be checked against the actual repositories, test outputs, screenshots, and demo status before publication.

### I — Implementation

1. Write a one-page product brief: audience, positioning, key message, primary actions, exclusions, budget, and deployment target.
2. Inventory all project repositories and classify each as `active`, `demo-ready`, `source-available`, `incomplete`, or `archived`.
3. For each project collect:
   - Problem being solved and intended user.
   - Your contribution and what was independently implemented.
   - Architecture and agent/tool flow.
   - Key engineering decisions and alternatives considered.
   - Current limitations and known failure modes.
   - Demo, source repository, screenshots, diagrams, and video if available.
   - Evaluation methodology and raw evidence for any metrics.
4. Separate verified facts from estimates, aspirations, and self-reported results.
5. Create a claims ledger with fields: claim, evidence artifact, test conditions, sample size, date, limitation, and whether it is safe to publish.
6. Select one consistent role headline. Recommended positioning: **AI Engineer | Agentic AI | Full-Stack AI Developer**.
7. Draft a concise about statement without implying prior employment or published research where none exists.
8. Decide which sections are visible at launch. Keep research/publications hidden until there is substantive material.

### R — Review and acceptance

- Four project records have a completeness status and evidence folder.
- Every public metric has a reproducible method or is removed/qualified.
- No project is described as a commercial production deployment unless that claim is demonstrably true.
- The role headline and about statement are truthful and consistent across site and resume.
- A signed-off product brief and claims ledger exist in `/docs`.

**Deliverables:** product brief, content inventory, claims ledger, project evidence folders, launch content outline.

---

## Phase 1 — Information Architecture, User Flows, and Wireframes

### S — Scope

Translate the product brief into page structure, recruiter journeys, admin journeys, and low-fidelity layouts. No 3D implementation yet.

### I — Implementation

1. Define recruiter journeys:
   - Understand role and identity from the hero.
   - Find relevant projects.
   - Inspect one case study in depth.
   - Verify implementation through GitHub/demo/evidence links.
   - Download resume.
   - Make contact.
2. Define returning-visitor journeys:
   - Navigate directly to a project slug.
   - Search/filter projects.
   - Move between related project pages.
3. Define admin journeys:
   - Sign in.
   - Create/edit a draft project.
   - Upload and attach media.
   - Preview draft.
   - Publish/unpublish/archive.
   - Update skills or experience.
   - Read/archive a contact message.
4. Create sitemap and page-state inventory: loading, empty, error, draft, published, archived, success, and not-found.
5. Wireframe desktop, tablet, and mobile layouts for home, project directory, case study, about, admin dashboard, project editor, and inbox.
6. Specify project-card content: title, one-line value proposition, category, tech tags, cover visual, and links.
7. Specify case-study narrative order:
   - Overview.
   - Problem and context.
   - Goals and constraints.
   - Architecture.
   - Agent/workflow design.
   - Important technical decisions.
   - Evaluation and evidence.
   - Limitations and lessons.
   - Repository/demo links.
8. Define page-level SEO needs and content ownership.
9. Establish navigation behavior and keyboard flows before high-fidelity design.

### R — Review and acceptance

- All required routes and journeys are represented.
- The recruiter can reach a project, resume, and contact action without touching the 3D scene.
- Mobile wireframes do not rely on hover-only controls.
- Admin workflows include draft preview and publish confirmation.
- Empty states do not invent experience or research content.

**Deliverables:** sitemap, user-flow diagrams, responsive wireframes, page-state matrix, content schema draft.

---

## Phase 2 — Visual Design System and Interaction Specification

### S — Scope

Create the final visual language, reusable UI tokens, component states, and 3D/animation specifications. This phase defines the experience before deep implementation.

### I — Implementation

1. Define design tokens:
   - Color palette and semantic colors.
   - Type scale and line-height rules.
   - Spacing scale and grid.
   - Border, radius, shadow, and surface rules.
   - Focus, hover, active, disabled, and error states.
2. Build high-fidelity mockups for desktop and mobile hero, project cards, project detail, about, contact, and admin dashboard.
3. Define shared components: navigation, footer, buttons, pills/tags, cards, section headings, breadcrumbs, callouts, form controls, dialogs, tables, and toast states.
4. Write a 3D scene specification:
   - Camera FOV, initial position, target, and responsive variants.
   - Central core and initial node coordinates.
   - Node sizes, materials, lighting, and line treatment.
   - Hover/focus/click state transitions.
   - Mobile/static fallback composition.
5. Write an animation specification with event triggers, duration ranges, easing, and reduced-motion behavior.
6. Define accessibility rules for contrast, visible focus, keyboard support, screen-reader labels, and non-color state communication.
7. Create image/diagram art direction: consistent aspect ratios, backgrounds, and image treatment.

### R — Review and acceptance

- Every key route has an approved visual reference.
- Components have defined interaction and error states.
- Colors and text meet WCAG AA contrast targets where applicable.
- 3D interaction has a complete non-canvas equivalent.
- Reduced-motion and small-screen behavior are designed, not deferred.

**Deliverables:** design system, high-fidelity screen designs, component inventory, 3D specification, motion specification, accessibility checklist.

---

## Phase 3 — Repository, Application Foundation, and Engineering Standards

### S — Scope

Create the application, development environment, code-quality gates, and architectural boundaries.

### I — Implementation

1. Create the GitHub repository and establish `main` plus short-lived feature branches.
2. Initialize Next.js App Router with TypeScript strict mode.
3. Configure Tailwind CSS and shadcn/ui; install only the components needed.
4. Add React Three Fiber, Drei, Three.js, GSAP, and `@gsap/react` but do not load the 3D bundle globally.
5. Add Supabase SSR/client packages, Zod, and form dependencies.
6. Configure ESLint, formatting, strict TypeScript, import conventions, and commit hygiene.
7. Create `.env.example` with variable names and descriptions only; never commit real secrets.
8. Add global layout, font loading, metadata defaults, error boundaries, and not-found page.
9. Establish server/client component conventions:
   - Server components by default.
   - Client components only where interaction is required.
   - Dynamic import for heavy 3D scene code.
10. Add a basic CI workflow: install, type-check, lint, test, and build.
11. Write the initial README: local setup, scripts, environment variables, architecture overview, and deployment notes.

### R — Review and acceptance

- A clean clone installs and runs using documented steps.
- Type-check, lint, unit-test placeholder, and production build pass in CI.
- No credentials are committed.
- 3D dependencies do not inflate every public route unnecessarily.
- README and environment setup are sufficient for another developer to run the project.

**Deliverables:** working Next.js foundation, repository standards, CI pipeline, README, environment template.

---

## Phase 4 — Supabase Project, Database Schema, Authentication, and RLS

### S — Scope

Create the persistent content model and the security model before building the CMS. The initial database should be small and understandable.

### I — Implementation

#### 4.1 Initial tables

| Table              | Purpose                            | Important fields                                                                                                                                                                                                                                                                                                                                    |
| ------------------ | ---------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `admin_users`      | Admin allowlist/role               | `user_id`, `role`, `created_at`                                                                                                                                                                                                                                                                                                                     |
| `profile`          | Main portfolio profile             | `id`, `name`, `headline`, `summary`, `location`, `avatar_path`, `resume_path`, `updated_at`                                                                                                                                                                                                                                                         |
| `projects`         | Project directory and case studies | `id`, `slug`, `title`, `tagline`, `summary`, `problem`, `approach`, `architecture`, `workflow`, `decisions`, `evaluation`, `outcomes`, `limitations`, `lessons`, `tech_stack`, `tags`, `cover_path`, `github_url`, `demo_url`, `featured`, `status`, `sort_order`, `published_at`, `scene_config` (nullable `jsonb`, added in Phase 7b), timestamps |
| `project_media`    | Project screenshots/diagrams       | `id`, `project_id`, `storage_path`, `alt_text`, `caption`, `media_type`, `sort_order`                                                                                                                                                                                                                                                               |
| `experience`       | Employment and other experience    | `id`, `organization`, `role_title`, `employment_type`, `location`, `start_date`, `end_date`, `is_current`, `description`, `achievements`, `technologies`, `status`, `sort_order`                                                                                                                                                                    |
| `education`        | Education history                  | `id`, `institution`, `qualification`, `field`, `location`, `start_date`, `end_date`, `details`, `sort_order`                                                                                                                                                                                                                                        |
| `skill_categories` | Skill groupings                    | `id`, `name`, `description`, `sort_order`, `is_visible`                                                                                                                                                                                                                                                                                             |
| `skills`           | Individual skills                  | `id`, `category_id`, `name`, `context`, `sort_order`, `is_visible`                                                                                                                                                                                                                                                                                  |
| `social_links`     | Public links                       | `id`, `label`, `url`, `icon_key`, `sort_order`, `is_visible`                                                                                                                                                                                                                                                                                        |
| `site_settings`    | Site-level settings                | `key`, `value_json`, `updated_at`                                                                                                                                                                                                                                                                                                                   |
| `contact_messages` | Contact form inbox                 | `id`, `name`, `email`, `reason`, `message`, `status`, `created_at`, `read_at`, `archived_at`                                                                                                                                                                                                                                                        |

Use UUID primary keys and timezone-aware timestamps. Add indexes for project slug, published status, sort order, and message status/created time. Add foreign keys and appropriate delete behavior.

#### 4.2 Content rules

- Project `slug` must be unique and URL-safe.
- Project status should be an enum/check constraint such as `draft`, `published`, `archived`.
- Public content queries must require `status = 'published'` and any relevant visibility flag.
- A project cannot be published without a title, slug, summary, cover alt text, and minimum case-study content.
- Experience can represent employment, internship, contract, volunteer, or other approved categories. Keep project work under Projects rather than disguising it as employment.
- Store skill proficiency only when there is a defensible basis; avoid arbitrary numeric percentages.
- Keep `site_settings` values validated against known keys and schemas.

#### 4.3 Authentication and authorization

1. Create the owner account through a controlled setup process.
2. Disable public sign-up after the owner account is provisioned.
3. Add the owner user ID to `admin_users`.
4. Configure Supabase SSR cookie/session handling.
5. Protect `/admin` layouts and every server mutation with server-side authentication and admin-role checks.
6. Add RLS to all tables exposed through Supabase APIs.
7. Public role: select published/visible portfolio content only; no direct read of drafts, admin records, or private messages.
8. Admin role: authorized CRUD for content tables; contact message read/update/archive.
9. Contact submission: use a server route with validation and a narrowly scoped insert path. Do not give the anonymous browser client general write permissions to the inbox.
10. Keep service-role credentials server-only and use them only when there is a justified need; prefer policies and user-scoped server clients where possible.

#### 4.4 Storage buckets

Create separate buckets or clear path namespaces for:

- Public project media.
- Public profile assets and resume.
- Private or restricted assets only if required.

Validate MIME type and size, generate safe object paths, and store alt text/captions in database records. Do not assume an uploaded filename is safe.

#### 4.5 Migrations and seed data

- All schema changes go through versioned SQL migrations.
- Seed only non-sensitive starter content and test fixtures.
- Never put real admin secrets or private contact messages in seed files.
- Document backup/export and restoration steps.

### R — Review and acceptance

- Anonymous users cannot read drafts, admin records, or contact messages.
- Anonymous users cannot modify portfolio content.
- An authenticated non-admin cannot access admin operations.
- The owner can sign in and reach the protected dashboard.
- Storage upload/read permissions match the bucket policy.
- Migrations can recreate the schema from an empty database.
- RLS is tested with public, authenticated non-admin, and admin identities.

**Deliverables:** database migrations, auth configuration, RLS policy set, storage buckets, seed scripts, security model document.

---

## Phase 5 — Public Portfolio Shell and Core Pages

### S — Scope

Build the public site structure and core content experience without the complex 3D scene. This ensures the website is useful even if 3D work is delayed or disabled.

### I — Implementation

1. Implement global header, mobile navigation, footer, page container, grid, typography, buttons, and shared sections.
2. Build the home page hero with identity, headline, concise summary, and primary actions.
3. Build selected-project cards using published project data.
4. Build `/projects` with:
   - Search by project title/summary/tags.
   - Filters for category/technology/capability where useful.
   - Sort by featured/recent/manual order.
   - Empty state when filters return no results.
5. Build project detail pages with metadata, breadcrumbs, structured sections, screenshots, diagram captions, and source/demo links.
6. Build About with education, engineering interests, and approach. Clearly distinguish interests from completed research.
7. Build Experience as a data-driven timeline. If empty, either hide it from top-level navigation or show a transparent empty state.
8. Build Resume access using a controlled file path and a clear download action.
9. Build Contact page shell and public contact information; form submission is completed in Phase 9.
10. Add route-level metadata, canonical URLs, Open Graph/Twitter metadata, and semantic headings.
11. Ensure public pages read only published content and render a proper not-found response for unknown slugs.
12. Add skeletons/loading states only where asynchronous loading is actually visible.

### R — Review and acceptance

- Every public route renders correctly with real seeded content.
- Project cards and detail pages work with keyboard and touch.
- Project pages have stable slugs and useful metadata.
- All key information is available as HTML without loading Canvas.
- Pages work at common mobile, tablet, and desktop widths.

**Deliverables:** public site shell, project directory, project detail template, about/experience/resume/contact pages.

---

## Phase 6 — Admin Portal and Content Management System

### S — Scope

Build a usable private CMS so all routine portfolio updates can happen without editing source files. CMS behavior is a core product capability, not an optional enhancement.

### I — Implementation

#### 6.1 Admin shell

- Protected layout and sidebar navigation.
- Current admin identity and sign-out action.
- Responsive layout with a usable tablet/mobile mode.
- Dashboard summary: published projects, drafts, messages needing attention, and content completeness.
- Consistent success/error notifications and destructive-action confirmation.

#### 6.2 Project management

- Create, edit, preview, publish, unpublish, archive, delete, and reorder projects.
- Unique slug generation with manual override and collision validation.
- Featured toggle.
- Tech-stack and tag editor.
- Case-study fields for problem, approach, architecture, workflow, decisions, evaluation, outcomes, limitations, and lessons.
- Add/edit/reorder/remove project media.
- Upload cover image, screenshots, and architecture diagrams.
- Enter GitHub/demo URLs and validate URL format.
- Draft preview must be private or protected; do not expose drafts through public routes.
- Warn before navigating away with unsaved changes.
- Require a publish checklist before making a project public.

#### 6.3 Other content modules

- Profile editor.
- Experience CRUD with current-role support and correct date validation.
- Education CRUD.
- Skill categories and skill item management.
- Social link editor with URL validation.
- Site settings editor for metadata, navigation visibility, and contact details.
- Media library with usage references to prevent accidental deletion of assets still used by a page.

#### 6.4 Admin UX and data integrity

- Use server-side mutations with Zod validation.
- Revalidate cached public routes after successful publish/update.
- Use optimistic UI only for reversible, low-risk interactions; authoritative publish/delete actions should wait for server confirmation.
- Add pagination or sensible limits for long project/message lists.
- Prevent duplicate submissions and double-click mutation issues.
- Use soft archive for projects/messages where recovery is useful; permanently delete only through explicit confirmation.

### R — Review and acceptance

- A new project can be created, saved as draft, previewed, and published entirely through the admin portal.
- Editing published content updates the public page without a manual code change.
- New experience/education/skill entries appear in the correct public sections.
- Admin mutations are rejected when the user is unauthenticated or unauthorized.
- Media cannot be accidentally removed while referenced by published content.
- The admin interface is usable on laptop/tablet and does not require direct SQL for routine content editing.

**Deliverables:** protected admin dashboard, project editor, profile/experience/education/skills/social settings editors, media manager.

---

## Phase 7 — Systems Constellation: Three.js / React Three Fiber Experience

### S — Scope

Implement the immersive hero scene as a progressive enhancement. It should improve memorability while preserving content discovery, accessibility, and mobile performance.

### I — Implementation

1. Build the scene as an isolated client component and lazy-load it only on the landing page.
2. Implement camera, lighting, scene background, central core, project nodes, and connection lines according to the approved specification.
3. Use instancing or shared geometries/materials where helpful; avoid unnecessary mesh counts and expensive per-frame work.
4. Build each node as a reusable component driven by typed project presentation data.
5. Add pointer parallax with strict movement bounds and disable/limit it on touch devices.
6. Add node hover/focus highlighting and a companion HTML project panel.
7. Make nodes keyboard-accessible through a corresponding HTML control/list; do not rely on raycasting alone.
8. Connect project activation to real project slugs.
9. Add responsive scene settings:
   - Desktop: full composition.
   - Tablet: reduced detail and lower movement.
   - Mobile: simplified or static composition plus normal project cards.
10. Add a static fallback for WebGL disabled, context loss, or low-capability devices.
11. Add a loading boundary and ensure text/content appears before the 3D bundle finishes downloading.
12. Use a low-overhead render strategy; pause or reduce rendering while idle and when the page is hidden where feasible.
13. Test for WebGL context loss and graceful recovery.

### R — Review and acceptance

- The landing page remains fully navigable if Canvas fails to load.
- Each 3D node maps to the correct project detail page.
- Nodes have keyboard-accessible equivalents and visible focus states.
- No essential text exists only inside the canvas.
- Mobile performance is acceptable and the experience can fall back to static content.
- Scene loading does not block the hero title, navigation, or primary CTA.

**Deliverables:** responsive 3D hero, project-node interaction, non-WebGL fallback, scene performance notes.

---

## Phase 7b — Immersive Systems Universe (`/universe`)

### S — Scope

Build an **opt-in, full-screen, cinematic sci-fi exploration mode** at `/universe` where each flagship project's real system architecture can be explored as a "living architecture": a compact node that, when selected, unfolds into its actual data-flow pipeline with animated data packets travelling through the real stages.

This phase raises the visual ambition from the restrained hero (Phase 7) to a futuristic, sci-fi experience **without changing the recruiter-first rule**: the homepage, project pages, résumé, and contact remain fully usable without ever entering `/universe`.

**Design premise — sci-fi in craft, not clichés:** every visual element must map to a real system component, data flow, or documented design decision. The scene is explorable evidence, not decoration.

**Inclusions**

- New route `/universe`, entered only through an explicit action (hero CTA "Enter the Systems Universe →", project page link, or direct URL).
- Full-viewport R3F scene with cinematic camera navigation between the core and project nodes.
- "Unfold" mode per project: the node expands into a 3D pipeline diagram derived from that project's actual architecture.
- Data-packet particle flows along pipeline paths, with stage labels as HTML overlays.
- Persistent HTML side panel (project summary, current stage explanation, case-study link).
- Upgraded visual treatment: custom shaders, selective bloom, holographic materials, fog, depth of field in unfolded mode.
- Optional ambient audio, **off by default**, behind an explicit toggle.
- CMS-driven pipeline definitions via a `scene_config` field on `projects`.
- Device-tier fallbacks: full, reduced, and static/video modes.

**Exclusions**

- No forced entry: `/universe` is never the landing page and never auto-redirects.
- No scroll hijacking, no pinned scroll scenes; navigation is click/tap/keyboard driven.
- No fake telemetry HUDs, fabricated live metrics, glitch text, typing-terminal effects, custom cursors, or autoplaying sound.
- No downloaded/purchased complex 3D models in v1; everything procedural.
- No live connection to the actual project backends; flows are illustrative animations of documented architecture, labelled as such.
- No AI inference of any kind (consistent with §0.2).

**Dependencies**

- Phase 5 (project detail pages exist as link targets).
- Phase 6 (CMS exists so `scene_config` can be edited) — the first project may use a typed local config until the CMS field ships.
- Phase 7 (shared scene primitives, core component, fallback infrastructure, device-capability detection).
- Phase 10 evidence for any number displayed in the scene (claims ledger).

**Priority:** Track B, post-core. May ship **after** public launch. Ship incrementally: EMMA first, then the other projects one at a time. Launch must never be delayed by this phase.

### I — Implementation

#### 7b.1 Route, entry, and exit

1. Create `app/(public)/universe/page.tsx` as a server component shell with metadata, a short HTML introduction, and the full project list as links (this is the no-JS / no-WebGL baseline).
2. Dynamically import the universe scene client component (`ssr: false`) only on this route; it must not enter the homepage or project-page bundles.
3. Entry points: hero CTA, a link on each project page ("Explore this architecture in 3D"), and the universe link in the footer. Not in primary navigation.
4. Deep links: `/universe?project=<slug>` opens directly with that project selected; `&stage=<stage-id>` optionally focuses a stage. Selection changes update the URL with `history.replaceState` so state is shareable and Back exits the universe rather than stepping through every camera move.
5. Persistent **Exit** control (top-left, always visible) returns to the referring page or `/`. `Esc` collapses an unfolded project; a second `Esc` focuses the Exit control.
6. Show a capability/loading state ≤ 1 s before falling back to the HTML baseline with a "3D unavailable" note; never show a long cinematic loading screen.

#### 7b.2 Scene composition (overview state)

- Central orchestration core, upgraded from Phase 7:
  - Noise-displaced icosphere with custom shader (Fresnel rim, slow internal plasma/flow noise).
  - Two to three orbital rings with varying opacity and counter-rotation.
- Four project nodes at the Phase 7 coordinates, scaled up for full-screen framing, each retaining its metaphor:
  - **EMMA:** concentric acoustic rings with travelling pulse.
  - **KoyalAI:** two braided signal ribbons (two languages).
  - **PDF RAG:** stack of holographic document planes with index points.
  - **Iris:** hub with 5–7 orbiting tool satellites.
- Curved connectors from core to nodes with sparse packet particles.
- Atmosphere: exponential fog, sparse depth-layered dust particles (instanced), faint radial haze. No dense starfield, no ground plane.
- Overview interactions: hover/focus highlights a node and shows the HTML preview panel; click/Enter flies the camera to the node and unfolds it.

#### 7b.3 Unfolded "living architecture" state

When a project is selected:

1. Camera eases toward the node (≈ 1.0–1.4 s, eased, interruptible).
2. Other nodes dim and recede; the core remains as a faint anchor.
3. The node unfolds into a pipeline: stages appear as distinct 3D modules connected by curved paths, laid out from `scene_config`.
4. Instanced data packets stream along the paths in stage order. Branches (e.g. an escalation path) are shown as distinct routes.
5. Each stage is focusable (HTML control list in the side panel mirrors stages). Focusing a stage highlights it in 3D and shows its explanation in the side panel.
6. Numeric labels (latencies, counts) are rendered as HTML overlays and appear **only** if the value is marked publishable in the claims ledger, with a tooltip or footnote stating test conditions.
7. "Read the full case study →" is always visible in the side panel.

Initial pipeline content (to be verified against repositories in Phase 0/10 before publishing):

| Project     | Pipeline stages (illustrative order)                                                                                                                                                                                                          | Signature moment                                                                                              |
| ----------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------- |
| **EMMA**    | Caller audio → VAD / barge-in → Whisper STT → **emergency detector (3-layer, deterministic)** → LangGraph router → tenant-isolated Qdrant retrieval + cross-encoder rerank → LLM → verification agent (faithfulness) → Kokoro TTS → audio out | A flagged packet turns the single alert colour and diverts to the escalation path **before** reaching the LLM |
| **KoyalAI** | SIP / LiveKit audio → language detection → Hindi / English / Hinglish streams → LaBSE embedding space → tenant-isolated Qdrant collections → agent → Sarvam TTS; side branches for cost tracking (Redis) and observability                    | Two language streams converge in a shared embedding space and retrieve across languages                       |
| **PDF RAG** | PDF pages → chunking → SentenceTransformers embedding → Qdrant point cloud → query beam → top-k retrieval → LLM agent → answer + "Show Sources"                                                                                               | Retrieved chunks trace visible lines back to their source pages                                               |
| **Iris**    | User request → orchestrator agent → MCP client → MCP servers (Discord, Telegram, finance, web, RAG) inside KinD pod containers → aggregated response                                                                                          | Packets fan out to tool pods in parallel and return to the hub                                                |

#### 7b.4 Visual system for the immersive mode

- **Palette:** existing tokens only — navy base `#080C12`, teal accent `#62D6C5`, periwinkle `#8DA9FF`, cool white. Add **one** semantic alert colour (amber or red, chosen in design review) reserved exclusively for safety/escalation paths.
- **Materials:**
  - Core: custom `shaderMaterial` (Fresnel rim, animated noise), no real-time refraction.
  - Holographic surfaces (document planes, stage modules): additive blending, subtle scanlines, low-frequency interference shimmer.
  - Stage modules: dark matte bodies with emissive edges.
- **Post-processing** (`@react-three/postprocessing`), full tier only:
  - Selective bloom on emissive layers only; text overlays are DOM and never bloomed.
  - Depth of field only in unfolded state, subtle.
  - Optional faint vignette. No chromatic aberration beyond barely perceptible, no film grain that reduces legibility.
- **Typography in 3D:** none for essential content. Decorative glyphs may use `drei` `Text`; all meaningful labels are HTML.
- **Audio (optional):** a low ambient bed and soft UI ticks, off by default, toggle persisted in `localStorage` (wrapped in try/catch), muted under `prefers-reduced-motion`.

#### 7b.5 Camera and motion

- Camera controller owns position/target; transitions tweened with GSAP (or `camera-controls`) using a single controller object — GSAP and `useFrame` must never write the same transform.
- All camera moves interruptible by a new selection or `Esc`.
- Limited user orbit in unfolded state (bounded azimuth ±25°, polar ±15°, zoom bounds); no free-fly.
- Idle motion: as in Phase 7, slightly richer (packet flow continuous while a project is unfolded).
- `prefers-reduced-motion`: no camera flights (cut with a short opacity crossfade), packets rendered as static dotted paths, no idle drift, no post-processing animation.

#### 7b.6 CMS data contract: `scene_config`

Add a nullable `scene_config jsonb` column to `projects` (new migration). Validate with a Zod schema on write; reject invalid configs in the admin editor.

```ts
type SceneConfig = {
  version: 1;
  metaphor: "acoustic-rings" | "braided-ribbons" | "document-stack" | "tool-hub" | "generic";
  accent?: "teal" | "periwinkle";
  stages: Array<{
    id: string; // stable, URL-safe
    label: string; // shown in HTML overlay and side panel
    description: string; // plain text / sanitized markdown
    kind: "input" | "process" | "model" | "store" | "gate" | "output" | "tool";
    metric?: { label: string; value: string; claimId: string }; // must reference a publishable claims-ledger entry
  }>;
  edges: Array<{
    from: string;
    to: string;
    variant?: "primary" | "branch" | "alert";
  }>;
  layout?: "linear" | "radial" | "fan-out" | "converge";
};
```

- Layout is computed procedurally from `stages`/`edges` and `layout`; admins do not hand-place coordinates.
- Projects with `scene_config = null` appear in the overview as a generic node and link straight to their case study (no unfold).
- Admin editor: JSON editor with schema validation and a live preview of the pipeline in a protected preview route.
- Public reads of `scene_config` are covered by existing published-only RLS policies.

#### 7b.7 Accessibility

- The HTML side panel is the primary accessible interface: a list of projects, and within an unfolded project, an ordered list of stages as buttons. Canvas is `aria-hidden`.
- Keyboard: Tab through projects/stages; Enter/Space select; Esc collapse/exit; focus is never lost during camera transitions.
- Screen-reader announcements (polite live region) on project unfold and stage focus.
- Non-colour state: selected/alert states also use shape, outline, and text label.
- No flashing above 3 flashes/second; no strobing packet effects.
- All content shown in the scene (stage names, descriptions, metrics) exists in the HTML panel.

#### 7b.8 Performance and device tiers

| Tier        | Detection                                                        | Experience                                                                                                      |
| ----------- | ---------------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------- |
| **Full**    | Desktop-class GPU, WebGL2, adequate measured FPS                 | All shaders, selective bloom, DOF, full particle counts                                                         |
| **Reduced** | Tablets, integrated GPUs, or FPS drop during first seconds       | No post-processing, halved particles, simplified shaders, DPR capped at 1.5                                     |
| **Static**  | No WebGL, context loss, `saveData`, very low-end, or user choice | HTML baseline: project list, stage lists, and a static diagram image (or short muted looping video) per project |

- Use `drei` `PerformanceMonitor` / adaptive DPR to step down tiers at runtime; never step up mid-session in a way that causes jank.
- Instanced meshes for packets, dust, and tool satellites; shared geometries/materials across nodes.
- Render only the active project's unfolded geometry; dispose geometry/materials on collapse/unmount.
- `frameloop="demand"` when idle in overview (no flows running); `always` only while packet flows are visible. Pause when tab hidden.
- Handle `webglcontextlost` → switch to Static tier with a message; attempt restore on `webglcontextrestored`.
- Budgets (measured, not assumed):
  - `/universe` route JS (scene chunk) ≤ ~350 KB gzipped beyond the shared app bundle.
  - Interactive (HTML panel usable) ≤ 2.5 s on mid-range mobile on 4G throttling.
  - Sustained ≥ 50 FPS desktop (full tier), ≥ 30 FPS mid-range Android (reduced tier).
  - No increase to homepage or project-page bundle size.

#### 7b.9 Truthfulness rules specific to this phase

- A visible caption on unfolded views: "Illustrative visualization of the system's documented architecture — not live data."
- Stage lists must match the project's case study and repository; discrepancies block publishing.
- Every displayed metric references a `claimId` that is marked publishable in the claims ledger, with conditions shown on hover/focus.
- No "live" counters, uptime meters, user counts, or invented throughput figures.

#### 7b.10 Rollout order

1. Shared infrastructure: route, HTML baseline, scene shell, camera controller, device tiers, side panel, exit/deep links.
2. Upgraded core and overview with all four nodes (no unfold yet).
3. **EMMA** unfold (reference implementation of `scene_config`, gate/alert branch, metrics overlay).
4. Add `scene_config` column, Zod schema, and admin editor/preview.
5. KoyalAI, PDF RAG, Iris unfolds — one per release.
6. Optional audio.

### R — Review and acceptance

- `/universe` is reachable only through explicit links/URL; no other route redirects to it or loads its bundle.
- With WebGL disabled, JavaScript disabled, or `saveData` on, `/universe` presents all projects and stages as usable HTML with links to case studies.
- Every project and every pipeline stage can be selected by keyboard alone; focus remains visible and predictable throughout camera transitions.
- Exit is always visible; Esc and the browser Back button behave as specified.
- Reduced-motion mode shows no camera flights, no streaming particles, and no idle drift, while retaining full information.
- Each unfolded pipeline matches the project's case study and repository (reviewed against the evidence folder).
- Every on-scene metric traces to a publishable claims-ledger entry; the "illustrative visualization" caption is present.
- Device-tier stepping is verified on a desktop GPU, an integrated-GPU laptop, and a real mid-range Android device; budgets in 7b.8 are met or exceptions documented.
- WebGL context loss falls back gracefully without a broken page.
- No regressions: homepage and project-page bundle sizes and Lighthouse results are unchanged versus pre-7b baseline.
- Invalid `scene_config` cannot be saved from the admin; projects without a config degrade to a direct case-study link.
- No sound plays without an explicit user action.

**Deliverables:** `/universe` route, immersive scene with overview and unfold states, EMMA reference pipeline (others as they ship), `scene_config` migration + Zod schema + admin editor/preview, device-tier system, HTML accessible equivalent, performance report, truthfulness review sign-off.

---

## Phase 8 — GSAP Motion and Interaction Polish

### S — Scope

Apply motion to the public site and selected admin interactions without compromising usability, accessibility, or navigation speed.

### I — Implementation

1. Implement hero entrance animation with a clear reduced-motion branch.
2. Add section reveal transitions only where they reinforce reading order.
3. Add project-card hover/focus states and restrained transitions.
4. Add subtle scene/camera transitions synchronized with project selection if they do not delay route navigation.
5. Use ScrollTrigger only for specific sections; avoid global scroll hijacking.
6. Scope GSAP contexts and clean up timelines/triggers on component unmount.
7. Avoid animating layout-heavy properties where transforms/opacity suffice.
8. Respect `prefers-reduced-motion` across the entire application, including the 3D scene.
9. Verify focus remains predictable during animated navigation and dialogs.
10. Keep admin animations minimal; clarity and speed matter more than spectacle in the CMS.

### R — Review and acceptance

- Motion has a reduced-motion alternative.
- No section depends on animation to become visible.
- Scroll remains native and usable.
- No stale GSAP timelines or duplicate ScrollTriggers after navigation.
- Animation does not create layout shift or obscure interactive controls.

**Deliverables:** motion system, GSAP transitions, reduced-motion implementation, interaction polish.

---

## Phase 9 — Contact Workflow and Admin Inbox

### S — Scope

Deliver a working contact path for recruiters and collaborators with minimal collection of personal data and robust spam protection.

### I — Implementation

1. Form fields: name, email, reason, message. Reasons may include job opportunity, collaboration, freelance, research discussion, or other.
2. Validate on both client and server using Zod; server validation is authoritative.
3. Submit to a Next.js Route Handler over HTTPS.
4. Validate request origin, content type, payload size, and field lengths.
5. Add a honeypot field and rate limiting. Use a provider-backed challenge such as Turnstile only if configured and available without paid infrastructure; never claim anti-spam is complete merely because a honeypot exists.
6. Persist messages through a narrowly scoped server-side insert operation.
7. Store the minimum necessary data; do not collect phone numbers or attachments unless there is a specific need.
8. Add status values such as `unread`, `read`, and `archived`.
9. Build admin inbox views with search/filter by status, newest-first sorting, message detail, mark-read, archive, and restore.
10. Show clear success/failure feedback without exposing database internals.
11. Add a privacy page explaining collected fields, purpose, retention approach, and contact channel.
12. Start without external email notification dependencies. The admin inbox is the reliable first version. Optional email notifications can be evaluated later after provider/account constraints are confirmed.

### R — Review and acceptance

- Valid message is stored and visible to the admin.
- Invalid, oversized, malformed, or abusive requests are rejected.
- Anonymous visitors cannot read, list, update, or delete messages.
- Admin can mark read and archive/restore messages.
- Failure states are understandable and do not silently claim delivery.
- Privacy text matches actual implementation.

**Deliverables:** validated public contact form, server submission endpoint, message inbox, privacy page, abuse-control notes.

---

## Phase 10 — Content Migration, Media Production, and Publishing

### S — Scope

Populate the system with high-quality, evidence-backed content and visuals. This phase turns a working application into a credible portfolio.

### I — Implementation

1. Add the verified profile, education, social links, and current resume.
2. Write project case studies from the actual source repositories and evidence, not from technology lists alone.
3. For each project create:
   - One-sentence description.
   - Problem and target user.
   - Personal contribution.
   - Architecture diagram.
   - Workflow/sequence diagram where useful.
   - Implementation highlights.
   - Evaluation method and reproducible results.
   - Failure modes and limitations.
   - Next steps.
   - Repository/demo links.
4. Capture genuine application screenshots and short demo clips where practical.
5. Create consistent project cover images and responsive image variants.
6. Compress/rasterize large images appropriately; prefer modern formats where supported.
7. Add meaningful alt text and captions; decorative imagery should have empty alt text.
8. Verify that public links resolve and point to the intended repositories/demos.
9. Review every public metric against the claims ledger.
10. Add additional GitHub projects selectively. Repository quantity is not the goal; each added project must have enough substance to explain.
11. Keep unfinished or private projects as drafts.
12. Do not publish fabricated user counts, production uptime, customer adoption, benchmark wins, or employment history.

### R — Review and acceptance

- Every featured project has a complete case study and at least one meaningful visual artifact.
- Public claims are traceable to an evidence item or clearly qualified.
- Links and media are checked on desktop and mobile.
- Images are optimized and have correct alt text.
- No draft or private content is exposed publicly.

**Deliverables:** launch-ready portfolio content, media library, diagrams/screenshots, content QA report.

---

## Phase 11 — Quality Engineering, Security, Accessibility, SEO, and Performance

### S — Scope

Run systematic quality checks across the public site, admin portal, database policies, 3D experience, and contact workflow. This is a release gate, not cosmetic cleanup.

### I — Implementation

#### 11.1 Automated tests

- Unit tests for content formatting, slug validation, form schemas, permission helpers, and utility functions.
- Component tests for navigation, filters, forms, project cards, and admin controls.
- Integration tests for project CRUD, publish/unpublish, message insertion, and inbox state transitions.
- Playwright E2E tests for visitor and admin journeys.

#### 11.2 Critical E2E journeys

1. Visitor opens home and selects a project without using 3D.
2. Visitor filters projects and opens a matching case study.
3. Visitor downloads the resume.
4. Visitor submits a valid contact message.
5. Visitor cannot access `/admin`.
6. Admin signs in and creates a draft project.
7. Admin previews and publishes the project.
8. Public visitor can see the published project but cannot see a draft.
9. Admin edits content and the public page reflects it.
10. Admin reads and archives a contact message.
11. Invalid inputs and unauthorized mutations fail safely.
12. (If Phase 7b shipped) Visitor opens `/universe`, unfolds a project, steps through its stages by keyboard, follows the case-study link, and exits; the same journey succeeds with WebGL disabled via the HTML baseline.

#### 11.3 Security review

- Inspect RLS policies table by table.
- Test public, authenticated non-admin, and admin roles.
- Verify no service-role key appears in client bundles, browser network payloads, source maps, or logs.
- Check server route authorization and validation.
- Add rate limiting/abuse controls to contact submission.
- Validate uploads by MIME/type/size and safe object path.
- Check for XSS in Markdown/rich content and sanitize any permitted HTML.
- Avoid rendering untrusted HTML from admin-editable fields.
- Verify secure cookies/session handling and sign-out behavior.
- Check dependency vulnerabilities and remove unused packages.
- Add security headers and a restrictive Content Security Policy where compatible with Three.js and required assets.

#### 11.4 Accessibility

- Semantic headings and landmarks.
- Keyboard navigation through all public and admin controls.
- Visible focus rings.
- Form labels, instructions, and accessible errors.
- Sufficient contrast.
- Screen-reader equivalent for the 3D scene.
- Reduced-motion support.
- No color-only meaning or hover-only information.

#### 11.5 Performance

- Lighthouse/PageSpeed checks on home, project directory, and case study.
- Dynamically load the 3D scene.
- Compress textures and images; use responsive image sizing.
- Avoid unnecessarily large 3D models and high polygon counts.
- Use shared geometries/materials and instancing where useful.
- Avoid expensive React re-renders in frame loops.
- Minimize client JavaScript on content pages.
- Check font loading, layout shift, and image dimensions.
- Cache public content appropriately and revalidate after admin changes.
- Test with throttled mobile CPU/network and on a real Android device.

#### 11.6 SEO and shareability

- Unique title and description per route.
- Canonical URL and Open Graph metadata.
- Sitemap and robots rules.
- Structured metadata where appropriate, without inventing organization/employment claims.
- Human-readable URLs and server-rendered project content.
- Preview social cards for the home page and featured projects.

### R — Review and acceptance

- Critical E2E journeys pass.
- No unresolved critical/high security findings.
- RLS access tests pass for all roles.
- Essential content remains available with WebGL disabled and reduced motion enabled.
- Keyboard-only navigation can complete core visitor/admin tasks.
- Performance budgets are met or documented exceptions are approved.
- SEO metadata and route indexing behavior are verified.

**Deliverables:** automated test suite, security review, accessibility report, performance report, SEO checklist, release candidate.

---

## Phase 12 — Deployment, Domain, and Launch

### S — Scope

Deploy the site, configure production environment variables, validate the live application, and publish a release. Use free tiers only within their current terms and limits.

### I — Implementation

1. Create the production Supabase project and apply reviewed migrations.
2. Configure Auth redirect URLs and production site URL.
3. Configure storage bucket policies and upload production assets.
4. Add Vercel project from the Git repository.
5. Set environment variables in Vercel by environment (development/preview/production).
6. Configure domain if available; HTTPS is required for production contact/auth flows.
7. Deploy preview builds for pull requests and production builds from the protected main branch.
8. Verify production build and runtime logs.
9. Test login, session refresh, sign-out, project publishing, media access, contact submission, and inbox behavior on the live domain.
10. Check 404, metadata, social preview, sitemap, robots rules, and canonical URLs.
11. Run a final mobile and desktop smoke test.
12. Export database schema/content and document recovery steps before announcing the site.
13. Publish a release tag and short release note.

### R — Review and acceptance

- Production site is reachable over HTTPS.
- Public pages, admin login, content editing, and contact inbox work on the deployed environment.
- No secret is embedded in public JavaScript.
- Preview environment does not use production contact data unintentionally.
- Database and media backup/export procedure is documented.
- Free-tier limits and inactivity-pause behavior are understood.
- A final production smoke-test checklist is signed off.

**Deliverables:** production deployment, environment configuration, domain, release tag, deployment runbook, recovery notes.

---

## Phase 13 — Operations, Iteration, and Future Content Expansion

### S — Scope

Maintain portfolio quality and evolve content without unnecessary infrastructure expansion. This phase does not introduce an AI assistant.

### I — Implementation

1. Use the CMS for regular content updates.
2. Add a project only when there is enough verified material for a complete case study.
3. Add experience entries when actual employment, internship, contract, or other relevant work begins; do not backdate or relabel projects as employment.
4. Add research/project/publication modules only when real work is ready to be published.
5. Review contact messages regularly and delete data according to the privacy/retention policy.
6. Monitor Supabase usage, storage, database size, and project-pausing notifications.
7. Keep local exports of content and media metadata.
8. Review dependency updates and security advisories periodically.
9. Re-test the site after major browser/framework/Three.js upgrades.
10. Review recruiter journeys with a small set of test users and observe whether they can locate project evidence, resume, and contact details quickly.
11. Use collected feedback to improve content hierarchy before adding more visual effects.
12. Consider a custom domain, email notifications, or a paid tier only when there is a clear need and budget.

### R — Review and acceptance

- New project and experience content can be published without a code deployment, except when the page model itself changes.
- Site content can be exported and restored.
- Public project claims remain accurate.
- The site remains usable without 3D and under reduced motion.
- Operational cost remains within the defined budget.

**Deliverables:** maintenance checklist, update cadence, content backlog, backup/export record, post-launch improvement log.

---

# 6. CMS Content Contracts

## 6.1 Project publishing contract

A project may be published only if the following are present:

- Title and unique slug.
- Concise summary and problem statement.
- Personal contribution/ownership statement.
- Main technical approach and architecture description.
- Tech stack and meaningful tags.
- At least one visual asset or a deliberate reason why none is needed.
- Evaluation method or an explicit statement that formal evaluation is not yet available.
- Limitations/known gaps.
- Working repository/demo links where those are public.
- Alt text for non-decorative images.

A publish checklist should warn if evidence is missing. It must not invent or auto-generate unsupported values.

## 6.2 Project status lifecycle

```mermaid
stateDiagram-v2
    [*] --> Draft
    Draft --> Published: Admin publishes
    Published --> Draft: Admin unpublishes
    Published --> Archived: Admin archives
    Draft --> Archived: Admin archives
    Archived --> Draft: Admin restores
    Archived --> [*]: Admin deletes permanently
```

Public queries return only `Published` content. Draft previews require authenticated admin authorization. Archived content is never discoverable through public routes.

## 6.3 Experience and education contract

Experience records should capture actual organization, role, type, dates, responsibilities, achievements, and technologies. Projects remain in the Projects module. Education is maintained separately. The UI must support an empty state and must not create placeholder employment records.

## 6.4 Contact message lifecycle

```mermaid
stateDiagram-v2
    [*] --> Unread: New valid submission
    Unread --> Read: Admin opens/marks read
    Read --> Unread: Admin marks unread
    Unread --> Archived: Admin archives
    Read --> Archived: Admin archives
    Archived --> Read: Admin restores
```

Messages are private admin data. Public users can submit but cannot enumerate or retrieve messages.

---

# 7. Security and Privacy Baseline

1. No public admin registration.
2. Admin account is allowlisted by user ID/role.
3. Every admin route and mutation performs server-side authorization.
4. All relevant tables have RLS enabled and tested.
5. Public select policies reveal only published/visible records.
6. No service-role key, database password, or privileged secret reaches browser code.
7. Contact submissions are server-validated, size-limited, origin-checked, and protected against basic automation abuse.
8. Uploads have content-type and size constraints; paths are generated safely.
9. User-controlled text is rendered as text or sanitized Markdown; never blindly render raw HTML.
10. Do not collect more personal information than necessary.
11. Publish a privacy notice describing the contact form and message retention.
12. Keep dependency and environment updates documented.
13. Prepare a simple incident procedure: disable contact endpoint, rotate exposed credentials, review logs, and restore clean database state if necessary.

---

# 8. Performance and Accessibility Budgets

These are initial project targets, to be checked on deployed pages rather than assumed.

| Area                    | Initial target                                                                         |
| ----------------------- | -------------------------------------------------------------------------------------- |
| Content availability    | Hero text, navigation, and primary links render without waiting for 3D                 |
| Responsive support      | 360px mobile width through large desktop                                               |
| Layout stability        | Avoid visible shifts from unloaded images/fonts/scene                                  |
| Reduced motion          | No essential functionality depends on animation                                        |
| Keyboard                | Complete all public navigation and admin CRUD actions without a mouse                  |
| 3D fallback             | Static or simplified visual when WebGL is unsupported/unavailable                      |
| Images                  | Responsive sizes, compressed formats, explicit dimensions, meaningful alt text         |
| Client JS               | Keep non-interactive content pages primarily server-rendered                           |
| Performance measurement | Test home, project listing, and at least one detailed case study on desktop and mobile |
| Accessibility           | Aim for WCAG 2.2 AA practices and resolve critical accessibility defects before launch |

Do not optimize only for a Lighthouse score. Measure actual content usefulness, mobile experience, and whether a recruiter can complete the intended journey.

---

# 9. Milestone Gates

| Milestone                                               | Phase gate | Exit condition                                                                                                                                            |
| ------------------------------------------------------- | ---------- | --------------------------------------------------------------------------------------------------------------------------------------------------------- |
| M0 — Definition complete                                | 0          | Product brief, content inventory, evidence/claims ledger approved                                                                                         |
| M1 — UX/design complete                                 | 1–2        | Sitemap, wireframes, visual system, 3D/motion spec approved                                                                                               |
| M2 — Engineering foundation complete                    | 3–4        | App builds; database/auth/RLS/storage verified                                                                                                            |
| M3 — Content platform complete                          | 5–6        | Public pages work; admin can manage and publish all required content                                                                                      |
| M4 — Visual experience complete                         | 7–8        | 3D experience and motion work with accessibility fallbacks                                                                                                |
| M4b — Immersive universe (post-core, may follow launch) | 7b         | `/universe` ships with the EMMA reference pipeline, device tiers, HTML equivalent, and no regressions to core routes; further projects ship incrementally |
| M5 — Contact workflow complete                          | 9          | Contact submissions and admin inbox function securely                                                                                                     |
| M6 — Content ready                                      | 10         | Featured projects have evidence-backed case studies and polished media                                                                                    |
| M7 — Release candidate                                  | 11         | Tests, security, accessibility, SEO, and performance gates pass                                                                                           |
| M8 — Public launch                                      | 12         | Live site verified and recovery/deployment docs complete                                                                                                  |
| M9 — Ongoing operation                                  | 13         | Repeatable content and maintenance workflow established                                                                                                   |

---

# 10. Recommended Build Order and Priority

Use three implementation tracks, but keep their dependencies intact.

### Track A — Core product (must ship)

1. Product/content audit.
2. UX and page structure.
3. Next.js foundation.
4. Supabase schema, Auth, RLS, storage.
5. Public pages and project case studies.
6. Admin content management.
7. Contact form and inbox.
8. Testing, security, deployment.

### Track B — Signature experience (ship after core works)

1. Visual system.
2. Three.js hero.
3. Project node interactions.
4. GSAP motion.
5. Mobile/static fallbacks and performance polish.
6. Immersive `/universe` mode (Phase 7b): shared infrastructure → overview → EMMA unfold → `scene_config` CMS support → remaining projects, one per release. May ship after public launch.

### Track C — Content quality (ongoing, but required before launch)

1. Evidence audit.
2. Case-study writing.
3. Architecture diagrams and screenshots.
4. Resume and profile content.
5. Content review and launch QA.

**Priority rule:** do not delay a working, credible portfolio because the 3D scene is not finished. The core HTML portfolio and CMS should become usable first; the immersive scene is an enhancement layered on top.

---

# 11. Risk Register

| Risk                                               | Impact                                                            | Mitigation                                                                                                                        |
| -------------------------------------------------- | ----------------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------- |
| 3D becomes the entire product                      | Recruiters cannot quickly find evidence; mobile usability suffers | Keep project cards and navigation in semantic HTML; build content-first                                                           |
| Unsupported project metrics                        | Credibility damage during interviews                              | Claims ledger; publish methodology and sample size or qualify/remove the metric                                                   |
| CMS security is weak                               | Drafts/messages exposed or content modified                       | RLS, server-side authz, role tests, secret management, security review                                                            |
| Scope grows into a general CMS                     | Delivery slows and maintenance burden rises                       | Build only portfolio-specific fields and workflows                                                                                |
| Free service pauses                                | Contact/content availability interrupted                          | Understand free-tier limits, maintain exports, monitor activity and notices                                                       |
| Media makes site slow                              | Poor mobile experience                                            | Optimize image sizes, lazy-load, compress 3D assets, test real devices                                                            |
| Empty sections damage credibility                  | Site appears unfinished                                           | Hide optional modules until they contain meaningful content                                                                       |
| Contact spam                                       | Inbox becomes unusable                                            | Server validation, payload limits, honeypot/rate limiting, optional challenge integration                                         |
| Admin updates require code edits                   | CMS loses its value                                               | Make routine content and media editable; document any structural-only code changes                                                |
| Animation causes accessibility issues              | Users cannot navigate/read comfortably                            | Reduced-motion mode, keyboard support, no scroll hijack, static fallback                                                          |
| Immersive mode drifts into sci-fi cliché           | Site looks like a template; undermines credibility                | "Sci-fi in craft, not clichés" rule; every element maps to a real component; design review against the exclusion list in Phase 7b |
| Immersive mode delays launch or bloats core routes | Core portfolio ships late or slower                               | Phase 7b is post-core and opt-in; separate route bundle; bundle-size regression check on homepage/project pages                   |
| Visualized pipelines misrepresent projects         | Interview credibility damage                                      | Stage lists reviewed against repos; metrics tied to claims-ledger IDs; "illustrative visualization" caption                       |

---

# 12. Definition of Done — Whole Project

The portfolio is ready for launch only when all of the following are true:

- The public identity and role positioning are clear and truthful.
- A visitor can discover the initial flagship projects without interacting with the 3D scene.
- Each featured project has a substantive, readable case study with accurate claims.
- The resume is downloadable and current.
- The admin portal can create, edit, preview, publish, unpublish, archive, and reorder projects.
- The admin portal can update profile, experience, education, skills, social links, media, and site settings.
- Contact messages are validated, stored, private, and manageable by the admin.
- RLS and authorization tests demonstrate that anonymous users cannot read private content or mutate public portfolio records.
- No privileged secret is exposed to browser code.
- The site works on mobile, keyboard, reduced motion, and without WebGL.
- Essential SEO metadata and social previews are configured.
- Automated tests pass and the production deployment has been smoke-tested.
- Database/content export and recovery steps are documented.
- No AI assistant, chatbot, RAG service, embedding pipeline, or model inference component is present in the released product.
- If `/universe` (Phase 7b) is shipped: it is opt-in, has a complete HTML equivalent, meets its device-tier budgets, and does not affect core-route bundles. Its absence does not block launch.

---

# 13. Immediate First Sprint

Do not start by building the 3D scene. Start with a sprint that reduces uncertainty and produces a working skeleton.

### Sprint tasks

1. Create the repository and Next.js TypeScript application.
2. Add Tailwind, shadcn/ui, linting, formatting, and strict TypeScript.
3. Create `/docs/product-brief.md`, `/docs/content-inventory.md`, and `/docs/claims-ledger.md`.
4. Inventory the four flagship repositories and gather verified screenshots/diagrams/results.
5. Implement public route skeletons and the global design tokens.
6. Create the Supabase project and write the first migration for `admin_users`, `profile`, and `projects`.
7. Add authentication and test the admin/public access boundary before adding more tables.
8. Build one complete project page from verified content to prove the case-study template.

### Sprint exit criteria

- The application runs locally and builds in CI.
- At least one complete project case study renders from structured data.
- A non-admin cannot access the admin area or private content.
- A design and data model have been tested against real project material, not placeholder lorem ipsum.

---

## Final Architectural Decision

Build this as a **content-first portfolio platform with a 3D presentation layer**, not as a 3D demo with a portfolio attached. Next.js owns the public and admin application; Supabase owns persistent content, authentication, and media; R3F and GSAP provide the visual signature. All essential content and workflows remain available through conventional web interfaces.

This gives the project a credible initial launch path, a manageable zero-budget operating model, and a clean route for future additions such as research pages and publications—without introducing an AI assistant or AI backend.
