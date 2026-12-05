import { RankedPeopleView } from "@/components/matching/RankedPeopleView";
import { listRankedMatches } from "@/modules/matching";
import { findExistingWorkspaceId } from "@/platform/auth/workspace-session";

export const dynamic = "force-dynamic";

export default async function PeoplePage() {
  const workspaceId = await findExistingWorkspaceId();
  const initialData = await listRankedMatches(workspaceId, {
    page: 1,
    pageSize: 20,
  });

  return <RankedPeopleView initialData={initialData} />;
}
