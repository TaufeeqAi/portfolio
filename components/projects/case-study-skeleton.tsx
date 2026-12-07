import { ChevronRight } from "lucide-react";
import { Breadcrumb } from "@/components/ui/breadcrumb";
import { Container } from "@/components/ui/container";
import { cn } from "@/lib/utils/cn";

function Bar({ className }: { className?: string }) {
  return (
    <div className={cn("bg-surface-raised rounded-md motion-safe:animate-pulse", className)} />
  );
}

/** Paragraph lines of uneven length, so the placeholder reads as text. */
const LINES = ["w-full", "w-full", "w-11/12", "w-3/5"];

/**
 * What a click on any case-study link shows at once while that study arrives
 * (links that prefetch it skip this). It mirrors the real page — header,
 * contents column, sections — so nothing jumps when the content streams in.
 */
export function CaseStudySkeleton() {
  return (
    <div>
      <p role="status" className="sr-only">
        Loading case study…
      </p>
      <div className="border-border border-b">
        <Container className="pt-8 pb-12 md:pb-16">
          <div className="flex items-center gap-1.5">
            <Breadcrumb items={[{ label: "Work", href: "/projects" }]} />
            <span aria-hidden="true" className="text-text-subtle flex items-center gap-1.5">
              <ChevronRight className="size-3.5" />
              <Bar className="h-3.5 w-32" />
            </span>
          </div>
          <div aria-hidden="true">
            <Bar className="mt-8 h-4 w-44" />
            <Bar className="mt-4 h-[clamp(2.6rem,5.2vw,4.4rem)] w-[min(100%,34rem)]" />
            <Bar className="mt-6 h-5 w-full max-w-[62ch] md:h-6" />
            <Bar className="mt-3 h-5 w-2/3 max-w-[40ch] md:h-6" />
            <Bar className="mt-6 h-4 w-64" />
            <div className="mt-8 flex flex-wrap gap-2">
              {["w-16", "w-24", "w-20", "w-24", "w-14"].map((width, index) => (
                <Bar key={index} className={cn("h-7 rounded-full", width)} />
              ))}
            </div>
            <Bar className="mt-8 h-14 max-w-[68ch] rounded-[var(--radius-control)]" />
          </div>
        </Container>
      </div>

      <Container
        aria-hidden="true"
        className="grid gap-10 py-12 md:py-16 lg:grid-cols-[200px_minmax(0,1fr)] lg:gap-16"
      >
        <div className="hidden lg:block">
          <p className="text-text-subtle mb-3 font-mono text-xs tracking-[0.14em] uppercase">
            On this page
          </p>
          <div className="border-border space-y-5 border-l-2 py-2.5 pl-3">
            {["w-20", "w-16", "w-14", "w-24", "w-24", "w-20"].map((width, index) => (
              <Bar key={index} className={cn("h-3.5", width)} />
            ))}
          </div>
        </div>

        <div className="min-w-0">
          <div className="border-border bg-surface mb-10 h-12 rounded-[var(--radius-control)] border lg:hidden" />
          <div className="space-y-16">
            {["w-44", "w-64", "w-56"].map((width, index) => (
              <div key={index}>
                <Bar className={cn("mb-6 h-8", width)} />
                <div className="space-y-3">
                  {LINES.map((line, lineIndex) => (
                    <Bar key={lineIndex} className={cn("h-4", line)} />
                  ))}
                </div>
              </div>
            ))}
          </div>
        </div>
      </Container>
    </div>
  );
}
