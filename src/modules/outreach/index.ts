export { drafts, draftGeneratorEnum } from "./schema";
export type { StoredDraftFactRef } from "./schema";

export {
  findDraftPlaceholders,
  testSendSchema,
  updateDraftSchema,
  type DraftDto,
  type DraftGenerator,
  type TestSendResultDto,
} from "./types";

export {
  MAX_DRAFT_WORDS,
  MIN_DRAFT_WORDS,
  buildGroundedFactMap,
  buildTemplateDraft,
  countWords,
} from "./template";

export { generateGroundedDraft, validateAiDraftOutput } from "./generator";

export {
  createOrRegenerateDraft,
  getLatestPersonDraft,
  saveEditedDraft,
  sendTestEmailForPerson,
} from "./service";
