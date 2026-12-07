import { parseProse } from "@/lib/prose";
import { cn } from "@/lib/utils/cn";

/** Renders stored plain text as paragraphs and bullet lists (never as HTML). */
export function Prose({ text, className }: { text: string; className?: string }) {
  const blocks = parseProse(text);
  if (blocks.length === 0) return null;
  return (
    <div className={cn("text-text-muted max-w-[68ch] space-y-5 text-[1.0625rem]", className)}>
      {blocks.map((block, index) =>
        block.type === "list" ? (
          <ul key={index} className="marker:text-accent list-disc space-y-2 pl-5">
            {block.items.map((item, itemIndex) => (
              <li key={itemIndex} className="pl-1">
                {item}
              </li>
            ))}
          </ul>
        ) : (
          <p key={index}>{block.text}</p>
        ),
      )}
    </div>
  );
}
