import { AdminDashboard } from "@/components/admin/AdminDashboard";
import { EMAIL_STATUSES } from "@/modules/directory";
import { isAdminAuthenticated } from "@/platform/auth/admin";

export const dynamic = "force-dynamic";

export default async function AdminPage() {
  const initialAuthenticated = await isAdminAuthenticated();
  return (
    <div className="fr-container py-8 sm:py-12">
      <AdminDashboard
        initialAuthenticated={initialAuthenticated}
        emailStatuses={[...EMAIL_STATUSES]}
      />
    </div>
  );
}
