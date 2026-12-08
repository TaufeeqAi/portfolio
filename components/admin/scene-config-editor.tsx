"use client";

import { Box } from "lucide-react";
import Link from "next/link";
import { useId, useState } from "react";
import type { ActionResult } from "@/lib/admin/result";
import { parseSceneConfigText } from "@/lib/universe/schema";
import type { SceneConfig } from "@/lib/universe/types";
import { cn } from "@/lib/utils/cn";
import { PipelineDiagram } from "@/components/universe/pipeline-diagram";
import { AdminForm, SubmitButton, useAdminForm, useFieldError } from "./admin-form";
import { buttonClass, fieldClass } from "./styles";

/**
 * The 3D architecture editor (plan §7b.6): the project's scene_config as JSON,
 * checked on every keystroke against the same schema the save action uses,
 * with a live diagram drawn by the same layout as the 3D scene. Admins describe
 * stages and edges; positions are always computed.
 */

const EXAMPLE: SceneConfig = {
  version: 1,
  metaphor: "generic",
  accent: "teal",
  layout: "linear",
  stages: [
    {
      id: "request",
      label: "Request",
      kind: "input",
      description: "What enters the system, in one or two plain sentences.",
    },
    {
      id: "model",
      label: "Model",
      kind: "model",
      description: "What happens here, as the case study documents it.",
    },
    {
      id: "answer",
      label: "Answer",
      kind: "output",
      description: "What the system returns.",
    },
  ],
  edges: [
    { from: "request", to: "model" },
    { from: "model", to: "answer" },
  ],
};

export function SceneConfigEditor({
  title,
  initial,
  previewHref,
  action,
}: {
  title: string;
  /** The stored config as JSON text ("" for none), shown as-is even if it no longer validates. */
  initial: string;
  /** The protected 3D preview of this project. */
  previewHref: string;
  action: (form: FormData) => Promise<ActionResult>;
}) {
  return (
    <AdminForm action={action} label="3D architecture" className="grid gap-6">
      <SceneConfigFields title={title} initial={initial} previewHref={previewHref} />
    </AdminForm>
  );
}

function SceneConfigFields({
  title,
  initial,
  previewHref,
}: {
  title: string;
  initial: string;
  previewHref: string;
}) {
  const id = useId();
  const { markDirty } = useAdminForm();
  const saved = useFieldError("scene_config");
  const [text, setText] = useState(initial);
  const check = parseSceneConfigText(text);
  const config = check.ok ? check.config : null;

  return (
    <>
      <div>
        <label htmlFor={id} className="text-text block text-sm font-medium">
          Pipeline (JSON)
        </label>
        <p id={`${id}-hint`} className="text-text-subtle mt-1 text-sm">
          Stages in data-flow order and the edges between them. Every stage must restate what the
          case study documents; metrics are allowed only for claims marked publishable. Leave it
          empty for no 3D architecture.
        </p>
        <textarea
          id={id}
          name="scene_config"
          value={text}
          onChange={(event) => setText(event.currentTarget.value)}
          rows={18}
          spellCheck={false}
          autoCapitalize="off"
          autoComplete="off"
          aria-invalid={!check.ok || saved ? true : undefined}
          aria-describedby={`${id}-hint ${id}-check`}
          className={cn(fieldClass, "font-mono text-xs leading-relaxed")}
        />
        <div id={`${id}-check`} aria-live="polite" className="mt-2 text-sm">
          {!check.ok ? (
            <ul className="text-danger grid gap-1">
              {check.errors.map((error) => (
                <li key={error}>{error}</li>
              ))}
            </ul>
          ) : config ? (
            <p className="text-text-muted">
              Valid: {config.stages.length} stages, {config.edges.length} edges.
            </p>
          ) : (
            <p className="text-text-subtle">
              No 3D architecture: the universe links to the case study.
            </p>
          )}
          {saved && check.ok ? <p className="text-danger mt-1">{saved}</p> : null}
        </div>
        {text.trim() === "" ? (
          <button
            type="button"
            onClick={() => {
              setText(JSON.stringify(EXAMPLE, null, 2));
              markDirty();
            }}
            className={buttonClass("quiet", "mt-2 px-2")}
          >
            Start from an example
          </button>
        ) : null}
      </div>

      {config ? (
        <div>
          <p className="text-text text-sm font-medium">Preview</p>
          <p className="text-text-subtle mt-1 text-sm">
            The same layout the 3D scene uses. Dashed paths are alert branches.
          </p>
          <PipelineDiagram
            config={config}
            title={title}
            className="border-border bg-bg mt-3 aspect-[16/9] rounded-[var(--radius-card)] border p-4"
          />
        </div>
      ) : null}

      <div className="flex flex-wrap items-center gap-3">
        <SubmitButton>Save 3D architecture</SubmitButton>
        <Link href={previewHref} prefetch={false} className={buttonClass("secondary")}>
          <Box aria-hidden="true" className="size-4" />
          Preview in 3D
        </Link>
      </div>
      <p className="text-text-subtle -mt-3 text-sm">The 3D preview shows the saved version.</p>
    </>
  );
}
