export const BANNER_BUCKET = "event-banners";
export const AVATAR_BUCKET = "avatars";

/** True when the URL is a public object inside <bucket>/<userId>/ of this Supabase project. */
export function isOwnStorageUrl(url: string, bucket: string, userId: string, supabaseUrl: string): boolean {
  const prefix = `${supabaseUrl.replace(/\/+$/, "")}/storage/v1/object/public/${bucket}/${userId}/`;
  if (!url.startsWith(prefix)) return false;
  const rest = url.slice(prefix.length);
  // Single file name, no traversal or nested folders.
  return /^[\w.-]+$/.test(rest) && !rest.includes("..");
}
