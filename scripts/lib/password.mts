import { stdin, stdout } from "node:process";
import { hash } from "bcryptjs";

/** Matches the hosted Auth setting (security model §6). */
export const MIN_PASSWORD_LENGTH = 12;
/** bcrypt reads only the first 72 bytes, and Supabase Auth rejects longer passwords. */
export const MAX_PASSWORD_BYTES = 72;

/** Why a new password can't be used, or null when it can. */
export function passwordProblem(password: string, confirmation: string): string | null {
  if (password !== confirmation) return "The two entries don't match.";
  if (password !== password.trim()) return "Remove the spaces at the start or end.";
  if ([...password].length < MIN_PASSWORD_LENGTH) {
    return `Use at least ${MIN_PASSWORD_LENGTH} characters.`;
  }
  if (Buffer.byteLength(password, "utf8") > MAX_PASSWORD_BYTES) {
    return `Use at most ${MAX_PASSWORD_BYTES} bytes; bcrypt would ignore the rest.`;
  }
  return null;
}

/**
 * Hashes the way Supabase Auth does (bcrypt, cost 10), on this machine, so the
 * plaintext never travels to the database or into its logs.
 */
export function hashPassword(password: string): Promise<string> {
  return hash(password, 10);
}

/**
 * Reads the new password twice. In a terminal it is typed at a hidden prompt;
 * piped input (automation) supplies it on the first two lines. It is never taken
 * from the command line, where it would land in shell history.
 */
export async function readNewPassword(): Promise<{ password: string; confirmation: string }> {
  if (!stdin.isTTY) {
    const [password = "", confirmation = ""] = (await readAll()).split(/\r?\n/);
    return { password, confirmation };
  }
  const password = await readHidden("New password: ");
  const confirmation = await readHidden("Type it again: ");
  return { password, confirmation };
}

function readAll(): Promise<string> {
  return new Promise((resolve, reject) => {
    let data = "";
    stdin.setEncoding("utf8");
    stdin.on("data", (chunk: string) => (data += chunk));
    stdin.on("end", () => resolve(data));
    stdin.on("error", reject);
  });
}

type KeyResult = { value: string; done: boolean; cancelled: boolean };

/**
 * Applies a chunk of raw terminal input to a hidden prompt's value: Enter
 * finishes, Ctrl+C or Ctrl+D cancels, Backspace removes one character (not one
 * UTF-16 unit), and escape sequences such as arrow keys are ignored.
 */
export function applyKeys(value: string, chunk: string): KeyResult {
  if (chunk.startsWith("\u001b")) return { value, done: false, cancelled: false };
  let next = value;
  for (const char of chunk) {
    if (char === "\r" || char === "\n") return { value: next, done: true, cancelled: false };
    if (char === "\u0003" || char === "\u0004") return { value: next, done: true, cancelled: true };
    if (char === "\u007f" || char === "\b") next = Array.from(next).slice(0, -1).join("");
    else if (char >= " ") next += char;
  }
  return { value: next, done: false, cancelled: false };
}

function readHidden(prompt: string): Promise<string> {
  return new Promise((resolve, reject) => {
    let value = "";
    const finish = (error?: Error) => {
      stdin.off("data", onData);
      stdin.setRawMode(false);
      stdin.pause();
      stdout.write("\n");
      if (error) reject(error);
      else resolve(value);
    };
    const onData = (chunk: string) => {
      const result = applyKeys(value, chunk);
      value = result.value;
      if (result.cancelled) finish(new Error("Cancelled."));
      else if (result.done) finish();
    };
    stdout.write(prompt);
    stdin.setRawMode(true);
    stdin.setEncoding("utf8");
    stdin.resume();
    stdin.on("data", onData);
  });
}
