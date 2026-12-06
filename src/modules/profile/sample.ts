import type { BackgroundQuestionsInput, FactType } from "./types";

export const SAMPLE_PROFILE_QUESTIONS: BackgroundQuestionsInput = {
  senderName: "Kiran Sample",
  senderNameConfirmed: true,
  targetRole: "Backend / Full-Stack Engineering Intern",
  preferredCities: ["Bengaluru", "Pune"],
  preferredSectors: ["Fintech", "Edtech"],
  interestsSummary: "Developer tools, payment APIs, and distributed systems",
};

export const SAMPLE_PROFILE_FACTS: Array<{
  type: FactType;
  value: string;
}> = [
  { type: "education", value: "IIT Bombay (B.Tech Computer Science, 2027)" },
  { type: "company", value: "FinOps Studio (Summer Engineering Intern)" },
  { type: "skill", value: "TypeScript" },
  { type: "skill", value: "PostgreSQL" },
  { type: "skill", value: "Next.js" },
  { type: "skill", value: "React" },
  {
    type: "project",
    value: "Built an open-source UPI settlement reconciler in TypeScript",
  },
  { type: "interest", value: "Payment infrastructure and merchant APIs" },
];
