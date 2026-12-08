# Contact form and inbox

**Status:** Current · **Applies to:** `/contact`, `app/api/contact/route.ts`, `lib/contact/`, Admin → Messages
**Source of truth:** `supabase/migrations/20261208190000_contact_form.sql` (insert path, rate limits,
retention) and the tests listed in §8. If this document and the code disagree, the code wins. Fix
the document, and the [privacy page](../app/%28public%29/privacy/page.tsx) with it.

## 1. What a visitor sees

- **Fields:** name, email, an optional reason (job opportunity, collaboration, freelance project,
  research discussion, something else) and a message of up to 5,000 characters. There is no phone
  number and no attachment upload.
- **Mistakes** are checked when the visitor submits. An error summary takes focus and links to each
  field, and each field shows its own error (`aria-invalid`, `aria-describedby`). Typing in a field
  clears its error.
- **"Message sent"** appears only after the server answers `201`, which it does only once the
  message is stored. Any other answer shows "Your message wasn't sent" with the reason, keeps the
  text in the form, and offers the published email address instead.
- **Without JavaScript** the form is a plain `POST`. The browser checks the required fields, and the
  route redirects (`303`) to `/contact/sent` or `/contact/not-sent`. Neither page is indexed.
- **Without the secret key** on the server, the form isn't rendered. The contact page shows the
  direct links, and Admin → Messages says how to switch the form on.

## 2. The request path

The form posts JSON to `POST /api/contact`. The route (`lib/contact/handler.ts`) runs the cheapest
checks first, and every answer but `201` means nothing was stored:

| Step | Check                                                                    | Refused with            |
| ---- | ------------------------------------------------------------------------ | ----------------------- |
| 1    | Body is JSON or form-encoded, in UTF-8                                   | `415 unsupported`       |
| 2    | `Origin` names the host the request was sent to                          | `403 forbidden`         |
| 3    | Body is at most 64 KB, declared or streamed; it parses                   | `413 too_large` / `400` |
| 4    | The hidden spam-trap field (`website`) is empty                          | `400 rejected`          |
| 5    | Fields pass `contactMessageSchema` (`lib/contact/schema.ts`)             | `422 invalid` + fields  |
| 6    | `SUPABASE_SECRET_KEY` is set, and this is not a preview deployment       | `503 unavailable`       |
| 7    | `public.submit_contact_message()`: rate limits, then the insert (§3, §4) | `429` or `503`          |

The same Zod schema runs in the form, so a visitor sees the route's messages before sending. The
route's check is the one that counts, and the table's own constraints are a third. Every response
carries `Cache-Control: no-store`. A `429` carries `Retry-After`. The server log records refusals
and failures with an error code only, never a name, an address or the message.

## 3. Abuse controls

What is in place, and what each control doesn't stop:

| Control                                 | Where        | Stops                                                                                     | Doesn't stop                                                      |
| --------------------------------------- | ------------ | ----------------------------------------------------------------------------------------- | ----------------------------------------------------------------- |
| Origin check                            | Route        | Another site's page posting through a visitor's browser                                   | Scripts outside a browser, which can send any header              |
| Format, size and field limits           | Route, table | Oversized, binary or malformed bodies; fields past the table's limits                     | Well-formed spam                                                  |
| Spam-trap field                         | Route        | Simple bots that fill in every field                                                      | Bots that render the page or are written for this form            |
| Per-sender limit: 3 an hour, 5 a day    | Database     | One source flooding the inbox                                                             | Many sources: botnets, rotating proxies                           |
| Site-wide ceiling: 20 an hour, 60 a day | Database     | A distributed flood growing the inbox without limit                                       | It also pauses the form for real visitors until the window clears |
| One narrow insert path                  | Database     | Writing to the inbox any other way: no insert policy; the function is `service_role` only | —                                                                 |

**Not in place:**

- **No challenge (CAPTCHA).** Cloudflare Turnstile is free and is the next step if spam gets past
  the trap and the limits. It loads a third-party script for everyone who opens the contact page, so
  the privacy page would have to say so. It isn't configured.
- **No content filtering** on links or keywords: real messages contain links too.
- **No email notifications.** The admin inbox is the only channel; the sidebar shows the unread
  count. Notifications can be added later, once a mail provider is chosen.

These controls slow spam down and bound the damage. They don't make the form spam-proof.

## 4. Rate limits in detail

- **Who is a sender.** The route makes a key from the visitor's address: HMAC-SHA256 with the
  secret key over `contact-rate:<address>`, as 43 base64url characters. IPv6 addresses count per
  /64, the block one household or device usually holds. An IPv4-mapped address counts as its IPv4
  address. Requests without an address share one key.
- **Where the address comes from.** `x-real-ip`, else the first `x-forwarded-for` entry. Vercel
  sets both and overwrites what a client sends. On a host without such a proxy they could be
  forged, which would defeat the per-sender limit; the site-wide ceiling would still hold.
- **The database never sees an address.** It checks that every key has the HMAC's shape, so a raw
  address can't be stored by mistake. Keys live in `private.contact_rate_events`, which no API role
  can read, not even with the secret key. They aren't linked to any message.
- **Only accepted messages count.** A refused attempt costs nothing in the database and doesn't
  extend the wait.
- **No race.** An advisory lock per sender means parallel requests can't both slip under the limit.
  The site-wide count isn't locked, so under heavy concurrency it can overshoot by a few.
- **`Retry-After`** is the time until the oldest message in the full window leaves it.
- **Rotating the secret key** resets every sender's count, because the keys no longer match.
- **Changing a limit** takes a migration that replaces the function (the constants are at its top),
  the pgTAP suite `07_contact_form`, this document, and the privacy page if its wording changes.

## 5. Data and retention

| Data                                                                 | Kept for               | Who can read it                            |
| -------------------------------------------------------------------- | ---------------------- | ------------------------------------------ |
| `contact_messages`: name, email, reason, message, status, timestamps | 12 months from arrival | The admin, through Admin → Messages (RLS)  |
| `private.contact_rate_events`: sender key, time                      | One day                | Nobody through the API; the database owner |

`private.purge_contact_data()` deletes both. The pg_cron job `purge-contact-data` runs it hourly,
at 17 minutes past. A paused Free-plan project runs no jobs; the first run after it wakes catches
up.

The [privacy page](../app/%28public%29/privacy/page.tsx) describes exactly this. Change them in the
same commit. Database backups (`pnpm db:dump`) contain messages: keep them private, and delete old
ones in line with the 12 months.

## 6. The admin inbox

- **Views:** Inbox (unread and read), Unread, Read and Archived, newest first, 25 to a page.
  Search matches the name, email or message, ignoring case. The search text is quoted, so commas
  and brackets are just text.
- **Reading:** on wide screens a message opens beside the list; below that it gets the whole page,
  with a way back. Opening an unread message marks it read. That happens after the message is on
  screen, so a prefetch never marks anything. "Mark as unread" sticks while the message stays
  open.
- **Triage:** mark as read or unread, archive, restore (back to read or unread, as it was), and
  delete after a confirmation. The admin can't edit what a sender wrote: the database grants
  `UPDATE` on `status` only.
- **Replying:** "Reply by email" opens the mail app. Everything in the address except the `@` is
  percent-encoded, so an address containing `?` or `&` can't add recipients or headers.
- **Display:** the message is plain text with its line breaks kept. It is never rendered as HTML,
  and links in it are not made clickable.
- **Unread count:** beside Messages in the sidebar, and on the dashboard, which links to the Unread
  view.

## 7. Setting it up

**Local:** `pnpm dev:local` passes the local stack's secret key, so the form works and messages land
in the local inbox. The end-to-end tests do the same.

**Hosted:**

1. `pnpm db:push --dry-run`, then `pnpm db:push`. The migration enables pg_cron and schedules the
   purge.
2. Copy the secret key (`sb_secret_…`) from Project Settings → API Keys into Vercel as
   `SUPABASE_SECRET_KEY` (Production only), then redeploy. The contact page is prerendered, so the
   form appears with the next build. Preview deployments never have the form, so a build of an
   unfinished branch can't write to the live inbox ([deployment runbook](deployment.md)).
3. To try it with `pnpm dev` against the hosted project, add the same key to `.env.local`.
4. Send a message from `/contact` and find it in Admin → Messages.

## 8. Tests

| Suite                                     | Covers                                                                                                                                          |
| ----------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------- |
| `supabase/tests/database/07_contact_form` | 25 checks: only `service_role` can insert; nobody can read the rate events; per-sender and site-wide limits and their waits; retention; the job |
| `tests/unit/contact.test.ts`              | The schema's limits and messages; origin, format, size and address handling; every route answer; inbox search, links and reply addresses        |
| `tests/e2e/contact.spec.ts`               | Sending, mistakes, failures that keep the text, the rate limit, no JavaScript, refused requests, anonymous API access, the privacy notice       |
| `tests/e2e/admin-cms.spec.ts`             | The inbox: a message arrives, is searched, read, marked unread, archived, restored and deleted; the inbox at tablet width                       |
