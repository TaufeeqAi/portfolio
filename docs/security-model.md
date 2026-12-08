# Security model

**Status:** Current, updated with the [security review](security-review.md) · **Applies to:** Supabase (Postgres, Auth, Storage) and the Next.js admin area
**Source of truth:** `supabase/migrations/` (grants, policies, buckets) and `supabase/tests/database/` (proof).
If this document and the migrations disagree, the migrations win. Fix the document.

## 1. Principles

1. **The database enforces access.** Every exposed table has row-level security (RLS). The UI and the
   Next.js server checks are convenience and defence in depth, not the boundary.
2. **Least privilege, granted explicitly.** New tables get no API access until a migration grants it.
   The project was created with automatic API exposure off, and the default `TRUNCATE`, `REFERENCES`
   and `TRIGGER` grants are revoked (RLS never applies to `TRUNCATE`).
3. **One owner, no sign-up.** Exactly one human account administers the site. Nobody can create an
   account through the API.
4. **The secret key is the exception, not the tool.** Server code uses the visitor's own session so RLS
   applies. The secret (service-role) key is reserved for the cases listed in §7.
5. **Tests prove it.** Every rule below has a pgTAP or browser test, and the tests were checked by
   deliberately breaking the rules (§9).

## 2. Identities

| Identity        | Who                                                   | How it is identified                                                                                                                                 |
| --------------- | ----------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------- |
| `anon`          | Every visitor, and anyone holding the publishable key | No session; Postgres role `anon`                                                                                                                     |
| `authenticated` | Anyone with a valid session                           | Valid JWT; Postgres role `authenticated`                                                                                                             |
| **admin**       | The site owner                                        | An `authenticated` user whose id is in `public.admin_users`; while two-step sign-in is on, in a session verified with an authenticator code (`aal2`) |
| `service_role`  | Trusted server code only                              | The secret key (`sb_secret_…`). Bypasses RLS                                                                                                         |
| `postgres`      | Migrations and maintenance scripts                    | The database password in `SUPABASE_DB_URL`                                                                                                           |

**Admin check:** `private.is_admin()` returns true when `auth.uid()` is in `admin_users` **and**,
if the account has a verified authenticator (two-step sign-in on, §6), the session's JWT says
`aal = 'aal2'` (the owner entered the code after the password). With two-step sign-in on, a password
alone therefore gives no admin rights anywhere, including over the API; with it off, the password
session is the admin session. It is `SECURITY DEFINER` (so policies can read the allowlist and
`auth.mfa_factors` without exposing them) and pins `search_path`. It lives in the `private` schema, which the Data API does not expose, so it can't be
called over HTTP. Policies call it as `(select private.is_admin())` so Postgres evaluates it once per
statement.

## 3. Table privileges

`S` select · `I` insert · `U` update · `D` delete. RLS then narrows which rows each grant reaches (§4).

| Table                                                                                                                                              | `anon` | `authenticated`             | `service_role` |
| -------------------------------------------------------------------------------------------------------------------------------------------------- | ------ | --------------------------- | -------------- |
| `profile`, `projects`, `project_media`, `experience`, `education`, `skill_categories`, `skills`, `project_skills`, `social_links`, `site_settings` | S      | S I U D                     | all            |
| `admin_users`                                                                                                                                      | —      | S                           | all            |
| `contact_messages`                                                                                                                                 | —      | S D, and U on `status` only | all            |
| `private.contact_rate_events`                                                                                                                      | —      | —                           | —              |

`anon` and `authenticated` have no `TRUNCATE`, `REFERENCES`, `TRIGGER` or `MAINTAIN`. `service_role`
keeps Supabase's platform defaults on the public tables. It bypasses RLS anyway, and the Data API
has no truncate operation. Verified against the hosted catalog on 2026-12-07.

`private.contact_rate_events` (the contact form's rate-limit counts) has RLS on and no grants at
all, not even to `service_role`: only `public.submit_contact_message()` and the retention job
touch it, and the Data API doesn't expose the `private` schema.

## 4. Row-level policies

| Table                                           | Read                                                 | Write                                                             |
| ----------------------------------------------- | ---------------------------------------------------- | ----------------------------------------------------------------- |
| `projects`, `experience`                        | `status = 'published'`, or admin                     | admin                                                             |
| `project_media`, `project_skills`               | the linked project is published, or admin            | admin                                                             |
| `education`, `skill_categories`, `social_links` | `is_visible`, or admin                               | admin                                                             |
| `skills`                                        | the skill **and** its category are visible, or admin | admin                                                             |
| `profile`, `site_settings`                      | everyone                                             | admin                                                             |
| `admin_users`                                   | a user can see **their own** row only                | nobody through the API; `pnpm admin:grant` only                   |
| `contact_messages`                              | admin                                                | admin may change `status` and delete; **no insert policy at all** |

What this means in practice:

- A draft or archived project, and everything attached to it, is invisible to visitors.
- A signed-in non-admin sees exactly what an anonymous visitor sees and can change nothing. Their
  updates and deletes match zero rows; their inserts are rejected.
- Nobody can write to the inbox through the API, including the admin. The only way in is
  `public.submit_contact_message()`, which only `service_role` can execute: the contact route calls
  it with the secret key after its own checks, and it applies the rate limits before inserting
  (§7, [contact form notes](contact-form.md)).
- An admin can triage a message but can't rewrite what the sender wrote.
- `public.reorder_rows(table, ids)` saves a list's order in one statement. It runs with the caller's
  rights (`SECURITY INVOKER`), so RLS decides what changes: for anyone but an admin, nothing. It
  accepts only the seven ordered content tables and at most 500 ids, and `anon` can't execute it.

## 5. Content rules enforced by the database

- Slugs are unique, lowercase and URL-safe (`^[a-z0-9]+(-[a-z0-9]+)*$`, ≤ 80 characters).
- A project can only be `published` once it has a category, tagline, summary, ownership statement,
  problem, architecture, evaluation, limitations and at least one technology (`projects_publishable`).
  `published_at` is stamped automatically on first publish.
- If a cover or avatar image is set, its alt text is required. (A cover is not required to publish.)
- Links must be `https://` (social links may also be `mailto:`). Lengths are capped on every text field.
- `site_settings` keys are limited to `navigation`, `sections`, `seo`, `hero` and `contact`, and values
  must be JSON objects.
- Inbox status changes stamp `read_at` and `archived_at` automatically.

## 6. Authentication and the admin area

**Accounts.** Public sign-up is disabled. The owner account is created by hand in the Supabase
dashboard, and admin rights are granted by a script that connects as `postgres`:

```bash
pnpm admin:grant --list               # auth users and their admin status
pnpm admin:grant owner@example.com    # grant (the account must already exist)
pnpm admin:grant owner@example.com --revoke
```

Add `--local` to any of these to target the local stack.

**Hosted dashboard settings.** These live in the dashboard, not in `config.toml`. `pnpm check:hosted`
verifies the first two.

| Setting                                                                | Value                                                         |
| ---------------------------------------------------------------------- | ------------------------------------------------------------- |
| Authentication → Sign In / Providers → Allow new users to sign up      | **Off**                                                       |
| Authentication → Sign In / Providers → Email provider                  | **On** (turning it off blocks the owner's login too)          |
| Authentication → Sign In / Providers → Email → Minimum password length | 12 or more; use a password-manager password                   |
| Authentication → URL Configuration → Site URL                          | `http://localhost:3000` until launch, then the production URL |

**Request flow for `/admin/*`.**

1. `proxy.ts` refreshes the session cookie and validates it with `getClaims()`. Signed-out requests get
   a real `307` to `/admin/login` before anything renders. For a password-only (`aal1`) session it
   asks `public.admin_access()`: one that still owes its code gets a `307` to `/admin/two-factor`,
   and one that isn't an admin's a `307` back to the login page. Every admin response carries
   `Cache-Control: private, no-store` and `X-Robots-Tag: noindex, nofollow`.
2. Every admin page and every admin Server Action calls `requireAdmin()` (`lib/auth/admin.ts`), which
   validates the JWT and asks the database where the account stands: `public.admin_access()` applies
   `private.is_admin()` and answers `admin`, `needs-second-factor` (sent to `/admin/two-factor`) or
   `not-admin`. A database error fails closed with an error, not a false "not authorized".
3. RLS enforces the same rule a third time on every query.

The proxy is a first gate, not the authorization boundary. It asks the database only about `aal1`
sessions, because only for those does the answer depend on whether two-step sign-in is on. Sign-in
itself also sends the new session straight to the code prompt, the dashboard or the login notice,
because a Server Action's redirect renders its target without passing the proxy. `/admin` is also disallowed in `robots.txt` and every admin page sets
`robots: noindex`.

**Two-step sign-in (TOTP).** The owner turns it on and off in Admin → Settings; it is on exactly
when the account has a verified authenticator factor.

- **Turning it on** shows a QR code (and the key, to type in by hand); the first code from the app
  confirms the setup. Supabase Auth checks the codes and the session becomes `aal2`.
- **While it's on**, the password is only the first step: `/admin/two-factor` asks for the current
  code, and until it checks out `private.is_admin()` is false for the session.
- **Turning it off** takes a current code, not just the open session, and then removes the factor.
  Afterwards the password session is the admin session.
- **A stolen password can't change it.** Supabase Auth refuses to remove a verified factor, or to add
  another, from a password-only (`aal1`) session (`insufficient_aal`), so an attacker can't switch
  two-step sign-in off or put their own app in its place. The e2e suite checks both refusals.

Two Auth behaviours matter here:

- Completing the code step ends the account's other password-only (`aal1`) sessions.
- "Sign out" ends every session of the account.

A session that ends while the code prompt is open is sent back to the login page with a notice.
Codes are rate limited by Supabase Auth. TOTP is on by default in hosted projects and enabled for the
local stack in `config.toml`. Two-step sign-in is recommended: with it off, the password is the only
thing between the internet and the admin.

**Lost authenticator.** `pnpm admin:reset-2fa <email>` (database owner's credentials, like
`admin:password`) removes the account's factors and signs out every session, which turns two-step
sign-in off. Sign in right away and turn it on again with the new app.

**Admin writes.** Every change goes through a Server Action that calls `requireAdmin()`, validates
the input with Zod (limits mirror the table constraints), writes with the owner's own session (so
RLS applies), turns database errors into plain messages without echoing them, and then expires the
affected public cache tags (`updateTag`). Destructive actions ask for confirmation first; projects
and experience can be archived instead of deleted, and other entries hidden.

**Sign-in errors** are one generic message, so the form never reveals whether an account exists.

**Session cookies.** The session lives in cookies that are `HttpOnly`, `SameSite=Lax`, and `Secure`
whenever the site is served over HTTPS (`lib/supabase/cookie-options.ts`). No script on a page can
read them: the browser never talks to the database, so nothing in it needs the session. "Sign out"
ends every session of the account and removes the cookies.

**Response headers.** Every response, from any route, carries the headers built in
[`lib/security/headers.ts`](../lib/security/headers.ts) and set in `next.config.ts`:

| Header                       | Value, and what it does                                                                                                   |
| ---------------------------- | ------------------------------------------------------------------------------------------------------------------------- |
| `Content-Security-Policy`    | Below                                                                                                                     |
| `Strict-Transport-Security`  | Two years, subdomains included: browsers use HTTPS only                                                                   |
| `X-Content-Type-Options`     | `nosniff`: a file is never treated as a type it didn't declare                                                            |
| `X-Frame-Options`            | `DENY`: no site can show this one in a frame (also `frame-ancestors 'none'`)                                              |
| `Referrer-Policy`            | `strict-origin-when-cross-origin`: other sites learn the origin, never the page                                           |
| `Cross-Origin-Opener-Policy` | `same-origin`: a window opened from elsewhere can't reach into this one                                                   |
| `Permissions-Policy`         | Camera, microphone, location, payment, USB, motion sensors and screen capture are off for the site and anything it embeds |

`X-Powered-By` is not sent.

The Content Security Policy:

| Directive                                              | Allows                                                                                                        |
| ------------------------------------------------------ | ------------------------------------------------------------------------------------------------------------- |
| `default-src`, `font-src`, `media-src`, `manifest-src` | This site only                                                                                                |
| `script-src`, `style-src`                              | This site, and inline (see below). No `eval` outside `next dev`                                               |
| `img-src`                                              | This site, the Supabase project (uploaded images), `data:` and `blob:`                                        |
| `connect-src`                                          | This site only. On `/admin/*`, also Storage's signed-upload endpoint, where the upload form sends a file (§8) |
| `worker-src`                                           | This site and `blob:` (the 3D scenes)                                                                         |
| `frame-src`, `object-src`                              | Nothing                                                                                                       |
| `base-uri`, `form-action`                              | This site only                                                                                                |
| `frame-ancestors`                                      | Nobody                                                                                                        |
| `upgrade-insecure-requests`                            | Present when the site's address is HTTPS                                                                      |

Inline scripts and styles are allowed because the public pages are prerendered: the inline scripts
that hydrate them can't carry a per-request nonce without rendering every page per request. So the
policy limits where code comes from and where data can go; what prevents injection is that stored
content is never rendered as HTML (the [review](security-review.md) lists this as an accepted risk).
A change that makes a page load or contact something new fails the browser tests, which watch for
policy refusals on every page they open.

**Password recovery** has no email path. The owner sets a new password with `pnpm admin:password`,
which needs the database owner's credentials, hashes the password locally with bcrypt (the plaintext
never reaches the database or its logs), and signs out every session. There is still no emailed
reset link. With TOTP required, a reset alone could not reach `/admin`, but the mailbox would
become a way to lock the owner out.

## 7. Secrets inventory

| Variable                               | Sensitivity                         | Where it lives                     | Used by                                                                                      |
| -------------------------------------- | ----------------------------------- | ---------------------------------- | -------------------------------------------------------------------------------------------- |
| `NEXT_PUBLIC_SUPABASE_URL`             | Public                              | `.env.local`, Vercel               | App (browser and server)                                                                     |
| `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY` | Public by design; RLS makes it safe | `.env.local`, Vercel               | App (browser and server)                                                                     |
| `SUPABASE_SECRET_KEY`                  | **Secret**; bypasses RLS            | `.env.local`, Vercel               | Server only, the uses listed below                                                           |
| `SUPABASE_DB_URL`                      | **Secret**; database owner          | `.env.local` only. Never on Vercel | `pnpm db:push`, `db:dump`, `admin:grant`, `admin:password`, `admin:reset-2fa`, `check:links` |
| `SUPABASE_DB_CA_CERT`                  | Not secret (a file path)            | `.env.local`                       | Scripts, to verify the database's TLS certificate                                            |

On Vercel the secret key is set for the Production environment only. Preview deployments get the
two public values and nothing else, and the app switches the contact form off on a preview even if
the key is there ([deployment runbook](deployment.md#1-how-the-pieces-fit)). The app also reads four
values Vercel provides (`NEXT_PUBLIC_VERCEL_ENV`, `_URL`, `_BRANCH_URL` and
`_PROJECT_PRODUCTION_URL`): the environment's name and host names, used to work out the site's own
address. None is secret.

Local-stack keys printed by `supabase start` are fixed demo values that only work against
`127.0.0.1`. The end-to-end test passwords in `tests/e2e/support/local-supabase.ts` exist only in
the local stack.

**Secret-key policy.** The secret key may be used only:

- by the contact route (`app/api/contact/route.ts`), to call `public.submit_contact_message()` with a
  validated message, and as the HMAC key that turns a visitor's address into a rate-limit key (so
  rotating it resets the limits);
- by `pnpm media:sync`, a script the owner runs by hand and never deploys, to upload the media
  library (`content/media`) to the `project-media` bucket and add its gallery rows; and
- by future server-only jobs that have no user session, each added to this list with its reason.

It must never be imported by a client component or prefixed `NEXT_PUBLIC_`, and it must never be
used to read or write content on behalf of a signed-in user. Use the user's session and RLS for that.

**Scripts and the database URL.** Scripts read it from `.env.local`, pass it to the Supabase CLI
without a shell, and redact connection strings from error messages. Without `SUPABASE_DB_CA_CERT`
the connection is encrypted but the server certificate is not verified. To verify it, download the CA
from Project Settings → Database → SSL Configuration and point `SUPABASE_DB_CA_CERT` at the file.

## 8. Storage

| Bucket          | Public read by URL | Size limit | Types                      | Use                           |
| --------------- | ------------------ | ---------- | -------------------------- | ----------------------------- |
| `project-media` | Yes                | 8 MB       | PNG, JPEG, WebP, AVIF      | Covers, screenshots, diagrams |
| `site-assets`   | Yes                | 10 MB      | PNG, JPEG, WebP, AVIF, PDF | Avatar, résumé PDF            |

- Files are served by public URL. There is no anonymous `SELECT` policy, so buckets can't be listed.
- Only admins can upload, replace, list or delete.
- **A file in use can't be deleted.** The delete policy refuses any object that a project cover,
  a gallery image, the profile photo or the résumé still points at
  (`private.storage_object_in_use`), so no page can lose its image. Remove it from the page first.
- Object names must be lowercase safe paths with an allowed extension
  (`^[a-z0-9][a-z0-9/_-]*\.(png|jpg|jpeg|webp|avif|pdf)$`). Uploaded filenames are never trusted:
  the CMS generates every name (kind, a cleaned part of the original name, a random suffix).
- **Uploads skip the app server.** A Server Action checks the declared type and size, picks the name
  and returns a one-time signed upload token; the browser sends the bytes straight to Storage, which
  checks type and size again. The content row is written only afterwards, by another Server Action
  that checks the name's format and that the object exists.
  The content policy lets the browser reach that one Storage endpoint, and only from admin pages (§6).
- SVG is excluded on purpose, because it can carry script.
- Alt text and captions live in the database (`project_media.alt_text` is required).

## 9. How this is tested

| Suite                                            | Runs                         | Covers                                                                                                                                                                                        |
| ------------------------------------------------ | ---------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `supabase/tests/database/01_content_access`      | `pnpm db:test`, CI           | 42 checks: anon, signed-in non-admin and admin, on every table                                                                                                                                |
| `supabase/tests/database/02_content_rules`       | `pnpm db:test`, CI           | 24 checks: publishing contract, timestamps, formats, inbox status                                                                                                                             |
| `supabase/tests/database/03_storage`             | `pnpm db:test`, CI           | 9 checks: bucket limits, upload, list and name rules per identity                                                                                                                             |
| `supabase/tests/database/04_admin_cms`           | `pnpm db:test`, CI           | 25 checks: with two-step sign-in on, a password-only (`aal1`) admin is refused everywhere; `reorder_rows` rules, the in-use delete guard                                                      |
| `supabase/tests/database/05_optional_two_factor` | `pnpm db:test`, CI           | 22 checks: two-step sign-in on (code needed) and off (password session is admin), an unfinished setup, `admin_access()` and its grants                                                        |
| `supabase/tests/database/06_scene_config`        | `pnpm db:test`, CI           | 15 checks: the 3D architecture column's shape and size limits, and who can read and write it                                                                                                  |
| `supabase/tests/database/07_contact_form`        | `pnpm db:test`, CI           | 25 checks: only `service_role` can insert into the inbox; nobody can read the rate-limit events; per-sender and site-wide limits; retention and its hourly job                                |
| `supabase/tests/database/08_catalog_guards`      | `pnpm db:test`, CI           | 10 checks read from the catalog: RLS on every table, nothing but `SELECT` for `anon`, every write policy requires the admin, pinned `search_path`, the three owner-rights functions, no views |
| `tests/e2e/admin-auth.spec.ts`                   | `pnpm test:e2e`, CI          | Redirects and headers, sign-up disabled, generic errors, non-admin refused, the code step required while two-step sign-in is on (UI and API), owner sign-in, `HttpOnly` cookies, sign-out     |
| `tests/e2e/admin-two-factor.spec.ts`             | `pnpm test:e2e`, CI          | Two-step sign-in turned off (with a code) and on again (QR key) in Settings, sign-in with and without it, and a password-only session refused when it tries to remove or add an authenticator |
| `tests/e2e/admin-storage.spec.ts`                | `pnpm test:e2e`, CI          | The Storage service itself: public URL read, MIME allowlist (415), 8 MB limit (413), non-admin upload refused, a file in use kept                                                             |
| `tests/e2e/admin-cms.spec.ts`                    | `pnpm test:e2e`, CI          | The CMS through the UI: draft, preview, publish, live edit, upload, unpublish, archive, delete; new entries reach the public pages; inbox triage; every admin page fits a 768 px tablet       |
| `tests/e2e/contact.spec.ts`                      | `pnpm test:e2e`, CI          | The contact form and route: confirmed only once stored, refused requests, the rate limit, and the anonymous API refused on every inbox operation                                              |
| `tests/e2e/security.spec.ts`                     | `pnpm test:e2e`, CI          | The headers on nine kinds of response; a foreign script, request and frame all refused; no secret in the built files. Every other spec fails on a policy refusal                              |
| `tests/unit/security.test.ts`                    | `pnpm test`, CI              | The policy and headers; the build scanner; every Server Action reaches `requireAdmin()`; the secret key is read in one server-only file; raw HTML is written in one component                 |
| `scripts/check-bundle.mts`                       | `pnpm check:bundle`, by hand | After a build with the real keys: no served file contains a secret value, a secret-shaped string or a source map                                                                              |
| `scripts/check-hosted.mts`                       | `pnpm check:hosted`, by hand | The live project, using only the publishable key: 16 checks, the GraphQL endpoint included                                                                                                    |
| `scripts/check-live.mts`                         | `pnpm check:live`, daily     | The deployed site from outside: HTTPS, these headers and the policy, the admin gate, the contact route's refusals, no secret or source map in the pages and scripts                           |

The pgTAP suites run inside a transaction that is rolled back, so they are also safe to run against
the hosted project once after a migration. On 2026-12-07 all 71 checks of the first three suites
passed there. Locally all 172 pass.

The end-to-end admin specs each use their own local admin account with its own authenticator
(enrolled by `tests/e2e/global-setup.ts`), because finishing the code step in one session ends the
same account's password-only sessions in others.

**Mutation check (2026-12-07).** The suites were run against a local database with six rules
deliberately broken: drafts made public, anonymous inbox inserts allowed, the storage name rule
removed, the publishing contract dropped, every user treated as admin, and admins allowed to rewrite
messages. Every breakage failed at least one test. (The inbox breakage was initially missed, which is
why the anonymous and non-admin inbox tests exist.)

## 10. Changing the schema safely

Every migration that adds a table must, in the same migration:

1. `alter table … enable row level security;`
2. Grant only the privileges the table needs (§3). Nothing is granted by default.
3. Add one policy per role and command, reusing `(select private.is_admin())` for admin rules.
4. Add pgTAP tests for anon, a signed-in non-admin and the admin.

Then run `pnpm db:reset && pnpm db:test && pnpm db:lint && pnpm db:types` locally. Push with
`pnpm db:push --dry-run`, then `pnpm db:push`.

## 11. Backup and restore

**Backup:** `pnpm db:dump` (needs Docker). It writes `backups/<timestamp>/schema.sql`, `data.sql`
and `storage/`, a copy of every uploaded file under its stored name. `backups/` is gitignored
because `data.sql` contains contact messages. Keep copies somewhere private. Supabase keeps no
backups on the Free plan, so these are the only ones.

The dump excludes:

- `admin_users`. Re-grant admin after a restore.
- Auth accounts. Recreate the owner account.

Run a backup before every migration push, and at least monthly. Every other failure, from a bad
deployment to a lost laptop, is covered in the [recovery notes](recovery.md).

**Restore into a new or emptied project:**

1. Put the new project's session-pooler URI in `.env.local` as `SUPABASE_DB_URL`.
2. `pnpm db:push` (migrations only, **no** `--include-seed`).
3. Load the data. The file disables triggers while loading, so rows return exactly as they were:
   `psql "<session-pooler URI>" -v ON_ERROR_STOP=1 -f backups/<timestamp>/data.sql`. Without `psql`,
   paste the file into Dashboard → SQL Editor.
4. Recreate the owner account, then run `pnpm admin:grant <email>`.
5. Upload the files in `backups/<timestamp>/storage/` to their buckets, keeping each name, then run
   `pnpm check:hosted`.

This procedure was rehearsed on 2026-12-07: a hosted export was loaded into a freshly migrated local
database, and row counts and content checksums matched exactly.

## 12. Operational notes

**Free-plan pausing.** Supabase pauses Free-plan projects after a period of inactivity, currently
about a week. A paused project serves no data until it is restored from the dashboard. While
paused, the contact form answers that the inbox can't be reached (it never claims delivery), and the
hourly retention job doesn't run until the project wakes. A daily scheduled check reports a pause
the same day; what visitors see meanwhile, and how to restore, is in the
[deployment runbook](deployment.md#9-free-tier-limits).

**Brute force.** Sign-in relies on Supabase Auth's rate limits, a long password and the generic error
message. Server Actions call Supabase from the server, so the limits count the server's requests, not
each visitor's. App-level throttling for sign-in is still to come; the contact form's limiter
(`private.contact_rate_events`) shows the pattern.

**Two-factor authentication** is available and recommended: while two-step sign-in is on, admin
access requires an `aal2` session (§2, §6). The owner can turn it off in Settings, with a current code.

## 13. Incident response

| Situation                             | Do this now                                                                                                                                                                                                        |
| ------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| Secret key exposed                    | Project Settings → API Keys: create a new secret key, update Vercel and `.env.local`, delete the old one. Then review recent content and inbox changes.                                                            |
| Spam gets through the contact form    | Archive or delete it in Admin → Messages. If it keeps coming, lower the limits in a new migration or add a challenge such as Turnstile ([contact form notes](contact-form.md) §3, §4).                             |
| Database password exposed             | Project Settings → Database: reset the password, update `.env.local`. Then review migration history and `admin_users`.                                                                                             |
| Owner account suspected compromised   | `pnpm admin:grant <email> --revoke` first. This takes effect on the next query, because RLS re-checks `admin_users` every time. Then `pnpm admin:password <email>` (it also signs out every session) and re-grant. |
| Owner lost the authenticator app      | `pnpm admin:reset-2fa <email>` (turns two-step sign-in off), then sign in at once and turn it on again with the new app in Settings. It needs `SUPABASE_DB_URL`.                                                   |
| Owner forgot the password             | `pnpm admin:password <email>` sets a new one at a hidden prompt. It needs `SUPABASE_DB_URL`; if `.env.local` is gone, copy the connection string from the dashboard (Connect → Session pooler).                    |
| Unknown accounts appear               | Confirm sign-up is off (`pnpm check:hosted`), delete the accounts, and check `admin_users` with `pnpm admin:grant --list`.                                                                                         |
| Publishable key abused (spam traffic) | It is public by design, and RLS limits what it can do. If needed, rotate it in Project Settings → API Keys and redeploy.                                                                                           |
