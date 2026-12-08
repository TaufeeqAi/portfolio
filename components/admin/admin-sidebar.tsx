"use client";

import { usePathname } from "next/navigation";
import { Suspense, useId, useState, type ReactNode } from "react";
import {
  BriefcaseBusiness,
  FolderKanban,
  GraduationCap,
  Images,
  Inbox,
  LayoutDashboard,
  Link2,
  Menu,
  Settings,
  UserRound,
  Wrench,
  X,
} from "lucide-react";
import { cn } from "@/lib/utils/cn";
import { GuardedLink } from "./guarded-link";

const NAV = [
  { href: "/admin", label: "Dashboard", icon: LayoutDashboard },
  { href: "/admin/messages", label: "Messages", icon: Inbox },
  { href: "/admin/projects", label: "Projects", icon: FolderKanban },
  { href: "/admin/profile", label: "Profile", icon: UserRound },
  { href: "/admin/experience", label: "Experience", icon: BriefcaseBusiness },
  { href: "/admin/education", label: "Education", icon: GraduationCap },
  { href: "/admin/skills", label: "Skills", icon: Wrench },
  { href: "/admin/social-links", label: "Social links", icon: Link2 },
  { href: "/admin/media", label: "Media", icon: Images },
  { href: "/admin/settings", label: "Settings", icon: Settings },
] as const;

function isActive(pathname: string | null, href: string): boolean {
  if (pathname === null) return false;
  if (href === "/admin") return pathname === "/admin";
  return pathname === href || pathname.startsWith(`${href}/`);
}

type Badges = Partial<Record<(typeof NAV)[number]["href"], ReactNode>>;

function NavItems({
  pathname,
  onNavigate,
  badges,
}: {
  pathname: string | null;
  onNavigate: () => void;
  badges?: Badges;
}) {
  return (
    <ul className="grid gap-1">
      {NAV.map(({ href, label, icon: Icon }) => {
        const active = isActive(pathname, href);
        return (
          <li key={href}>
            <GuardedLink
              href={href}
              onNavigate={onNavigate}
              aria-current={active ? "page" : undefined}
              className="text-text-muted hover:bg-surface-raised hover:text-text aria-[current=page]:bg-accent-soft aria-[current=page]:text-text flex min-h-11 items-center gap-3 rounded-[var(--radius-control)] px-3 text-sm transition-colors duration-[var(--motion-quick)]"
            >
              <Icon aria-hidden="true" className="size-4 shrink-0" />
              {label}
              {badges?.[href]}
            </GuardedLink>
          </li>
        );
      })}
    </ul>
  );
}

function CurrentNavItems({ onNavigate, badges }: { onNavigate: () => void; badges?: Badges }) {
  return <NavItems pathname={usePathname()} onNavigate={onNavigate} badges={badges} />;
}

/**
 * Admin navigation. A fixed sidebar from laptop width; below that, a bar with a
 * menu button that opens the same list. The current section is marked once the
 * path is known (it is URL data, so it streams in after the static shell).
 * `badges` puts a server-rendered count beside an item, such as unread messages.
 */
export function AdminSidebar({ footer, badges }: { footer: ReactNode; badges?: Badges }) {
  const [open, setOpen] = useState(false);
  const panelId = useId();
  const close = () => setOpen(false);

  return (
    <aside className="border-border bg-bg-soft border-b lg:sticky lg:top-0 lg:flex lg:h-dvh lg:flex-col lg:border-r lg:border-b-0">
      <div className="flex h-16 items-center justify-between gap-4 px-5 lg:h-20">
        <p className="font-display text-sm font-semibold tracking-[0.18em] uppercase">
          Portfolio <span className="text-accent">admin</span>
        </p>
        <button
          type="button"
          onClick={() => setOpen((value) => !value)}
          aria-expanded={open}
          aria-controls={panelId}
          className="border-border flex min-h-11 items-center gap-2 rounded-[var(--radius-control)] border px-3 text-sm lg:hidden"
        >
          {open ? (
            <X aria-hidden="true" className="size-4" />
          ) : (
            <Menu aria-hidden="true" className="size-4" />
          )}
          Menu
        </button>
      </div>
      <div
        id={panelId}
        className={cn("px-3 pb-4 lg:flex lg:flex-1 lg:flex-col", open ? "block" : "hidden lg:flex")}
      >
        <nav aria-label="Admin">
          <Suspense fallback={<NavItems pathname={null} onNavigate={close} badges={badges} />}>
            <CurrentNavItems onNavigate={close} badges={badges} />
          </Suspense>
        </nav>
        <div className="border-border mt-4 border-t pt-4 lg:mt-auto">{footer}</div>
      </div>
    </aside>
  );
}
