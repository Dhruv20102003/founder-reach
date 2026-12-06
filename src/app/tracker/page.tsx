import { TrackerView } from "@/components/tracking/TrackerView";
import { OUTREACH_STAGES, listTrackedOutreach } from "@/modules/tracking";
import { findExistingWorkspaceId } from "@/platform/auth/workspace-session";

export const dynamic = "force-dynamic";

export default async function TrackerPage() {
  const workspaceId = await findExistingWorkspaceId();
  const initialData = await listTrackedOutreach(workspaceId, {
    page: 1,
    pageSize: 20,
  });

  return (
    <div className="fr-container py-8 sm:py-12">
      <TrackerView
        initialData={initialData}
        stages={[...OUTREACH_STAGES]}
      />
    </div>
  );
}
