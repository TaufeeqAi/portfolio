import Link from "next/link";
import type { ReactNode } from "react";
import { ArrowUpRight } from "lucide-react";
import { cn } from "@/lib/utils/cn";

type Variant = "primary" | "secondary" | "quiet";

/** Quick feedback (spec §10 --motion-quick): colour on hover, a slight press when motion is allowed. */
const base =
  "inline-flex min-h-11 items-center justify-center gap-2 rounded-full px-6 text-sm font-medium transition-[color,background-color,border-color,scale] duration-[var(--motion-quick)] ease-[var(--ease-standard)] motion-safe:active:scale-[0.98]";

const variants: Record<Variant, string> = {
  primary: "bg-accent text-bg hover:bg-focus",
  secondary: "border-border text-text hover:bg-surface-raised border",
  quiet: "text-accent hover:text-focus px-0",
};

type ButtonLinkProps = {
  href: string;
  children: ReactNode;
  variant?: Variant;
  /** Opens a different site: plain <a>, an "opens externally" icon, no referrer. */
  external?: boolean;
  className?: string;
  download?: boolean;
};

/** A link styled as a pill button (spec §15: primary, secondary). */
export function ButtonLink({
  href,
  children,
  variant = "primary",
  external = false,
  className,
  download,
}: ButtonLinkProps) {
  const classes = cn(base, variants[variant], className);
  if (external) {
    return (
      <a href={href} className={classes} rel="noreferrer" download={download}>
        {children}
        <ArrowUpRight aria-hidden="true" className="size-4" />
      </a>
    );
  }
  return (
    <Link href={href} className={classes}>
      {children}
    </Link>
  );
}

/** Inline text link to another site, with the "external" arrow. */
export function ExternalLink({
  href,
  children,
  className,
}: {
  href: string;
  children: ReactNode;
  className?: string;
}) {
  return (
    <a
      href={href}
      rel="noreferrer"
      className={cn(
        "text-accent hover:text-focus inline-flex items-center gap-1 underline-offset-4 hover:underline",
        className,
      )}
    >
      {children}
      <ArrowUpRight aria-hidden="true" className="size-3.5" />
    </a>
  );
}
