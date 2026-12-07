export type StorageBucket = "project-media" | "site-assets";

/**
 * Public URL of an object in a public Storage bucket. Object names are already
 * restricted to safe lowercase paths by the storage policy (docs/security-model.md §8);
 * each segment is still encoded so an unexpected name can't change the URL's meaning.
 */
export function publicStorageUrl(supabaseUrl: string, bucket: StorageBucket, path: string): string {
  const base = supabaseUrl.replace(/\/+$/, "");
  const objectPath = path
    .replace(/^\/+/, "")
    .split("/")
    .filter((segment) => segment.length > 0 && segment !== "." && segment !== "..")
    .map(encodeURIComponent)
    .join("/");
  return `${base}/storage/v1/object/public/${bucket}/${objectPath}`;
}
