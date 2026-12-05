import { AdminDashboard } from "@/components/admin/AdminDashboard";
import { EMAIL_STATUSES } from "@/modules/directory";
import { isAdminAuthenticated } from "@/platform/auth/admin";

export const dynamic = "force-dynamic";

export default async function AdminPage() {
  const initialAuthenticated = await isAdminAuthenticated();
  return (
    <AdminDashboard
      initialAuthenticated={initialAuthenticated}
      emailStatuses={[...EMAIL_STATUSES]}
    />
  );
}
