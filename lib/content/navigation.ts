import { site } from "@/lib/site";

export type NavItem = { href: string; label: string };

/**
 * The primary navigation (decision D1). Experience is added after Work only
 * while its page is switched on and has a published role (decision D2), the
 * same rule that decides whether /experience exists at all.
 */
export function buildNavItems(showExperience: boolean): NavItem[] {
  const items: NavItem[] = site.nav.map((item) => ({ href: item.href, label: item.label }));
  if (showExperience) items.splice(1, 0, { href: "/experience", label: "Experience" });
  return items;
}

/** True when /experience should be served and linked. */
export function isExperienceShown(sectionOn: boolean, publishedRoles: number): boolean {
  return sectionOn && publishedRoles > 0;
}
