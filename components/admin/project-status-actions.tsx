"use client";

import { useRouter } from "next/navigation";
import { ArrowUpRight, Eye } from "lucide-react";
import {
  archiveProject,
  deleteProject,
  publishProject,
  restoreProject,
  unpublishProject,
} from "@/app/admin/(portal)/projects/actions";
import type { ChecklistItem } from "@/lib/admin/checklist";
import { ActionButton } from "./action-buttons";
import { ConfirmAction } from "./confirm-action";
import { GuardedLink } from "./guarded-link";
import { buttonClass } from "./styles";
import { useHasUnsavedChanges } from "./unsaved-changes";

/**
 * Lifecycle controls in the editor header: preview, publish (behind the
 * checklist and a confirmation), unpublish, archive, restore and delete.
 * Publishing uses the saved version, so the dialog warns about unsaved edits.
 *
 * Every control has a stable key. The set changes with the status, and without
 * keys React would reuse one confirmation for another in the same position: a
 * Delete dialog opened just before a status change could turn into Archive.
 */
export function ProjectStatusActions({
  id,
  title,
  slug,
  status,
  checklist,
}: {
  id: string;
  title: string;
  slug: string;
  status: string;
  checklist: ChecklistItem[];
}) {
  const router = useRouter();
  const unsaved = useHasUnsavedChanges();
  const missing = checklist.filter((item) => item.required && !item.done);
  const recommended = checklist.filter((item) => !item.required && !item.done);

  const preview = (
    <GuardedLink
      key="preview"
      href={`/admin/projects/${id}/preview`}
      className={buttonClass("secondary")}
    >
      <Eye aria-hidden="true" className="size-4" />
      Preview
    </GuardedLink>
  );

  const remove = (
    <ConfirmAction
      key="delete"
      label="Delete…"
      title={`Delete “${title}” permanently?`}
      confirmLabel="Delete project"
      pendingLabel="Deleting…"
      action={async () => {
        const result = await deleteProject(id);
        if (result.ok) router.replace("/admin/projects");
        return result;
      }}
    >
      <p>
        The project, its gallery and its skill links are removed, along with image files nothing
        else uses. This can&apos;t be undone. To hide it but keep it, archive it instead.
      </p>
    </ConfirmAction>
  );

  if (status === "archived") {
    return (
      <>
        {preview}
        <ActionButton key="restore" action={() => restoreProject(id)} pendingLabel="Restoring…">
          Restore as draft
        </ActionButton>
        {remove}
      </>
    );
  }

  const archive = (
    <ConfirmAction
      key="archive"
      label="Archive…"
      title={`Archive “${title}”?`}
      confirmLabel="Archive"
      pendingLabel="Archiving…"
      variant="secondary"
      action={() => archiveProject(id)}
    >
      <p>
        {status === "published"
          ? "It comes off the site straight away, along with its page and its links in the technical focus. "
          : ""}
        Archived projects stay here, and you can restore them as drafts at any time.
      </p>
    </ConfirmAction>
  );

  if (status === "published") {
    return (
      <>
        <a
          key="live"
          href={`/projects/${slug}`}
          target="_blank"
          rel="noreferrer"
          className={buttonClass("secondary")}
        >
          View live <ArrowUpRight aria-hidden="true" className="size-4" />
          <span className="sr-only">(opens in a new tab)</span>
        </a>
        {preview}
        <ConfirmAction
          key="unpublish"
          label="Unpublish…"
          title={`Unpublish “${title}”?`}
          confirmLabel="Unpublish"
          pendingLabel="Unpublishing…"
          variant="secondary"
          action={() => unpublishProject(id)}
        >
          <p>
            The case study leaves the site straight away and becomes a private draft. Its address,
            /projects/{slug}, will return “not found”.
          </p>
        </ConfirmAction>
        {archive}
      </>
    );
  }

  return (
    <>
      {preview}
      <ConfirmAction
        key="publish"
        label="Publish…"
        title={`Publish “${title}”?`}
        confirmLabel="Publish"
        pendingLabel="Publishing…"
        variant="primary"
        disabled={missing.length > 0}
        action={() => publishProject(id)}
      >
        <p>
          It goes live at /projects/{slug} and joins the home page and the work directory straight
          away.
        </p>
        {unsaved ? (
          <p className="text-danger">
            You have unsaved changes. Publishing uses the last saved version: cancel and save first
            to include them.
          </p>
        ) : null}
        {recommended.length > 0 ? (
          <p>
            Recommended but optional:{" "}
            {recommended.map((item) => item.label.toLowerCase()).join("; ")}.
          </p>
        ) : null}
      </ConfirmAction>
      {archive}
      {remove}
    </>
  );
}
