import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { AdminSkeleton } from "@/components/admin/ui";
import { ConstellationPoster } from "@/components/home/constellation-poster";
import { UniverseExperience } from "@/components/universe/universe-experience";
import { idSchema } from "@/lib/admin/schemas";
import { requireAdmin } from "@/lib/auth/admin";
import { toUniverseProject, UNIVERSE_COLUMNS } from "@/lib/content/mappers";
import { getSupabasePublicEnv } from "@/lib/supabase/env";
import { universeNodes } from "@/lib/universe/nodes";
import { parseSelection } from "@/lib/universe/selection";

export const metadata: Metadata = { title: "3D preview" };

/**
 * The project's saved 3D architecture in the real universe scene, before it is
 * public. Private like the case-study preview: under /admin, read through the
 * admin's own session, never cached. Only this project is in it.
 */
export default function ProjectUniversePreviewPage({
  params,
  searchParams,
}: PageProps<"/admin/projects/[id]/universe">) {
  return (
    <main id="main" className="min-w-0">
      <Suspense
        fallback={
          <div className="px-5 py-8 md:px-8">
            <AdminSkeleton rows={4} />
          </div>
        }
      >
        <Preview params={params} searchParams={searchParams} />
      </Suspense>
    </main>
  );
}

async function Preview({
  params,
  searchParams,
}: Pick<PageProps<"/admin/projects/[id]/universe">, "params" | "searchParams">) {
  const { id } = await params;
  const { supabase } = await requireAdmin();
  if (!idSchema.safeParse(id).success) notFound();

  const [{ data, error }, query] = await Promise.all([
    supabase.from("projects").select(`${UNIVERSE_COLUMNS}, status`).eq("id", id).maybeSingle(),
    searchParams,
  ]);
  if (error) throw new Error("The preview could not be loaded. Reload to try again.");
  if (!data) notFound();
  const project = toUniverseProject(data, getSupabasePublicEnv().url);
  const config = project.sceneConfig;

  // The preview opens on the project's pipeline unless the URL asks for something else.
  const asked = parseSelection(query, [
    { slug: project.slug, stageIds: config?.stages.map((stage) => stage.id) ?? null },
  ]);
  const initial = asked.project ? asked : { project: config ? project.slug : null, stage: null };
  const nodes = universeNodes([project]);

  return (
    <UniverseExperience
      projects={[
        {
          slug: project.slug,
          title: project.title,
          category: project.category,
          tagline: project.tagline,
          href: `/admin/projects/${id}/preview`,
          config,
        },
      ]}
      nodes={nodes}
      initial={initial}
      poster={<ConstellationPoster nodes={nodes} />}
      basePath={`/admin/projects/${id}/universe`}
      exitHref={`/admin/projects/${id}`}
      badge={data.status === "published" ? "Preview · published" : `Preview · ${data.status}`}
    />
  );
}
