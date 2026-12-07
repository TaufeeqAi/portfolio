/**
 * Sets a new password for an account, with no email involved: for an owner who
 * forgot the password, or after a suspected compromise (security model §13).
 * Like admin:grant, it works with the database owner's credentials, so only
 * whoever holds SUPABASE_DB_URL (or runs the local stack) can use it.
 *
 *   pnpm admin:password you@example.com            hosted project
 *   pnpm admin:password you@example.com --local    local stack; creates the account if missing
 *
 * The password is typed twice at a hidden prompt, never passed as an argument.
 * It is hashed on this machine (bcrypt, as Supabase Auth does), so the plaintext
 * never reaches the database or its logs. Every existing session of the account
 * is signed out; an access token already issued lasts until it expires (an hour
 * at most).
 */
import { createClient } from "@supabase/supabase-js";
import { connect, redact } from "./lib/db.mts";
import { hashPassword, passwordProblem, readNewPassword } from "./lib/password.mts";
import { readLocalStack } from "./lib/supabase-cli.mts";

/** A problem to report as is: no stack trace, nothing to redact. */
class UsageError extends Error {}

const args = process.argv.slice(2);
const local = args.includes("--local");
const email = args.find((arg) => !arg.startsWith("--"));
if (!email) {
  console.error("usage: pnpm admin:password <email> [--local]");
  process.exit(2);
}
const target = local ? "local stack" : "hosted project";

const client = await connect({ local }).catch((error: Error) => {
  console.error("Could not connect:", redact(error.message));
  process.exit(1);
});

let inTransaction = false;
try {
  const { rows } = await client.query<{
    id: string;
    confirmed: boolean;
    banned: boolean;
    is_admin: boolean;
  }>(
    `select u.id,
            u.email_confirmed_at is not null as confirmed,
            coalesce(u.banned_until > now(), false) as banned,
            a.user_id is not null as is_admin
       from auth.users u left join public.admin_users a on a.user_id = u.id
      where lower(u.email) = lower($1)`,
    [email],
  );
  const user = rows[0];
  if (!user && !local) {
    throw new UsageError(
      `No account with email ${email} on the hosted project. Create it in Supabase → Authentication → Users → Add user.`,
    );
  }

  console.log(
    user
      ? `Setting a new password for ${email} on the ${target}.`
      : `${email} has no account on the local stack yet; it will be created.`,
  );
  const { password, confirmation } = await readNewPassword();
  const problem = passwordProblem(password, confirmation);
  if (problem) throw new UsageError(problem);

  if (user) {
    const encrypted = await hashPassword(password);
    await client.query("begin");
    inTransaction = true;
    await client.query(
      `update auth.users set encrypted_password = $1, updated_at = now() where id = $2`,
      [encrypted, user.id],
    );
    // Refresh tokens belong to sessions and are deleted with them.
    const signedOut = await client.query(`delete from auth.sessions where user_id = $1`, [user.id]);
    await client.query("commit");
    inTransaction = false;
    console.log(`Password updated. Signed out ${signedOut.rowCount ?? 0} existing session(s).`);
    if (!user.confirmed) {
      console.warn("warning: this account's email isn't confirmed, so it can't sign in yet.");
    }
    if (user.banned) console.warn("warning: this account is banned, so it can't sign in.");
  } else {
    // Local only. The Auth admin API (with the stack's demo secret key) creates a
    // complete, confirmed account, identity rows included, which plain SQL wouldn't.
    const stack = readLocalStack();
    if (!stack) {
      throw new UsageError(
        "The local Supabase stack isn't running. Start it with `pnpm db:start`.",
      );
    }
    const auth = createClient(stack.apiUrl, stack.secretKey, {
      auth: { persistSession: false, autoRefreshToken: false },
    }).auth.admin;
    const { error } = await auth.createUser({ email, password, email_confirm: true });
    if (error) throw new Error(error.message);
    console.log(`Created ${email} on the local stack.`);
  }

  if (!user?.is_admin) {
    console.log(`Next, give it admin access: pnpm admin:grant ${email}${local ? " --local" : ""}`);
  }
} catch (error) {
  if (inTransaction) await client.query("rollback").catch(() => undefined);
  console.error(
    error instanceof UsageError ? error.message : `Failed: ${redact((error as Error).message)}`,
  );
  process.exitCode = 1;
} finally {
  await client.end();
}
