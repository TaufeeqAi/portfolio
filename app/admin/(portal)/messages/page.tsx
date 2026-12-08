import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { Suspense } from "react";
import { InboxColumns, InboxFilters, InboxHeader, InboxList } from "@/components/admin/inbox";
import { AdminMain, AdminSkeleton } from "@/components/admin/ui";
import {
  countUnread,
  inboxHref,
  INBOX_PAGE_SIZE,
  listInbox,
  parseInboxQuery,
} from "@/lib/admin/inbox";
import { requireAdmin } from "@/lib/auth/admin";
import { isContactFormEnabled } from "@/lib/contact/store";

export const metadata: Metadata = { title: "Messages" };

export default function MessagesPage({ searchParams }: PageProps<"/admin/messages">) {
  return (
    <AdminMain>
      <Suspense fallback={<AdminSkeleton rows={5} />}>
        <Inbox searchParams={searchParams} />
      </Suspense>
    </AdminMain>
  );
}

async function Inbox({
  searchParams,
}: {
  searchParams: PageProps<"/admin/messages">["searchParams"];
}) {
  const { supabase } = await requireAdmin();
  const query = parseInboxQuery(await searchParams);
  const [{ rows, total }, unread] = await Promise.all([
    listInbox(supabase, query),
    countUnread(supabase),
  ]);

  // Past the last page (after deleting, say): go to the last one there is.
  if (rows.length === 0 && query.page > 1 && total > 0) {
    redirect(inboxHref({ ...query, page: Math.ceil(total / INBOX_PAGE_SIZE) }));
  }

  const list = <InboxList rows={rows} total={total} query={query} />;
  return (
    <>
      <InboxHeader formEnabled={isContactFormEnabled()} />
      <InboxFilters query={query} unread={unread} />
      {rows.length === 0 ? (
        <div className="mt-6">{list}</div>
      ) : (
        <InboxColumns list={list} detail={null} />
      )}
    </>
  );
}
