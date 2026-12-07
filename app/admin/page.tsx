import type { Metadata } from "next";
import { Suspense } from "react";
import { requireAdmin } from "@/lib/auth/admin";
import { signOut } from "./actions";

export const metadata: Metadata = { title: "Dashboard" };

export default function AdminDashboardPage() {
  return (
    <main id="main" className="mx-auto w-full max-w-[1240px] flex-1 px-5 py-12 md:px-10">
      <Suspense fallback={<p className="text-text-muted">Checking your session…</p>}>
        <Dashboard />
      </Suspense>
    </main>
  );
}

async function Dashboard() {
  const { supabase, email } = await requireAdmin();

  const [projectsResult, unreadResult] = await Promise.all([
    supabase.from("projects").select("status"),
    supabase
      .from("contact_messages")
      .select("id", { count: "exact", head: true })
      .eq("status", "unread"),
  ]);

  const statuses = projectsResult.data?.map((project) => project.status) ?? [];
  const stats = [
    { label: "Published projects", value: statuses.filter((s) => s === "published").length },
    { label: "Drafts", value: statuses.filter((s) => s === "draft").length },
    { label: "Unread messages", value: unreadResult.count ?? 0 },
  ];

  return (
    <>
      <header className="border-border flex flex-wrap items-center justify-between gap-4 border-b pb-6">
        <div>
          <p className="text-accent font-mono text-xs tracking-[0.16em] uppercase">Admin</p>
          <h1 className="mt-2 text-3xl font-semibold">Dashboard</h1>
        </div>
        <div className="flex items-center gap-4 text-sm">
          <span className="text-text-muted">{email}</span>
          <form action={signOut}>
            <button type="submit" className="border-border min-h-11 rounded-full border px-5 py-2">
              Sign out
            </button>
          </form>
        </div>
      </header>

      <ul className="mt-8 grid gap-4 sm:grid-cols-3">
        {stats.map((stat) => (
          <li
            key={stat.label}
            className="border-border bg-surface rounded-[var(--radius-card)] border p-5"
          >
            <p className="text-text-subtle text-sm">{stat.label}</p>
            <p className="font-display mt-2 text-3xl font-semibold">{stat.value}</p>
          </li>
        ))}
      </ul>

      {projectsResult.error || unreadResult.error ? (
        <p role="alert" className="text-danger mt-6 text-sm">
          Some figures could not be loaded.
        </p>
      ) : null}

      <p className="text-text-subtle mt-10 text-sm">
        Content editing (projects, profile, skills, media, inbox) arrives in Phase 6.
      </p>
    </>
  );
}
