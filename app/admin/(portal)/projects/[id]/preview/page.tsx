import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { Eye } from "lucide-react";
import { GuardedLink } from "@/components/admin/guarded-link";
import { AdminSkeleton } from "@/components/admin/ui";
import { CaseStudyArticle } from "@/components/projects/case-study-article";
import { idSchema } from "@/lib/admin/schemas";
import { requireAdmin } from "@/lib/auth/admin";
import { PROJECT_COLUMNS, toProject } from "@/lib/content/mappers";
import { getSiteSettings } from "@/lib/content/queries";
import { getSupabasePublicEnv } from "@/lib/supabase/env";

export const metadata: Metadata = { title: "Preview" };

/**
 * The case study exactly as the public page renders it, from the saved draft.
 * Private: it lives under /admin (signed-in admin, never indexed, never cached)
 * and reads through the admin's own session, so drafts never touch a public route.
 */
export default function ProjectPreviewPage({ params }: PageProps<"/admin/projects/[id]/preview">) {
  return (
    <main id="main" className="min-w-0">
      <Suspense
        fallback={
          <div className="px-5 py-8 md:px-8">
            <AdminSkeleton rows={4} />
          </div>
        }
      >
        <Preview params={params} />
      </Suspense>
    </main>
  );
}

async function Preview({
  params,
}: {
  params: PageProps<"/admin/projects/[id]/preview">["params"];
}) {
  const { id } = await params;
  const { supabase } = await requireAdmin();
  if (!idSchema.safeParse(id).success) notFound();

  const [{ data, error }, settings] = await Promise.all([
    supabase.from("projects").select(`${PROJECT_COLUMNS}, status`).eq("id", id).maybeSingle(),
    getSiteSettings(),
  ]);
  if (error) throw new Error("The preview could not be loaded. Reload to try again.");
  if (!data) notFound();
  const project = toProject(data, getSupabasePublicEnv().url);

  return (
    <>
      <div
        role="note"
        className="border-secondary/40 bg-secondary/10 sticky top-0 z-30 flex flex-wrap items-center justify-between gap-3 border-b px-5 py-3 text-sm md:px-8"
      >
        <p className="flex items-center gap-2">
          <Eye aria-hidden="true" className="text-secondary size-4" />
          <span>
            <strong className="font-medium">Preview</strong> ·{" "}
            {data.status === "published"
              ? "this version is live."
              : `${data.status}, not public. This is how it will look once published.`}
          </span>
        </p>
        <GuardedLink
          href={`/admin/projects/${id}`}
          className="text-accent hover:text-focus inline-flex min-h-11 items-center"
        >
          Back to the editor
        </GuardedLink>
      </div>
      <CaseStudyArticle
        project={project}
        universe={settings.sections.universe && project.sceneConfig !== null}
      />
    </>
  );
}
