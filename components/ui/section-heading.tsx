import type { CSSProperties, ReactNode } from "react";
import { cn } from "@/lib/utils/cn";

export function Eyebrow({
  children,
  className,
  style,
}: {
  children: ReactNode;
  className?: string;
  style?: CSSProperties;
}) {
  return (
    <p
      className={cn("text-accent font-mono text-xs tracking-[0.16em] uppercase", className)}
      style={style}
    >
      {children}
    </p>
  );
}

/**
 * Eyebrow + heading + optional intro. `id` lets the section use aria-labelledby.
 * `reveal` marks it for a scroll reveal (components/motion/scroll-reveal.tsx).
 */
export function SectionHeading({
  id,
  eyebrow,
  title,
  intro,
  level = 2,
  reveal = false,
  className,
}: {
  id?: string;
  eyebrow?: string;
  title: string;
  intro?: ReactNode;
  level?: 1 | 2;
  reveal?: boolean;
  className?: string;
}) {
  const Heading = level === 1 ? "h1" : "h2";
  return (
    <div data-reveal={reveal ? "" : undefined} className={cn("max-w-[68ch]", className)}>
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
