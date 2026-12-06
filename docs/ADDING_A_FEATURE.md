# Adding a Feature

Founder Reach keeps matching signals and outreach campaigns pluggable so new scoring criteria or new outreach use cases can be added locally without rewriting core modules.

---

## Worked Example 1: Adding a New Matching Signal

Suppose you want to award **10 points** when a user's confirmed `role` fact (e.g., `"Product Intern"`) matches keywords in the founder's `personRole` or `companyWhyChosen`.

### Step 1 — Implement `MatchingSignal` in `src/modules/matching/signals.ts`

Every signal implements `score(user, person) -> { points, reason, evidenceFactIds, recipientFieldIds } | null`:

```ts
export const roleFitSignal: MatchingSignal = {
  id: "role_fit",
  label: "Role Keyword Fit",
  maxPoints: 10,
  score(user, person) {
    const founderRole = person.personRole?.trim().toLowerCase();
    if (!founderRole) return null;

    const userRoles = confirmedFactsOfType(user, ["role"]);
    if (userRoles.length === 0) return null;

    const matched = userRoles.filter((fact) => {
      const tokens = tokenizeMeaningful(fact.value);
      return tokens.some((token) => founderRole.includes(token));
    });

    if (matched.length === 0) return null;

    return {
      points: 10,
      reason: `Target role aligns with founder function (${person.personRole})`,
      evidenceFactIds: matched.map((m) => m.id),
      recipientFieldIds: ["person.role"],
    };
  },
};
```

Key rules:
- Only read `confirmed === true` facts (`confirmedFactsOfType`).
- Return `null` unless both sides have matching data (`evidenceFactIds` must be non-empty).

### Step 2 — Register it in `MATCHING_SIGNALS`

In [signals.ts](../src/modules/matching/signals.ts):

```ts
export const MATCHING_SIGNALS: readonly MatchingSignal[] = [
  skillsSignal,
  sectorSignal,
  citySignal,
  educationSignal,
  pastCompanySignal,
  interestsSignal,
  roleFitSignal,
];
```

### Step 3 — Add a unit test in `src/modules/matching/signals.test.ts`

Verify both a positive match (with `confirmed: true`) and that `null` is returned when `personRole` is missing or the user fact is unconfirmed. Run `npm run test`.

---

## Worked Example 2: Adding a New Campaign Type

Suppose you want to add an **`investor-outreach`** campaign alongside `startup-internship` with different signal weights and a different call to action.

### Step 1 — Define the campaign configuration in `src/modules/matching/campaigns.ts`

`drafts.campaign_type` and `outreach.campaign_type` already store `campaignType`, and `getCampaignConfig(campaignType)` looks up campaigns in `CAMPAIGN_REGISTRY`:

```ts
export const investorOutreachCampaign: CampaignConfig = {
  id: "investor-outreach",
  name: "Early-Stage Investor Outreach",
  description: "Connect founders with angel and seed investors by sector and thesis.",
  signals: [sectorSignal, citySignal, educationSignal, pastCompanySignal, interestsSignal],
  pipelineStages: [
    "drafted",
    "test_sent",
    "contacted",
    "replied",
    "meeting",
    "closed",
  ],
  defaultAsk:
    "Ask for a 15-minute intro call to share traction and explore fit for their current fund.",
};
```

### Step 2 — Register it in `CAMPAIGN_REGISTRY`

In [campaigns.ts](../src/modules/matching/campaigns.ts):

```ts
export const CAMPAIGN_REGISTRY: Record<string, CampaignConfig> = {
  [startupInternshipCampaign.id]: startupInternshipCampaign,
  [investorOutreachCampaign.id]: investorOutreachCampaign,
};
```

### Step 3 — Pass `?campaignType=investor-outreach`

The matching (`/api/matches`), drafting (`/api/outreach/draft`, `/api/outreach/test-send`), and tracking (`/api/tracking`, `/api/tracking/export`) services all accept `campaignType` and pass `campaign.signals` and `campaign.defaultAsk` through without altering repository or database schemas.
