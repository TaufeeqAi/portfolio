import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { MoveButtons } from "@/components/admin/action-buttons";
import { ConfirmAction } from "@/components/admin/confirm-action";
import { buttonClass } from "@/components/admin/styles";
import {
  AdminMain,
  AdminPageHeader,
  AdminSkeleton,
  EmptyState,
  StatusBadge,
} from "@/components/admin/ui";
import { getAdminSettings } from "@/lib/admin/data";
import { requireAdmin } from "@/lib/auth/admin";
import { parseSiteSettings } from "@/lib/content/settings";
import { formatMonthRange } from "@/lib/dates";
import { deleteExperience, reorderExperience } from "./actions";

export const metadata: Metadata = { title: "Experience" };

const LIST_LIMIT = 200;

export default function ExperiencePage() {
  return (
    <AdminMain>
      <Suspense fallback={<AdminSkeleton rows={4} />}>
        <ExperienceList />
      </Suspense>
    </AdminMain>
  );
}

async function ExperienceList() {
  const { supabase } = await requireAdmin();
  const [{ data: entries, error }, settingsRows] = await Promise.all([
    supabase
      .from("experience")
      .select("id, role_title, organization, start_date, end_date, is_current, status")
      .order("sort_order")
      .order("start_date", { ascending: false })
      .limit(LIST_LIMIT),
    getAdminSettings(supabase),
  ]);
  if (error) throw new Error("Experience could not be loaded. Reload to try again.");
  const pageOn = parseSiteSettings(settingsRows).sections.experience;
  const published = entries.filter((entry) => entry.status === "published").length;
  const ids = entries.map((entry) => entry.id);

  return (
    <>
      <AdminPageHeader
        title="Experience"
        description="Published roles appear on the Experience page, in this order."
        actions={
          <Link href="/admin/experience/new" className={buttonClass("primary")}>
            Add role
          </Link>
        }
      />

      <p
        className="border-border bg-surface text-text-muted mt-8 rounded-[var(--radius-card)] border p-4 text-sm"
        role="note"
      >
        {pageOn ? (
          published > 0 ? (
            <>The Experience page is on and in the navigation.</>
          ) : (
            <>The Experience page is switched on, but it stays hidden until a role is published.</>
          )
        ) : (
          <>
            The Experience page is switched off, so published roles aren&apos;t shown yet. Turn it
            on in{" "}
            <Link
              href="/admin/settings"
              className="text-accent hover:text-focus underline underline-offset-4"
            >
              Settings
            </Link>{" "}
            when you&apos;re ready.
          </>
        )}
      </p>

      {entries.length === 0 ? (
        <div className="mt-8">
          <EmptyState title="No roles yet">
            Add genuine roles only; the page stays hidden until one is published.
          </EmptyState>
        </div>
      ) : (
        <ol
          aria-label="Roles in page order"
          className="border-border mt-8 overflow-hidden rounded-[var(--radius-card)] border"
        >
          {entries.map((entry, index) => {
            const label = `${entry.role_title} · ${entry.organization}`;
            return (
              <li
                key={entry.id}
                className="border-border bg-surface flex flex-wrap items-center gap-x-5 gap-y-3 border-b p-4 last:border-b-0"
              >
                <div className="min-w-0 flex-1 basis-64">
                  <Link
                    href={`/admin/experience/${entry.id}`}
                    className="hover:text-accent font-medium"
                  >
                    {label}
                  </Link>
                  <p className="text-text-subtle mt-1 font-mono text-xs">
                    {formatMonthRange(entry.start_date, entry.end_date, entry.is_current)}
                  </p>
                </div>
                <StatusBadge
                  status={
                    entry.status === "published"
                      ? "published"
                      : entry.status === "archived"
                        ? "archived"
                        : "draft"
                  }
                />
                <MoveButtons ids={ids} index={index} label={label} action={reorderExperience} />
                <ConfirmAction
                  label="Delete…"
                  title="Delete this role?"
                  confirmLabel="Delete role"
                  pendingLabel="Deleting…"
                  triggerVariant="quiet"
                  action={deleteExperience.bind(null, entry.id)}
                >
                  <p>
                    “{label}” is removed for good. To hide it but keep it, set its status to
                    Archived instead.
                  </p>
                </ConfirmAction>
              </li>
            );
          })}
        </ol>
      )}
      {entries.length >= LIST_LIMIT ? (
        <p className="text-text-subtle mt-6 text-sm">Showing the first {LIST_LIMIT} roles.</p>
      ) : null}
    </>
  );
}
