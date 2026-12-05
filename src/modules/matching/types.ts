export interface MatchingUserFact {
  id: string;
  type:
    | "education"
    | "company"
    | "skill"
    | "project"
    | "interest"
    | "role"
    | "city"
    | "sector";
  value: string;
  confirmed: boolean;
}

export interface MatchingUserInput {
  targetRole: string | null;
  preferredCities: string[];
  preferredSectors: string[];
  interestsSummary: string | null;
  facts: MatchingUserFact[];
}

export interface MatchingPersonCandidate {
  personId: string;
  companyId: string;
  companyName: string;
  companyWebsite: string | null;
  companyDomain: string | null;
  companyCity: string | null;
  companySector: string | null;
  companyTechStack: string | null;
  companyOneLineProduct: string | null;
  companyWhyChosen: string | null;
  companySourceUrl: string | null;
  personName: string;
  personRole: string | null;
  personBackground: string | null;
  personExperience: string | null;
  personEducation: string | null;
  personSourceUrl: string | null;
  emails: Array<{
    maskedEmail: string;
    status: string;
    source: string | null;
    evidenceUrl: string | null;
    mxStatus: string | null;
  }>;
}

export interface SignalMatchResult {
  signalId: string;
  label: string;
  points: number;
  reason: string;
  evidenceFactIds: string[];
  recipientFieldIds: string[];
}

export interface MatchingSignal {
  readonly id: string;
  readonly label: string;
  readonly maxPoints: number;
  score(
    user: MatchingUserInput,
    person: MatchingPersonCandidate
  ): Omit<SignalMatchResult, "signalId" | "label"> | null;
}

export interface RankedPersonDto {
  personId: string;
  companyId: string;
  personName: string;
  personRole: string | null;
  companyName: string;
  companyCity: string | null;
  companySector: string | null;
  companyTechStack: string | null;
  companyOneLineProduct: string | null;
  maskedEmail: string | null;
  emailStatus: string | null;
  score: number;
  reasons: SignalMatchResult[];
}

export interface FounderProfileDetailDto extends MatchingPersonCandidate {
  score: number;
  reasons: SignalMatchResult[];
  confirmedFactsUsed: MatchingUserFact[];
}
