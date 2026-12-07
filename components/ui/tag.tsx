import { cn } from "@/lib/utils/cn";

export function Tag({ children, className }: { children: string; className?: string }) {
  return (
    <span
      className={cn(
        "border-border bg-bg-soft text-text-muted inline-flex items-center rounded-full border px-3 py-1 font-mono text-xs leading-5",
        className,
      )}
    >
      {children}
    </span>
  );
}

export function TagList({
  tags,
  label,
  className,
}: {
  tags: string[];
  /** Accessible name for the list, e.g. "Technologies". */
  label: string;
  className?: string;
}) {
  if (tags.length === 0) return null;
  return (
    <ul aria-label={label} className={cn("flex flex-wrap gap-2", className)}>
      {tags.map((tag) => (
        <li key={tag}>
          <Tag>{tag}</Tag>
        </li>
      ))}
    </ul>
  );
}
