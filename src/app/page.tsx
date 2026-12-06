import { FaqSection } from "@/components/home/FaqSection";
import { HomeExperience } from "@/components/home/HomeExperience";
import { HowItWorksStepper } from "@/components/home/HowItWorksStepper";
import { Marquee } from "@/components/motion/Marquee";
import { listDirectoryCompanyNames } from "@/modules/directory";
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

  let companyNames: string[] = [];
  try {
    companyNames = await listDirectoryCompanyNames();
  } catch {
    companyNames = [];
  }

  const aiConfigured = createLlmProvider().isConfigured();

  return (
    <HomeExperience
      initialProfile={initialProfile}
      aiConfigured={aiConfigured}
      factTypes={[...FACT_TYPES]}
      howItWorksSlot={
        <>
          <Marquee items={companyNames} />
          <HowItWorksStepper />
        </>
      }
      afterFormSlot={<FaqSection />}
    />
  );
}
