import { PipelineDiagram } from "@/components/universe/pipeline-diagram";
import { STAGE_KIND_LABELS, type SceneConfig } from "@/lib/universe/types";
import { numberWord } from "@/lib/utils/number-word";

/**
 * The case study's architecture diagram: the project's documented pipeline,
 * drawn from the same data as the Systems Universe, so the two never disagree.
 * Every stage is also listed as text, numbered as the drawing numbers them on
 * narrow screens.
 */
export function ArchitectureDiagram({ config, title }: { config: SceneConfig; title: string }) {
  const alertTargets = new Set(
    config.edges.filter((edge) => edge.variant === "alert").map((edge) => edge.to),
  );
  return (
    <div data-testid="architecture-diagram">
      <figure>
        <div className="border-border bg-bg-soft rounded-[var(--radius-card)] border p-4 sm:p-6">
          {/* On phones the drawing keeps its own proportions, so a wide one leaves no
              empty band, and a tall one stops at 30rem. */}
          <PipelineDiagram
            config={config}
            title={title}
            portraitSize="h-auto w-full max-h-[30rem]"
          />
          {/* On narrow screens the drawing numbers its stages; this is its key. The
              full list below is the text alternative, so the key is hidden from
              assistive technology. */}
          <ol aria-hidden="true" className="mt-5 hidden gap-y-1.5 text-sm portrait:grid">
            {config.stages.map((stage, index) => (
              <li key={stage.id} className="flex gap-2">
                <span className="text-text-subtle w-6 shrink-0 font-mono text-xs leading-5">
                  {String(index + 1).padStart(2, "0")}
                </span>
                <span className="text-text-muted leading-5">{stage.label}</span>
              </li>
            ))}
          </ol>
        </div>
        <figcaption className="text-text-subtle mt-3 text-sm">
          The pipeline this section describes, stage by stage. A drawing of the documented
          architecture, not live data.
        </figcaption>
      </figure>
      <details className="border-border group mt-4 rounded-[var(--radius-card)] border">
        <summary className="text-text-muted hover:text-text flex min-h-11 cursor-pointer items-center px-4 text-sm font-medium">
          The {numberWord(config.stages.length).toLowerCase()} stages as a list
        </summary>
        <ol className="border-border space-y-4 border-t px-4 py-4">
          {config.stages.map((stage, index) => (
            <li key={stage.id} className="flex gap-3">
              <span className="text-text-subtle w-6 shrink-0 pt-0.5 font-mono text-xs">
                {String(index + 1).padStart(2, "0")}
              </span>
              <div className="min-w-0">
                <p className="text-text text-sm font-medium">
                  {stage.label}
                  <span className="text-text-subtle font-normal">
                    {" · "}
                    {alertTargets.has(stage.id) ? "Alert" : STAGE_KIND_LABELS[stage.kind]}
                  </span>
                </p>
                <p className="text-text-muted mt-1 text-sm leading-relaxed">{stage.description}</p>
              </div>
            </li>
          ))}
        </ol>
      </details>
    </div>
  );
}
