import type { ReactNode } from "react";
import { Suspense } from "react";
import { ArrowUpRight } from "lucide-react";
import { AdminSidebar } from "@/components/admin/admin-sidebar";
import { buttonClass } from "@/components/admin/styles";
import { Toaster } from "@/components/admin/toaster";
import { getAdminSessionState } from "@/lib/auth/admin";
import { signOut } from "../actions";

/**
 * The signed-in admin shell. Everything here is static except the account
 * line, which streams in; each page checks admin access itself (requireAdmin),
 * and the database checks it again.
 */
export default function PortalLayout({ children }: { children: ReactNode }) {
  return (
    <div className="flex-1 lg:grid lg:grid-cols-[15.5rem_minmax(0,1fr)]">
      <AdminSidebar
        footer={
          <div className="grid gap-2 px-3">
            <Suspense fallback={null}>
              <SignedInAs />
            </Suspense>
            <a
              href="/"
              target="_blank"
              rel="noreferrer"
              className="text-text-muted hover:text-text inline-flex min-h-11 items-center gap-1.5 text-sm"
            >
              View site <ArrowUpRight aria-hidden="true" className="size-3.5" />
              <span className="sr-only">(opens in a new tab)</span>
            </a>
            <form action={signOut}>
              <button type="submit" className={buttonClass("secondary", "w-full")}>
                Sign out
              </button>
            </form>
          </div>
        }
      />
      <div className="min-w-0">{children}</div>
      <Toaster />
    </div>
  );
}

async function SignedInAs() {
  const state = await getAdminSessionState();
  if (state.status !== "admin" || !state.email) return null;
  return (
    <p className="text-text-subtle text-sm">
      Signed in as <span className="text-text-muted block truncate">{state.email}</span>
    </p>
  );
}
