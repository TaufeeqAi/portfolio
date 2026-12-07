import { readFileSync } from "node:fs";
import pg from "pg";

export const LOCAL_DB_URL = "postgresql://postgres:postgres@127.0.0.1:54322/postgres";

/**
 * Connects to the local stack (--local) or the hosted project (SUPABASE_DB_URL
 * from .env.local). Never logs the connection string.
 *
 * TLS: Supabase's pooler certificate is issued by Supabase's own CA. Set
 * SUPABASE_DB_CA_CERT to the downloaded CA file (Project Settings → Database →
 * SSL Configuration) to verify the server; otherwise the connection is
 * encrypted but the server certificate is not verified.
 */
export async function connect({ local }: { local: boolean }): Promise<pg.Client> {
  if (!local) loadEnvLocal();
  const connectionString = local ? LOCAL_DB_URL : process.env.SUPABASE_DB_URL;
  if (!connectionString) throw new Error("SUPABASE_DB_URL is not set in .env.local");

  const caPath = process.env.SUPABASE_DB_CA_CERT;
  const ssl = local
    ? false
    : caPath
      ? { ca: readFileSync(caPath, "utf8"), rejectUnauthorized: true }
      : { rejectUnauthorized: false };

  if (!local && !caPath) {
    console.warn("note: TLS server certificate not verified (set SUPABASE_DB_CA_CERT to verify)");
  }

  const client = new pg.Client({ connectionString, ssl });
  await client.connect();
  return client;
}

export function loadEnvLocal(): void {
  try {
    process.loadEnvFile(".env.local");
  } catch {
    throw new Error(".env.local not found — copy .env.example and fill it in");
  }
}

export function redact(message: string): string {
  return message.replace(/postgres(ql)?:\/\/\S+/g, "<redacted-connection-string>");
}
