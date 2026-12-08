import Form from "next/form";
import Link from "next/link";
import type { ReactNode } from "react";
import { ArrowLeft, Mail } from "lucide-react";
import {
  INBOX_PAGE_SIZE,
  INBOX_VIEWS,
  inboxHref,
  replyHref,
  type InboxMessage,
  type InboxQuery,
  type InboxRow,
} from "@/lib/admin/inbox";
import { reasonLabel } from "@/lib/contact/schema";
import { cn } from "@/lib/utils/cn";
import { MarkReadOnOpen, MessageActions } from "./message-actions";
import { buttonClass, fieldClass } from "./styles";
import {
  AdminPageHeader,
  EmptyState,
  formatAdminDate,
  formatAdminDateTime,
  StatusBadge,
} from "./ui";

/**
 * Admin → Messages (IA §8.4): views and search above a newest-first list; a
 * message opens beside the list on wide screens and on its own page below
 * that, with a way back. Everything here renders on the server; only the
 * triage buttons run in the browser.
 */

type Status = "unread" | "read" | "archived";

function statusOf(message: Pick<InboxMessage, "status">): Status {
  return message.status === "unread" || message.status === "archived" ? message.status : "read";
}

export function InboxHeader({ formEnabled }: { formEnabled: boolean }) {
  return (
    <>
      <AdminPageHeader
        title="Messages"
        description="What visitors send through the contact form, newest first. Opening a message marks it read."
      />
      {formEnabled ? null : (
        <p className="border-secondary/40 text-text-muted mt-6 rounded-[var(--radius-card)] border p-4 text-sm">
          The contact form is switched off on this server, so visitors see your email and links
          instead. To switch it on, set <code className="font-mono">SUPABASE_SECRET_KEY</code> in
          the server&apos;s environment and redeploy. Preview deployments never have the form.
        </p>
      )}
    </>
  );
}

export function InboxFilters({
  query,
  unread,
  className,
}: {
  query: InboxQuery;
  unread: number | null;
  className?: string;
}) {
  return (
    <div className={cn("mt-8 flex flex-wrap items-center justify-between gap-4", className)}>
      <nav aria-label="Message views">
        <ul className="border-border bg-surface flex flex-wrap gap-1 rounded-[var(--radius-control)] border p-1">
          {INBOX_VIEWS.map((view) => (
            <li key={view.value}>
              <Link
                href={inboxHref({ view: view.value, q: query.q })}
                aria-current={view.value === query.view ? "page" : undefined}
                className="text-text-muted hover:text-text aria-[current=page]:bg-accent-soft aria-[current=page]:text-text inline-flex min-h-10 items-center gap-2 rounded-md px-3 text-sm"
              >
                {view.label}
                {view.value === "unread" && unread ? (
                  <span className="bg-accent text-bg rounded-full px-1.5 font-mono text-[0.6875rem] leading-5">
                    {unread}
                  </span>
                ) : null}
              </Link>
            </li>
          ))}
        </ul>
      </nav>
      <Form action="/admin/messages" className="flex w-full max-w-sm items-center gap-2">
        {query.view === "inbox" ? null : <input type="hidden" name="view" value={query.view} />}
        <input
          key={query.q}
          name="q"
          type="search"
          defaultValue={query.q}
          maxLength={100}
          aria-label="Search messages"
          placeholder="Name, email or words"
          className={cn(fieldClass, "mt-0 min-w-0 flex-1")}
        />
        <button type="submit" className={buttonClass("secondary")}>
          Search
        </button>
      </Form>
    </div>
  );
}

export function InboxList({
  rows,
  total,
  query,
  selectedId,
}: {
  rows: InboxRow[];
  total: number;
  query: InboxQuery;
  selectedId?: string;
}) {
  if (rows.length === 0) return <EmptyInbox query={query} />;

  const first = (query.page - 1) * INBOX_PAGE_SIZE + 1;
  const last = first + rows.length - 1;
  const pages = Math.max(1, Math.ceil(total / INBOX_PAGE_SIZE));

  return (
    <div>
      <ul
        aria-label="Messages, newest first"
        className="border-border overflow-hidden rounded-[var(--radius-card)] border"
      >
        {rows.map((row) => {
          const unread = row.status === "unread";
          return (
            <li key={row.id} className="border-border border-b last:border-b-0">
              <Link
                href={inboxHref(query, row.id)}
                aria-current={row.id === selectedId ? "true" : undefined}
                className="bg-surface hover:bg-surface-raised aria-[current=true]:bg-accent-soft block p-4"
              >
                <span className="flex items-baseline justify-between gap-3">
                  <span className="flex min-w-0 items-center gap-2">
                    {unread ? (
                      <span aria-hidden="true" className="bg-accent size-2 shrink-0 rounded-full" />
                    ) : null}
                    <span
                      className={cn(
                        "truncate",
                        unread ? "text-text font-semibold" : "text-text-muted font-medium",
                      )}
                    >
                      {row.name}
                    </span>
                  </span>
                  <time dateTime={row.created_at} className="text-text-subtle shrink-0 text-xs">
                    {formatAdminDate(row.created_at)}
                  </time>
                </span>
                <span className="text-text-subtle mt-1 block text-xs">
                  {unread ? <span className="text-accent">Unread · </span> : null}
                  {row.status === "archived" ? "Archived · " : null}
                  {reasonLabel(row.reason) ?? "No reason given"}
                </span>
                <span className="text-text-muted mt-1.5 line-clamp-2 block text-sm break-words">
                  {row.preview}
                </span>
              </Link>
            </li>
          );
        })}
      </ul>
      <div className="mt-3 flex flex-wrap items-center justify-between gap-3">
        <p className="text-text-subtle text-sm">
          {first === last ? `${first}` : `${first}–${last}`} of {total}
        </p>
        {pages > 1 ? (
          <nav aria-label="Pages" className="flex gap-2">
            {query.page > 1 ? (
              <Link href={inboxHref({ ...query, page: query.page - 1 })} className={buttonClass()}>
                Newer
              </Link>
            ) : null}
            {query.page < pages ? (
              <Link href={inboxHref({ ...query, page: query.page + 1 })} className={buttonClass()}>
                Older
              </Link>
            ) : null}
          </nav>
        ) : null}
      </div>
    </div>
  );
}

function EmptyInbox({ query }: { query: InboxQuery }) {
  if (query.q) {
    return (
      <EmptyState title={`No messages match “${query.q}”`}>
        <Link
          href={inboxHref({ view: query.view })}
          className="text-accent hover:text-focus underline underline-offset-4"
        >
          Clear the search
        </Link>
      </EmptyState>
    );
  }
  switch (query.view) {
    case "unread":
      return <EmptyState title="No unread messages" />;
    case "read":
      return <EmptyState title="No read messages" />;
    case "archived":
      return (
        <EmptyState title="Nothing archived">
          Archived messages stay here until you delete them, or until they are 12 months old.
        </EmptyState>
      );
    default:
      return (
        <EmptyState title="Inbox zero">New messages from the contact form appear here.</EmptyState>
      );
  }
}

/** List and message side by side from extra-wide screens; below that, one at a time. */
export function InboxColumns({ list, detail }: { list: ReactNode; detail: ReactNode | null }) {
  return (
    <div className="mt-6 xl:grid xl:grid-cols-[minmax(0,24rem)_minmax(0,1fr)] xl:items-start xl:gap-6">
      <div className={detail ? "hidden xl:block" : undefined}>{list}</div>
      <div className={detail ? undefined : "hidden xl:block"}>
        {detail ?? (
          <div className="border-border text-text-subtle grid min-h-64 place-items-center rounded-[var(--radius-card)] border border-dashed p-8 text-center text-sm">
            Choose a message to read it here.
          </div>
        )}
      </div>
    </div>
  );
}

export function MessageDetail({ message, listHref }: { message: InboxMessage; listHref: string }) {
  const status = statusOf(message);
  const reply = replyHref(message.email);
  return (
    <>
      <Link
        href={listHref}
        className="text-text-muted hover:text-text mb-4 inline-flex min-h-11 items-center gap-2 text-sm xl:hidden"
      >
        <ArrowLeft aria-hidden="true" className="size-4" />
        All messages
      </Link>
      <article
        aria-label={`Message from ${message.name}`}
        className="border-border bg-surface rounded-[var(--radius-card)] border p-5 md:p-7"
      >
        <MarkReadOnOpen id={message.id} unread={status === "unread"} />
        <header className="flex flex-wrap items-start justify-between gap-4">
          <div className="min-w-0">
            <h2 className="text-2xl font-semibold break-words">{message.name}</h2>
            <a
              href={reply}
              className="text-accent hover:text-focus mt-1 inline-block wrap-anywhere underline underline-offset-4"
            >
              {message.email}
            </a>
          </div>
          <StatusBadge status={status} />
        </header>
        <dl className="text-text-subtle mt-4 grid gap-1 text-sm sm:grid-cols-[auto_1fr] sm:gap-x-4">
          <dt>Reason</dt>
          <dd className="text-text-muted">{reasonLabel(message.reason) ?? "Not given"}</dd>
          <dt>Received</dt>
          <dd className="text-text-muted">
            <time dateTime={message.created_at}>{formatAdminDateTime(message.created_at)}</time>
          </dd>
          {message.archived_at ? (
            <>
              <dt>Archived</dt>
              <dd className="text-text-muted">
                <time dateTime={message.archived_at}>
                  {formatAdminDateTime(message.archived_at)}
                </time>
              </dd>
            </>
          ) : null}
        </dl>
        <div className="border-border text-text mt-6 border-t pt-6 leading-relaxed break-words whitespace-pre-wrap">
          {message.message}
        </div>
        <div className="border-border mt-8 flex flex-wrap items-center gap-3 border-t pt-5">
          <a href={reply} className={buttonClass("primary")}>
            <Mail aria-hidden="true" className="size-4" />
            Reply by email
          </a>
          <MessageActions
            id={message.id}
            status={status}
            sender={message.name}
            listHref={listHref}
          />
        </div>
      </article>
    </>
  );
}
