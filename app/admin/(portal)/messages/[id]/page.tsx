import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import {
  InboxColumns,
  InboxFilters,
  InboxHeader,
  InboxList,
  MessageDetail,
} from "@/components/admin/inbox";
import { AdminMain, AdminSkeleton } from "@/components/admin/ui";
import {
  countUnread,
  getInboxMessage,
  inboxHref,
  listInbox,
  parseInboxQuery,
} from "@/lib/admin/inbox";
import { isId } from "@/lib/admin/mutations";
import { requireAdmin } from "@/lib/auth/admin";
import { isContactFormEnabled } from "@/lib/contact/store";

export const metadata: Metadata = { title: "Message" };

export default function MessagePage({ params, searchParams }: PageProps<"/admin/messages/[id]">) {
  return (
    <AdminMain>
      <Suspense fallback={<AdminSkeleton rows={5} />}>
        <Message params={params} searchParams={searchParams} />
      </Suspense>
    </AdminMain>
  );
}

async function Message({
  params,
  searchParams,
}: Pick<PageProps<"/admin/messages/[id]">, "params" | "searchParams">) {
  const { supabase } = await requireAdmin();
  const [{ id }, rawQuery] = await Promise.all([params, searchParams]);
  if (!isId(id)) notFound();
  const query = parseInboxQuery(rawQuery);

  const [message, { rows, total }, unread] = await Promise.all([
    getInboxMessage(supabase, id),
    listInbox(supabase, query),
    countUnread(supabase),
  ]);
  if (!message) notFound();

  return (
    <>
      <InboxHeader formEnabled={isContactFormEnabled()} />
      <InboxFilters query={query} unread={unread} className="hidden xl:flex" />
      <InboxColumns
        list={<InboxList rows={rows} total={total} query={query} selectedId={id} />}
        detail={<MessageDetail message={message} listHref={inboxHref(query)} />}
      />
    </>
  );
}
