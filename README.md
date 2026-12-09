# Taufeeq Ahmad — Portfolio

A content-first AI-engineering portfolio with a 3D "Systems Universe" presentation layer.
Planning documents live in [`docs/`](docs/) — start with the [master implementation plan](docs/master-implementation-plan.md).

## Stack

Next.js 16 (App Router, Cache Components) · React 19 · TypeScript (strict) · Tailwind CSS 4 ·
React Three Fiber + postprocessing · GSAP · Supabase (Postgres, Auth, Storage) · Zod ·
Vitest + Testing Library · Playwright · Vercel.

> **Next.js 16 notes for contributors:** Middleware is now `proxy.ts`; error boundaries receive
> `retry` (not `reset`); `cacheComponents` is on, so runtime data in dynamic routes needs
> `generateStaticParams` or a `<Suspense>` boundary. Bundled docs: `node_modules/next/dist/docs/`.

## Local setup

Requirements: Node 24+, pnpm 11+, Docker, and the [Supabase CLI](https://supabase.com/docs/guides/local-development/cli/getting-started) 2.x (CI pins 2.115.0).

```bash
pnpm install
cp .env.example .env.local   # fill in the values (see the comments in the file)
pnpm db:start                # local Supabase: applies migrations and the seed
pnpm dev:local               # http://localhost:3000, against the local stack
```

`pnpm dev:local` points the dev server at the local stack for that run only; `.env.local` is left
alone. The local seed publishes the five case studies, so this is the way to review content. Next.js
runs one dev server per checkout, so stop `pnpm dev` first.
`pnpm dev` uses whatever `.env.local` names, normally the hosted project.

**Signing in to `/admin`** uses the accounts of whichever project the dev server points at: your
hosted account works under `pnpm dev`, not under `pnpm dev:local`. For local sign-in, create a local
account once with `pnpm admin:password <email> --local`, then run `pnpm admin:grant <email> --local`.
If you forget the hosted password, `pnpm admin:password <email>` sets a new one (no email needed).

**Two-step sign-in** is your choice, in Admin → Settings: turned on, every sign-in asks for a
6-digit code from an authenticator app (1Password, Google Authenticator, Microsoft Authenticator…)
after the password, and the database refuses admin rights to a password-only session. Turning it on
shows a QR code; turning it off asks for a current code. Local and hosted are separate accounts, so
each has its own setting. If you lose the app, `pnpm admin:reset-2fa <email>` (add `--local` for the
local stack) removes it, which turns two-step sign-in off until you turn it on again.

## Managing content

Everything public is edited at `/admin`; no code changes or redeploys:

| Section      | What it edits                                                                                                                     |
| ------------ | --------------------------------------------------------------------------------------------------------------------------------- |
| Projects     | Case studies: draft, private preview, publish checklist, publish/unpublish, archive, delete, order, 3D architecture               |
| Profile      | Name, headline, bio, contact email, interests, photo, résumé PDF                                                                  |
| Experience   | Roles (draft/published/archived). The page appears once switched on in Settings and a role is live                                |
| Education    | Qualifications, shown on About and the résumé                                                                                     |
| Skills       | Focus groups and their tools; link tools to case studies in each project's editor                                                 |
| Social links | Footer, Contact and résumé links                                                                                                  |
| Media        | Every uploaded file and where it's used; unused files can be deleted                                                              |
| Settings     | Homepage introduction, the Experience page and Systems Universe switches, search description, Contact page text, two-step sign-in |
| Messages     | The contact form's inbox: read, search, mark unread, archive, restore, delete, reply by email                                     |

Saving refreshes the affected public pages straight away (cache tags). Images and the résumé upload
directly to Supabase Storage; a file a page still uses can't be deleted.

**Starter content.** `supabase/seed.sql` holds the drafted case studies, their pipelines, next steps
and links. It only fills empty fields, or corrects a value it seeded earlier while that value is
still unchanged, and never changes a project's status. That makes it safe to apply to the hosted
project with `pnpm db:seed` (`--dry-run` first): text edited in the admin stays as it is. Don't rely on
`pnpm db:push --include-seed` for this: the Supabase CLI runs a seed file only the first time, and
after that only records the new file's hash.

**Media library.** Screenshots that belong to the portfolio itself live in `content/media`, listed in
`content/media/manifest.mts` with their alt text, caption and source. Every image must be genuine
and traceable. `pnpm media:sync` uploads new ones; media added in the admin are separate and never
touched.

## Scripts

| Script                         | Purpose                                                                                                                                                             |
| ------------------------------ | ------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `pnpm dev`                     | Development server                                                                                                                                                  |
| `pnpm dev:local`               | Development server against the local Supabase stack (`pnpm db:start` first)                                                                                         |
| `pnpm build` / `pnpm start`    | Production build / serve                                                                                                                                            |
| `pnpm typecheck`               | Generate route types, then `tsc --noEmit`                                                                                                                           |
| `pnpm lint`                    | ESLint (Next core-web-vitals + TypeScript)                                                                                                                          |
| `pnpm format` / `format:check` | Prettier (with Tailwind class sorting)                                                                                                                              |
| `pnpm test`                    | Vitest unit and component tests                                                                                                                                     |
| `pnpm test:e2e`                | Playwright (first run: `pnpm exec playwright install chromium`)                                                                                                     |
| `pnpm check`                   | Typecheck, lint, unit tests and build                                                                                                                               |
| `pnpm verify`                  | Everything, in order: the checks above, local database tests, browser tests, build, the build scan, then the hosted-project probe. Needs Docker. Run before pushing |
| `pnpm db:start` / `db:stop`    | Start or stop the local Supabase stack                                                                                                                              |
| `pnpm db:reset`                | Rebuild the local database from migrations and the seed                                                                                                             |
| `pnpm db:test`                 | pgTAP tests: RLS, content rules, storage (local stack)                                                                                                              |
| `pnpm db:lint`                 | Schema linter for `public` and `private`                                                                                                                            |
| `pnpm db:types`                | Regenerate `lib/supabase/database.types.ts` from the local schema                                                                                                   |
| `pnpm db:push`                 | Apply pending migrations to the hosted project (`--dry-run` first)                                                                                                  |
| `pnpm db:seed`                 | Apply `supabase/seed.sql` to the hosted project in one transaction (`--dry-run` first shows what it would fill in and rolls back)                                   |
| `pnpm db:dump`                 | Back up the hosted database and every uploaded file to `backups/` (gitignored)                                                                                      |
| `pnpm admin:grant`             | List, grant or revoke admin access (`--local` for the local stack)                                                                                                  |
| `pnpm admin:password`          | Set a new password at a hidden prompt and sign out every session (`--local` also creates the account if it's missing)                                               |
| `pnpm admin:reset-2fa`         | Remove an account's authenticator and sign out every session, after a lost phone (`--local` for the local stack)                                                    |
| `pnpm check:hosted`            | Probe the hosted project with the publishable key only                                                                                                              |
| `pnpm check:bundle`            | After `pnpm build`: search every file the site serves for secrets and source maps                                                                                   |
| `pnpm check:live`              | Check a deployed address from outside: HTTPS, headers, metadata, sitemap, the contact route's refusals, no secret in public JavaScript (`--preview` for a preview)  |
| `pnpm check:links`             | Check every project's outbound links (drafts too) and gallery images: repositories public and yours, LinkedIn posts by your profile (`--local` for the local stack) |
| `pnpm media:sync`              | Upload the media library in `content/media` to the project galleries; skips what is already there (`--dry-run` first, `--local` for the local stack)                |

**End-to-end tests** build the app on port 3100. They need the local stack: the build runs against
it, and global setup adds throwaway accounts (an admin per admin spec, each with its own
authenticator, and a non-admin) and a draft project. Content the CMS tests create is named "E2E …"
and removed again, and the Experience and Systems Universe switches are put back as they were. Without the stack, every test
that needs it is skipped. This overwrites `.next`, so run `pnpm build` again before `pnpm start`.

## The 3D hero

The home page's "Systems Constellation" is a progressive enhancement. Every visitor first gets a
static SVG version with plain HTML links; after the page is idle, devices with hardware WebGL and
enough room load the React Three Fiber scene, which fades in over it. Phones of 380 px or less,
Save-Data, low-memory devices and software renderers keep the static version, and so do the
end-to-end tests unless a test asks for the scene. How it loads, its tiers, its rendering budget and
its tests are in [the hero scene notes](docs/hero-scene.md).

## Motion

The hero assembles in a short CSS intro, sections below it fade up as they're reached (GSAP
ScrollTrigger, loaded when the page is idle), and cards answer hover and keyboard focus alike.
None of it is needed to see anything: the content is in the HTML, nothing moves with reduced
motion, and the site works the same without JavaScript. What moves, the rules, and how it cleans
up across navigations are in [the motion notes](docs/motion.md).

## The contact form

`/contact` has a short form (name, email, an optional reason, the message) beside the direct links.
It posts to `/api/contact`, which checks the origin, format, size, a hidden spam-trap field and every
field, then stores the message through one database function that only the server's secret key can
call. That function also applies the rate limits: 3 messages an hour and 5 a day per sender, with a
site-wide ceiling. "Message sent" appears only once a message is stored; anything else keeps the text
and says what went wrong. It also works without JavaScript. Messages arrive in Admin → Messages and
are deleted automatically after 12 months. Without `SUPABASE_SECRET_KEY` the form stays hidden. The
request path, the abuse controls and their limits, and setup are in the
[contact form notes](docs/contact-form.md).

## The Systems Universe

`/universe` is an opt-in, full-screen view: the systems as a constellation, each one unfolding into
its documented pipeline, with a side panel that lists every system and stage. The panel and static
diagrams are the complete experience without JavaScript or WebGL, and deep links like
`/universe?project=emma&stage=rerank` render on the server. Capable devices add a 3D scene in one
of two tiers, which steps down on slow hardware and falls back to the diagrams if the graphics fail.
A project's pipeline is edited as JSON in its editor's "3D architecture" section, checked as you
type, and previewed privately at `/admin/projects/<id>/universe`. The links to it (hero, footer,
case studies) appear once "Link to the Systems Universe" is on in Settings; until then the page
works for anyone with the URL but isn't indexed. Details, budgets and every pipeline's
stage-by-stage sources are in [the universe notes](docs/universe.md).

## Content and builds

Public pages read Supabase through cached server functions in `lib/content/queries.ts`
(`"use cache"`, a one-hour lifetime, a cache tag per content type) and are prerendered at build
time. So:

- `pnpm build` needs the project in `.env.local` to be reachable and fully migrated. After adding a
  migration, apply it with `pnpm db:push` before building against the hosted project.
- Only published projects are public. With none published, the home page and the work directory
  show empty states, and the build prerenders a placeholder case-study route that answers 404.
- An unknown or draft case-study URL gets a real 404 from `proxy.ts` before anything renders. If
  that check can't reach the database it lets the request through, and the page's own `notFound()`
  still answers 404.

## Environment variables

See [`.env.example`](.env.example). Only `NEXT_PUBLIC_*` values may reach the browser. The Supabase
secret key and the database URL are server-only. The secret key switches the contact form on, so set
it on Vercel as well, for Production only ([which variable goes where](docs/deployment.md#3-vercel-project-once)). Where each secret lives and who may use it is in the
[security model](docs/security-model.md).

## Quality checks

What is tested, and what the last review found:

| Report                                        | Covers                                                                             |
| --------------------------------------------- | ---------------------------------------------------------------------------------- |
| [Testing](docs/testing.md)                    | The four levels of tests, the twelve critical journeys, and what no test covers    |
| [Security review](docs/security-review.md)    | Findings, accepted risks, and the evidence for each check                          |
| [Accessibility report](docs/accessibility.md) | WCAG 2.2 AA: automated rules, keyboard journeys, defects fixed, checks still to do |
| [Performance report](docs/performance.md)     | Budgets held by tests, Lighthouse results, and what still needs a real device      |
| [SEO checklist](docs/seo.md)                  | Titles, canonical addresses, social cards, sitemap, robots and structured data     |

Every response carries a Content Security Policy and the usual hardening headers
([security model §6](docs/security-model.md#6-authentication-and-the-admin-area)). Each browser
test fails if the browser reports a policy refusal, so a change that loads or contacts something
new shows up there first.

## Structure

```text
app/(public)/      public routes (home, work, case studies, about, experience, résumé, contact, privacy)
app/(immersive)/   the full-screen Systems Universe (/universe)
app/admin/         sign-in, the two-step code prompt, and the CMS under (portal)/
components/        layout, home, projects, content, ui, admin, universe, three (shared 3D helpers)
lib/               site config, content (queries, mappers, slug gate), admin (validation, uploads, inbox), contact (form schema, route checks), universe (pipeline schema, layout, tiers), security (response headers), seo, supabase, utils
supabase/          config, migrations (schema, RLS, storage), seed, pgTAP tests
content/media/     the media library: screenshots with their alt text, captions and sources
scripts/           database and admin scripts (run with Node's built-in TypeScript support)
tests/             unit (with component tests), e2e
docs/              plan, design spec, information architecture, security model and review, deployment runbook, recovery notes, release notes, testing, accessibility, performance and SEO reports, hero scene, universe, motion and contact form notes
```

## Content rules

Every public claim must trace to the claims ledger (an internal evidence audit kept outside the public repo). No performance
or quality metrics are published without a committed, reproducible evaluation (decision D9).
Screenshots must be genuine and record where they came from, and a case study's next steps follow
from its stated limitations: they are plans, not claims.

## Deployment

Vercel (Hobby) serves the app and one Supabase (Free) project holds the content. Pushes to `main`
go to production; other branches get preview deployments that search engines are told to skip and
that never accept contact messages.

- [Deployment runbook](docs/deployment.md): first-time setup on Vercel, Supabase and GitHub,
  environment variables per environment, the domain, releasing and rolling back, the production
  smoke test, and the free-tier limits.
- [Recovery notes](docs/recovery.md): what `pnpm db:dump` saves, and what to do when a deployment,
  the database, a key or the laptop is lost.
- [Release notes](docs/releases/).
