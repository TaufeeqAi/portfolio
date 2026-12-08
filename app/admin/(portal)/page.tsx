import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { CircleAlert, CircleCheck } from "lucide-react";
import { AdminMain, AdminPageHeader, AdminSection, AdminSkeleton } from "@/components/admin/ui";
import { buttonClass } from "@/components/admin/styles";
import { missingRequired, publishChecklist } from "@/lib/admin/checklist";
import { getAdminSettings, listAdminProjects } from "@/lib/admin/data";
import { requireAdmin } from "@/lib/auth/admin";
import { parseSiteSettings } from "@/lib/content/settings";

export const metadata: Metadata = { title: "Dashboard" };

export default function AdminDashboardPage() {
  return (
    <AdminMain>
      <Suspense fallback={<AdminSkeleton rows={3} />}>
        <Dashboard />
      </Suspense>
    </AdminMain>
  );
}

type Check = { label: string; done: boolean; href: string; detail?: string };

async function Dashboard() {
  const { supabase } = await requireAdmin();

  const [projects, unread, profile, education, skills, links, experience, settingsRows] =
    await Promise.all([
      listAdminProjects(supabase),
      supabase
        .from("contact_messages")
        .select("id", { count: "exact", head: true })
        .eq("status", "unread"),
      supabase
        .from("profile")
        .select("bio, contact_email, avatar_path, resume_path")
        .eq("id", 1)
        .maybeSingle(),
      supabase
        .from("education")
        .select("id", { count: "exact", head: true })
        .eq("is_visible", true),
      supabase.from("skills").select("id", { count: "exact", head: true }).eq("is_visible", true),
      supabase
        .from("social_links")
        .select("id", { count: "exact", head: true })
        .eq("is_visible", true),
      supabase
        .from("experience")
        .select("id", { count: "exact", head: true })
        .eq("status", "published"),
      getAdminSettings(supabase),
    ]);

  const published = projects.filter((project) => project.status === "published");
  const drafts = projects.filter((project) => project.status === "draft");
  const archived = projects.filter((project) => project.status === "archived");
  const settings = parseSiteSettings(settingsRows);
  const someFiguresMissing = [unread, profile, education, skills, links, experience].some(
    (result) => result.error,
  );

  const stats: { label: string; value: number; href?: string }[] = [
    { label: "Published projects", value: published.length },
    { label: "Drafts", value: drafts.length },
    { label: "Archived", value: archived.length },
    { label: "Unread messages", value: unread.count ?? 0, href: "/admin/messages?view=unread" },
  ];

  const withoutCover = published.filter((project) => !project.cover_path).length;
  const checks: Check[] = [
    {
      label: "At least one published case study",
      done: published.length > 0,
      href: "/admin/projects",
    },
    {
      label: "Every published case study has a cover image",
      done: published.length > 0 && withoutCover === 0,
      href: "/admin/projects",
      detail: withoutCover > 0 ? `${withoutCover} without one` : undefined,
    },
    { label: "Profile photo", done: Boolean(profile.data?.avatar_path), href: "/admin/profile" },
    { label: "Résumé PDF", done: Boolean(profile.data?.resume_path), href: "/admin/profile" },
    { label: "Contact email", done: Boolean(profile.data?.contact_email), href: "/admin/profile" },
    {
      label: "About-page biography",
      done: Boolean(profile.data?.bio.trim()),
      href: "/admin/profile",
    },
    { label: "Education listed", done: (education.count ?? 0) > 0, href: "/admin/education" },
    {
      label: "Skills in the technical focus",
      done: (skills.count ?? 0) > 0,
      href: "/admin/skills",
    },
    { label: "Social links", done: (links.count ?? 0) > 0, href: "/admin/social-links" },
  ];
  if (settings.sections.experience && (experience.count ?? 0) === 0) {
    checks.push({
      label: "The Experience page is switched on but has no published entry",
      done: false,
      href: "/admin/experience",
      detail: "It stays hidden until one is published",
    });
  }
  const doneCount = checks.filter((check) => check.done).length;

  return (
    <>
      <AdminPageHeader
        title="Dashboard"
        description="What's live, what's in progress, and what the site still needs."
        actions={
          <Link href="/admin/projects/new" className={buttonClass("primary")}>
            New project
          </Link>
        }
      />

      <ul className="mt-8 grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        {stats.map((stat) => {
          const content = (
            <>
              <p className="text-text-subtle text-sm">{stat.label}</p>
              <p className="font-display mt-2 text-3xl font-semibold">{stat.value}</p>
            </>
          );
          return (
            <li key={stat.label}>
              {stat.href ? (
                <Link
                  href={stat.href}
                  className="border-border bg-surface hover:bg-surface-raised block h-full rounded-[var(--radius-card)] border p-5 transition-colors duration-[var(--motion-quick)]"
                >
                  {content}
                </Link>
              ) : (
                <div className="border-border bg-surface h-full rounded-[var(--radius-card)] border p-5">
                  {content}
                </div>
              )}
            </li>
          );
        })}
      </ul>

      {someFiguresMissing ? (
        <p role="alert" className="text-danger mt-6 text-sm">
          Some figures could not be loaded. Reload to try again.
        </p>
      ) : null}

      <div className="mt-8 grid gap-6 xl:grid-cols-2">
        <AdminSection
          id="completeness"
          title="Content completeness"
          description={`${doneCount} of ${checks.length} done.`}
        >
          <ul className="grid gap-1">
            {checks.map((check) => (
              <li key={check.label}>
                <Link
                  href={check.href}
                  className="hover:bg-surface-raised flex min-h-11 items-center gap-3 rounded-[var(--radius-control)] px-2 py-2 text-sm"
                >
                  {check.done ? (
                    <CircleCheck aria-hidden="true" className="text-accent size-4 shrink-0" />
                  ) : (
                    <CircleAlert aria-hidden="true" className="text-secondary size-4 shrink-0" />
                  )}
                  <span className="sr-only">{check.done ? "Done:" : "To do:"}</span>
                  <span className={check.done ? "text-text-muted" : "text-text"}>
                    {check.label}
                    {check.detail ? (
                      <span className="text-text-subtle"> · {check.detail}</span>
                    ) : null}
                  </span>
                </Link>
              </li>
            ))}
          </ul>
        </AdminSection>

        <AdminSection
          id="drafts"
          title="Drafts in progress"
          description="Required publishing items done, per draft."
        >
          {drafts.length === 0 ? (
            <p className="text-text-muted text-sm">
              No drafts.{" "}
              <Link
                href="/admin/projects/new"
                className="text-accent hover:text-focus underline underline-offset-4"
              >
                Start a new project
              </Link>
              .
            </p>
          ) : (
            <ul className="grid gap-1">
              {drafts.map((project) => {
                const items = publishChecklist(project).filter((item) => item.required);
                const missing = missingRequired(items).length;
                return (
                  <li key={project.id}>
                    <Link
                      href={`/admin/projects/${project.id}`}
                      className="hover:bg-surface-raised flex min-h-11 items-center justify-between gap-4 rounded-[var(--radius-control)] px-2 py-2 text-sm"
                    >
                      <span className="text-text truncate">{project.title}</span>
                      <span
                        className={
                          missing === 0 ? "text-accent shrink-0" : "text-text-subtle shrink-0"
                        }
                      >
                        {missing === 0
                          ? "Ready to publish"
                          : `${items.length - missing} of ${items.length} ready`}
                      </span>
                    </Link>
                  </li>
                );
              })}
            </ul>
          )}
        </AdminSection>
      </div>
    </>
  );
}
