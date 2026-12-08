# Testing

**Status:** Current · **Applies to:** the whole repository
**Run everything:** `pnpm verify` (needs Docker for the local Supabase stack)

The site is checked at four levels. Each level tests what the one below it can't see.

| Level      | Tool                             | Where                      | Run with            | Size                       |
| ---------- | -------------------------------- | -------------------------- | ------------------- | -------------------------- |
| Unit       | Vitest                           | `tests/unit/`              | `pnpm test`         | 218 tests in 18 files      |
| Component  | Vitest, Testing Library, jsdom   | `tests/unit/*.test.tsx`    | `pnpm test`         | part of the unit suite     |
| Database   | pgTAP, on the local stack        | `supabase/tests/database/` | `pnpm db:test`      | 172 checks in 8 files      |
| Browser    | Playwright, Chromium, real build | `tests/e2e/`               | `pnpm test:e2e`     | 291 tests in 14 files      |
| Hosted     | A script with the public key     | `scripts/check-hosted.mts` | `pnpm check:hosted` | 16 checks, read-only       |
| Build scan | A script over the build output   | `scripts/check-bundle.mts` | `pnpm check:bundle` | every file the site serves |
| Live site  | A script against a deployed URL  | `scripts/check-live.mts`   | `pnpm check:live`   | about 45 checks, read-only |

CI runs the first four on every push ([`.github/workflows/ci.yml`](../.github/workflows/ci.yml)),
and `pnpm audit` for known vulnerabilities in dependencies. The hosted probe and the build scan
against real keys are run by hand, because CI holds no secrets. The live-site check runs against
the deployed address after each release and once a day
([`live-check.yml`](../.github/workflows/live-check.yml)), together with the hosted probe, which
needs only public values. What it covers, and the checks that still need a person, are in the
[deployment runbook](deployment.md#8-production-smoke-test).

## What each level covers

**Unit.** Pure logic: content formatting and prose rendering, slug rules and the slug gate, the
directory's search, filter and sort, form schemas (contact, every admin form), the publish
checklist, upload rules, the media library, the 3D architecture schema, motion timings, SEO metadata and JSON-LD,
password hashing and TOTP for the scripts, and the security helpers (headers, the build scanner).
`security.test.ts` also reads the source: every Server Action must reach `requireAdmin()`, the
secret key may be read in one server-only file, and raw HTML may be rendered in one component.
`seed-claims.test.ts` holds the seeded case studies to the content rules.

**Component.** The interactive parts on their own (`components.test.tsx`, `figure.test.tsx`):
the navigation's current-page marking, the mobile menu's focus handling, project cards, the work
directory's search, filters, sort and empty state, the contact form's errors and its
"sent only when stored" rule, the admin form's field errors and focus, and the confirm dialog.

**Database.** Row-level security for anonymous visitors, a signed-in non-admin and the admin on
every table; content rules; storage; the admin CMS functions; two-step sign-in; the contact form's
insert function and rate limits. `08_catalog_guards` reads the catalog, so a new table, function
or policy that lacks the protections the others have fails the suite
([security model §9](security-model.md#9-how-this-is-tested)).

**Browser.** The built site, served by `next start` against the local stack, in desktop and phone
sizes. Every test also fails if the browser reports a Content Security Policy refusal
(`tests/e2e/support/test.ts`).

| Spec                       | What it walks through                                                                                         |
| -------------------------- | ------------------------------------------------------------------------------------------------------------- |
| `public-site.spec.ts`      | Home, the work directory, case studies (also with JavaScript off), other pages, 404s, the sitemap             |
| `hero-scene.spec.ts`       | The hero with no WebGL, no JavaScript, a small screen and reduced motion; the 3D scene and its fallbacks      |
| `universe.spec.ts`         | The Systems Universe as plain HTML, by keyboard, and with the 3D scene                                        |
| `motion.spec.ts`           | The intro and scroll reveals, with reduced motion, and with JavaScript off                                    |
| `contact.spec.ts`          | The contact form, its failures, the rate limit, the no-JavaScript path, and the API refusing anonymous access |
| `keyboard.spec.ts`         | The visitor's tasks by keyboard alone; a focus ring on every tab stop, none of them covered                   |
| `accessibility.spec.ts`    | axe-core (WCAG 2.2 A and AA rules) on every public page and its states                                        |
| `seo.spec.ts`              | Titles, descriptions, canonical addresses, social cards, structured data, robots and the sitemap              |
| `performance.spec.ts`      | Script budgets, no third-party requests, fonts, caching, layout shift, largest paint, image sizes             |
| `security.spec.ts`         | Security headers on every kind of response; the policy refusing foreign scripts, requests and frames          |
| `admin-auth.spec.ts`       | Redirects, sign-in, the code step, non-admin refusal, session cookies, sign-out                               |
| `admin-two-factor.spec.ts` | Turning two-step sign-in off and on                                                                           |
| `admin-storage.spec.ts`    | Upload type and size limits, non-admin refusal, files in use                                                  |
| `admin-cms.spec.ts`        | The CMS through the UI, a task by keyboard alone, and focus rings, axe and tablet width on every admin page   |

## The critical journeys

| #   | Journey                                                             | Where it is tested                                                                                                                                                             |
| --- | ------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| 1   | A visitor opens the home page and picks a project without 3D        | `hero-scene` "without WebGL…", "with JavaScript off…"; `public-site` "a visitor reaches a case study from a card"; `keyboard` "from the home page to a case study…"            |
| 2   | A visitor filters projects and opens a matching case study          | `public-site` "searches, filters by capability…"; `keyboard` "the work directory: search, filter, and open…"                                                                   |
| 3   | A visitor downloads the résumé                                      | `admin-cms` "links, page text and the résumé PDF…" uploads a PDF, then fetches it through the public page's link; `public-site` covers the page while no PDF is set            |
| 4   | A visitor sends a valid contact message                             | `contact` "a visitor sends a message and sees it confirmed only once it is stored"; `keyboard` "the contact form: written, sent and confirmed"                                 |
| 5   | A visitor can't reach `/admin`                                      | `admin-auth` "signed-out requests to /admin get a real redirect…", "a signed-in non-admin cannot reach the dashboard"                                                          |
| 6   | The admin signs in and creates a draft project                      | `admin-auth` "the owner signs in with a code…"; `admin-cms` "a project goes from draft to published, live edits, and back"                                                     |
| 7   | The admin previews and publishes it                                 | The same `admin-cms` test                                                                                                                                                      |
| 8   | Visitors see the published project and never a draft                | The same test, from a signed-out request; `public-site` "unknown, draft and placeholder slugs are real 404s…"; database suite `01_content_access`                              |
| 9   | The admin edits content and the public page follows                 | The same `admin-cms` test, and "new education and skills appear on the About page"                                                                                             |
| 10  | The admin reads and archives a contact message                      | `admin-cms` "the inbox: a visitor's message is read, searched, archived, restored and deleted"                                                                                 |
| 11  | Invalid input and unauthorized changes fail safely                  | `contact` "the endpoint refuses what the form never sends…", "anonymous visitors can't read, change or write the inbox…"; `admin-auth`; `admin-storage`; the database suites   |
| 12  | The Systems Universe by keyboard, on to a case study, and out again | `universe` "keyboard: every system and stage…", "keyboard: on to the case study, back to the same system, and out", and the same content with JavaScript off and without WebGL |

## Running the browser tests locally

```bash
pnpm db:start                     # the local Supabase stack
pnpm exec playwright install chromium   # first time only
pnpm test:e2e
```

- Playwright builds the app against the local stack and serves it on port 3100, so a running
  `pnpm dev` on port 3000 is left alone. The build overwrites `.next`.
- The local Auth service allows 30 sign-ins per five minutes. One full run stays under it; two in
  a row may not.
- On a machine with little free memory, `pnpm exec playwright test --workers=4` is steadier than
  the default.
- Admin specs create their own accounts in the local stack and never touch the hosted project.
  Everything they add is named "E2E …" and removed again.

## Were the tests themselves tested?

A test that can't fail proves nothing, so the ones guarding a rule were run against a broken rule:

- the database suites, against six deliberately broken policies
  ([security model §9](security-model.md#9-how-this-is-tested));
- the Server Action check, with its two exemptions removed (it then names the three sign-in
  actions that don't call `requireAdmin()`);
- the focus-ring check, with the ring switched off and with a layer placed over the page;
- the "focused field is not covered" check, with the fix for the project editor's save bar removed;
- the Content Security Policy guard, by a test that loads a foreign script, request and frame on
  purpose (`security.spec.ts`).

## What the automated tests don't cover

- A screen reader's actual speech (NVDA, VoiceOver, TalkBack). The accessible names, roles, states
  and focus order they rely on are tested; the listening is a manual check
  ([accessibility report](accessibility.md#still-to-check-by-hand)).
- Real devices. Chromium at phone size is not a phone: touch, a real mobile GPU and a slow
  network need a device ([performance report](performance.md#still-to-measure)).
- Other browsers. The suite runs in Chromium only; Firefox and Safari have not been checked yet.
- The hosted project's data. `pnpm check:hosted` probes its access rules, not its content.
