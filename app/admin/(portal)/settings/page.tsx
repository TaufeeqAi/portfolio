import type { Metadata } from "next";
import { Suspense } from "react";
import { AdminForm, SubmitButton } from "@/components/admin/admin-form";
import { CheckboxField, TextArea, TextField } from "@/components/admin/fields";
import { TurnOffTwoFactor, TurnOnTwoFactor } from "@/components/admin/two-factor-settings";
import {
  AdminMain,
  AdminPageHeader,
  AdminSection,
  AdminSkeleton,
  formatAdminDate,
  StatusBadge,
} from "@/components/admin/ui";
import { getAdminSettings } from "@/lib/admin/data";
import { requireAdmin } from "@/lib/auth/admin";
import { parseSiteSettings } from "@/lib/content/settings";
import {
  saveContactSettings,
  saveHeroSettings,
  saveSectionSettings,
  saveSeoSettings,
} from "./actions";

export const metadata: Metadata = { title: "Settings" };

export default function SettingsPage() {
  return (
    <AdminMain>
      <Suspense fallback={<AdminSkeleton rows={5} />}>
        <SettingsEditor />
      </Suspense>
    </AdminMain>
  );
}

async function SettingsEditor() {
  const { supabase } = await requireAdmin();
  const [settings, published, factors] = await Promise.all([
    getAdminSettings(supabase).then(parseSiteSettings),
    supabase
      .from("experience")
      .select("id", { count: "exact", head: true })
      .eq("status", "published"),
    supabase.auth.mfa.listFactors(),
  ]);
  const publishedRoles = published.count ?? 0;
  // A verified authenticator is what turns two-step sign-in on (private.is_admin()).
  const authenticator = factors.data?.totp[0] ?? null;

  return (
    <>
      <AdminPageHeader
        title="Settings"
        description="Site-wide text, which optional pages are shown, and how you sign in. Empty or invalid text falls back to the built-in defaults, so a page never breaks."
      />
      <div className="mt-8 grid gap-8">
        <AdminSection
          title="Homepage introduction"
          id="settings-hero"
          description="The first thing visitors read."
        >
          <AdminForm action={saveHeroSettings} label="Homepage introduction" className="grid gap-6">
            <TextField
              name="eyebrow"
              label="Eyebrow"
              maxLength={120}
              defaultValue={settings.hero.eyebrow}
              hint="Small line above the headline."
            />
            <TextField
              name="headline"
              label="Headline"
              required
              maxLength={200}
              defaultValue={settings.hero.headline}
            />
            <TextArea
              name="lead"
              label="Introduction"
              maxLength={600}
              rows={3}
              defaultValue={settings.hero.lead}
            />
            <TextField
              name="techLine"
              label="Technology line"
              maxLength={200}
              defaultValue={settings.hero.techLine}
              hint="e.g. “Python · LangGraph · FastAPI”."
            />
            <TextField
              name="availability"
              label="Availability note"
              maxLength={200}
              defaultValue={settings.hero.availability}
              hint="Optional, e.g. “Open to AI engineering roles from June”. Empty hides it."
            />
            <div>
              <SubmitButton>Save introduction</SubmitButton>
            </div>
          </AdminForm>
        </AdminSection>

        <AdminSection
          title="Pages"
          id="settings-pages"
          description="Optional pages and the navigation."
        >
          <AdminForm action={saveSectionSettings} label="Optional pages" className="grid gap-6">
            <CheckboxField
              name="experience"
              label="Show the Experience page"
              defaultChecked={settings.sections.experience}
              hint={
                publishedRoles > 0
                  ? `It and its navigation link appear while this is on (${publishedRoles} published role${publishedRoles === 1 ? "" : "s"}).`
                  : "It stays hidden, with no navigation link, until at least one role is published."
              }
            />
            <CheckboxField
              name="universe"
              label="Link to the Systems Universe"
              defaultChecked={settings.sections.universe}
              hint="Adds the 3D exploration to the homepage, the footer, the sitemap and each case study with a 3D architecture. It's never in the main navigation. While this is off, /universe still works for anyone with the link but isn't indexed."
            />
            <div>
              <SubmitButton>Save pages</SubmitButton>
            </div>
          </AdminForm>
        </AdminSection>

        <AdminSection
          title="Search and sharing"
          id="settings-seo"
          description="The homepage's description in search results and link previews. Other pages describe themselves."
        >
          <AdminForm action={saveSeoSettings} label="Search and sharing" className="grid gap-6">
            <TextArea
              name="description"
              label="Site description"
              required
              maxLength={300}
              rows={3}
              defaultValue={settings.seo.description}
              hint="One or two sentences; about 150 characters show in search results."
            />
            <div>
              <SubmitButton>Save description</SubmitButton>
            </div>
          </AdminForm>
        </AdminSection>

        <AdminSection
          title="Contact page"
          id="settings-contact"
          description="The email address itself is set on the Profile page."
        >
          <AdminForm action={saveContactSettings} label="Contact page" className="grid gap-6">
            <TextField
              name="headline"
              label="Heading"
              required
              maxLength={120}
              defaultValue={settings.contact.headline}
            />
            <TextArea
              name="intro"
              label="Introduction"
              maxLength={400}
              rows={3}
              defaultValue={settings.contact.intro}
            />
            <div>
              <SubmitButton>Save contact page</SubmitButton>
            </div>
          </AdminForm>
        </AdminSection>

        <AdminSection
          title="Two-step sign-in"
          id="settings-two-factor"
          description="After your password, a 6-digit code from an authenticator app, so a stolen password alone can't open the admin."
        >
          {factors.error ? (
            <p role="status" className="text-text-muted text-sm">
              Its status couldn&apos;t be loaded. Reload the page to try again.
            </p>
          ) : authenticator ? (
            <div className="grid gap-4">
              <p className="flex flex-wrap items-center gap-x-3 gap-y-2 text-sm">
                <StatusBadge status="on" />
                <span className="text-text-muted">
                  Since {formatAdminDate(authenticator.created_at)}. Every sign-in asks for the code
                  your app shows.
                </span>
              </p>
              <p className="text-text-subtle text-sm">
                Lost the phone? From the project folder, run{" "}
                <code className="font-mono">pnpm admin:reset-2fa &lt;your email&gt;</code>; it turns
                two-step sign-in off.
              </p>
              <div>
                <TurnOffTwoFactor />
              </div>
            </div>
          ) : (
            <div className="grid gap-4">
              <p className="flex flex-wrap items-center gap-x-3 gap-y-2 text-sm">
                <StatusBadge status="off" />
                <span className="text-text-muted">Your password alone opens the admin.</span>
              </p>
              <TurnOnTwoFactor />
            </div>
          )}
        </AdminSection>
      </div>
    </>
  );
}
