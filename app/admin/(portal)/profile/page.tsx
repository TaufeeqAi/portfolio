import type { Metadata } from "next";
import { Suspense } from "react";
import { AvatarEditor, ProfileForm, ResumeEditor } from "@/components/admin/profile-forms";
import { AdminMain, AdminPageHeader, AdminSection, AdminSkeleton } from "@/components/admin/ui";
import { requireAdmin } from "@/lib/auth/admin";
import { publicStorageUrl } from "@/lib/storage";
import { getSupabasePublicEnv } from "@/lib/supabase/env";

export const metadata: Metadata = { title: "Profile" };

export default function ProfilePage() {
  return (
    <AdminMain>
      <Suspense fallback={<AdminSkeleton rows={6} />}>
        <ProfileEditor />
      </Suspense>
    </AdminMain>
  );
}

async function ProfileEditor() {
  const { supabase } = await requireAdmin();
  const { data: profile, error } = await supabase
    .from("profile")
    .select(
      "name, headline, summary, bio, location, contact_email, interests, avatar_path, avatar_alt, resume_path",
    )
    .eq("id", 1)
    .maybeSingle();
  if (error) throw new Error("The profile could not be loaded. Reload to try again.");
  const { url } = getSupabasePublicEnv();

  return (
    <>
      <AdminPageHeader
        title="Profile"
        description="Your name, headline and story on the About page, the résumé and search results."
      />
      <div className="mt-8 grid gap-8">
        <AdminSection title="Details" id="profile-details">
          <ProfileForm profile={profile} />
        </AdminSection>
        <AdminSection
          title="Photo"
          id="profile-photo"
          description="Optional. Shown on the About page."
        >
          <AvatarEditor
            hasProfile={profile !== null}
            avatar={
              profile?.avatar_path
                ? {
                    url: publicStorageUrl(url, "site-assets", profile.avatar_path),
                    alt: profile.avatar_alt ?? "",
                  }
                : null
            }
          />
        </AdminSection>
        <AdminSection
          title="Résumé PDF"
          id="profile-resume"
          description="Offered as the download on the Résumé page and the homepage."
        >
          <ResumeEditor
            hasProfile={profile !== null}
            resume={
              profile?.resume_path
                ? {
                    url: publicStorageUrl(url, "site-assets", profile.resume_path),
                    name: profile.resume_path,
                  }
                : null
            }
          />
        </AdminSection>
      </div>
    </>
  );
}
