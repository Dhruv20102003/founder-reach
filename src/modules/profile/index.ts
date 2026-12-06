export {
  profiles,
  profileFacts,
  factTypeEnum,
  factSourceEnum,
} from "./schema";

export {
  FACT_TYPES,
  CV_EXTRACTABLE_FACT_TYPES,
  factTypeSchema,
  cvFactTypeSchema,
  backgroundQuestionsSchema,
  createFactSchema,
  updateFactSchema,
  updateSenderNameSchema,
  type BackgroundQuestionsInput,
  type CvExtractableFactType,
  type CvExtractionSummary,
  type FactSource,
  type FactType,
  type ProfileDto,
  type ProfileFactDto,
} from "./types";

export {
  addManualFact,
  confirmAllWorkspaceFacts,
  deleteWorkspaceData,
  editProfileFact,
  getWorkspaceProfile,
  ingestCvPdf,
  loadSampleProfile,
  removeProfileFact,
  saveBackgroundQuestions,
  saveSenderName,
} from "./service";
