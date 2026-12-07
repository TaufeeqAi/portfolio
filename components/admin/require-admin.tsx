import { Suspense } from "react";
import { requireAdmin } from "@/lib/auth/admin";

async function Gate() {
  await requireAdmin();
  return null;
}

/**
 * For admin pages whose content needs no data: the page stays static, and this
 * still runs the admin check (redirecting anyone else) on every request.
 */
export function RequireAdmin() {
  return (
    <Suspense fallback={null}>
      <Gate />
    </Suspense>
  );
}
