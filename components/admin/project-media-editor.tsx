"use client";

import Image from "next/image";
import {
  addProjectMedia,
  removeProjectCover,
  removeProjectMedia,
  reorderProjectMedia,
  setProjectCover,
  updateCoverAlt,
  updateProjectMedia,
} from "@/app/admin/(portal)/projects/actions";
import { MoveButtons } from "./action-buttons";
import { AdminForm, SubmitButton } from "./admin-form";
import { ConfirmAction } from "./confirm-action";
import { SelectField, TextArea, TextField } from "./fields";
import { UploadForm } from "./upload-form";

export type EditableMedia = {
  id: string;
  url: string;
  alt_text: string;
  caption: string;
  media_type: string;
};

const MEDIA_TYPE_OPTIONS = [
  { value: "image", label: "Screenshot (shown under Screenshots)" },
  { value: "diagram", label: "Diagram (shown with the Architecture section)" },
] as const;

const ALT_HINT =
  "Describe what the image shows for someone who can't see it, e.g. “Call flow: phone → LiveKit → triage agent”.";

function Thumbnail({ src, alt }: { src: string; alt: string }) {
  return (
    <div className="border-border bg-bg-soft relative aspect-[16/10] w-full overflow-hidden rounded-[var(--radius-control)] border sm:w-48">
      {/* Admin thumbnails load the original file: no optimisation needed for one viewer. */}
      <Image unoptimized src={src} alt={alt} fill sizes="12rem" className="object-contain" />
    </div>
  );
}

export function CoverEditor({
  projectId,
  cover,
}: {
  projectId: string;
  cover: { url: string; alt: string } | null;
}) {
  const altField = (defaultValue?: string) => (
    <TextField
      name="cover_alt"
      label="Alt text"
      required
      maxLength={300}
      defaultValue={defaultValue}
      hint={ALT_HINT}
    />
  );

  return (
    <div className="grid gap-6">
      {cover ? (
        <div className="flex flex-col gap-5 sm:flex-row">
          <Thumbnail src={cover.url} alt={cover.alt} />
          <div className="min-w-0 flex-1">
            <AdminForm
              action={updateCoverAlt.bind(null, projectId)}
              label="Cover alt text"
              className="grid gap-4"
            >
              {altField(cover.alt)}
              <div className="flex flex-wrap gap-3">
                <SubmitButton variant="secondary">Save alt text</SubmitButton>
                <ConfirmAction
                  label="Remove cover…"
                  title="Remove the cover image?"
                  confirmLabel="Remove cover"
                  pendingLabel="Removing…"
                  action={() => removeProjectCover(projectId)}
                >
                  <p>
                    The card and the case study go back to having no cover. The file is deleted.
                  </p>
                </ConfirmAction>
              </div>
            </AdminForm>
          </div>
        </div>
      ) : (
        <p className="text-text-muted text-sm">
          No cover yet. Optional, but a real screenshot or diagram makes the card stronger.
        </p>
      )}
      <UploadForm
        kind="cover"
        attach={setProjectCover.bind(null, projectId)}
        fileLabel={cover ? "Replace with a new image" : "Cover image"}
        submitLabel={cover ? "Upload and replace" : "Upload cover"}
        label="Upload cover image"
        hint="16:10 works best. PNG, JPEG, WebP or AVIF, up to 8 MB."
        requiredFields={[{ name: "cover_alt", message: "Add alt text for the new image." }]}
      >
        {altField(cover ? undefined : "")}
      </UploadForm>
    </div>
  );
}

export function GalleryEditor({ projectId, media }: { projectId: string; media: EditableMedia[] }) {
  const ids = media.map((item) => item.id);
  return (
    <div className="grid gap-8">
      {media.length === 0 ? (
        <p className="text-text-muted text-sm">
          No screenshots or diagrams yet. Diagrams appear in the Architecture section, screenshots
          in their own section.
        </p>
      ) : (
        <ol className="grid gap-4">
          {media.map((item, index) => (
            <li
              key={item.id}
              className="border-border flex flex-col gap-5 rounded-[var(--radius-card)] border p-4 sm:flex-row"
            >
              <div className="flex shrink-0 flex-col gap-3">
                <Thumbnail src={item.url} alt={item.alt_text} />
                <MoveButtons
                  ids={ids}
                  index={index}
                  label={item.alt_text}
                  action={reorderProjectMedia.bind(null, projectId)}
                />
              </div>
              <AdminForm
                action={updateProjectMedia.bind(null, item.id)}
                label={`Image ${index + 1} details`}
                className="grid min-w-0 flex-1 gap-4"
              >
                <SelectField
                  name="media_type"
                  label="Type"
                  defaultValue={item.media_type}
                  options={MEDIA_TYPE_OPTIONS}
                />
                <TextField
                  name="alt_text"
                  label="Alt text"
                  required
                  maxLength={300}
                  defaultValue={item.alt_text}
                />
                <TextArea
                  name="caption"
                  label="Caption"
                  maxLength={500}
                  rows={2}
                  defaultValue={item.caption}
                />
                <div className="flex flex-wrap gap-3">
                  <SubmitButton variant="secondary">Save details</SubmitButton>
                  <ConfirmAction
                    label="Remove…"
                    title="Remove this image?"
                    confirmLabel="Remove image"
                    pendingLabel="Removing…"
                    action={() => removeProjectMedia(item.id)}
                  >
                    <p>It leaves the case study, and the image file is deleted.</p>
                  </ConfirmAction>
                </div>
              </AdminForm>
            </li>
          ))}
        </ol>
      )}

      <div className="border-border border-t pt-6">
        <h3 className="text-base font-semibold">Add a screenshot or diagram</h3>
        <div className="mt-4">
          <UploadForm
            kind="media"
            attach={addProjectMedia.bind(null, projectId)}
            fileLabel="Image"
            submitLabel="Upload and add"
            label="Add an image"
            requiredFields={[{ name: "alt_text", message: "Add alt text for the image." }]}
          >
            <SelectField
              name="media_type"
              label="Type"
              defaultValue="image"
              options={MEDIA_TYPE_OPTIONS}
            />
            <TextField name="alt_text" label="Alt text" required maxLength={300} hint={ALT_HINT} />
            <TextArea name="caption" label="Caption" maxLength={500} rows={2} />
          </UploadForm>
        </div>
      </div>
    </div>
  );
}
