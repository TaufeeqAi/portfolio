# Recovery notes

What to do when something is lost or broken, and what has to exist beforehand for that to work.
Deployment itself is in the [runbook](deployment.md); what to do when a secret leaks is in the
[security model](security-model.md#13-incident-response).

## 1. Where everything lives

| What                                   | Lives in             | Second copy                                      | Lost if                                         |
| -------------------------------------- | -------------------- | ------------------------------------------------ | ----------------------------------------------- |
| Code, migrations, seed, tests          | GitHub               | every clone                                      | —                                               |
| Media library (`content/media`)        | GitHub               | every clone; re-uploaded by `pnpm media:sync`    | —                                               |
| Content: projects, profile, experience | Supabase database    | `backups/<time>/data.sql` from `pnpm db:dump`    | the project is lost and there is no recent dump |
| Contact messages                       | Supabase database    | the same file                                    | the same                                        |
| Images and PDF uploaded in the admin   | Supabase Storage     | `backups/<time>/storage/` from `pnpm db:dump`    | the same                                        |
| Admin account and its authenticator    | Supabase Auth        | none: recreated by hand                          | —                                               |
| Admin allowlist (`admin_users`)        | Supabase database    | none: `pnpm admin:grant` rewrites it             | —                                               |
| Environment variables                  | Vercel, `.env.local` | each other; the Supabase dashboard is the source | —                                               |
| Deployments                            | Vercel               | rebuilt from `main` at any time                  | —                                               |

Supabase keeps no backups on the Free plan, and its database backups never include Storage files on
any plan. `pnpm db:dump` is the only backup of this site's content.

## 2. Backing up

```sh
pnpm db:dump
```

It needs Docker running and `SUPABASE_DB_URL` in `.env.local`, and only reads from the hosted
project. It writes a folder under `backups/`:

- `schema.sql`: the structure, for reference. A restore rebuilds structure from the migrations.
- `data.sql`: every row of every public table except the admin allowlist.
- `storage/<bucket>/<name>`: every uploaded file under its stored name, and `manifest.json` listing
  them.

`backups/` is gitignored because `data.sql` contains contact messages. Copy each backup somewhere
private that is not this laptop.

Take one before every migration push, before publishing a release, and once a month while the site
is live. Uploading a new résumé or gallery image is also a reason: until the next dump, Storage
holds the only copy.

## 3. Something is wrong on the live site

| Situation                                       | Do this                                                                                                                                                                                          |
| ----------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| The latest deployment is broken                 | Vercel → Deployments → the previous production deployment → Instant Rollback. Fix, push, then promote the new deployment by hand: after a rollback Vercel no longer moves the domain on its own. |
| A build fails                                   | Read the build log. The usual causes are a missing environment variable or a database that can't be reached (paused, or a wrong key). The site keeps serving the last good deployment meanwhile. |
| A content edit was wrong                        | Fix it in the admin area. For a deleted entry, find its rows in the latest `data.sql` and run those `INSERT` statements in Supabase → SQL Editor.                                                |
| A migration broke something                     | Write a new migration that corrects it and push that. Migrations are never edited or removed after they have been pushed. If rows were lost, restore them from the dump taken before the push.   |
| Pages show old content after an edit            | Save the entry again in the admin area, which refreshes its pages. If that does not help, redeploy from Vercel → Deployments → Redeploy.                                                         |
| The contact form says the message can't be sent | Check Vercel → Logs for the reason. Then: is `SUPABASE_SECRET_KEY` set for Production, is the Supabase project paused, has a rate limit been reached ([contact form notes](contact-form.md))?    |
| `pnpm check:live` or the scheduled check fails  | Each failed line names what it found. Run `pnpm check:hosted` as well to see whether the database is reachable.                                                                                  |

## 4. The Supabase project is paused

Free projects pause after a week of low activity ([runbook §9](deployment.md#9-free-tier-limits)).

1. Supabase dashboard → the project → Restore. It takes a few minutes.
2. `pnpm check:hosted`, then `pnpm check:live https://<address>`.
3. If a deployment failed while the project was paused, redeploy it.

Nothing is lost by a pause. Messages that visitors tried to send during it were refused, and the
form told them so.

## 5. The Supabase project is gone

Deleted, past its restore window, or being moved to another account or region.

1. Create a new project. Choose the region you want the site's server next to, and note its
   project URL, publishable key, secret key and session-pooler connection string.
2. Put the new values in `.env.local`.
3. `pnpm db:push`, without `--include-seed`: the structure, policies, buckets and scheduled job come
   from the migrations.
4. Load the rows. The file disables triggers while loading, so rows return exactly as they were:

   ```sh
   psql "<session-pooler URI>" -v ON_ERROR_STOP=1 -f backups/<time>/data.sql
   ```

   Without `psql`, paste the file into Supabase → SQL Editor.

5. Upload the files. In Supabase → Storage, open each bucket and upload the contents of
   `backups/<time>/storage/<bucket>/`, keeping every file's name. The content rows refer to files
   by bucket and name, so a renamed file is a broken image.
6. Supabase → Authentication: switch email sign-ups off, set the Site URL
   ([runbook §5](deployment.md#5-supabase-project-once)), and add the owner's account under Users.
7. `pnpm admin:grant <email>`, then `pnpm check:hosted` and `pnpm check:links`.
8. Update the three Supabase variables on Vercel, and the function region in `vercel.json` if the
   region changed. Redeploy.
9. Sign in, turn two-step sign-in on again, and run the smoke test
   ([runbook §8](deployment.md#8-production-smoke-test)).

The database part of this procedure was rehearsed on 2026-12-07: a hosted export was loaded into a
freshly migrated database, and row counts and content checksums matched. The Storage part has been
exported from the hosted project but not yet restored into a new one.

## 6. The Vercel project is gone

Nothing of value lives only on Vercel. Import the repository again and follow
[runbook §3 and §4](deployment.md#3-vercel-project-once). The values come from the Supabase
dashboard and `.env.local`.

## 7. The laptop or `.env.local` is gone

| Value                                       | Where to get it again                                                                               |
| ------------------------------------------- | --------------------------------------------------------------------------------------------------- |
| `NEXT_PUBLIC_SUPABASE_URL`, publishable key | Supabase → Project Settings → API and API Keys                                                      |
| `SUPABASE_SECRET_KEY`                       | Supabase → Project Settings → API Keys. If the old laptop may be in someone else's hands, rotate it |
| `SUPABASE_DB_URL`                           | Supabase → Connect → Session pooler. Reset the database password first for the same reason          |
| The admin password                          | `pnpm admin:password <email>`                                                                       |
| The authenticator                           | `pnpm admin:reset-2fa <email>`, then set it up again in Admin → Settings                            |

Backups kept only on that laptop are gone with it, which is why §2 says to copy them elsewhere.

## 8. The domain lapses or is lost

The site stays reachable at `https://<project>.vercel.app`. Remove `NEXT_PUBLIC_SITE_URL` from
Vercel (or set it to that address), set the same address as the Supabase Site URL, and redeploy, so
canonical links and social cards stop pointing at a domain you no longer control. Then update the
links on the résumé and on social profiles.
