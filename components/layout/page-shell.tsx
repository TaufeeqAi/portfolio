import type { ReactNode } from "react";

/** Standard content container for skeleton pages (Phase 5 replaces content). */
export function PageShell({
  eyebrow,
  title,
  children,
}: {
  eyebrow?: string;
  title: string;
  children?: ReactNode;
}) {
  return (
    <div className="mx-auto w-full max-w-[1240px] px-5 py-20 md:px-10 lg:px-16">
      {eyebrow ? (
        <p className="text-accent mb-4 font-mono text-xs tracking-[0.16em] uppercase">{eyebrow}</p>
      ) : null}
      <h1 className="text-4xl font-semibold sm:text-5xl">{title}</h1>
      <div className="text-text-muted mt-8 max-w-[68ch]">{children}</div>
    </div>
  );
}
