import "server-only";
import { updateTag } from "next/cache";
import { contentTags } from "@/lib/content/tags";

/**
 * Expires the public cache entries a change affects, so the next visit to a
 * public page reads fresh content (read-your-own-writes). Called after every
 * successful admin write. `updateTag` also re-renders the admin page that sent
 * the action, so lists and forms show the saved state in the same round trip.
 */
export function refreshPublicContent(...tags: string[]): void {
  for (const tag of new Set(tags)) updateTag(tag);
}

/** A project change: lists, the focus groups that link to it, and its own page (old and new slug). */
export function refreshProjects(...slugs: (string | null | undefined)[]): void {
  refreshPublicContent(
    contentTags.projects,
    ...slugs.filter((slug): slug is string => Boolean(slug)).map(contentTags.project),
  );
}

export { contentTags };
