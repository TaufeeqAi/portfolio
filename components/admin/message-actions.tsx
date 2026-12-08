"use client";

import { useRouter } from "next/navigation";
import { useEffect, useRef } from "react";
import {
  archiveMessage,
  deleteMessage,
  markMessageRead,
  restoreMessage,
  setMessageRead,
} from "@/app/admin/(portal)/messages/actions";
import { ActionButton } from "./action-buttons";
import { ConfirmAction } from "./confirm-action";

type Status = "unread" | "read" | "archived";

/**
 * Opening an unread message marks it read, once per message. It runs as an
 * effect, after the message is on screen, so a prefetch never marks anything;
 * and "Mark as unread" afterwards sticks, because the same message isn't
 * marked again while it stays open.
 */
export function MarkReadOnOpen({ id, unread }: { id: string; unread: boolean }) {
  const handled = useRef<string | null>(null);
  useEffect(() => {
    if (handled.current === id) return;
    handled.current = id;
    if (unread) void markMessageRead(id).catch(() => undefined);
  }, [id, unread]);
  return null;
}

/** Triage for one message. Deleting asks first, then returns to the list. */
export function MessageActions({
  id,
  status,
  sender,
  listHref,
}: {
  id: string;
  status: Status;
  sender: string;
  listHref: string;
}) {
  const router = useRouter();
  return (
    <>
      {status === "archived" ? (
        <ActionButton action={() => restoreMessage(id)} pendingLabel="Restoring…">
          Restore to inbox
        </ActionButton>
      ) : (
        <>
          <ActionButton
            action={() => setMessageRead(id, status === "unread")}
            pendingLabel="Saving…"
          >
            {status === "unread" ? "Mark as read" : "Mark as unread"}
          </ActionButton>
          <ActionButton action={() => archiveMessage(id)} pendingLabel="Archiving…">
            Archive
          </ActionButton>
        </>
      )}
      <ConfirmAction
        label="Delete…"
        title="Delete this message?"
        confirmLabel="Delete message"
        pendingLabel="Deleting…"
        triggerVariant="quiet"
        action={async () => {
          const result = await deleteMessage(id);
          if (result.ok) router.replace(listHref);
          return result;
        }}
      >
        <p>
          The message from {sender} is removed for good. Archive it instead to keep it out of the
          inbox.
        </p>
      </ConfirmAction>
    </>
  );
}
