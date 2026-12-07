/**
 * What every admin Server Action returns. Only messages and field errors cross
 * to the browser, never database rows or error objects.
 */
export type FieldErrors = Partial<Record<string, string[]>>;

export type ActionResult =
  { ok: true; message: string } | { ok: false; message: string; fieldErrors?: FieldErrors };

export function succeeded(message: string): ActionResult {
  return { ok: true, message };
}

export function failed(message: string, fieldErrors?: FieldErrors): ActionResult {
  return fieldErrors ? { ok: false, message, fieldErrors } : { ok: false, message };
}

export const CHECK_THE_FORM = "Check the highlighted fields.";

type DatabaseError = { code?: string; message?: string; details?: string | null };

/**
 * A database error in words the owner can act on. The raw message stays on the
 * server: it can name tables and constraints, and it isn't useful in the UI.
 */
export function describeDatabaseError(error: DatabaseError): ActionResult {
  const text = `${error.message ?? ""} ${error.details ?? ""}`;
  switch (error.code) {
    case "23505":
      if (/slug/.test(text)) {
        return failed(CHECK_THE_FORM, { slug: ["Another entry already uses this slug."] });
      }
      if (/category_id, name|skills_category_id_name/.test(text)) {
        return failed(CHECK_THE_FORM, { name: ["This group already has a skill with that name."] });
      }
      return failed("That would create a duplicate entry.");
    case "23514":
      if (/projects_publishable/.test(text)) {
        return failed("Complete the required checklist items before publishing.");
      }
      if (/dates_consistent/.test(text)) {
        return failed(CHECK_THE_FORM, {
          end_date: ["The end date can't be before the start date."],
        });
      }
      return failed("A value is outside the allowed limits. Check lengths and formats.");
    case "42501":
      return failed("Your session can't make this change. Sign in again with your code.");
    case "PGRST116":
      return failed("That entry no longer exists. Reload the page.");
    default:
      return failed("The change couldn't be saved. Try again in a moment.");
  }
}
