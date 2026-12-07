/**
 * Controlled admin provisioning (plan Phase 4.3). There is no API path to the
 * admin allowlist; this script writes it with the database owner's credentials.
 *
 *   pnpm admin:grant --list                 list auth users and their admin status
 *   pnpm admin:grant you@example.com        grant admin to an existing auth user
 *   pnpm admin:grant you@example.com --revoke
 *   add --local to target the local Supabase stack instead of the hosted project
 *
 * Create the account first in Supabase → Authentication → Users → Add user.
 */
import { connect, redact } from "./lib/db.mts";

const args = process.argv.slice(2);
const local = args.includes("--local");
const list = args.includes("--list");
const revoke = args.includes("--revoke");
const email = args.find((arg) => !arg.startsWith("--"));

if (!list && !email) {
  console.error("usage: pnpm admin:grant <email> [--revoke] [--local] | --list [--local]");
  process.exit(2);
}

const client = await connect({ local }).catch((error: Error) => {
  console.error("Could not connect:", redact(error.message));
  process.exit(1);
});

try {
  const target = local ? "local stack" : "hosted project";
  if (list) {
    const { rows } = await client.query<{
      email: string | null;
      confirmed: boolean;
      is_admin: boolean;
    }>(
      `select u.email, u.email_confirmed_at is not null as confirmed, a.user_id is not null as is_admin
         from auth.users u left join public.admin_users a on a.user_id = u.id
        order by u.created_at`,
    );
    console.log(`Auth users on ${target}: ${rows.length}`);
    for (const row of rows) {
      console.log(
        `  ${row.email ?? "(no email)"}  confirmed=${row.confirmed}  admin=${row.is_admin}`,
      );
    }
  } else if (revoke) {
    const { rowCount } = await client.query(
      `delete from public.admin_users a using auth.users u
        where a.user_id = u.id and lower(u.email) = lower($1)`,
      [email],
    );
    console.log(
      rowCount ? `Revoked admin for ${email} on ${target}.` : `${email} was not an admin.`,
    );
  } else {
    const user = await client.query<{ id: string; confirmed: boolean }>(
      `select id, email_confirmed_at is not null as confirmed from auth.users where lower(email) = lower($1)`,
      [email],
    );
    const found = user.rows[0];
    if (!found) {
      console.error(`No auth user with email ${email} on ${target}. Create it first.`);
      process.exitCode = 1;
    } else {
      await client.query(
        `insert into public.admin_users (user_id) values ($1) on conflict (user_id) do nothing`,
        [found.id],
      );
      console.log(`Admin access granted to ${email} on ${target}.`);
      if (!found.confirmed) console.warn("warning: this account's email is not confirmed yet.");
    }
  }
} catch (error) {
  console.error("Failed:", redact((error as Error).message));
  process.exitCode = 1;
} finally {
  await client.end();
}
