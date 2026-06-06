import { randomUUID } from "node:crypto";
import {
  AuditEventSchema,
  DailyScriptRecordSchema,
  DayOfWeek,
  EvolutionReportSchema,
  HealthSnapshotSchema,
  ProfileSchema,
  ProfilePreferencesSchema,
  ProfileProtocolSelectionSchema,
  ProtocolReviewQueueItemSchema,
  RecommendationRunSchema,
  StoredAlertSchema,
  TenantOverviewSchema,
  TenantSchema,
  TrainingScheduleSchema,
  type AuditEvent,
  type BiomarkerKey,
  type BodyCompositionLogInput,
  type CreateProfileInput,
  type DailyScript,
  type DailyScriptRecord,
  type EvolutionReport,
  type HabitAdherenceLog,
  type InteractionRule,
  type LabResult,
  type Medication,
  type Profile,
  type ProfilePreferences,
  type ProfileMedicationsUpdate,
  type ProfileProtocolSelection,
  type ProtocolDocumentStatus,
  type ProtocolRuleSet,
  type ProtocolReviewQueueItem,
  type RecommendationRun,
  type SleepLogInput,
  type StoredAlert,
  type SymptomLogInput,
  type Tenant,
  type TrainingSchedule,
  type VisionExtractionResult,
  type VisionReviewItem,
  type VisionReviewQueueItem,
  type VisionReviewStatus,
} from "@integrative-health/contracts";
import type { ClinicalRepository, StoredProtocolDocument } from "../types.js";

export const demoTenantId = "11111111-1111-4111-8111-111111111111";
export const demoProfileId = "22222222-2222-4222-8222-222222222222";
export const demoFamilyProfileId = "44444444-4444-4444-8444-444444444444";
export const demoUserId = "33333333-3333-4333-8333-333333333333";

interface ProfileState extends Profile {
  medications: Medication[];
}

function resolveTrainingPlan(date = new Date()) {
  const day = date.getDay();
  if ([1, 4, 6].includes(day)) {
    return "strength" as const;
  }
  if ([2, 5].includes(day)) {
    return "hiit" as const;
  }
  if (day === 3) {
    return "zone2" as const;
  }
  return "off" as const;
}

function resolveDayOfWeek(date = new Date()): DayOfWeek {
  return ["sunday", "monday", "tuesday", "wednesday", "thursday", "friday", "saturday"][
    date.getDay()
  ] as DayOfWeek;
}

function buildDefaultPreferences(tenantId: string, profileId: string): ProfilePreferences {
  return ProfilePreferencesSchema.parse({
    tenant_id: tenantId,
    profile_id: profileId,
    hydration_ml_per_kg: 40,
    hydration_focus_until_hour: 16,
    fasting_enabled: false,
  });
}

function buildDefaultTrainingSchedule(tenantId: string, profileId: string): TrainingSchedule {
  return TrainingScheduleSchema.parse({
    tenant_id: tenantId,
    profile_id: profileId,
    entries: [
      { day_of_week: "monday", training_type: "strength", label: "Força" },
      { day_of_week: "tuesday", training_type: "hiit", label: "HIIT Bike", interval_work_seconds: 30, interval_rest_seconds: 90 },
      { day_of_week: "wednesday", training_type: "zone2", label: "Descanso ativo", target_heart_rate_min: 90, target_heart_rate_max: 110 },
      { day_of_week: "thursday", training_type: "strength", label: "Força" },
      { day_of_week: "friday", training_type: "hiit", label: "HIIT Bike", interval_work_seconds: 30, interval_rest_seconds: 90 },
      { day_of_week: "saturday", training_type: "strength", label: "Força" },
      { day_of_week: "sunday", training_type: "off", label: "OFF total" },
    ],
  });
}

function buildSeedProtocols(): ProtocolRuleSet[] {
  return [
    {
      id: randomUUID(),
      layer: "core_method",
      slug: "peso-core",
      version: 1,
      name: "Método P.E.S.O.",
      summary: "Controle glicêmico com proteínas limpas e bloqueio de alho/cebola.",
      eligibility: {
        required_symptoms: [],
        blocked_symptoms: [],
      },
      constraints: {
        nutritional_rules: {
          glycemic_control: true,
          meal_sequence: ["Fibras", "Proteínas/Gorduras", "Carboidratos"],
          required_foods: ["proteínas limpas", "açafrão", "alecrim"],
          blocked_foods: ["ultraprocessados"],
          blocked_ingredients: ["alho", "cebola"],
        },
        supplement_rules: [],
        scheduling_rules: {
          hydration_boost_ml: 0,
          downgrade_on_low_sleep: true,
          downgrade_on_high_fatigue: true,
          default_training_type: "strength",
        },
        safety_flags: ["glucose_stability"],
      },
      metadata: {
        curated_by_ai: false,
        tags: ["peso", "core"],
      },
    },
    {
      id: randomUUID(),
      layer: "detox_layer",
      slug: "detox-crucifero",
      version: 1,
      name: "Detox Crucífero",
      summary: "Vegetais crucíferos, folhas e atenção à homocisteína.",
      eligibility: {
        required_symptoms: [],
        blocked_symptoms: [],
      },
      constraints: {
        nutritional_rules: {
          glycemic_control: false,
          meal_sequence: ["Fibras", "Proteínas/Gorduras", "Carboidratos"],
          required_foods: ["brócolis", "rúcula", "couve"],
          blocked_foods: [],
          blocked_ingredients: [],
        },
        supplement_rules: [
          {
            slug: "alecrim",
            title: "Alecrim",
            category: "tea",
            description: "Apoio antioxidante leve com foco em rotina inflamatória.",
            min_age: 18,
            target_symptoms: ["brain fog", "fadiga"],
            target_biomarkers: ["homocysteine"],
            contraindications: [],
          },
        ],
        scheduling_rules: {
          hydration_boost_ml: 250,
          downgrade_on_low_sleep: true,
          downgrade_on_high_fatigue: true,
        },
        safety_flags: ["detox_watch"],
      },
      metadata: {
        curated_by_ai: false,
        tags: ["detox", "homocisteina"],
      },
    },
    {
      id: randomUUID(),
      layer: "biohack_layer",
      slug: "blueprint-natural",
      version: 1,
      name: "Blueprint Natural",
      summary: "Longevidade, densidade nutricional e fitoterapia de precisão.",
      eligibility: {
        min_age: 18,
        required_symptoms: [],
        blocked_symptoms: [],
      },
      constraints: {
        nutritional_rules: {
          glycemic_control: false,
          meal_sequence: ["Fibras", "Proteínas/Gorduras", "Carboidratos"],
          required_foods: ["polifenóis"],
          blocked_foods: [],
          blocked_ingredients: [],
        },
        supplement_rules: [
          {
            slug: "camapu",
            title: "Camapu",
            category: "herbal",
            description: "Suporte cognitivo e de recuperação com foco em performance.",
            min_age: 45,
            target_symptoms: ["lapsos de memória", "brain fog"],
            target_biomarkers: ["vitamin_b12"],
            contraindications: ["hipotensão"],
          },
          {
            slug: "ginkgo-biloba",
            title: "Ginkgo Biloba",
            category: "herbal",
            description: "Apoio à microcirculação cerebral e atenção.",
            min_age: 40,
            target_symptoms: ["lapsos de memória", "fadiga"],
            target_biomarkers: [],
            contraindications: ["uso de anticoagulante"],
          },
        ],
        scheduling_rules: {
          hydration_boost_ml: 250,
          downgrade_on_low_sleep: true,
          downgrade_on_high_fatigue: true,
          default_training_type: "active_recovery",
        },
        safety_flags: ["interaction_required"],
      },
      metadata: {
        curated_by_ai: false,
        tags: ["biohack", "longevity", "herbal"],
      },
    },
  ];
}

export class MemoryClinicalRepository implements ClinicalRepository {
  private readonly tenants = new Map<string, Tenant>([
    [
      demoTenantId,
      TenantSchema.parse({
        id: demoTenantId,
        owner_user_id: demoUserId,
        name: "Família Demo",
        created_at: new Date("2026-05-01T10:00:00.000Z").toISOString(),
      }),
    ],
  ]);

  private readonly profiles = new Map<string, ProfileState>([
    [
      demoProfileId,
      {
        ...ProfileSchema.parse({
          id: demoProfileId,
          tenant_id: demoTenantId,
          created_by: demoUserId,
          name: "Bruno Demo",
          relationship: "self",
          age_years: 52,
          created_at: new Date("2026-05-01T10:10:00.000Z").toISOString(),
        }),
        medications: [
          { name: "Metformin", dosage: "500mg", schedule: "12/12h" },
          { name: "Losartan", dosage: "50mg", schedule: "1x ao dia" },
        ],
      },
    ],
    [
      demoFamilyProfileId,
      {
        ...ProfileSchema.parse({
          id: demoFamilyProfileId,
          tenant_id: demoTenantId,
          created_by: demoUserId,
          name: "Ana Demo",
          relationship: "spouse",
          age_years: 49,
          created_at: new Date("2026-05-03T10:10:00.000Z").toISOString(),
        }),
        medications: [{ name: "Levothyroxine", dosage: "25mcg", schedule: "1x ao dia" }],
      },
    ],
  ]);

  private readonly bodyCompositionLogs: BodyCompositionLogInput[] = [
    {
      tenant_id: demoTenantId,
      profile_id: demoProfileId,
      created_by: demoUserId,
      source: "manual",
      captured_at: new Date("2026-06-01T08:00:00.000Z").toISOString(),
      weight_kg: 82.4,
      bmi: 27.2,
      body_fat_percent: 23.1,
      visceral_fat_level: 11,
      body_water_percent: 52,
      muscle_mass_kg: 34.5,
      metabolic_age_years: 49,
      confidence: 1,
    },
  ];

  private readonly sleepLogs: SleepLogInput[] = [
    {
      tenant_id: demoTenantId,
      profile_id: demoProfileId,
      created_by: demoUserId,
      source: "manual",
      captured_at: new Date("2026-06-04T11:00:00.000Z").toISOString(),
      score: 63,
      total_sleep_minutes: 355,
      deep_sleep_percent: 11,
      awakenings_count: 3,
      confidence: 1,
    },
  ];

  private readonly symptomLogs: SymptomLogInput[] = [
    {
      tenant_id: demoTenantId,
      profile_id: demoProfileId,
      created_by: demoUserId,
      captured_at: new Date("2026-06-04T11:00:00.000Z").toISOString(),
      symptoms: ["brain fog", "fadiga", "lapsos de memória"],
      fatigue_score: 8,
      cognitive_clarity_score: 4,
      notes: "Noite ruim e foco baixo.",
    },
  ];

  private readonly adherenceLogs: HabitAdherenceLog[] = [
    {
      tenant_id: demoTenantId,
      profile_id: demoProfileId,
      created_by: demoUserId,
      captured_at: new Date("2026-06-04T20:00:00.000Z").toISOString(),
      followed_meal_sequence: true,
      hydration_completed_percent: 62,
      completed_training: false,
      fasting_window_completed: true,
    },
  ];

  private readonly labResults: LabResult[] = [
    {
      tenant_id: demoTenantId,
      profile_id: demoProfileId,
      created_by: demoUserId,
      captured_at: new Date("2026-05-01T07:00:00.000Z").toISOString(),
      biomarker: "vitamin_d",
      value: 22,
      unit: "ng/mL",
      reference_min: 30,
      reference_max: 100,
    },
    {
      tenant_id: demoTenantId,
      profile_id: demoProfileId,
      created_by: demoUserId,
      captured_at: new Date("2026-06-01T07:00:00.000Z").toISOString(),
      biomarker: "vitamin_d",
      value: 28,
      unit: "ng/mL",
      reference_min: 30,
      reference_max: 100,
    },
    {
      tenant_id: demoTenantId,
      profile_id: demoProfileId,
      created_by: demoUserId,
      captured_at: new Date("2026-06-01T07:00:00.000Z").toISOString(),
      biomarker: "homocysteine",
      value: 14,
      unit: "umol/L",
      reference_min: 5,
      reference_max: 12,
    },
    {
      tenant_id: demoTenantId,
      profile_id: demoProfileId,
      created_by: demoUserId,
      captured_at: new Date("2026-06-01T07:00:00.000Z").toISOString(),
      biomarker: "vitamin_b12",
      value: 290,
      unit: "pg/mL",
      reference_min: 350,
      reference_max: 900,
    },
  ];

  private readonly protocolDocuments: StoredProtocolDocument[] = [];
  private readonly protocolRulesets: ProtocolRuleSet[] = buildSeedProtocols();
  private readonly protocolSelections = new Map<string, ProfileProtocolSelection>();
  private readonly preferences = new Map<string, ProfilePreferences>([
    [demoProfileId, buildDefaultPreferences(demoTenantId, demoProfileId)],
    [
      demoFamilyProfileId,
      ProfilePreferencesSchema.parse({
        tenant_id: demoTenantId,
        profile_id: demoFamilyProfileId,
        hydration_ml_per_kg: 38,
        hydration_focus_until_hour: 15,
        fasting_enabled: true,
        fasting_start_hour: 20,
        fasting_end_hour: 10,
      }),
    ],
  ]);
  private readonly trainingSchedules = new Map<string, TrainingSchedule>([
    [demoProfileId, buildDefaultTrainingSchedule(demoTenantId, demoProfileId)],
    [demoFamilyProfileId, buildDefaultTrainingSchedule(demoTenantId, demoFamilyProfileId)],
  ]);
  private readonly interactionRules: InteractionRule[] = [
    {
      herb_slug: "ginkgo-biloba",
      medication_name: "warfarin",
      severity: "critical",
      rationale: "Risco aumentado de sangramento com anticoagulantes.",
      action: "Bloquear recomendação e orientar revisão profissional.",
    },
    {
      herb_slug: "pata-de-vaca",
      medication_name: "metformin",
      severity: "warning",
      rationale: "Pode potencializar efeito hipoglicemiante.",
      action: "Emitir alerta e exigir revisão.",
    },
    {
      herb_slug: "camapu",
      medication_name: "losartan",
      severity: "warning",
      rationale: "Pode somar efeito hipotensor em usuários sensíveis.",
      action: "Emitir alerta e reduzir prioridade.",
    },
  ];
  private readonly dailyScripts: DailyScriptRecord[] = [];
  private readonly recommendationRuns: RecommendationRun[] = [];
  private readonly alerts: StoredAlert[] = [];
  private readonly auditEvents: AuditEvent[] = [];
  private readonly visionReviewItems: VisionReviewItem[] = [];

  async getTenantOverview(tenantId: string) {
    const tenant = this.tenants.get(tenantId);
    if (!tenant) {
      throw new Error(`Tenant ${tenantId} not found`);
    }

    const profiles = await this.listProfiles(tenantId);
    const activeProtocolCount = this.protocolRulesets.filter(
      (protocol) => !protocol.tenant_id || protocol.tenant_id === tenantId,
    ).length;
    const pendingProtocolDocumentCount = this.protocolDocuments.filter(
      (document) =>
        document.tenant_id === tenantId &&
        ["pending_review", "ambiguous"].includes(document.status),
    ).length;
    const activeAlertCount = this.alerts.filter((alert) => alert.tenant_id === tenantId).length;
    const latestDailyScriptAt = this.dailyScripts
      .filter((script) => script.tenant_id === tenantId)
      .sort((left, right) => right.generated_at.localeCompare(left.generated_at))[0]?.generated_at;

    return TenantOverviewSchema.parse({
      tenant,
      profiles,
      active_protocol_count: activeProtocolCount,
      pending_protocol_document_count: pendingProtocolDocumentCount,
      active_alert_count: activeAlertCount,
      latest_daily_script_at: latestDailyScriptAt,
    });
  }

  async listProfiles(tenantId: string) {
    return [...this.profiles.values()]
      .filter((profile) => profile.tenant_id === tenantId)
      .sort((left, right) => left.created_at.localeCompare(right.created_at))
      .map((profile) => ProfileSchema.parse(profile));
  }

  async createProfile(input: CreateProfileInput) {
    const tenant = this.tenants.get(input.tenant_id);
    if (!tenant) {
      throw new Error(`Tenant ${input.tenant_id} not found`);
    }

    const created = {
      ...ProfileSchema.parse({
        id: randomUUID(),
        tenant_id: input.tenant_id,
        created_by: input.created_by,
        name: input.name,
        relationship: input.relationship,
        age_years: input.age_years,
        created_at: new Date().toISOString(),
      }),
      medications: [],
    } satisfies ProfileState;

    this.profiles.set(created.id, created);
    this.preferences.set(created.id, buildDefaultPreferences(created.tenant_id, created.id));
    this.trainingSchedules.set(
      created.id,
      buildDefaultTrainingSchedule(created.tenant_id, created.id),
    );
    return ProfileSchema.parse(created);
  }

  async updateProfileMedications(input: ProfileMedicationsUpdate) {
    const profile = this.profiles.get(input.profile_id);
    if (!profile || profile.tenant_id !== input.tenant_id) {
      throw new Error(`Profile ${input.profile_id} not found for tenant ${input.tenant_id}`);
    }

    profile.medications = [...input.medications];
    this.profiles.set(profile.id, profile);
    return ProfileSchema.parse(profile);
  }

  async getProfilePreferences(tenantId: string, profileId: string) {
    const preferences = this.preferences.get(profileId);
    if (!preferences || preferences.tenant_id !== tenantId) {
      throw new Error(`Preferences not found for profile ${profileId}`);
    }
    return preferences;
  }

  async upsertProfilePreferences(preferences: ProfilePreferences) {
    const profile = this.profiles.get(preferences.profile_id);
    if (!profile || profile.tenant_id !== preferences.tenant_id) {
      throw new Error(`Profile ${preferences.profile_id} not found for tenant ${preferences.tenant_id}`);
    }

    const parsed = ProfilePreferencesSchema.parse(preferences);
    this.preferences.set(parsed.profile_id, parsed);
    return parsed;
  }

  async getTrainingSchedule(tenantId: string, profileId: string) {
    const schedule = this.trainingSchedules.get(profileId);
    if (!schedule || schedule.tenant_id !== tenantId) {
      throw new Error(`Training schedule not found for profile ${profileId}`);
    }
    return schedule;
  }

  async replaceTrainingSchedule(schedule: TrainingSchedule) {
    const profile = this.profiles.get(schedule.profile_id);
    if (!profile || profile.tenant_id !== schedule.tenant_id) {
      throw new Error(`Profile ${schedule.profile_id} not found for tenant ${schedule.tenant_id}`);
    }

    const parsed = TrainingScheduleSchema.parse(schedule);
    this.trainingSchedules.set(parsed.profile_id, parsed);
    return parsed;
  }

  async getProfileProtocolSelections(tenantId: string, profileId: string) {
    return this.resolveProtocolSelections(tenantId, profileId);
  }

  async upsertProfileProtocolSelection(selection: ProfileProtocolSelection) {
    const parsed = ProfileProtocolSelectionSchema.parse({
      ...selection,
      updated_at: selection.updated_at ?? new Date().toISOString(),
    });
    const profile = this.profiles.get(parsed.profile_id);
    if (!profile || profile.tenant_id !== parsed.tenant_id) {
      throw new Error(`Profile ${parsed.profile_id} not found for tenant ${parsed.tenant_id}`);
    }
    this.protocolSelections.set(`${parsed.profile_id}:${parsed.layer}`, parsed);
    return parsed;
  }

  async getHealthSnapshot(tenantId: string, profileId: string) {
    const profile = this.profiles.get(profileId);

    if (!profile || profile.tenant_id !== tenantId) {
      throw new Error(`Profile not found for tenant ${tenantId}`);
    }

    const preferences = await this.getProfilePreferences(tenantId, profileId);
    const trainingSchedule = await this.getTrainingSchedule(tenantId, profileId);
    const todayScheduleEntry = trainingSchedule.entries.find(
      (entry) => entry.day_of_week === resolveDayOfWeek(),
    );

    const snapshot = {
      tenant_id: tenantId,
      profile_id: profileId,
      profile_name: profile.name,
      age_years: profile.age_years,
      medications: profile.medications,
      preferences,
      training_schedule: trainingSchedule,
      today_schedule_entry: todayScheduleEntry,
      active_protocols: this.resolveActiveProtocols(tenantId, profileId),
      lab_results: this.labResults.filter(
        (item) => item.tenant_id === tenantId && item.profile_id === profileId,
      ),
      latest_body_composition: this.getLatestRecord(this.bodyCompositionLogs, tenantId, profileId),
      latest_sleep: this.getLatestRecord(this.sleepLogs, tenantId, profileId),
      latest_symptoms: this.getLatestRecord(this.symptomLogs, tenantId, profileId),
      latest_adherence: this.getLatestRecord(this.adherenceLogs, tenantId, profileId),
      today_training: todayScheduleEntry?.training_type ?? resolveTrainingPlan(),
    };

    return HealthSnapshotSchema.parse(snapshot);
  }

  async saveBodyCompositionLog(log: BodyCompositionLogInput) {
    this.bodyCompositionLogs.push(log);
    return log;
  }

  async saveSleepLog(log: SleepLogInput) {
    this.sleepLogs.push(log);
    return log;
  }

  async saveSymptomLog(log: SymptomLogInput) {
    this.symptomLogs.push(log);
    return log;
  }

  async saveHabitAdherenceLog(log: HabitAdherenceLog) {
    this.adherenceLogs.push(log);
    return log;
  }

  async saveLabResult(result: LabResult) {
    this.labResults.push(result);
    return result;
  }

  async saveProtocolDocument(document: StoredProtocolDocument) {
    this.protocolDocuments.push(document);
    return document;
  }

  async getProtocolDocument(tenantId: string, profileId: string, documentId: string) {
    const document = this.protocolDocuments.find(
      (item) =>
        item.id === documentId && item.tenant_id === tenantId && item.profile_id === profileId,
    );

    if (!document) {
      throw new Error(`Protocol document ${documentId} not found for profile ${profileId}.`);
    }

    return document;
  }

  async listProtocolDocuments(tenantId: string, profileId: string) {
    return this.protocolDocuments
      .filter((document) => document.tenant_id === tenantId && document.profile_id === profileId)
      .sort((left, right) => right.created_at.localeCompare(left.created_at));
  }

  async listProtocolReviewQueue(
    tenantId: string,
    statuses: ProtocolDocumentStatus[] = ["pending_review", "ambiguous"],
  ) {
    return this.protocolDocuments
      .filter((document) => document.tenant_id === tenantId && statuses.includes(document.status))
      .sort((left, right) => right.created_at.localeCompare(left.created_at))
      .map((document) =>
        ProtocolReviewQueueItemSchema.parse({
          ...document,
          profile_name: this.profiles.get(document.profile_id)?.name ?? "Perfil removido",
        }),
      );
  }

  async reviewProtocolDocument(input: {
    tenant_id: string;
    profile_id: string;
    document_id: string;
    status: ProtocolDocumentStatus;
    reason: string;
    sanitized_text: string;
    reviewed_by?: string;
    reviewed_at?: string;
    derived_ruleset_id?: string;
    layer?: StoredProtocolDocument["layer"];
  }) {
    const index = this.protocolDocuments.findIndex(
      (item) =>
        item.id === input.document_id &&
        item.tenant_id === input.tenant_id &&
        item.profile_id === input.profile_id,
    );

    if (index === -1) {
      throw new Error(`Protocol document ${input.document_id} not found for review.`);
    }

    const current = this.protocolDocuments[index]!;
    const updated: StoredProtocolDocument = {
      ...current,
      layer: input.layer ?? current.layer,
      status: input.status,
      reason: input.reason,
      sanitized_text: input.sanitized_text,
      reviewed_at: input.reviewed_at ?? new Date().toISOString(),
      ...(input.reviewed_by ? { reviewed_by: input.reviewed_by } : {}),
      ...(input.derived_ruleset_id ? { derived_ruleset_id: input.derived_ruleset_id } : {}),
    };

    this.protocolDocuments[index] = updated;
    return updated;
  }

  async saveProtocolRuleset(ruleset: ProtocolRuleSet) {
    const enrichedRuleset = {
      ...ruleset,
      id: ruleset.id ?? randomUUID(),
    };
    this.protocolRulesets.push(enrichedRuleset);
    return enrichedRuleset;
  }

  async getInteractionRules() {
    return [...this.interactionRules];
  }

  async getProtocolRulesets(tenantId: string, profileId: string) {
    return this.protocolRulesets.filter(
      (item) =>
        (!item.tenant_id || item.tenant_id === tenantId) &&
        (!item.profile_id || item.profile_id === profileId),
    );
  }

  async saveDailyScript(script: DailyScript) {
    const record = DailyScriptRecordSchema.parse({
      ...script,
      id: randomUUID(),
      created_at: new Date().toISOString(),
    });

    this.dailyScripts.push(record);

    for (const alert of script.interaction_alerts) {
      this.alerts.push(
        StoredAlertSchema.parse({
          id: randomUUID(),
          tenant_id: script.tenant_id,
          profile_id: script.profile_id,
          created_at: record.created_at,
          ...alert,
        }),
      );
    }

    return record;
  }

  async listDailyScripts(tenantId: string, profileId: string) {
    return this.dailyScripts
      .filter((item) => item.tenant_id === tenantId && item.profile_id === profileId)
      .sort((left, right) => right.generated_at.localeCompare(left.generated_at));
  }

  async saveRecommendationRun(input: {
    tenant_id: string;
    profile_id: string;
    snapshot_json: import("@integrative-health/contracts").HealthSnapshot;
    output_json: DailyScript;
  }) {
    const record = RecommendationRunSchema.parse({
      id: randomUUID(),
      created_at: new Date().toISOString(),
      ...input,
    });
    this.recommendationRuns.push(record);
    return record;
  }

  async listRecommendationRuns(tenantId: string, profileId: string) {
    return this.recommendationRuns
      .filter((item) => item.tenant_id === tenantId && item.profile_id === profileId)
      .sort((left, right) => right.created_at.localeCompare(left.created_at));
  }

  async saveAuditEvent(event: Omit<AuditEvent, "id" | "created_at">) {
    const record = AuditEventSchema.parse({
      id: randomUUID(),
      created_at: new Date().toISOString(),
      ...event,
    });
    this.auditEvents.push(record);
    return record;
  }

  async listAuditEvents(tenantId: string, profileId?: string) {
    return this.auditEvents
      .filter(
        (item) =>
          item.tenant_id === tenantId &&
          (profileId === undefined || item.profile_id === undefined || item.profile_id === profileId),
      )
      .sort((left, right) => right.created_at.localeCompare(left.created_at));
  }

  async listAlerts(tenantId: string, profileId: string) {
    return this.alerts
      .filter((item) => item.tenant_id === tenantId && item.profile_id === profileId)
      .sort((left, right) => right.created_at.localeCompare(left.created_at));
  }

  async getEvolutionReport(tenantId: string, profileId: string, biomarker: BiomarkerKey) {
    const series = this.labResults
      .filter(
        (item) =>
          item.tenant_id === tenantId &&
          item.profile_id === profileId &&
          item.biomarker === biomarker,
      )
      .sort((left, right) => left.captured_at.localeCompare(right.captured_at))
      .map((item) => ({
        biomarker: item.biomarker,
        captured_at: item.captured_at,
        value: item.value,
      }));

    const adherenceRecords = this.adherenceLogs.filter(
      (item) => item.tenant_id === tenantId && item.profile_id === profileId,
    );
    const averageHydration =
      adherenceRecords.reduce((sum, item) => sum + (item.hydration_completed_percent ?? 0), 0) /
      Math.max(1, adherenceRecords.length);

    const feedback =
      series.length >= 2 && series.at(-1)!.value > series[0]!.value
        ? `O marcador ${biomarker} melhorou em relação ao baseline inicial.`
        : `O marcador ${biomarker} ainda precisa de acompanhamento consistente.`;

    return EvolutionReportSchema.parse({
      tenant_id: tenantId,
      profile_id: profileId,
      generated_at: new Date().toISOString(),
      series,
      adherence_correlation: [
        { label: "hidratação", score: Number(averageHydration.toFixed(2)) },
      ],
      motivational_feedback: feedback,
    });
  }

  async saveVisionReviewItem(input: Omit<VisionReviewItem, "id" | "created_at">) {
    const record: VisionReviewItem = {
      id: randomUUID(),
      created_at: new Date().toISOString(),
      ...input,
    };
    this.visionReviewItems.push(record);
    return record;
  }

  async getVisionReviewItem(tenantId: string, profileId: string, reviewItemId: string) {
    const item = this.visionReviewItems.find(
      (entry) =>
        entry.id === reviewItemId &&
        entry.tenant_id === tenantId &&
        entry.profile_id === profileId,
    );

    if (!item) {
      throw new Error(`Vision review item ${reviewItemId} not found for profile ${profileId}.`);
    }

    return item;
  }

  async listVisionReviewQueue(
    tenantId: string,
    statuses: VisionReviewStatus[] = ["pending_review"],
  ): Promise<VisionReviewQueueItem[]> {
    return this.visionReviewItems
      .filter((item) => item.tenant_id === tenantId && statuses.includes(item.status))
      .sort((left, right) => right.created_at.localeCompare(left.created_at))
      .map((item) => ({
        ...item,
        profile_name: this.profiles.get(item.profile_id)?.name ?? "Perfil removido",
      }));
  }

  async reviewVisionReviewItem(input: {
    tenant_id: string;
    profile_id: string;
    review_item_id: string;
    status: VisionReviewStatus;
    reason: string;
    reviewed_result?: VisionExtractionResult;
    reviewed_by?: string;
    reviewed_at?: string;
  }) {
    const index = this.visionReviewItems.findIndex(
      (item) =>
        item.id === input.review_item_id &&
        item.tenant_id === input.tenant_id &&
        item.profile_id === input.profile_id,
    );

    if (index === -1) {
      throw new Error(`Vision review item ${input.review_item_id} not found.`);
    }

    const current = this.visionReviewItems[index]!;
    const updated: VisionReviewItem = {
      ...current,
      status: input.status,
      reason: input.reason,
      reviewed_at: input.reviewed_at ?? new Date().toISOString(),
      ...(input.reviewed_by ? { reviewed_by: input.reviewed_by } : {}),
      ...(input.reviewed_result ? { reviewed_result: input.reviewed_result } : {}),
    };

    this.visionReviewItems[index] = updated;
    return updated;
  }

  private getLatestRecord<T extends { tenant_id: string; profile_id: string; captured_at: string }>(
    records: T[],
    tenantId: string,
    profileId: string,
  ): T | undefined {
    return records
      .filter((item) => item.tenant_id === tenantId && item.profile_id === profileId)
      .sort((left, right) => right.captured_at.localeCompare(left.captured_at))[0];
  }

  private resolveActiveProtocols(tenantId: string, profileId: string) {
    const selections = this.resolveProtocolSelections(tenantId, profileId);
    return selections
      .filter((selection) => selection.enabled && selection.ruleset_id)
      .map((selection) =>
        this.protocolRulesets.find((ruleset) => ruleset.id === selection.ruleset_id),
      )
      .filter(Boolean) as ProtocolRuleSet[];
  }

  private resolveProtocolSelections(tenantId: string, profileId: string) {
    const layers: ProtocolRuleSet["layer"][] = ["core_method", "detox_layer", "biohack_layer"];

    return layers.map((layer) => {
      const explicit = this.protocolSelections.get(`${profileId}:${layer}`);
      if (explicit) {
        return explicit;
      }

      const fallback = this.protocolRulesets.find(
        (ruleset) =>
          ruleset.layer === layer &&
          (!ruleset.tenant_id || ruleset.tenant_id === tenantId) &&
          (!ruleset.profile_id || ruleset.profile_id === profileId),
      );

      return ProfileProtocolSelectionSchema.parse({
        tenant_id: tenantId,
        profile_id: profileId,
        layer,
        ruleset_id: fallback?.id,
        enabled: fallback !== undefined,
        updated_at: new Date().toISOString(),
      });
    });
  }
}
