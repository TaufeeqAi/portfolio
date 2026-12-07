/**
 * Removes an account's authenticator (TOTP) factors, for an owner who lost the
 * phone or the app (security model §12). Like admin:password, it works with the
 * database owner's credentials, so only whoever holds SUPABASE_DB_URL (or runs
 * the local stack) can use it.
 *
 *   pnpm admin:reset-2fa you@example.com            hosted project
 *   pnpm admin:reset-2fa you@example.com --local    local stack
 *
 * Every session of the account is signed out too. Without an authenticator,
 * two-step sign-in is off: the password alone opens the admin until you turn it
 * on again in Admin → Settings, so run this only when you are about to sign in
 * and do that.
 */
import { connect, redact } from "./lib/db.mts";

const args = process.argv.slice(2);
const local = args.includes("--local");
const email = args.find((arg) => !arg.startsWith("--"));
if (!email) {
  console.error("usage: pnpm admin:reset-2fa <email> [--local]");
  process.exit(2);
}
const target = local ? "local stack" : "hosted project";

const client = await connect({ local }).catch((error: Error) => {
  console.error("Could not connect:", redact(error.message));
  process.exit(1);
});

let inTransaction = false;
try {
  const { rows } = await client.query<{ id: string }>(
    `select id from auth.users where lower(email) = lower($1)`,
    [email],
  );
  const user = rows[0];
  if (!user) {
    console.error(`No account with email ${email} on the ${target}.`);
    process.exitCode = 1;
  } else {
    await client.query("begin");
    inTransaction = true;
    // Challenges go with their factor; refresh tokens and AMR claims with their session.
    const factors = await client.query(`delete from auth.mfa_factors where user_id = $1`, [
      user.id,
    ]);
    const sessions = await client.query(`delete from auth.sessions where user_id = $1`, [user.id]);
    await client.query("commit");
    inTransaction = false;
    console.log(
      `Removed ${factors.rowCount ?? 0} authenticator factor(s) and signed out ${sessions.rowCount ?? 0} session(s) of ${email} on the ${target}.`,
    );
    console.log(
      "Two-step sign-in is now off for this account: sign in at /admin/login and turn it on again in Settings.",
    );
  }
} catch (error) {
  if (inTransaction) await client.query("rollback").catch(() => undefined);
  console.error(`Failed: ${redact((error as Error).message)}`);
  process.exitCode = 1;
} finally {
  await client.end();
}
