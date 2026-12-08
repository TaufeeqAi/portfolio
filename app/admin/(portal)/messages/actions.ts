"use server";

import { refresh } from "next/cache";
import { isId } from "@/lib/admin/mutations";
import { describeDatabaseError, failed, succeeded, type ActionResult } from "@/lib/admin/result";
import { requireAdmin } from "@/lib/auth/admin";

/**
 * Inbox triage. The admin can change a message's status and delete it, never
 * its text: the database grants UPDATE on `status` only, and RLS limits all of
 * it to admins (docs/security-model.md §3, §4). The status trigger stamps
 * read_at and archived_at. Each action re-renders the open inbox page.
 */

const NOT_FOUND = "That message no longer exists. Reload the page.";

type Status = "unread" | "read" | "archived";

async function changeStatus(
  id: string,
  status: Status,
  done: string,
  onlyFrom?: Status,
): Promise<ActionResult> {
  const { supabase } = await requireAdmin();
  if (!isId(id)) return failed(NOT_FOUND);
  let update = supabase.from("contact_messages").update({ status }).eq("id", id);
  if (onlyFrom) update = update.eq("status", onlyFrom);
  const { data, error } = await update.select("id").maybeSingle();
  if (error) return describeDatabaseError(error);
  // With `onlyFrom`, no row means the message had already moved on: nothing to do.
  if (!data) return onlyFrom ? succeeded(done) : failed(NOT_FOUND);
  refresh();
  return succeeded(done);
}

/** Opening an unread message marks it read; a message in any other state is left alone. */
export async function markMessageRead(id: string): Promise<ActionResult> {
  return changeStatus(id, "read", "Marked as read.", "unread");
}

export async function setMessageRead(id: string, read: boolean): Promise<ActionResult> {
  return read
    ? changeStatus(id, "read", "Marked as read.")
    : changeStatus(id, "unread", "Marked as unread.");
}

export async function archiveMessage(id: string): Promise<ActionResult> {
  return changeStatus(id, "archived", "Archived.");
}

/** Back to the inbox, as read or unread as it was before it was archived. */
export async function restoreMessage(id: string): Promise<ActionResult> {
  const { supabase } = await requireAdmin();
  if (!isId(id)) return failed(NOT_FOUND);
  const { data, error } = await supabase
    .from("contact_messages")
    .select("read_at")
    .eq("id", id)
    .maybeSingle();
  if (error) return describeDatabaseError(error);
  if (!data) return failed(NOT_FOUND);
  return changeStatus(id, data.read_at ? "read" : "unread", "Moved back to the inbox.");
}

export async function deleteMessage(id: string): Promise<ActionResult> {
  const { supabase } = await requireAdmin();
  if (!isId(id)) return failed(NOT_FOUND);
  const { data, error } = await supabase
    .from("contact_messages")
    .delete()
    .eq("id", id)
    .select("name")
    .maybeSingle();
  if (error) return describeDatabaseError(error);
  if (!data) return failed(NOT_FOUND);
  refresh();
  return succeeded(`The message from ${data.name} was deleted.`);
}
