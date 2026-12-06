# Taufeeq Ahmad — Portfolio

A content-first AI-engineering portfolio with a 3D "Systems Universe" presentation layer.
Planning documents live in [`docs/`](docs/) — start with the [master implementation plan](docs/master-implementation-plan.md).

## Stack

Next.js 16 (App Router, Cache Components) · React 19 · TypeScript (strict) · Tailwind CSS 4 ·
React Three Fiber + Drei · GSAP · Supabase (Postgres, Auth, Storage — from Phase 4) · Zod ·
Vitest + Testing Library · Playwright · Vercel.

> **Next.js 16 notes for contributors:** Middleware is now `proxy.ts`; error boundaries receive
> `retry` (not `reset`); `cacheComponents` is on, so runtime data in dynamic routes needs
> `generateStaticParams` or a `<Suspense>` boundary. Bundled docs: `node_modules/next/dist/docs/`.

## Local setup

Requirements: Node 24+, pnpm 11+.

```bash
pnpm install
cp .env.example .env.local   # fill values as phases require them
pnpm dev                     # http://localhost:3000
```

## Scripts

| Script                         | Purpose                                                         |
| ------------------------------ | --------------------------------------------------------------- |
| `pnpm dev`                     | Development server                                              |
| `pnpm build` / `pnpm start`    | Production build / serve                                        |
| `pnpm typecheck`               | Generate route types, then `tsc --noEmit`                       |
| `pnpm lint`                    | ESLint (Next core-web-vitals + TypeScript)                      |
| `pnpm format` / `format:check` | Prettier (with Tailwind class sorting)                          |
| `pnpm test`                    | Vitest unit/integration tests                                   |
| `pnpm test:e2e`                | Playwright (first run: `pnpm exec playwright install chromium`) |
| `pnpm check`                   | Everything CI runs                                              |

## Environment variables

See [`.env.example`](.env.example). Only `NEXT_PUBLIC_*` values may reach the browser. The Supabase
service-role key is server-only and must never be imported into client components.

## Structure

```text
app/(public)/      public routes (home, projects, about, contact, privacy, résumé)
app/admin/         protected CMS (Phase 6)
components/        layout, projects, forms, admin, three (3D), ui
lib/               site config, content access, supabase, validation, utils
supabase/          migrations and policies (Phase 4)
tests/             unit, integration, e2e
docs/              plan, design spec, decisions, claims ledger, content inventory
```

## Content rules

Every public claim must trace to the claims ledger (an internal evidence audit kept outside the public repo). No performance
or quality metrics are published without a committed, reproducible evaluation (decision D9).

## Deployment

Vercel (Hobby) + Supabase (Free). Runbook arrives in Phase 12.
