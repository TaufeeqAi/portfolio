import Link from "next/link";
import { buttonClass } from "@/components/admin/styles";
import { AdminMain } from "@/components/admin/ui";

export default function AdminNotFound() {
  return (
    <AdminMain>
      <h1 className="text-3xl font-semibold">Not found</h1>
      <p className="text-text-muted mt-3">
        That entry doesn&apos;t exist. It may have been deleted.
      </p>
      <Link href="/admin" className={buttonClass("secondary", "mt-6")}>
        Back to the dashboard
      </Link>
    </AdminMain>
  );
}
