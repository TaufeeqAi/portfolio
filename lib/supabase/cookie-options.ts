import type { CookieOptions } from "@supabase/ssr";

/**
 * How the session cookies are written. The auth library's defaults suit apps
 * that also read the session in the browser; this one never does (all database
 * access is server-side), so the cookies are HttpOnly, out of reach of any
 * script on the page. They are Secure whenever the request arrived over HTTPS,
 * and SameSite=Lax keeps them off cross-site POSTs.
 */
export function sessionCookieOptions(options: CookieOptions, https: boolean): CookieOptions {
  return { ...options, httpOnly: true, secure: https, sameSite: "lax" };
}
