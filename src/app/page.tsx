import { HomeExperience } from "@/components/home/HomeExperience";
import { HowItWorksStepper } from "@/components/home/HowItWorksStepper";
import { FACT_TYPES, getWorkspaceProfile } from "@/modules/profile";
import { createLlmProvider } from "@/platform/ai/openai-compatible";
import { findExistingWorkspaceId } from "@/platform/auth/workspace-session";

export const dynamic = "force-dynamic";

export default async function HomePage() {
  let initialProfile = null;
  try {
    const workspaceId = await findExistingWorkspaceId();
    if (workspaceId) {
      initialProfile = await getWorkspaceProfile(workspaceId);
    }
  } catch {
    initialProfile = null;
  }

  const aiConfigured = createLlmProvider().isConfigured();

  return (
    <HomeExperience
      initialProfile={initialProfile}
      aiConfigured={aiConfigured}
      factTypes={[...FACT_TYPES]}
      howItWorksSlot={<HowItWorksStepper />}
    />
  );
}
