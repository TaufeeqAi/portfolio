import { spawnSync } from "node:child_process";
import { existsSync } from "node:fs";
import path from "node:path";

/**
 * How to spawn the Supabase CLI without a shell, so arguments such as a database
 * URL are never parsed by cmd.exe or sh. On Windows an npm-installed CLI is a
 * .cmd shim that Node refuses to spawn directly; its launcher is a plain Node
 * script, so run that with the current Node binary instead.
 */
export function supabaseCli(): { command: string; prefixArgs: string[] } {
  if (process.platform !== "win32") return { command: "supabase", prefixArgs: [] };

  for (const dir of (process.env.PATH ?? "").split(path.delimiter).filter(Boolean)) {
    const exe = path.join(dir, "supabase.exe"); // scoop or a standalone binary
    if (existsSync(exe)) return { command: exe, prefixArgs: [] };

    const launchers = [
      path.join(dir, "node_modules", "supabase", "dist", "supabase.js"), // npm -g
      path.join(dir, "..", "supabase", "dist", "supabase.js"), // node_modules/.bin
    ];
    const launcher = launchers.find((candidate) => existsSync(candidate));
    if (existsSync(path.join(dir, "supabase.cmd")) && launcher) {
      return { command: process.execPath, prefixArgs: [launcher] };
    }
  }

  throw new Error(
    "Supabase CLI not found on PATH. Install it: https://supabase.com/docs/guides/local-development/cli/getting-started",
  );
}

export type LocalStack = { apiUrl: string; publishableKey: string; secretKey: string };

/**
 * The running local stack's API URL and keys. They are fixed demo values that only
 * work against 127.0.0.1. Returns null when the stack is stopped or Docker isn't running.
 */
export function readLocalStack(): LocalStack | null {
  const { command, prefixArgs } = supabaseCli();
  const status = spawnSync(command, [...prefixArgs, "status", "-o", "json"], {
    encoding: "utf8",
    shell: false,
  });
  try {
    const json = JSON.parse(status.stdout) as Record<string, unknown>;
    const { API_URL: apiUrl, PUBLISHABLE_KEY: publishableKey, SECRET_KEY: secretKey } = json;
    if (
      typeof apiUrl === "string" &&
      typeof publishableKey === "string" &&
      typeof secretKey === "string"
    ) {
      return { apiUrl, publishableKey, secretKey };
    }
  } catch {
    // Not JSON: the stack isn't running.
  }
  return null;
}
