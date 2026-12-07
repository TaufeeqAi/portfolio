import type { Metadata } from "next";
import { Suspense } from "react";
import { MoveButtons } from "@/components/admin/action-buttons";
import { ConfirmAction } from "@/components/admin/confirm-action";
import { EntryRow } from "@/components/admin/entry-row";
import { SocialLinkForm } from "@/components/admin/social-link-form";
import {
  AdminMain,
  AdminPageHeader,
  AdminSection,
  AdminSkeleton,
  EmptyState,
  StatusBadge,
} from "@/components/admin/ui";
import { requireAdmin } from "@/lib/auth/admin";
import {
  createSocialLink,
  deleteSocialLink,
  reorderSocialLinks,
  updateSocialLink,
} from "./actions";

export const metadata: Metadata = { title: "Social links" };

const LIST_LIMIT = 50;

export default function SocialLinksPage() {
  return (
    <AdminMain>
      <Suspense fallback={<AdminSkeleton rows={3} />}>
        <SocialLinkList />
      </Suspense>
    </AdminMain>
  );
}

async function SocialLinkList() {
  const { supabase } = await requireAdmin();
  const { data: links, error } = await supabase
    .from("social_links")
    .select("id, label, url, icon_key, is_visible")
    .order("sort_order")
    .order("label")
    .limit(LIST_LIMIT);
  if (error) throw new Error("Links could not be loaded. Reload to try again.");
  const ids = links.map((link) => link.id);

  return (
    <>
      <AdminPageHeader
        title="Social links"
        description="Visible links appear in the footer, on the Contact page and on the résumé, in this order."
      />

      {links.length === 0 ? (
        <div className="mt-8">
          <EmptyState title="No links yet">Add GitHub and LinkedIn below.</EmptyState>
        </div>
      ) : (
        <ol
          aria-label="Links in page order"
          className="border-border mt-8 overflow-hidden rounded-[var(--radius-card)] border"
        >
          {links.map((link, index) => (
            <EntryRow
              key={link.id}
              name={link.label}
              title={link.label}
              meta={<span className="font-mono text-xs break-all">{link.url}</span>}
              controls={
                <>
                  <StatusBadge status={link.is_visible ? "visible" : "hidden"} />
                  <MoveButtons
                    ids={ids}
                    index={index}
                    label={link.label}
                    action={reorderSocialLinks}
                  />
                  <ConfirmAction
                    label="Delete…"
                    title={`Delete the “${link.label}” link?`}
                    confirmLabel="Delete link"
                    pendingLabel="Deleting…"
                    triggerVariant="quiet"
                    action={deleteSocialLink.bind(null, link.id)}
                  >
                    <p>
                      It&apos;s removed for good. To keep it but hide it, untick “Show on the site”
                      instead.
                    </p>
                  </ConfirmAction>
                </>
              }
            >
              <SocialLinkForm
                link={link}
                action={updateSocialLink.bind(null, link.id)}
                label={`Edit ${link.label}`}
              />
            </EntryRow>
          ))}
        </ol>
      )}

      <AdminSection title="Add a link" id="add-link" className="mt-10">
        <SocialLinkForm link={null} action={createSocialLink} label="Add a link" />
      </AdminSection>
    </>
  );
}
