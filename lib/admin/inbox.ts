import "server-only";
import type { Tables } from "@/lib/supabase/database.types";
import type { SupabaseServerClient } from "@/lib/supabase/server";

/**
 * The contact inbox (Admin → Messages). Reads run with the admin's session, so
 * RLS decides what comes back (private.is_admin()); nothing is cached.
 * Callers have already passed requireAdmin().
 */

export const INBOX_VIEWS = [
  { value: "inbox", label: "Inbox" },
  { value: "unread", label: "Unread" },
  { value: "read", label: "Read" },
  { value: "archived", label: "Archived" },
] as const;

export type InboxView = (typeof INBOX_VIEWS)[number]["value"];
export type InboxQuery = { view: InboxView; q: string; page: number };
export type InboxMessage = Tables<"contact_messages">;
export type InboxRow = Pick<
  InboxMessage,
  "id" | "name" | "email" | "reason" | "status" | "created_at"
> & { preview: string };

export const INBOX_PAGE_SIZE = 25;
const SEARCH_MAX = 100;
const PREVIEW_LENGTH = 160;

type SearchParams = Record<string, string | string[] | undefined>;

function first(value: string | string[] | undefined): string {
  return (Array.isArray(value) ? value[0] : value) ?? "";
}

/** Reads ?view=, ?q= and ?page=, falling back to the inbox's first page. */
export function parseInboxQuery(params: SearchParams): InboxQuery {
  const view = first(params.view);
  const page = Number.parseInt(first(params.page), 10);
  return {
    view: INBOX_VIEWS.some((option) => option.value === view) ? (view as InboxView) : "inbox",
    q: searchTerm(first(params.q)) ?? "",
    page: Number.isSafeInteger(page) && page > 1 ? page : 1,
  };
}

/** A link to the list (or to one message) that keeps the current view, search and page. */
export function inboxHref(query: Partial<InboxQuery>, id?: string): string {
  const params = new URLSearchParams();
  if (query.view && query.view !== "inbox") params.set("view", query.view);
  if (query.q) params.set("q", query.q);
  if (query.page && query.page > 1) params.set("page", String(query.page));
  const search = params.toString();
  return `/admin/messages${id ? `/${id}` : ""}${search ? `?${search}` : ""}`;
}

/**
 * The search box's text, made safe for a PostgREST filter: control
 * characters, quotes, backslashes and the wildcards * and % become spaces
 * (an underscore stays; as a one-character wildcard it still matches itself).
 */
export function searchTerm(raw: string): string | null {
  const term = raw
    .replace(/[\u0000-\u001f\u007f\\"*%]/g, " ")
    .replace(/\s+/g, " ")
    .trim()
    .slice(0, SEARCH_MAX)
    .trim();
  return term || null;
}

/** Name, email or message contains the term, ignoring case. The value is quoted, so commas and brackets are literal. */
export function searchFilter(term: string): string {
  const value = `"*${term}*"`;
  return ["name", "email", "message"].map((column) => `${column}.ilike.${value}`).join(",");
}

export async function listInbox(
  supabase: SupabaseServerClient,
  query: InboxQuery,
): Promise<{ rows: InboxRow[]; total: number }> {
  let request = supabase
    .from("contact_messages")
    .select("id, name, email, reason, status, created_at, message", { count: "exact" });
  request =
    query.view === "inbox"
      ? request.in("status", ["unread", "read"])
      : request.eq("status", query.view);
  if (query.q) request = request.or(searchFilter(query.q));

  const from = (query.page - 1) * INBOX_PAGE_SIZE;
  const { data, error, count } = await request
    .order("created_at", { ascending: false })
    .order("id")
    .range(from, from + INBOX_PAGE_SIZE - 1);
  if (error) throw new Error("Messages could not be loaded. Reload to try again.");

  return {
    rows: data.map(({ message, ...row }) => ({ ...row, preview: preview(message) })),
    total: count ?? data.length,
  };
}

export async function countUnread(supabase: SupabaseServerClient): Promise<number | null> {
  const { count, error } = await supabase
    .from("contact_messages")
    .select("id", { count: "exact", head: true })
    .eq("status", "unread");
  return error ? null : (count ?? 0);
}

export async function getInboxMessage(
  supabase: SupabaseServerClient,
  id: string,
): Promise<InboxMessage | null> {
  const { data, error } = await supabase
    .from("contact_messages")
    .select("*")
    .eq("id", id)
    .maybeSingle();
  if (error) throw new Error("The message could not be loaded. Reload to try again.");
  return data;
}

function preview(message: string): string {
  const flat = message.replace(/\s+/g, " ").trim();
  return flat.length > PREVIEW_LENGTH ? `${flat.slice(0, PREVIEW_LENGTH - 1).trimEnd()}…` : flat;
}

/**
 * A mailto: link that can only ever address the sender: everything but the @
 * is percent-encoded, so an address holding "?" or "&" can't add recipients
 * or headers.
 */
export function replyHref(email: string): string {
  const to = encodeURIComponent(email).replace(/%40/g, "@");
  return `mailto:${to}?subject=${encodeURIComponent("Re: your message")}`;
}
