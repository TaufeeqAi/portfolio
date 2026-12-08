import type { Metadata } from "next";
import Image from "next/image";
import Link from "next/link";
import { Suspense } from "react";
import { FileText } from "lucide-react";
import { ConfirmAction } from "@/components/admin/confirm-action";
import {
  AdminMain,
  AdminPageHeader,
  AdminSection,
  AdminSkeleton,
  EmptyState,
  formatAdminDate,
  StatusBadge,
} from "@/components/admin/ui";
import { requireAdmin } from "@/lib/auth/admin";
import { publicStorageUrl, type StorageBucket } from "@/lib/storage";
import { getSupabasePublicEnv } from "@/lib/supabase/env";
import type { SupabaseServerClient } from "@/lib/supabase/server";
import { deleteStoredFile } from "./actions";

export const metadata: Metadata = { title: "Media" };

/** Files listed per bucket; folders are followed two levels deep. */
const FILE_LIMIT = 1000;
const FOLDER_LIMIT = 20;

type StoredFile = {
  bucket: StorageBucket;
  path: string;
  size: number | null;
  type: string | null;
  createdAt: string | null;
};

type Usage = { label: string; href: string };

export default function MediaPage() {
  return (
    <AdminMain>
      <Suspense fallback={<AdminSkeleton rows={6} />}>
        <MediaLibrary />
      </Suspense>
    </AdminMain>
  );
}

async function listBucket(
  supabase: SupabaseServerClient,
  bucket: StorageBucket,
): Promise<{ files: StoredFile[]; truncated: boolean }> {
  const files: StoredFile[] = [];
  const folders = [""];
  let listed = 0;
  let truncated = false;
  while (folders.length > 0) {
    const prefix = folders.shift()!;
    if (++listed > FOLDER_LIMIT) {
      truncated = true;
      break;
    }
    const { data, error } = await supabase.storage.from(bucket).list(prefix, {
      limit: FILE_LIMIT,
      sortBy: { column: "created_at", order: "desc" },
    });
    if (error) throw new Error("Files could not be listed. Reload to try again.");
    for (const entry of data) {
      const path = prefix ? `${prefix}/${entry.name}` : entry.name;
      if (!entry.id) {
        // A folder (files outside the CMS, such as test uploads).
        if (prefix.split("/").length < 2) folders.push(path);
        continue;
      }
      if (entry.name === ".emptyFolderPlaceholder") continue;
      if (files.length >= FILE_LIMIT) {
        truncated = true;
        break;
      }
      const metadata = (entry.metadata ?? {}) as { size?: unknown; mimetype?: unknown };
      files.push({
        bucket,
        path,
        size: typeof metadata.size === "number" ? metadata.size : null,
        type: typeof metadata.mimetype === "string" ? metadata.mimetype : null,
        createdAt: entry.created_at ?? null,
      });
    }
  }
  return { files, truncated };
}

/** Where each file is used, keyed "bucket:path" (the same rule the delete guard applies). */
async function loadUsage(supabase: SupabaseServerClient): Promise<Map<string, Usage[]>> {
  const [projects, media, profile] = await Promise.all([
    supabase.from("projects").select("id, title, cover_path").not("cover_path", "is", null),
    supabase.from("project_media").select("storage_path, project_id, projects (title)"),
    supabase.from("profile").select("avatar_path, resume_path").eq("id", 1).maybeSingle(),
  ]);
  if (projects.error || media.error || profile.error) {
    throw new Error("File usage could not be checked. Reload to try again.");
  }

  const usage = new Map<string, Usage[]>();
  const add = (bucket: StorageBucket, path: string | null, entry: Usage) => {
    if (!path) return;
    const key = `${bucket}:${path}`;
    usage.set(key, [...(usage.get(key) ?? []), entry]);
  };
  for (const project of projects.data) {
    add("project-media", project.cover_path, {
      label: `Cover of “${project.title}”`,
      href: `/admin/projects/${project.id}`,
    });
  }
  for (const item of media.data) {
    add("project-media", item.storage_path, {
      label: `Image in “${item.projects?.title ?? "a project"}”`,
      href: `/admin/projects/${item.project_id}`,
    });
  }
  add("site-assets", profile.data?.avatar_path ?? null, {
    label: "Profile photo",
    href: "/admin/profile",
  });
  add("site-assets", profile.data?.resume_path ?? null, {
    label: "Résumé PDF",
    href: "/admin/profile",
  });
  return usage;
}

function formatBytes(size: number | null): string {
  if (size === null) return "size unknown";
  if (size < 1024) return `${size} B`;
  if (size < 1024 * 1024) return `${Math.round(size / 1024)} KB`;
  return `${(size / 1024 / 1024).toFixed(1)} MB`;
}

async function MediaLibrary() {
  const { supabase } = await requireAdmin();
  const [projectMedia, siteAssets, usage] = await Promise.all([
    listBucket(supabase, "project-media"),
    listBucket(supabase, "site-assets"),
    loadUsage(supabase),
  ]);
  const { url } = getSupabasePublicEnv();
  const all = [...projectMedia.files, ...siteAssets.files];
  const unused = all.filter((file) => !usage.has(`${file.bucket}:${file.path}`)).length;

  const sections = [
    {
      id: "media-projects",
      title: "Project images",
      description: "Covers, screenshots and diagrams. Upload them from a project's editor.",
      ...projectMedia,
    },
    {
      id: "media-site",
      title: "Profile files",
      description: "Your photo and the résumé PDF. Upload them on the Profile page.",
      ...siteAssets,
    },
  ];

  return (
    <>
      <AdminPageHeader
        title="Media"
        description={
          <>
            Every uploaded file and where it&apos;s used. A file in use can&apos;t be deleted:
            remove it from its page first. {all.length} file{all.length === 1 ? "" : "s"}
            {unused > 0 ? `, ${unused} unused` : ""}.
          </>
        }
      />
      <div className="mt-8 grid gap-8">
        {sections.map((section) => (
          <AdminSection
            key={section.id}
            id={section.id}
            title={section.title}
            description={section.description}
          >
            {section.files.length === 0 ? (
              <EmptyState title="No files yet" />
            ) : (
              <ul className="border-border overflow-hidden rounded-[var(--radius-card)] border">
                {section.files.map((file) => {
                  const usedBy = usage.get(`${file.bucket}:${file.path}`) ?? [];
                  const fileUrl = publicStorageUrl(url, file.bucket, file.path);
                  const isImage = file.type?.startsWith("image/") ?? false;
                  return (
                    <li
                      key={file.path}
                      className="border-border flex flex-wrap items-center gap-x-5 gap-y-3 border-b p-4 last:border-b-0"
                    >
                      <div className="border-border bg-bg-soft relative flex size-16 shrink-0 items-center justify-center overflow-hidden rounded-[var(--radius-control)] border">
                        {isImage ? (
                          <Image src={fileUrl} alt="" fill sizes="4rem" className="object-cover" />
                        ) : (
                          <FileText aria-hidden="true" className="text-text-subtle size-6" />
                        )}
                      </div>
                      <div className="min-w-0 flex-1 basis-56">
                        <a
                          href={fileUrl}
                          target="_blank"
                          rel="noreferrer"
                          className="hover:text-accent font-mono text-sm break-all"
                        >
                          {file.path}
                        </a>
                        <p className="text-text-subtle mt-1 text-xs">
                          {formatBytes(file.size)} · uploaded {formatAdminDate(file.createdAt)}
                        </p>
                        {usedBy.length > 0 ? (
                          <ul className="mt-2 flex flex-wrap gap-x-4 gap-y-1 text-sm">
                            {usedBy.map((entry) => (
                              <li key={entry.label}>
                                <Link
                                  href={entry.href}
                                  className="text-accent hover:text-focus underline underline-offset-4"
                                >
                                  {entry.label}
                                </Link>
                              </li>
                            ))}
                          </ul>
                        ) : null}
                      </div>
                      <StatusBadge status={usedBy.length > 0 ? "in use" : "unused"} />
                      <ConfirmAction
                        label="Delete…"
                        title="Delete this file?"
                        confirmLabel="Delete file"
                        pendingLabel="Deleting…"
                        triggerVariant="quiet"
                        disabled={usedBy.length > 0}
                        action={deleteStoredFile.bind(null, file.bucket, file.path)}
                      >
                        <p className="font-mono break-all">{file.path}</p>
                        <p>It isn&apos;t used by any page. Deleting it can&apos;t be undone.</p>
                      </ConfirmAction>
                    </li>
                  );
                })}
              </ul>
            )}
            {section.truncated ? (
              <p className="text-text-subtle mt-4 text-sm">Showing the first {FILE_LIMIT} files.</p>
            ) : null}
          </AdminSection>
        ))}
      </div>
    </>
  );
}
