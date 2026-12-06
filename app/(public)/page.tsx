import Link from "next/link";
import { projects } from "@/lib/content/projects";
import { site } from "@/lib/site";

export default function HomePage() {
  return (
    <>
      <section className="mx-auto w-full max-w-[1240px] px-5 pt-24 pb-20 md:px-10 lg:px-16">
        <p className="text-accent mb-6 font-mono text-xs tracking-[0.16em] uppercase">
          AI Engineer / Agentic AI / Full-Stack AI
        </p>
        <h1 className="max-w-[14ch] text-[clamp(2.5rem,5.2vw,5.5rem)] font-semibold">
          Building intelligent systems, agents, and real-time AI applications.
        </h1>
        <p className="text-text-muted mt-8 max-w-[60ch] text-lg">{site.description}</p>
        <div className="mt-10 flex flex-wrap gap-3">
          <Link
            href="/projects"
            className="bg-accent text-bg rounded-full px-6 py-3 text-sm font-medium"
          >
            Explore selected work
          </Link>
          <Link
            href="/resume"
            className="border-border rounded-full border px-6 py-3 text-sm font-medium"
          >
            Download résumé
          </Link>
        </div>
      </section>

      <section
        aria-labelledby="work-heading"
        className="mx-auto w-full max-w-[1240px] px-5 pb-24 md:px-10 lg:px-16"
      >
        <h2 id="work-heading" className="text-3xl font-semibold">
          Selected engineering work
        </h2>
        <ul className="mt-10 grid gap-5 md:grid-cols-2">
          {projects.map((project) => (
            <li key={project.slug}>
              <Link
                href={`/projects/${project.slug}`}
                className="border-border bg-surface hover:bg-surface-raised block h-full rounded-[var(--radius-card)] border p-6 transition-colors duration-[var(--motion-standard)]"
              >
                <p className="text-text-subtle font-mono text-xs tracking-[0.14em] uppercase">
                  {project.category}
                </p>
                <h3 className="mt-3 text-2xl font-semibold">{project.title}</h3>
                <p className="text-text-muted mt-3">{project.tagline}</p>
                <span className="text-accent mt-5 inline-block text-sm">View case study →</span>
              </Link>
            </li>
          ))}
        </ul>
      </section>
    </>
  );
}
