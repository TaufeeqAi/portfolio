"use client";

import Image from "next/image";
import {
  removeAvatar,
  removeResume,
  saveProfile,
  setAvatar,
  setResume,
  updateAvatarAlt,
} from "@/app/admin/(portal)/profile/actions";
import { AdminForm, SubmitButton } from "./admin-form";
import { ConfirmAction } from "./confirm-action";
import { ListField, TextArea, TextField } from "./fields";
import { UploadForm } from "./upload-form";

export type EditableProfile = {
  name: string;
  headline: string;
  summary: string;
  bio: string;
  location: string | null;
  contact_email: string | null;
  interests: string[];
};

export function ProfileForm({ profile }: { profile: EditableProfile | null }) {
  return (
    <AdminForm action={saveProfile} label="Profile details" className="grid gap-6">
      <div className="grid gap-6 md:grid-cols-2">
        <TextField
          name="name"
          label="Name"
          required
          maxLength={120}
          defaultValue={profile?.name}
          autoComplete="name"
        />
        <TextField
          name="location"
          label="Location"
          maxLength={120}
          defaultValue={profile?.location}
          hint="Optional, e.g. “London, UK”."
        />
      </div>
      <TextField
        name="headline"
        label="Headline"
        required
        maxLength={200}
        defaultValue={profile?.headline}
        hint="One line under your name on the About page and the résumé."
      />
      <TextArea
        name="summary"
        label="Summary"
        maxLength={2000}
        rows={3}
        defaultValue={profile?.summary}
        hint="Two or three sentences: what you build and for whom."
      />
      <TextArea
        name="bio"
        label="Bio"
        maxLength={5000}
        rows={8}
        defaultValue={profile?.bio}
        hint="The About page story. A blank line starts a new paragraph."
      />
      <TextField
        name="contact_email"
        label="Contact email"
        type="email"
        inputMode="email"
        maxLength={254}
        defaultValue={profile?.contact_email}
        hint="Shown on the Contact page and the résumé. Leave empty to hide it."
      />
      <ListField
        name="interests"
        label="Interests"
        defaultValue={profile?.interests ?? []}
        maxItems={12}
        maxLength={120}
        hint="Listed as interests on the About page, never as completed work."
      />
      <div>
        <SubmitButton>Save profile</SubmitButton>
      </div>
    </AdminForm>
  );
}

function needsProfileNote(hasProfile: boolean) {
  return hasProfile ? null : (
    <p className="text-text-muted text-sm">Save your name and headline above first.</p>
  );
}

export function AvatarEditor({
  avatar,
  hasProfile,
}: {
  avatar: { url: string; alt: string } | null;
  hasProfile: boolean;
}) {
  const altField = (defaultValue?: string) => (
    <TextField
      name="avatar_alt"
      label="Alt text"
      required
      maxLength={300}
      defaultValue={defaultValue}
      hint="Describe the photo, e.g. “Portrait, smiling, in front of a whiteboard”. It appears on the About page."
    />
  );

  return (
    <div className="grid gap-6">
      {avatar ? (
        <div className="flex flex-col gap-5 sm:flex-row">
          <div className="border-border bg-bg-soft relative size-32 shrink-0 overflow-hidden rounded-[var(--radius-card)] border">
            <Image
              unoptimized
              src={avatar.url}
              alt={avatar.alt}
              fill
              sizes="8rem"
              className="object-cover"
            />
          </div>
          <AdminForm
            action={updateAvatarAlt}
            label="Photo alt text"
            className="grid min-w-0 flex-1 gap-4"
          >
            {altField(avatar.alt)}
            <div className="flex flex-wrap gap-3">
              <SubmitButton variant="secondary">Save alt text</SubmitButton>
              <ConfirmAction
                label="Remove photo…"
                title="Remove your photo?"
                confirmLabel="Remove photo"
                pendingLabel="Removing…"
                action={removeAvatar}
              >
                <p>The About page goes back to showing no photo. The file is deleted.</p>
              </ConfirmAction>
            </div>
          </AdminForm>
        </div>
      ) : (
        <p className="text-text-muted text-sm">No photo. The About page works without one.</p>
      )}
      {hasProfile ? (
        <UploadForm
          kind="avatar"
          attach={setAvatar}
          fileLabel={avatar ? "Replace with a new photo" : "Photo"}
          submitLabel={avatar ? "Upload and replace" : "Upload photo"}
          label="Upload photo"
          hint="A square crop works best. PNG, JPEG, WebP or AVIF, up to 5 MB."
          requiredFields={[{ name: "avatar_alt", message: "Add alt text for the photo." }]}
        >
          {altField(avatar ? undefined : "")}
        </UploadForm>
      ) : (
        needsProfileNote(hasProfile)
      )}
    </div>
  );
}

export function ResumeEditor({
  resume,
  hasProfile,
}: {
  resume: { url: string; name: string } | null;
  hasProfile: boolean;
}) {
  return (
    <div className="grid gap-6">
      {resume ? (
        <div className="flex flex-wrap items-center gap-4">
          <a
            href={resume.url}
            target="_blank"
            rel="noreferrer"
            className="text-accent hover:text-focus font-mono text-sm break-all underline underline-offset-4"
          >
            {resume.name}
          </a>
          <ConfirmAction
            label="Remove PDF…"
            title="Remove the résumé PDF?"
            confirmLabel="Remove PDF"
            pendingLabel="Removing…"
            action={removeResume}
          >
            <p>
              The download button disappears; the résumé page itself stays, built from your profile.
              The file is deleted.
            </p>
          </ConfirmAction>
        </div>
      ) : (
        <p className="text-text-muted text-sm">
          No PDF yet. The résumé page still works; it just has no download button.
        </p>
      )}
      {hasProfile ? (
        <UploadForm
          kind="resume"
          attach={setResume}
          fileLabel={resume ? "Replace with a new PDF" : "Résumé PDF"}
          submitLabel={resume ? "Upload and replace" : "Upload PDF"}
          label="Upload résumé PDF"
        />
      ) : (
        needsProfileNote(hasProfile)
      )}
    </div>
  );
}
