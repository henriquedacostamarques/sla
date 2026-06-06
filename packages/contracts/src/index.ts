import { z } from "zod";

export const DataSourceSchema = z.enum([
  "manual",
  "vision",
  "lab_import",
  "pdf_upload",
  "user_text",
  "system",
]);

export const ProtocolLayerSchema = z.enum([
  "core_method",
  "detox_layer",
  "biohack_layer",
]);

export const ProtocolDocumentStatusSchema = z.enum([
  "pending_review",
  "accepted",
  "rejected",
  "ambiguous",
]);

export const ProtocolReviewActionSchema = z.enum(["approve", "reject"]);

export const VisionReviewStatusSchema = z.enum(["pending_review", "approved", "rejected"]);

export const VisionReviewActionSchema = z.enum(["approve", "reject"]);

export const AuditEntityTypeSchema = z.enum([
  "profile",
  "profile_preferences",
  "profile_medications",
  "training_schedule",
  "protocol_document",
  "protocol_ruleset",
  "protocol_selection",
  "vision_review",
  "daily_script",
  "recommendation_run",
]);

export const AlertSeveritySchema = z.enum(["info", "warning", "critical"]);

export const RecommendationTypeSchema = z.enum([
  "meal_guidance",
  "hydration",
  "training_adjustment",
  "supplement",
  "herbal",
  "recovery",
]);

export const BiomarkerKeySchema = z.enum([
  "hemoglobin",
  "fasting_glucose",
  "glucose",
  "hba1c",
  "insulin",
  "total_cholesterol",
  "hdl",
  "ldl",
  "triglycerides",
  "tsh",
  "free_t3",
  "free_t4",
  "morning_cortisol",
  "ferritin",
  "vitamin_c",
  "vitamin_b12",
  "vitamin_d",
  "testosterone",
  "fsh",
  "lh",
  "estrogen",
  "progesterone",
  "tgo",
  "tgp",
  "creatinine",
  "cpk",
  "homocysteine",
]);

export const TrainingTypeSchema = z.enum([
  "strength",
  "hiit",
  "zone2",
  "off",
  "active_recovery",
]);

export const RelationshipSchema = z.enum([
  "self",
  "spouse",
  "child",
  "parent",
  "other",
]);

export const TenantSchema = z.object({
  id: z.string().uuid(),
  owner_user_id: z.string().uuid().optional(),
  name: z.string().min(1),
  created_at: z.string().datetime(),
});

export const ProfileSchema = z.object({
  id: z.string().uuid(),
  tenant_id: z.string().uuid(),
  created_by: z.string().uuid().optional(),
  name: z.string().min(1),
  relationship: RelationshipSchema,
  age_years: z.number().int().min(0),
  created_at: z.string().datetime(),
});

export const CreateProfileInputSchema = z.object({
  tenant_id: z.string().uuid(),
  created_by: z.string().uuid().optional(),
  name: z.string().min(1),
  relationship: RelationshipSchema.default("other"),
  age_years: z.number().int().min(0),
});

export const ProfilePreferencesSchema = z.object({
  tenant_id: z.string().uuid(),
  profile_id: z.string().uuid(),
  hydration_ml_per_kg: z.number().min(35).max(45).default(40),
  hydration_focus_until_hour: z.number().int().min(0).max(23).default(16),
  fasting_enabled: z.boolean().default(false),
  fasting_start_hour: z.number().int().min(0).max(23).optional(),
  fasting_end_hour: z.number().int().min(0).max(23).optional(),
});

export const DayOfWeekSchema = z.enum([
  "monday",
  "tuesday",
  "wednesday",
  "thursday",
  "friday",
  "saturday",
  "sunday",
]);

export const TrainingScheduleEntrySchema = z.object({
  day_of_week: DayOfWeekSchema,
  training_type: TrainingTypeSchema,
  label: z.string().min(1),
  target_heart_rate_min: z.number().int().min(0).optional(),
  target_heart_rate_max: z.number().int().min(0).optional(),
  interval_work_seconds: z.number().int().min(0).optional(),
  interval_rest_seconds: z.number().int().min(0).optional(),
});

export const TrainingScheduleSchema = z.object({
  tenant_id: z.string().uuid(),
  profile_id: z.string().uuid(),
  entries: z.array(TrainingScheduleEntrySchema),
});

export const TenantScopedSchema = z.object({
  tenant_id: z.string().uuid(),
  profile_id: z.string().uuid(),
  created_by: z.string().uuid().optional(),
});

export const BodyCompositionLogInputSchema = TenantScopedSchema.extend({
  source: DataSourceSchema,
  captured_at: z.string().datetime(),
  weight_kg: z.number().positive(),
  bmi: z.number().positive().optional(),
  body_fat_percent: z.number().min(0).max(100).optional(),
  visceral_fat_level: z.number().min(0).optional(),
  body_water_percent: z.number().min(0).max(100).optional(),
  muscle_mass_kg: z.number().min(0).optional(),
  metabolic_age_years: z.number().int().min(0).optional(),
  confidence: z.number().min(0).max(1).optional(),
});

export const SleepLogInputSchema = TenantScopedSchema.extend({
  source: DataSourceSchema,
  captured_at: z.string().datetime(),
  score: z.number().min(0).max(100),
  total_sleep_minutes: z.number().int().min(0),
  deep_sleep_percent: z.number().min(0).max(100),
  awakenings_count: z.number().int().min(0),
  confidence: z.number().min(0).max(1).optional(),
});

export const SymptomLogInputSchema = TenantScopedSchema.extend({
  captured_at: z.string().datetime(),
  symptoms: z.array(z.string().min(1)).default([]),
  fatigue_score: z.number().int().min(0).max(10).optional(),
  cognitive_clarity_score: z.number().int().min(0).max(10).optional(),
  notes: z.string().max(2000).optional(),
});

export const HabitAdherenceLogSchema = TenantScopedSchema.extend({
  captured_at: z.string().datetime(),
  followed_meal_sequence: z.boolean().optional(),
  hydration_completed_percent: z.number().min(0).max(100).optional(),
  completed_training: z.boolean().optional(),
  fasting_window_completed: z.boolean().optional(),
});

export const LabResultSchema = TenantScopedSchema.extend({
  captured_at: z.string().datetime(),
  biomarker: BiomarkerKeySchema,
  value: z.number(),
  unit: z.string().min(1),
  reference_min: z.number().optional(),
  reference_max: z.number().optional(),
  lab_name: z.string().optional(),
});

export const MedicationSchema = z.object({
  name: z.string().min(1),
  dosage: z.string().optional(),
  schedule: z.string().optional(),
});

export const ProfileMedicationsUpdateSchema = z.object({
  tenant_id: z.string().uuid(),
  profile_id: z.string().uuid(),
  medications: z.array(MedicationSchema),
});

export const InteractionRuleSchema = z.object({
  herb_slug: z.string().min(1),
  medication_name: z.string().min(1),
  severity: AlertSeveritySchema,
  rationale: z.string().min(1),
  action: z.string().min(1),
});

export const ProtocolEligibilitySchema = z.object({
  min_age: z.number().int().min(0).optional(),
  max_age: z.number().int().min(0).optional(),
  required_symptoms: z.array(z.string()).default([]),
  blocked_symptoms: z.array(z.string()).default([]),
});

export const NutritionalRuleSchema = z.object({
  glycemic_control: z.boolean().default(false),
  meal_sequence: z.array(z.string()).default([]),
  required_foods: z.array(z.string()).default([]),
  blocked_foods: z.array(z.string()).default([]),
  blocked_ingredients: z.array(z.string()).default([]),
});

export const SupplementRuleSchema = z.object({
  slug: z.string().min(1),
  title: z.string().min(1),
  category: z.enum(["supplement", "herbal", "tea"]),
  description: z.string().min(1),
  min_age: z.number().int().min(0).optional(),
  max_age: z.number().int().min(0).optional(),
  target_symptoms: z.array(z.string()).default([]),
  target_biomarkers: z.array(BiomarkerKeySchema).default([]),
  contraindications: z.array(z.string()).default([]),
});

export const SchedulingRuleSchema = z.object({
  hydration_boost_ml: z.number().min(0).default(0),
  default_training_type: TrainingTypeSchema.optional(),
  downgrade_on_low_sleep: z.boolean().default(true),
  downgrade_on_high_fatigue: z.boolean().default(true),
});

export const ProtocolRuleSetSchema = z.object({
  id: z.string().uuid().optional(),
  tenant_id: z.string().uuid().optional(),
  profile_id: z.string().uuid().optional(),
  layer: ProtocolLayerSchema,
  slug: z.string().min(1),
  version: z.number().int().positive(),
  name: z.string().min(1),
  summary: z.string().min(1),
  eligibility: ProtocolEligibilitySchema.default({ required_symptoms: [], blocked_symptoms: [] }),
  constraints: z.object({
    nutritional_rules: NutritionalRuleSchema.default({
      glycemic_control: false,
      meal_sequence: [],
      required_foods: [],
      blocked_foods: [],
      blocked_ingredients: [],
    }),
    supplement_rules: z.array(SupplementRuleSchema).default([]),
    scheduling_rules: SchedulingRuleSchema.default({
      hydration_boost_ml: 0,
      downgrade_on_low_sleep: true,
      downgrade_on_high_fatigue: true,
    }),
    safety_flags: z.array(z.string()).default([]),
  }),
  metadata: z.object({
    source_document_id: z.string().uuid().optional(),
    tags: z.array(z.string()).default([]),
    curated_by_ai: z.boolean().default(false),
  }).default({ tags: [], curated_by_ai: false }),
});

export const ProtocolDocumentInputSchema = TenantScopedSchema.extend({
  layer: ProtocolLayerSchema,
  file_name: z.string().min(1),
  content_type: z.string().min(1),
  raw_text: z.string().min(1).max(100_000),
});

export const ProtocolDocumentReviewInputSchema = z.object({
  tenant_id: z.string().uuid(),
  profile_id: z.string().uuid(),
  actor_user_id: z.string().uuid().optional(),
  action: ProtocolReviewActionSchema,
  review_reason: z.string().min(1).max(2_000),
  sanitized_text_override: z.string().min(40).max(100_000).optional(),
  layer_override: ProtocolLayerSchema.optional(),
});

export const ProfileProtocolSelectionSchema = z.object({
  tenant_id: z.string().uuid(),
  profile_id: z.string().uuid(),
  layer: ProtocolLayerSchema,
  ruleset_id: z.string().uuid().optional(),
  enabled: z.boolean().default(true),
  updated_at: z.string().datetime().optional(),
});

export const VisionExtractionInputSchema = TenantScopedSchema.extend({
  asset_type: z.enum(["body_composition", "sleep", "meal_photo"]),
  content_type: z.string().min(1),
  base64_data: z.string().min(1),
  source_asset_path: z.string().min(1).optional(),
  captured_at: z.string().datetime(),
});

export const MealAnalysisSchema = z.object({
  summary: z.string().min(1),
  estimated_components: z.array(z.string()).default([]),
  follows_meal_sequence: z.boolean().optional(),
  suggested_improvement: z.string().optional(),
});

export const VisionBodyCompositionExtractionSchema = z.object({
  kind: z.literal("body_composition"),
  record: BodyCompositionLogInputSchema,
  requires_review: z.boolean(),
});

export const VisionSleepExtractionSchema = z.object({
  kind: z.literal("sleep"),
  record: SleepLogInputSchema,
  requires_review: z.boolean(),
});

export const VisionMealExtractionSchema = z.object({
  kind: z.literal("meal_photo"),
  meal_analysis: MealAnalysisSchema,
  requires_review: z.boolean(),
});

export const VisionExtractionResultSchema = z.discriminatedUnion("kind", [
  VisionBodyCompositionExtractionSchema,
  VisionSleepExtractionSchema,
  VisionMealExtractionSchema,
]);

export const HydrationTargetSchema = z.object({
  target_ml: z.number().int().min(0),
  base_ml: z.number().int().min(0),
  workout_bonus_ml: z.number().int().min(0),
  rule_ml_per_kg: z.number().min(0),
  focus_until_hour: z.number().int().min(0).max(23),
});

export const RecommendationSchema = z.object({
  type: RecommendationTypeSchema,
  slug: z.string().min(1),
  title: z.string().min(1),
  rationale: z.string().min(1),
  blocked: z.boolean().default(false),
  block_reason: z.string().optional(),
});

export const AlertSchema = z.object({
  severity: AlertSeveritySchema,
  title: z.string().min(1),
  message: z.string().min(1),
  source: z.string().min(1),
});

export const HealthSnapshotSchema = z.object({
  tenant_id: z.string().uuid(),
  profile_id: z.string().uuid(),
  profile_name: z.string().min(1),
  age_years: z.number().int().min(0),
  medications: z.array(MedicationSchema).default([]),
  preferences: ProfilePreferencesSchema,
  training_schedule: TrainingScheduleSchema,
  today_schedule_entry: TrainingScheduleEntrySchema.optional(),
  active_protocols: z.array(ProtocolRuleSetSchema).default([]),
  lab_results: z.array(LabResultSchema).default([]),
  latest_body_composition: BodyCompositionLogInputSchema.optional(),
  latest_sleep: SleepLogInputSchema.optional(),
  latest_symptoms: SymptomLogInputSchema.optional(),
  latest_adherence: HabitAdherenceLogSchema.optional(),
  today_training: TrainingTypeSchema.default("off"),
});

export const DailyScriptSchema = z.object({
  tenant_id: z.string().uuid(),
  profile_id: z.string().uuid(),
  generated_at: z.string().datetime(),
  summary: z.string().min(1),
  hydration_target: HydrationTargetSchema,
  meal_ordering_guidance: z.array(z.string()).default([]),
  fasting_guidance: z
    .object({
      enabled: z.boolean(),
      start_hour: z.number().int().min(0).max(23).optional(),
      end_hour: z.number().int().min(0).max(23).optional(),
      rationale: z.string().min(1),
    })
    .default({
      enabled: false,
      rationale: "Janela de jejum desativada para este perfil.",
    }),
  training_adjustment: z.object({
    planned: TrainingTypeSchema,
    adjusted: TrainingTypeSchema,
    rationale: z.string().min(1),
  }),
  supplement_suggestions: z.array(RecommendationSchema).default([]),
  interaction_alerts: z.array(AlertSchema).default([]),
  confidence_flags: z.array(z.string()).default([]),
  missing_data_fallbacks: z.array(z.string()).default([]),
  recovery_actions: z.array(z.string()).default([]),
});

export const DailyScriptRecordSchema = DailyScriptSchema.extend({
  id: z.string().uuid(),
  created_at: z.string().datetime(),
});

export const RecommendationRunSchema = z.object({
  id: z.string().uuid(),
  tenant_id: z.string().uuid(),
  profile_id: z.string().uuid(),
  snapshot_json: HealthSnapshotSchema,
  output_json: DailyScriptSchema,
  created_at: z.string().datetime(),
});

export const IngestionValidationResultSchema = z.object({
  status: ProtocolDocumentStatusSchema,
  sanitized_text: z.string(),
  reason: z.string().min(1),
  layer: ProtocolLayerSchema.optional(),
});

export const EvolutionSeriesPointSchema = z.object({
  biomarker: BiomarkerKeySchema,
  captured_at: z.string().datetime(),
  value: z.number(),
});

export const EvolutionReportSchema = z.object({
  tenant_id: z.string().uuid(),
  profile_id: z.string().uuid(),
  generated_at: z.string().datetime(),
  series: z.array(EvolutionSeriesPointSchema),
  adherence_correlation: z.array(z.object({
    label: z.string().min(1),
    score: z.number(),
  })).default([]),
  motivational_feedback: z.string().min(1),
});

export const ProtocolDocumentRecordSchema = ProtocolDocumentInputSchema.extend({
  id: z.string().uuid(),
  status: ProtocolDocumentStatusSchema,
  reason: z.string().min(1),
  sanitized_text: z.string(),
  reviewed_at: z.string().datetime().optional(),
  reviewed_by: z.string().uuid().optional(),
  derived_ruleset_id: z.string().uuid().optional(),
  created_at: z.string().datetime(),
});

export const ProtocolReviewQueueItemSchema = ProtocolDocumentRecordSchema.extend({
  profile_name: z.string().min(1),
});

export const VisionReviewItemSchema = z.object({
  id: z.string().uuid(),
  tenant_id: z.string().uuid(),
  profile_id: z.string().uuid(),
  asset_type: z.enum(["body_composition", "sleep", "meal_photo"]),
  content_type: z.string().min(1),
  source_asset_path: z.string().min(1).optional(),
  raw_preview_text: z.string(),
  extracted_result: VisionExtractionResultSchema,
  reviewed_result: VisionExtractionResultSchema.optional(),
  confidence_score: z.number().min(0).max(1).optional(),
  status: VisionReviewStatusSchema,
  reason: z.string().min(1),
  captured_at: z.string().datetime(),
  reviewed_at: z.string().datetime().optional(),
  reviewed_by: z.string().uuid().optional(),
  created_at: z.string().datetime(),
});

export const VisionReviewQueueItemSchema = VisionReviewItemSchema.extend({
  profile_name: z.string().min(1),
});

export const VisionReviewDecisionInputSchema = z.object({
  tenant_id: z.string().uuid(),
  profile_id: z.string().uuid(),
  actor_user_id: z.string().uuid().optional(),
  action: VisionReviewActionSchema,
  review_reason: z.string().min(1).max(2_000),
  override_result: VisionExtractionResultSchema.optional(),
});

export const StoredAlertSchema = AlertSchema.extend({
  id: z.string().uuid(),
  tenant_id: z.string().uuid(),
  profile_id: z.string().uuid(),
  created_at: z.string().datetime(),
});

export const AuditEventSchema = z.object({
  id: z.string().uuid(),
  tenant_id: z.string().uuid(),
  profile_id: z.string().uuid().optional(),
  actor_user_id: z.string().uuid().optional(),
  entity_type: AuditEntityTypeSchema,
  entity_id: z.string().uuid().optional(),
  action: z.string().min(1),
  payload: z.record(z.string(), z.unknown()).default({}),
  created_at: z.string().datetime(),
});

export const ShoppingListItemSchema = z.object({
  category: z.enum(["proteins", "vegetables", "hydration", "supplements", "herbals", "misc"]),
  label: z.string().min(1),
  reason: z.string().min(1),
  source_layers: z.array(ProtocolLayerSchema).default([]),
});

export const ShoppingListSchema = z.object({
  tenant_id: z.string().uuid(),
  profile_id: z.string().uuid(),
  generated_at: z.string().datetime(),
  items: z.array(ShoppingListItemSchema),
});

export const TenantOverviewSchema = z.object({
  tenant: TenantSchema,
  profiles: z.array(ProfileSchema),
  active_protocol_count: z.number().int().min(0),
  pending_protocol_document_count: z.number().int().min(0),
  active_alert_count: z.number().int().min(0),
  latest_daily_script_at: z.string().datetime().optional(),
});

export type DataSource = z.infer<typeof DataSourceSchema>;
export type ProtocolLayer = z.infer<typeof ProtocolLayerSchema>;
export type ProtocolDocumentStatus = z.infer<typeof ProtocolDocumentStatusSchema>;
export type ProtocolReviewAction = z.infer<typeof ProtocolReviewActionSchema>;
export type VisionReviewStatus = z.infer<typeof VisionReviewStatusSchema>;
export type VisionReviewAction = z.infer<typeof VisionReviewActionSchema>;
export type AlertSeverity = z.infer<typeof AlertSeveritySchema>;
export type BiomarkerKey = z.infer<typeof BiomarkerKeySchema>;
export type TrainingType = z.infer<typeof TrainingTypeSchema>;
export type Relationship = z.infer<typeof RelationshipSchema>;
export type Tenant = z.infer<typeof TenantSchema>;
export type Profile = z.infer<typeof ProfileSchema>;
export type CreateProfileInput = z.infer<typeof CreateProfileInputSchema>;
export type ProfilePreferences = z.infer<typeof ProfilePreferencesSchema>;
export type DayOfWeek = z.infer<typeof DayOfWeekSchema>;
export type TrainingScheduleEntry = z.infer<typeof TrainingScheduleEntrySchema>;
export type TrainingSchedule = z.infer<typeof TrainingScheduleSchema>;
export type BodyCompositionLogInput = z.infer<typeof BodyCompositionLogInputSchema>;
export type SleepLogInput = z.infer<typeof SleepLogInputSchema>;
export type SymptomLogInput = z.infer<typeof SymptomLogInputSchema>;
export type HabitAdherenceLog = z.infer<typeof HabitAdherenceLogSchema>;
export type LabResult = z.infer<typeof LabResultSchema>;
export type Medication = z.infer<typeof MedicationSchema>;
export type ProfileMedicationsUpdate = z.infer<typeof ProfileMedicationsUpdateSchema>;
export type InteractionRule = z.infer<typeof InteractionRuleSchema>;
export type ProtocolRuleSet = z.infer<typeof ProtocolRuleSetSchema>;
export type ProtocolDocumentInput = z.infer<typeof ProtocolDocumentInputSchema>;
export type ProtocolDocumentReviewInput = z.infer<typeof ProtocolDocumentReviewInputSchema>;
export type ProfileProtocolSelection = z.infer<typeof ProfileProtocolSelectionSchema>;
export type VisionExtractionInput = z.infer<typeof VisionExtractionInputSchema>;
export type MealAnalysis = z.infer<typeof MealAnalysisSchema>;
export type VisionExtractionResult = z.infer<typeof VisionExtractionResultSchema>;
export type HydrationTarget = z.infer<typeof HydrationTargetSchema>;
export type Recommendation = z.infer<typeof RecommendationSchema>;
export type Alert = z.infer<typeof AlertSchema>;
export type HealthSnapshot = z.infer<typeof HealthSnapshotSchema>;
export type DailyScript = z.infer<typeof DailyScriptSchema>;
export type DailyScriptRecord = z.infer<typeof DailyScriptRecordSchema>;
export type RecommendationRun = z.infer<typeof RecommendationRunSchema>;
export type IngestionValidationResult = z.infer<typeof IngestionValidationResultSchema>;
export type EvolutionReport = z.infer<typeof EvolutionReportSchema>;
export type ProtocolDocumentRecord = z.infer<typeof ProtocolDocumentRecordSchema>;
export type ProtocolReviewQueueItem = z.infer<typeof ProtocolReviewQueueItemSchema>;
export type VisionReviewItem = z.infer<typeof VisionReviewItemSchema>;
export type VisionReviewQueueItem = z.infer<typeof VisionReviewQueueItemSchema>;
export type VisionReviewDecisionInput = z.infer<typeof VisionReviewDecisionInputSchema>;
export type StoredAlert = z.infer<typeof StoredAlertSchema>;
export type AuditEntityType = z.infer<typeof AuditEntityTypeSchema>;
export type AuditEvent = z.infer<typeof AuditEventSchema>;
export type ShoppingListItem = z.infer<typeof ShoppingListItemSchema>;
export type ShoppingList = z.infer<typeof ShoppingListSchema>;
export type TenantOverview = z.infer<typeof TenantOverviewSchema>;
