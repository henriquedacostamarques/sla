import type {
  AuditEvent,
  BodyCompositionLogInput,
  DailyScript,
  DailyScriptRecord,
  EvolutionReport,
  HabitAdherenceLog,
  HealthSnapshot,
  IngestionValidationResult,
  InteractionRule,
  LabResult,
  CreateProfileInput,
  Profile,
  ProfilePreferences,
  ProfileMedicationsUpdate,
  ProfileProtocolSelection,
  ProtocolDocumentRecord,
  ProtocolDocumentInput,
  ProtocolDocumentStatus,
  ProtocolRuleSet,
  ProtocolReviewQueueItem,
  RecommendationRun,
  ShoppingList,
  SleepLogInput,
  StoredAlert,
  SymptomLogInput,
  TenantOverview,
  TrainingSchedule,
  VisionExtractionInput,
  VisionExtractionResult,
  VisionReviewItem,
  VisionReviewQueueItem,
  VisionReviewStatus,
} from "@integrative-health/contracts";

export interface StoredProtocolDocument extends ProtocolDocumentInput, ProtocolDocumentRecord {}

export interface UploadDescriptor {
  bucket: string;
  object_path: string;
  upload_url: string;
  expires_in_seconds: number;
  content_type: string;
  upload_token?: string;
}

export interface StorageProvider {
  createSignedUpload(args: {
    assetKind: "protocol_document" | "vision_input";
    fileName: string;
    contentType: string;
  }): Promise<UploadDescriptor>;
}

export interface ClinicalRepository {
  getTenantOverview(tenantId: string): Promise<TenantOverview>;
  listProfiles(tenantId: string): Promise<Profile[]>;
  createProfile(input: CreateProfileInput): Promise<Profile>;
  updateProfileMedications(input: ProfileMedicationsUpdate): Promise<Profile>;
  getProfilePreferences(tenantId: string, profileId: string): Promise<ProfilePreferences>;
  upsertProfilePreferences(preferences: ProfilePreferences): Promise<ProfilePreferences>;
  getTrainingSchedule(tenantId: string, profileId: string): Promise<TrainingSchedule>;
  replaceTrainingSchedule(schedule: TrainingSchedule): Promise<TrainingSchedule>;
  getProfileProtocolSelections(tenantId: string, profileId: string): Promise<ProfileProtocolSelection[]>;
  upsertProfileProtocolSelection(selection: ProfileProtocolSelection): Promise<ProfileProtocolSelection>;
  getHealthSnapshot(tenantId: string, profileId: string): Promise<HealthSnapshot>;
  saveBodyCompositionLog(log: BodyCompositionLogInput): Promise<BodyCompositionLogInput>;
  saveSleepLog(log: SleepLogInput): Promise<SleepLogInput>;
  saveSymptomLog(log: SymptomLogInput): Promise<SymptomLogInput>;
  saveHabitAdherenceLog(log: HabitAdherenceLog): Promise<HabitAdherenceLog>;
  saveLabResult(result: LabResult): Promise<LabResult>;
  saveProtocolDocument(document: StoredProtocolDocument): Promise<StoredProtocolDocument>;
  getProtocolDocument(
    tenantId: string,
    profileId: string,
    documentId: string,
  ): Promise<StoredProtocolDocument>;
  listProtocolDocuments(tenantId: string, profileId: string): Promise<StoredProtocolDocument[]>;
  listProtocolReviewQueue(
    tenantId: string,
    statuses?: ProtocolDocumentStatus[],
  ): Promise<ProtocolReviewQueueItem[]>;
  reviewProtocolDocument(input: {
    tenant_id: string;
    profile_id: string;
    document_id: string;
    status: ProtocolDocumentStatus;
    reason: string;
    sanitized_text: string;
    reviewed_by?: string;
    reviewed_at?: string;
    derived_ruleset_id?: string;
    layer?: ProtocolDocumentInput["layer"];
  }): Promise<StoredProtocolDocument>;
  saveProtocolRuleset(ruleset: ProtocolRuleSet): Promise<ProtocolRuleSet>;
  getInteractionRules(): Promise<InteractionRule[]>;
  getProtocolRulesets(tenantId: string, profileId: string): Promise<ProtocolRuleSet[]>;
  saveDailyScript(script: DailyScript): Promise<DailyScriptRecord>;
  listDailyScripts(tenantId: string, profileId: string): Promise<DailyScriptRecord[]>;
  saveRecommendationRun(input: {
    tenant_id: string;
    profile_id: string;
    snapshot_json: HealthSnapshot;
    output_json: DailyScript;
  }): Promise<RecommendationRun>;
  listRecommendationRuns(tenantId: string, profileId: string): Promise<RecommendationRun[]>;
  saveAuditEvent(event: Omit<AuditEvent, "id" | "created_at">): Promise<AuditEvent>;
  listAuditEvents(tenantId: string, profileId?: string): Promise<AuditEvent[]>;
  listAlerts(tenantId: string, profileId: string): Promise<StoredAlert[]>;
  getEvolutionReport(
    tenantId: string,
    profileId: string,
    biomarker: LabResult["biomarker"],
  ): Promise<EvolutionReport>;
  saveVisionReviewItem(input: Omit<VisionReviewItem, "id" | "created_at">): Promise<VisionReviewItem>;
  getVisionReviewItem(tenantId: string, profileId: string, reviewItemId: string): Promise<VisionReviewItem>;
  listVisionReviewQueue(
    tenantId: string,
    statuses?: VisionReviewStatus[],
  ): Promise<VisionReviewQueueItem[]>;
  reviewVisionReviewItem(input: {
    tenant_id: string;
    profile_id: string;
    review_item_id: string;
    status: VisionReviewStatus;
    reason: string;
    reviewed_result?: VisionExtractionResult;
    reviewed_by?: string;
    reviewed_at?: string;
  }): Promise<VisionReviewItem>;
}

export interface ShoppingListService {
  generate(tenantId: string, profileId: string): Promise<ShoppingList>;
}

export interface AiProtocolValidationResult extends IngestionValidationResult {}

export interface AiProtocolExtractionInput {
  document: ProtocolDocumentInput;
  sanitizedText: string;
}

export interface AiProvider {
  validateProtocol?(document: ProtocolDocumentInput): Promise<AiProtocolValidationResult>;
  extractProtocolRuleset?(input: AiProtocolExtractionInput): Promise<ProtocolRuleSet>;
  extractVision?(input: VisionExtractionInput): Promise<VisionExtractionResult>;
  summarizeDailyScript?(input: {
    snapshot: HealthSnapshot;
    summarySeed: string;
    blockedCount: number;
    visibleSuggestionCount: number;
  }): Promise<string>;
}
