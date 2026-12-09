# Deployment runbook

How this site goes live and stays live: Vercel (Hobby) serves the Next.js app, one Supabase (Free)
project holds the content, the files and the admin account. Recovery steps are in
[recovery.md](recovery.md); what each secret may do is in the
[security model](security-model.md).

Platform limits and dashboard names below were read on 2026-12-09. Both platforms change them, so
follow the links before relying on a number.

## 1. How the pieces fit

| Environment | Built from                          | Address                                            | Search engines          | Contact form            |
| ----------- | ----------------------------------- | -------------------------------------------------- | ----------------------- | ----------------------- |
| Production  | every push to `main`                | the custom domain, or `<project>.vercel.app`       | indexed                 | on, with the secret key |
| Preview     | every other branch and pull request | an address Vercel generates, behind Vercel sign-in | `X-Robots-Tag: noindex` | always off              |
| Local       | `pnpm dev` or `pnpm dev:local`      | `http://localhost:3000`                            | not reachable           | on when the key is set  |

All three read the same hosted Supabase project, except `pnpm dev:local`, which uses the local
stack. There is no separate staging database: the Free plan allows two active projects, and a second
one would have to be migrated, seeded and kept awake for little gain on a site this size.

**What a preview can and cannot do.** A preview reads published content with the publishable key,
exactly as any visitor does. It cannot store a contact message: the secret key is set for Production
only (§3), and the app also switches the form off whenever it runs as a Vercel preview, so a key
ticked for every environment by mistake still writes nothing
([`lib/contact/store.ts`](../lib/contact/store.ts)). The contact route answers 503 there. A preview
is its own address in canonical links and social cards
([`lib/site-url.ts`](../lib/site-url.ts)), and every response tells search engines to stay away.

One thing a preview can still do: the admin area works on it and signs in to the same project, so
editing there edits the live content. Sign in on previews only when that is what you mean to do.

## 2. Before the first deployment

Run these from the repository, with `.env.local` filled in.

1. `pnpm verify` passes, and CI is green on `main`.
2. `pnpm db:dump` writes a backup to `backups/` (it needs Docker). Copy it somewhere private.
3. `pnpm db:push --dry-run`, read what it lists, then `pnpm db:push`.
4. `pnpm db:seed --dry-run`, then `pnpm db:seed`, whenever `supabase/seed.sql` has changed. It only
   fills empty fields and adds missing rows. (`db:push --include-seed` is not enough: the Supabase
   CLI runs a seed file only the first time and afterwards just records its new hash.)
5. `pnpm media:sync --dry-run`, then `pnpm media:sync`.
6. `pnpm check:hosted` passes, and `pnpm check:links` passes.

## 3. Vercel project (once)

1. **Import the repository.** Vercel → Add New → Project → pick the GitHub repository. Vercel
   detects Next.js; leave the build command, output directory and install command at their
   defaults. The production branch is `main`.
2. **Add the environment variables** before the first deployment (Settings → Environment
   Variables). Vercel ticks every environment by default: untick the ones marked "no".

   | Variable                               | Production | Preview | Value                                                                                   |
   | -------------------------------------- | ---------- | ------- | --------------------------------------------------------------------------------------- |
   | `NEXT_PUBLIC_SUPABASE_URL`             | yes        | yes     | Supabase → Project Settings → API: the project URL                                      |
   | `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY` | yes        | yes     | Supabase → Project Settings → API Keys: the publishable key (`sb_publishable_…`)        |
   | `SUPABASE_SECRET_KEY`                  | yes        | **no**  | The secret key (`sb_secret_…`). Mark it Sensitive. It switches the contact form on      |
   | `NEXT_PUBLIC_SITE_URL`                 | optional   | **no**  | The one canonical address, e.g. `https://example.com`. Needed only with a custom domain |
   | `ENABLE_EXPERIMENTAL_COREPACK`         | yes        | yes     | `1`. Vercel then installs with the pnpm version pinned in `package.json`                |

   `SUPABASE_DB_URL` never goes to Vercel. Only the scripts on your own machine use it.

   Without `NEXT_PUBLIC_SITE_URL`, production uses the production domain Vercel reports (the
   shortest custom domain, or `<project>.vercel.app`). Set it when the site has more than one domain
   and you want to choose which is canonical. `NEXT_PUBLIC_` values are written into the build, so a
   change takes effect on the next deployment, not before.

3. **Check four settings.**
   - Settings → General → Node.js Version: 24.x (taken from `engines` in `package.json`).
   - Settings → Functions → Function Region: Mumbai (`bom1`), set by [`vercel.json`](../vercel.json)
     so the server runs next to the database (`ap-south-1`). If the Supabase project is ever
     recreated in another region, change both together.
   - Settings → Deployment Protection: Standard Protection with Vercel Authentication, so previews
     ask for a Vercel sign-in and production stays public.
   - Settings → Environment Variables → "Automatically expose System Environment Variables" is on.
     The app reads the deployment's own address from them.
4. **Deploy.** The build prerenders the public pages from the database, so it fails loudly if the
   project is paused or a key is wrong, instead of publishing an empty site.

If the install step fails with `packages field missing or empty`, Vercel has misread
`pnpm-workspace.yaml` as a monorepo. Add `packages: ["."]` to that file and redeploy without the
build cache.

## 4. Domain and HTTPS

Without a custom domain the site is `https://<project>.vercel.app`, and HTTPS already works.

With one:

1. Vercel → Settings → Domains → add it, and create the DNS records Vercel shows at the registrar.
   The certificate is issued automatically once DNS resolves.
2. Add both the bare domain and `www`, and set one to redirect to the other.
3. Set `NEXT_PUBLIC_SITE_URL` (Production only) to the one you kept, and redeploy.
4. Set the same address as the Site URL in Supabase (§5).

The site sends `Strict-Transport-Security` for two years with `includeSubDomains`. Browsers that
have visited will then refuse plain HTTP on every subdomain of the domain, so make sure anything
else hosted under it also serves HTTPS.

## 5. Supabase project (once)

- **Authentication → URL Configuration → Site URL:** the production address. Leave the redirect
  list empty. Sign-in is a password and an authenticator code on the site's own pages; no email
  link is ever followed, so no preview or wildcard address belongs there.
- **Authentication → Sign In / Providers:** email sign-ups stay off. `pnpm check:hosted` fails if
  they are ever switched on.
- **Storage:** the two buckets, their size and type limits and their policies come from the
  migrations. Nothing is configured by hand. `pnpm media:sync` uploads the media library, and the
  résumé PDF is uploaded in Admin → Profile.
- **Keys:** the publishable key is public by design. The secret key lives in two places only:
  `.env.local` on your machine and the Production environment on Vercel.

Then, signed in to the live site's admin area:

1. Turn two-step sign-in on in Admin → Settings, and keep the recovery command in mind
   (`pnpm admin:reset-2fa <email>`).
2. Fill in the contact email and upload the résumé in Admin → Profile.
3. Publish the case studies in Admin → Projects. Until one is published the Work page is empty and
   the sitemap lists no case study.

## 6. GitHub (once)

- **Protect `main`.** Settings → Rules → Rulesets → New branch ruleset, target the default branch,
  and tick "Restrict deletions" and "Block force pushes". Production is built from this branch, so
  its history should never be rewritten.
- **Optional: make CI a gate.** Vercel deploys a push to `main` whether or not CI passes; the two
  run side by side. To stop a failing change from reaching production, also tick "Require a pull
  request before merging" and "Require status checks to pass" (`check` and `database`). Every
  change then goes through a pull request, which also gets its own preview.
- **Switch the scheduled check on.** Settings → Secrets and variables → Actions → Variables:

  | Variable                               | Value                              |
  | -------------------------------------- | ---------------------------------- |
  | `LIVE_SITE_URL`                        | the production address             |
  | `NEXT_PUBLIC_SUPABASE_URL`             | the same public value as on Vercel |
  | `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY` | the same public value as on Vercel |

  [`live-check.yml`](../.github/workflows/live-check.yml) then runs `pnpm check:live` and
  `pnpm check:hosted` every day, and on request from the Actions tab. A failure sends GitHub's usual
  email. Without `LIVE_SITE_URL` the job is skipped. GitHub pauses scheduled workflows in a
  repository with no commits for 60 days and emails first; re-enable it from the Actions tab.

## 7. Releasing a change

1. Run `pnpm verify`.
2. **If the change has a migration, the database goes first.** `pnpm db:dump`, `pnpm db:push
--dry-run`, `pnpm db:push`, `pnpm check:hosted`. Write migrations so the code already in
   production keeps working with the new schema (add before you remove), because the old code keeps
   serving until the new deployment is ready.
3. Push to `main`. Watch the build in Vercel → Deployments.
4. `pnpm check:live https://<address>`.

Content changes need no deployment. Saving in the admin area refreshes the affected pages.

**Rolling back.** Vercel → Deployments → the previous production deployment → Instant Rollback. On
Hobby only the immediately previous deployment can be restored this way. After a rollback Vercel
stops assigning new pushes to the production domain until you promote a deployment again, so fix
the problem, push, and promote that deployment by hand. A rollback does not undo a migration.

**Logs.** Vercel → Logs shows runtime logs for the last hour on Hobby. The contact route logs why
it refused or failed to store a message, never the message itself.

## 8. Production smoke test

Run after the first deployment, after a domain change, and after any change to sign-in, the contact
form or the headers.

**By script.** `pnpm check:live https://<address>` covers what can be seen from outside: HTTPS and
the redirect to it, the security headers and Content Security Policy, every page's title,
description, canonical address and social card, robots.txt, the sitemap and every address in it,
404 answers, the admin gate, uploaded images through the optimizer, the résumé file, the contact
route's refusals, and the scripts the pages load (no secret, no source map). It stores nothing. For
a preview, pass `--preview` while its protection is off, or it will only see Vercel's sign-in.

**By hand.** These need a person, a session and a phone.

| #   | Check                                                                                               | Expected                                                                                   |
| --- | --------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------ |
| 1   | Open `/admin` signed out                                                                            | The sign-in page                                                                           |
| 2   | Sign in with a wrong password                                                                       | One generic error; nothing says which part was wrong                                       |
| 3   | Sign in; enter the authenticator code if two-step sign-in is on                                     | The dashboard                                                                              |
| 4   | Leave the tab open for more than an hour, then open another admin page                              | Still signed in (the session was refreshed)                                                |
| 5   | Edit a published case study's summary and save                                                      | The public page shows the change within a few seconds, without a deployment                |
| 6   | Create a draft, preview it, then open its public address in a private window                        | Preview works for you; the private window gets a 404                                       |
| 7   | Publish the draft, then unpublish and delete it                                                     | It appears on Work and in `/sitemap.xml`, then disappears from both                        |
| 8   | Upload an image to a project gallery                                                                | It shows on the case study; nothing is refused in the browser console                      |
| 9   | Send a message from `/contact` in a private window                                                  | "Message sent"; it is in Admin → Messages as unread                                        |
| 10  | Open the message, archive it, delete it                                                             | Each state shows in the inbox; the unread count follows                                    |
| 11  | Sign out, then open `/admin` again                                                                  | The sign-in page                                                                           |
| 12  | Open `/no-such-page` and `/projects/no-such-project`                                                | The site's own 404 page                                                                    |
| 13  | Paste the home page and one case study into a link preview (LinkedIn Post Inspector, or a chat app) | Title, description and the 1200×630 card                                                   |
| 14  | On a phone: home, Work, a case study, `/contact`, the menu                                          | Nothing cut off or overlapping; the menu opens and closes; the form can be filled and sent |
| 15  | On a desktop: the same pages, then `/universe` if it is switched on                                 | The 3D hero loads; keyboard focus is always visible                                        |
| 16  | Run the home page and a case study through [PageSpeed Insights](https://pagespeed.web.dev/)         | Field or lab figures recorded in [performance.md](performance.md)                          |

**Sign-off.** Record it here when every row has passed.

| Date | Address | `check:live` | Hand checks | Signed off by |
| ---- | ------- | ------------ | ----------- | ------------- |
|      |         |              |             |               |

## 9. Free-tier limits

**Vercel Hobby** ([plan](https://vercel.com/docs/plans/hobby),
[fair use](https://vercel.com/docs/limits/fair-use-guidelines)). Hobby is for personal,
non-commercial use, which a personal portfolio is. If the site ever sells something or carries
advertising, it needs a paid plan.

| Limit, per month                                   | Included                  | What uses it here                                                 |
| -------------------------------------------------- | ------------------------- | ----------------------------------------------------------------- |
| Data transfer                                      | 100 GB                    | Pages, scripts, fonts, optimized images                           |
| Requests                                           | 1,000,000                 | Every page view and asset                                         |
| Function invocations                               | 1,000,000                 | The admin area, the contact route, page refreshes, the slug check |
| Function CPU time                                  | 4 hours                   | The same                                                          |
| Image transformations / cache reads / cache writes | 5,000 / 300,000 / 100,000 | Each gallery image at each size a visitor's screen asks for       |
| Deployments                                        | 100 a day                 | Pushes to any branch                                              |
| Function regions                                   | one                       | Mumbai                                                            |
| Runtime logs                                       | the last hour             | —                                                                 |

Past a limit, Vercel generally stops that feature until 30 days have passed. A handful of gallery images and a portfolio's traffic sit far below all of
these. The one to watch if the gallery grows is image transformations.

**Supabase Free** ([pricing](https://supabase.com/pricing),
[pausing](https://supabase.com/docs/guides/platform/free-project-pausing),
[backups](https://supabase.com/docs/guides/platform/backups)).

| Limit             | Included                            | What uses it here                                                 |
| ----------------- | ----------------------------------- | ----------------------------------------------------------------- |
| Database          | 500 MB                              | Text content and the inbox: a few megabytes                       |
| File storage      | 1 GB                                | Gallery images (8 MB each at most) and the résumé (10 MB at most) |
| Egress            | 5 GB a month                        | Image originals fetched by the optimizer, API reads               |
| Active projects   | 2                                   | 1                                                                 |
| Automatic backups | none                                | `pnpm db:dump` is the only backup ([recovery.md](recovery.md))    |
| Inactivity        | paused after a week of low activity | see below                                                         |

**Pausing.** Supabase pauses a Free project that gets too little database activity over seven days,
and emails a warning first. Its guide says a few requests a day is typically enough, and lists
making API calls as a way to keep a project active. While a project is paused:

- pages already prerendered keep being served from their last successful render, because a failed
  refresh keeps the previous page (this follows from how Next.js handles a failed revalidation; it
  has not been rehearsed against a paused project);
- everything that needs the database fails: the admin area, the contact form (it answers that the
  message could not be sent, and never claims delivery), new deployments, and any page whose cached
  copy is gone;
- the hourly inbox retention job does not run.

Restoring is one click in the Supabase dashboard and takes a few minutes. The guide currently gives
a year to do it; treat a pause as urgent anyway.

What this site does about it: the daily scheduled check (§6) fails when the project is paused, so
you hear about it the same day rather than from a visitor. Its database probe is also a small amount
of real activity each day, on top of visitors, which is what keeps a quiet project awake. If you
would rather let the project pause when nobody visits, leave `LIVE_SITE_URL` unset and restore the
project from the dashboard when you need it.

## 10. Publishing a release

When the smoke test in §8 is signed off:

```sh
pnpm db:dump                       # the state being released; copy it somewhere private
git tag -a v1.0.0 -m "First public release"
git push origin v1.0.0
gh release create v1.0.0 --title "v1.0.0" --notes-file docs/releases/v1.0.0.md
```

Later releases follow the same steps with a new note in [`docs/releases/`](releases/).
