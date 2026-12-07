import type { ReactNode } from "react";
import { cn } from "@/lib/utils/cn";

export function Eyebrow({ children, className }: { children: ReactNode; className?: string }) {
  return (
    <p className={cn("text-accent font-mono text-xs tracking-[0.16em] uppercase", className)}>
      {children}
    </p>
  );
}

/** Eyebrow + heading + optional intro. `id` lets the section use aria-labelledby. */
export function SectionHeading({
  id,
  eyebrow,
  title,
  intro,
  level = 2,
  className,
}: {
  id?: string;
  eyebrow?: string;
  title: string;
  intro?: ReactNode;
  level?: 1 | 2;
  className?: string;
}) {
  const Heading = level === 1 ? "h1" : "h2";
  return (
    <div className={cn("max-w-[68ch]", className)}>
      {eyebrow ? <Eyebrow className="mb-4">{eyebrow}</Eyebrow> : null}
      <Heading
        id={id}
        className={
          level === 1
            ? "text-[clamp(2.5rem,5vw,4rem)] font-semibold"
            : "text-[clamp(2rem,3.2vw,3.25rem)] font-semibold"
        }
      >
        {title}
      </Heading>
      {intro ? (
        <div className="text-text-muted mt-5 text-lg leading-relaxed text-pretty">{intro}</div>
      ) : null}
    </div>
  );
}
