import { createClient, type SupabaseClient } from "@supabase/supabase-js";
import {
  AuditEventSchema,
  DayOfWeek,
  DailyScriptRecordSchema,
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
  type TrainingSchedule,
  type VisionExtractionResult,
  type VisionReviewItem,
  type VisionReviewQueueItem,
  type VisionReviewStatus,
} from "@integrative-health/contracts";
import type { ClinicalRepository, StoredProtocolDocument } from "../types.js";

type JsonRecord = Record<string, unknown>;

function unwrapData<T>(result: { data: T | null; error: { message: string } | null }): T {
  if (result.error) {
    throw new Error(result.error.message);
  }

  if (result.data === null) {
    throw new Error("Supabase query returned no data.");
  }

  return result.data;
}

function maybeData<T>(result: { data: T | null; error: { message: string } | null }): T | null {
  if (result.error) {
    throw new Error(result.error.message);
  }

  return result.data;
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

export class SupabaseClinicalRepository implements ClinicalRepository {
  private readonly client: SupabaseClient;

  constructor(supabaseUrl: string, serviceRoleKey: string) {
    this.client = createClient(supabaseUrl, serviceRoleKey, {
      auth: {
        persistSession: false,
        autoRefreshToken: false,
      },
    });
  }

  async getTenantOverview(tenantId: string) {
    const tenantRow = unwrapData(
      await this.client.from("tenants").select("*").eq("id", tenantId).single(),
    );
    const profiles = await this.listProfiles(tenantId);
    const activeProtocolCountResult = await this.client
      .from("protocol_rulesets")
      .select("id", { count: "exact", head: true })
      .or(`tenant_id.is.null,tenant_id.eq.${tenantId}`)
      .eq("is_active", true);
    if (activeProtocolCountResult.error) {
      throw new Error(activeProtocolCountResult.error.message);
    }
    const pendingProtocolCountResult = await this.client
      .from("protocol_documents")
      .select("id", { count: "exact", head: true })
      .eq("tenant_id", tenantId)
      .in("status", ["pending_review", "ambiguous"]);
    if (pendingProtocolCountResult.error) {
      throw new Error(pendingProtocolCountResult.error.message);
    }
    const activeAlertCountResult = await this.client
      .from("alerts")
      .select("id", { count: "exact", head: true })
      .eq("tenant_id", tenantId);
    if (activeAlertCountResult.error) {
      throw new Error(activeAlertCountResult.error.message);
    }
    const latestScript = maybeData(
      await this.client
        .from("daily_scripts")
        .select("generated_at")
        .eq("tenant_id", tenantId)
        .order("generated_at", { ascending: false })
        .limit(1)
        .maybeSingle(),
    ) as { generated_at?: string } | null;

    return TenantOverviewSchema.parse({
      tenant: TenantSchema.parse(tenantRow),
      profiles,
      active_protocol_count: activeProtocolCountResult.count ?? 0,
      pending_protocol_document_count: pendingProtocolCountResult.count ?? 0,
      active_alert_count: activeAlertCountResult.count ?? 0,
      latest_daily_script_at: latestScript?.generated_at,
    });
  }

  async listProfiles(tenantId: string) {
    const rows = unwrapData(
      await this.client
        .from("profiles")
        .select("*")
        .eq("tenant_id", tenantId)
        .order("created_at", { ascending: true }),
    ) as JsonRecord[];

    return rows.map((row) => ProfileSchema.parse(row));
  }

  async createProfile(input: CreateProfileInput) {
    const row = unwrapData(
      await this.client
        .from("profiles")
        .insert({
          tenant_id: input.tenant_id,
          created_by: input.created_by ?? null,
          name: input.name,
          relationship: input.relationship,
          age_years: input.age_years,
        })
        .select("*")
        .single(),
    );

    return ProfileSchema.parse(row);
  }

  async updateProfileMedications(input: ProfileMedicationsUpdate) {
    await this.client
      .from("profile_medications")
      .delete()
      .eq("tenant_id", input.tenant_id)
      .eq("profile_id", input.profile_id);

    if (input.medications.length > 0) {
      const payload = input.medications.map((medication) => ({
        tenant_id: input.tenant_id,
        profile_id: input.profile_id,
        name: medication.name,
        dosage: medication.dosage ?? null,
        schedule: medication.schedule ?? null,
      }));

      const result = await this.client.from("profile_medications").insert(payload);
      if (result.error) {
        throw new Error(result.error.message);
      }
    }

    const profileRow = unwrapData(
      await this.client.from("profiles").select("*").eq("id", input.profile_id).single(),
    );
    return ProfileSchema.parse(profileRow);
  }

  async getProfilePreferences(tenantId: string, profileId: string) {
    const row = maybeData(
      await this.client
        .from("profile_preferences")
        .select("*")
        .eq("tenant_id", tenantId)
        .eq("profile_id", profileId)
        .maybeSingle(),
    ) as JsonRecord | null;

    if (!row) {
      return buildDefaultPreferences(tenantId, profileId);
    }

    return ProfilePreferencesSchema.parse({
      tenant_id: String(row.tenant_id),
      profile_id: String(row.profile_id),
      hydration_ml_per_kg: Number(row.hydration_ml_per_kg),
      hydration_focus_until_hour: Number(row.hydration_focus_until_hour),
      fasting_enabled: Boolean(row.fasting_enabled),
      fasting_start_hour: row.fasting_start_hour === null ? undefined : Number(row.fasting_start_hour),
      fasting_end_hour: row.fasting_end_hour === null ? undefined : Number(row.fasting_end_hour),
    });
  }

  async upsertProfilePreferences(preferences: ProfilePreferences) {
    const parsed = ProfilePreferencesSchema.parse(preferences);
    const result = await this.client.from("profile_preferences").upsert(
      {
        tenant_id: parsed.tenant_id,
        profile_id: parsed.profile_id,
        hydration_ml_per_kg: parsed.hydration_ml_per_kg,
        hydration_focus_until_hour: parsed.hydration_focus_until_hour,
        fasting_enabled: parsed.fasting_enabled,
        fasting_start_hour: parsed.fasting_start_hour ?? null,
        fasting_end_hour: parsed.fasting_end_hour ?? null,
      },
      {
        onConflict: "profile_id",
      },
    );

    if (result.error) {
      throw new Error(result.error.message);
    }

    return parsed;
  }

  async getTrainingSchedule(tenantId: string, profileId: string) {
    const rows = unwrapData(
      await this.client
        .from("training_schedule_entries")
        .select("*")
        .eq("tenant_id", tenantId)
        .eq("profile_id", profileId)
        .order("created_at", { ascending: true }),
    ) as JsonRecord[];

    if (rows.length === 0) {
      return buildDefaultTrainingSchedule(tenantId, profileId);
    }

    return TrainingScheduleSchema.parse({
      tenant_id: tenantId,
      profile_id: profileId,
      entries: rows.map((row) => ({
        day_of_week: row.day_of_week,
        training_type: row.training_type,
        label: row.label,
        target_heart_rate_min:
          row.target_heart_rate_min === null ? undefined : Number(row.target_heart_rate_min),
        target_heart_rate_max:
          row.target_heart_rate_max === null ? undefined : Number(row.target_heart_rate_max),
        interval_work_seconds:
          row.interval_work_seconds === null ? undefined : Number(row.interval_work_seconds),
        interval_rest_seconds:
          row.interval_rest_seconds === null ? undefined : Number(row.interval_rest_seconds),
      })),
    });
  }

  async replaceTrainingSchedule(schedule: TrainingSchedule) {
    const parsed = TrainingScheduleSchema.parse(schedule);

    const deleteResult = await this.client
      .from("training_schedule_entries")
      .delete()
      .eq("tenant_id", parsed.tenant_id)
      .eq("profile_id", parsed.profile_id);
    if (deleteResult.error) {
      throw new Error(deleteResult.error.message);
    }

    if (parsed.entries.length > 0) {
      const insertResult = await this.client.from("training_schedule_entries").insert(
        parsed.entries.map((entry) => ({
          tenant_id: parsed.tenant_id,
          profile_id: parsed.profile_id,
          day_of_week: entry.day_of_week,
          training_type: entry.training_type,
          label: entry.label,
          target_heart_rate_min: entry.target_heart_rate_min ?? null,
          target_heart_rate_max: entry.target_heart_rate_max ?? null,
          interval_work_seconds: entry.interval_work_seconds ?? null,
          interval_rest_seconds: entry.interval_rest_seconds ?? null,
        })),
      );

      if (insertResult.error) {
        throw new Error(insertResult.error.message);
      }
    }

    return parsed;
  }

  async getProfileProtocolSelections(tenantId: string, profileId: string) {
    const rows = unwrapData(
      await this.client
        .from("profile_protocol_selections")
        .select("*")
        .eq("tenant_id", tenantId)
        .eq("profile_id", profileId),
    ) as JsonRecord[];

    if (rows.length === 0) {
      return this.resolveFallbackProtocolSelections(tenantId, profileId);
    }

    return rows.map((row) =>
      ProfileProtocolSelectionSchema.parse({
        tenant_id: String(row.tenant_id),
        profile_id: String(row.profile_id),
        layer: row.layer,
        ruleset_id: row.ruleset_id ? String(row.ruleset_id) : undefined,
        enabled: Boolean(row.enabled),
        updated_at: String(row.updated_at ?? row.created_at ?? new Date().toISOString()),
      }),
    );
  }

  async upsertProfileProtocolSelection(selection: ProfileProtocolSelection) {
    const parsed = ProfileProtocolSelectionSchema.parse({
      ...selection,
      updated_at: selection.updated_at ?? new Date().toISOString(),
    });

    const result = await this.client.from("profile_protocol_selections").upsert(
      {
        tenant_id: parsed.tenant_id,
        profile_id: parsed.profile_id,
        layer: parsed.layer,
        ruleset_id: parsed.ruleset_id ?? null,
        enabled: parsed.enabled,
        updated_at: parsed.updated_at,
      },
      {
        onConflict: "profile_id,layer",
      },
    );

    if (result.error) {
      throw new Error(result.error.message);
    }

    return parsed;
  }

  async getHealthSnapshot(tenantId: string, profileId: string) {
    const profileRow = unwrapData(
      await this.client
        .from("profiles")
        .select("*")
        .eq("tenant_id", tenantId)
        .eq("id", profileId)
        .single(),
    ) as JsonRecord;
    const medications = await this.getProfileMedications(tenantId, profileId);
    const preferences = await this.getProfilePreferences(tenantId, profileId);
    const trainingSchedule = await this.getTrainingSchedule(tenantId, profileId);
    const todayScheduleEntry = trainingSchedule.entries.find(
      (entry) => entry.day_of_week === resolveDayOfWeek(),
    );
    const activeProtocols = await this.resolveActiveProtocols(tenantId, profileId);
    const labResults = await this.getLabResults(tenantId, profileId);
    const latestBodyComposition = await this.getLatestPayloadRow<BodyCompositionLogInput>(
      "body_composition_logs",
      tenantId,
      profileId,
    );
    const latestSleep = await this.getLatestPayloadRow<SleepLogInput>(
      "sleep_logs",
      tenantId,
      profileId,
    );
    const latestSymptoms = maybeData(
      await this.client
        .from("symptom_logs")
        .select("*")
        .eq("tenant_id", tenantId)
        .eq("profile_id", profileId)
        .order("captured_at", { ascending: false })
        .limit(1)
        .maybeSingle(),
    ) as JsonRecord | null;
    const latestAdherence = await this.getLatestPayloadRow<HabitAdherenceLog>(
      "habit_adherence_logs",
      tenantId,
      profileId,
    );

    return HealthSnapshotSchema.parse({
      tenant_id: tenantId,
      profile_id: profileId,
      profile_name: String(profileRow.name),
      age_years: Number(profileRow.age_years),
      medications,
      preferences,
      training_schedule: trainingSchedule,
      today_schedule_entry: todayScheduleEntry,
      active_protocols: activeProtocols,
      lab_results: labResults,
      latest_body_composition: latestBodyComposition,
      latest_sleep: latestSleep,
      latest_symptoms:
        latestSymptoms === null
          ? undefined
          : {
              tenant_id: latestSymptoms.tenant_id,
              profile_id: latestSymptoms.profile_id,
              created_by: latestSymptoms.created_by ?? undefined,
              captured_at: latestSymptoms.captured_at,
              symptoms: Array.isArray(latestSymptoms.symptoms) ? latestSymptoms.symptoms : [],
              fatigue_score: latestSymptoms.fatigue_score ?? undefined,
              cognitive_clarity_score: latestSymptoms.cognitive_clarity_score ?? undefined,
              notes: latestSymptoms.notes ?? undefined,
            },
      latest_adherence: latestAdherence,
      today_training: todayScheduleEntry?.training_type ?? this.resolveTrainingPlan(),
    });
  }

  async saveBodyCompositionLog(log: BodyCompositionLogInput) {
    const result = await this.client.from("body_composition_logs").insert({
      tenant_id: log.tenant_id,
      profile_id: log.profile_id,
      created_by: log.created_by ?? null,
      source: log.source,
      captured_at: log.captured_at,
      payload: log,
      source_asset_path: null,
    });
    if (result.error) {
      throw new Error(result.error.message);
    }
    return log;
  }

  async saveSleepLog(log: SleepLogInput) {
    const result = await this.client.from("sleep_logs").insert({
      tenant_id: log.tenant_id,
      profile_id: log.profile_id,
      created_by: log.created_by ?? null,
      source: log.source,
      captured_at: log.captured_at,
      payload: log,
      source_asset_path: null,
    });
    if (result.error) {
      throw new Error(result.error.message);
    }
    return log;
  }

  async saveSymptomLog(log: SymptomLogInput) {
    const result = await this.client.from("symptom_logs").insert({
      tenant_id: log.tenant_id,
      profile_id: log.profile_id,
      created_by: log.created_by ?? null,
      captured_at: log.captured_at,
      symptoms: log.symptoms,
      fatigue_score: log.fatigue_score ?? null,
      cognitive_clarity_score: log.cognitive_clarity_score ?? null,
      notes: log.notes ?? null,
    });
    if (result.error) {
      throw new Error(result.error.message);
    }
    return log;
  }

  async saveHabitAdherenceLog(log: HabitAdherenceLog) {
    const result = await this.client.from("habit_adherence_logs").insert({
      tenant_id: log.tenant_id,
      profile_id: log.profile_id,
      created_by: log.created_by ?? null,
      captured_at: log.captured_at,
      payload: log,
    });
    if (result.error) {
      throw new Error(result.error.message);
    }
    return log;
  }

  async saveLabResult(result: LabResult) {
    const response = await this.client.from("lab_results").insert({
      tenant_id: result.tenant_id,
      profile_id: result.profile_id,
      created_by: result.created_by ?? null,
      source: "manual",
      captured_at: result.captured_at,
      biomarker: result.biomarker,
      value: result.value,
      unit: result.unit,
      reference_min: result.reference_min ?? null,
      reference_max: result.reference_max ?? null,
      lab_name: result.lab_name ?? null,
    });
    if (response.error) {
      throw new Error(response.error.message);
    }
    return result;
  }

  async saveProtocolDocument(document: StoredProtocolDocument) {
    const row = unwrapData(
      await this.client
        .from("protocol_documents")
        .insert({
          id: document.id,
          tenant_id: document.tenant_id,
          profile_id: document.profile_id,
          created_by: document.created_by ?? null,
          layer: document.layer,
          file_name: document.file_name,
          content_type: document.content_type,
          raw_text: document.raw_text,
          raw_storage_path: null,
          sanitized_text: document.sanitized_text,
          status: document.status,
          validation_reason: document.reason,
          reviewed_at: document.reviewed_at ?? null,
          reviewed_by: document.reviewed_by ?? null,
          derived_ruleset_id: document.derived_ruleset_id ?? null,
          created_at: document.created_at,
        })
        .select("*")
        .single(),
    ) as JsonRecord;

    return {
      id: String(row.id),
      tenant_id: String(row.tenant_id),
      profile_id: String(row.profile_id),
      created_by: row.created_by ? String(row.created_by) : undefined,
      layer: row.layer as StoredProtocolDocument["layer"],
      file_name: String(row.file_name),
      content_type: String(row.content_type),
      raw_text: String(row.raw_text ?? ""),
      sanitized_text: String(row.sanitized_text ?? ""),
      status: row.status as StoredProtocolDocument["status"],
      reason: String(row.validation_reason ?? ""),
      reviewed_at: row.reviewed_at ? String(row.reviewed_at) : undefined,
      reviewed_by: row.reviewed_by ? String(row.reviewed_by) : undefined,
      derived_ruleset_id: row.derived_ruleset_id ? String(row.derived_ruleset_id) : undefined,
      created_at: String(row.created_at),
    };
  }

  async getProtocolDocument(tenantId: string, profileId: string, documentId: string) {
    const row = unwrapData(
      await this.client
        .from("protocol_documents")
        .select("*")
        .eq("tenant_id", tenantId)
        .eq("profile_id", profileId)
        .eq("id", documentId)
        .single(),
    ) as JsonRecord;

    return {
      id: String(row.id),
      tenant_id: String(row.tenant_id),
      profile_id: String(row.profile_id),
      created_by: row.created_by ? String(row.created_by) : undefined,
      layer: row.layer as StoredProtocolDocument["layer"],
      file_name: String(row.file_name),
      content_type: String(row.content_type),
      raw_text: String(row.raw_text ?? ""),
      sanitized_text: String(row.sanitized_text ?? ""),
      status: row.status as StoredProtocolDocument["status"],
      reason: String(row.validation_reason ?? ""),
      reviewed_at: row.reviewed_at ? String(row.reviewed_at) : undefined,
      reviewed_by: row.reviewed_by ? String(row.reviewed_by) : undefined,
      derived_ruleset_id: row.derived_ruleset_id ? String(row.derived_ruleset_id) : undefined,
      created_at: String(row.created_at),
    };
  }

  async listProtocolDocuments(tenantId: string, profileId: string) {
    const rows = unwrapData(
      await this.client
        .from("protocol_documents")
        .select("*")
        .eq("tenant_id", tenantId)
        .eq("profile_id", profileId)
        .order("created_at", { ascending: false }),
    ) as JsonRecord[];

    return rows.map((row) => ({
      id: String(row.id),
      tenant_id: String(row.tenant_id),
      profile_id: String(row.profile_id),
      created_by: row.created_by ? String(row.created_by) : undefined,
      layer: row.layer as StoredProtocolDocument["layer"],
      file_name: String(row.file_name),
      content_type: String(row.content_type),
      raw_text: String(row.raw_text ?? ""),
      sanitized_text: String(row.sanitized_text ?? ""),
      status: row.status as StoredProtocolDocument["status"],
      reason: String(row.validation_reason ?? ""),
      reviewed_at: row.reviewed_at ? String(row.reviewed_at) : undefined,
      reviewed_by: row.reviewed_by ? String(row.reviewed_by) : undefined,
      derived_ruleset_id: row.derived_ruleset_id ? String(row.derived_ruleset_id) : undefined,
      created_at: String(row.created_at),
    }));
  }

  async listProtocolReviewQueue(
    tenantId: string,
    statuses: ProtocolDocumentStatus[] = ["pending_review", "ambiguous"],
  ) {
    const rows = unwrapData(
      await this.client
        .from("protocol_documents")
        .select("*, profiles(name)")
        .eq("tenant_id", tenantId)
        .in("status", statuses)
        .order("created_at", { ascending: false }),
    ) as Array<JsonRecord & { profiles?: { name?: string } | { name?: string }[] | null }>;

    return rows.map((row) =>
      ProtocolReviewQueueItemSchema.parse({
        id: String(row.id),
        tenant_id: String(row.tenant_id),
        profile_id: String(row.profile_id),
        created_by: row.created_by ? String(row.created_by) : undefined,
        layer: row.layer,
        file_name: String(row.file_name),
        content_type: String(row.content_type),
        raw_text: String(row.raw_text ?? ""),
        sanitized_text: String(row.sanitized_text ?? ""),
        status: row.status,
        reason: String(row.validation_reason ?? ""),
        reviewed_at: row.reviewed_at ? String(row.reviewed_at) : undefined,
        reviewed_by: row.reviewed_by ? String(row.reviewed_by) : undefined,
        derived_ruleset_id: row.derived_ruleset_id ? String(row.derived_ruleset_id) : undefined,
        created_at: String(row.created_at),
        profile_name: Array.isArray(row.profiles)
          ? String(row.profiles[0]?.name ?? "Perfil removido")
          : String(row.profiles?.name ?? "Perfil removido"),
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
    const reviewedAt = input.reviewed_at ?? new Date().toISOString();
    const updatePayload: JsonRecord = {
      status: input.status,
      validation_reason: input.reason,
      sanitized_text: input.sanitized_text,
      reviewed_by: input.reviewed_by ?? null,
      reviewed_at: reviewedAt,
      derived_ruleset_id: input.derived_ruleset_id ?? null,
    };

    if (input.layer) {
      updatePayload.layer = input.layer;
    }

    const row = unwrapData(
      await this.client
        .from("protocol_documents")
        .update(updatePayload)
        .eq("tenant_id", input.tenant_id)
        .eq("profile_id", input.profile_id)
        .eq("id", input.document_id)
        .select("*")
        .single(),
    ) as JsonRecord;

    return {
      id: String(row.id),
      tenant_id: String(row.tenant_id),
      profile_id: String(row.profile_id),
      created_by: row.created_by ? String(row.created_by) : undefined,
      layer: row.layer as StoredProtocolDocument["layer"],
      file_name: String(row.file_name),
      content_type: String(row.content_type),
      raw_text: String(row.raw_text ?? ""),
      sanitized_text: String(row.sanitized_text ?? ""),
      status: row.status as StoredProtocolDocument["status"],
      reason: String(row.validation_reason ?? ""),
      reviewed_at: row.reviewed_at ? String(row.reviewed_at) : undefined,
      reviewed_by: row.reviewed_by ? String(row.reviewed_by) : undefined,
      derived_ruleset_id: row.derived_ruleset_id ? String(row.derived_ruleset_id) : undefined,
      created_at: String(row.created_at),
    };
  }

  async saveProtocolRuleset(ruleset: ProtocolRuleSet) {
    const row = unwrapData(
      await this.client
        .from("protocol_rulesets")
        .insert({
          id: ruleset.id ?? undefined,
          tenant_id: ruleset.tenant_id ?? null,
          profile_id: ruleset.profile_id ?? null,
          source_document_id: ruleset.metadata.source_document_id ?? null,
          created_by: null,
          layer: ruleset.layer,
          slug: ruleset.slug,
          version: ruleset.version,
          name: ruleset.name,
          summary: ruleset.summary,
          ruleset_json: ruleset,
          is_active: true,
        })
        .select("*")
        .single(),
    ) as JsonRecord;

    return this.mapRulesetRow(row);
  }

  async getInteractionRules() {
    const rows = unwrapData(await this.client.from("drug_herb_interactions").select("*")) as JsonRecord[];

    return rows.map((row) => ({
      herb_slug: String(row.herb_slug),
      medication_name: String(row.medication_name),
      severity: row.severity as InteractionRule["severity"],
      rationale: String(row.rationale),
      action: String(row.action),
    }));
  }

  async getProtocolRulesets(tenantId: string, profileId: string) {
    const rows = unwrapData(
      await this.client
        .from("protocol_rulesets")
        .select("*")
        .or(`tenant_id.is.null,tenant_id.eq.${tenantId}`)
        .eq("is_active", true)
        .order("layer", { ascending: true }),
    ) as JsonRecord[];

    return rows
      .map((row) => this.mapRulesetRow(row))
      .filter((item) => !item.profile_id || item.profile_id === profileId);
  }

  async saveDailyScript(script: DailyScript) {
    const row = unwrapData(
      await this.client
        .from("daily_scripts")
        .insert({
          tenant_id: script.tenant_id,
          profile_id: script.profile_id,
          generated_at: script.generated_at,
          script_json: script,
        })
        .select("id, generated_at, created_at")
        .single(),
    ) as JsonRecord;

    if (script.interaction_alerts.length > 0) {
      const alertPayload = script.interaction_alerts.map((alert) => ({
        tenant_id: script.tenant_id,
        profile_id: script.profile_id,
        severity: alert.severity,
        title: alert.title,
        message: alert.message,
        source: alert.source,
      }));

      const alertsInsert = await this.client.from("alerts").insert(alertPayload);
      if (alertsInsert.error) {
        throw new Error(alertsInsert.error.message);
      }
    }

    return DailyScriptRecordSchema.parse({
      ...script,
      id: String(row.id),
      generated_at: String(row.generated_at),
      created_at: String(row.created_at),
    });
  }

  async listDailyScripts(tenantId: string, profileId: string) {
    const rows = unwrapData(
      await this.client
        .from("daily_scripts")
        .select("id, generated_at, created_at, script_json")
        .eq("tenant_id", tenantId)
        .eq("profile_id", profileId)
        .order("generated_at", { ascending: false }),
    ) as JsonRecord[];

    return rows.map((row) =>
      DailyScriptRecordSchema.parse({
        ...(row.script_json as JsonRecord),
        id: String(row.id),
        generated_at: String(row.generated_at),
        created_at: String(row.created_at),
      }),
    );
  }

  async saveRecommendationRun(input: {
    tenant_id: string;
    profile_id: string;
    snapshot_json: import("@integrative-health/contracts").HealthSnapshot;
    output_json: DailyScript;
  }) {
    const row = unwrapData(
      await this.client
        .from("recommendation_runs")
        .insert(input)
        .select("*")
        .single(),
    ) as JsonRecord;

    return RecommendationRunSchema.parse({
      id: String(row.id),
      tenant_id: String(row.tenant_id),
      profile_id: String(row.profile_id),
      snapshot_json: row.snapshot_json,
      output_json: row.output_json,
      created_at: String(row.created_at),
    });
  }

  async listRecommendationRuns(tenantId: string, profileId: string) {
    const rows = unwrapData(
      await this.client
        .from("recommendation_runs")
        .select("*")
        .eq("tenant_id", tenantId)
        .eq("profile_id", profileId)
        .order("created_at", { ascending: false }),
    ) as JsonRecord[];

    return rows.map((row) =>
      RecommendationRunSchema.parse({
        id: String(row.id),
        tenant_id: String(row.tenant_id),
        profile_id: String(row.profile_id),
        snapshot_json: row.snapshot_json,
        output_json: row.output_json,
        created_at: String(row.created_at),
      }),
    );
  }

  async saveAuditEvent(event: Omit<AuditEvent, "id" | "created_at">) {
    const row = unwrapData(
      await this.client
        .from("audit_events")
        .insert({
          tenant_id: event.tenant_id,
          profile_id: event.profile_id ?? null,
          actor_user_id: event.actor_user_id ?? null,
          entity_type: event.entity_type,
          entity_id: event.entity_id ?? null,
          action: event.action,
          payload: event.payload,
        })
        .select("*")
        .single(),
    ) as JsonRecord;

    return AuditEventSchema.parse({
      id: String(row.id),
      tenant_id: String(row.tenant_id),
      profile_id: row.profile_id ? String(row.profile_id) : undefined,
      actor_user_id: row.actor_user_id ? String(row.actor_user_id) : undefined,
      entity_type: row.entity_type,
      entity_id: row.entity_id ? String(row.entity_id) : undefined,
      action: String(row.action),
      payload: (row.payload as JsonRecord) ?? {},
      created_at: String(row.created_at),
    });
  }

  async listAuditEvents(tenantId: string, profileId?: string) {
    let query = this.client
      .from("audit_events")
      .select("*")
      .eq("tenant_id", tenantId)
      .order("created_at", { ascending: false });

    if (profileId) {
      query = query.eq("profile_id", profileId);
    }

    const rows = unwrapData(await query) as JsonRecord[];

    return rows.map((row) =>
      AuditEventSchema.parse({
        id: String(row.id),
        tenant_id: String(row.tenant_id),
        profile_id: row.profile_id ? String(row.profile_id) : undefined,
        actor_user_id: row.actor_user_id ? String(row.actor_user_id) : undefined,
        entity_type: row.entity_type,
        entity_id: row.entity_id ? String(row.entity_id) : undefined,
        action: String(row.action),
        payload: (row.payload as JsonRecord) ?? {},
        created_at: String(row.created_at),
      }),
    );
  }

  async listAlerts(tenantId: string, profileId: string) {
    const rows = unwrapData(
      await this.client
        .from("alerts")
        .select("*")
        .eq("tenant_id", tenantId)
        .eq("profile_id", profileId)
        .order("created_at", { ascending: false }),
    ) as JsonRecord[];

    return rows.map((row) =>
      StoredAlertSchema.parse({
        id: String(row.id),
        tenant_id: String(row.tenant_id),
        profile_id: String(row.profile_id),
        created_at: String(row.created_at),
        severity: row.severity,
        title: row.title,
        message: row.message,
        source: row.source,
      }),
    );
  }

  async getEvolutionReport(tenantId: string, profileId: string, biomarker: BiomarkerKey) {
    const labRows = await this.getLabResults(tenantId, profileId, biomarker);
    const adherenceRows = unwrapData(
      await this.client
        .from("habit_adherence_logs")
        .select("payload")
        .eq("tenant_id", tenantId)
        .eq("profile_id", profileId),
    ) as JsonRecord[];

    const hydrationScores = adherenceRows
      .map((row) => Number((row.payload as JsonRecord).hydration_completed_percent ?? 0))
      .filter((value) => Number.isFinite(value));
    const averageHydration =
      hydrationScores.reduce((sum, value) => sum + value, 0) / Math.max(1, hydrationScores.length);
    const series = labRows.map((item) => ({
      biomarker: item.biomarker,
      captured_at: item.captured_at,
      value: item.value,
    }));

    return EvolutionReportSchema.parse({
      tenant_id: tenantId,
      profile_id: profileId,
      generated_at: new Date().toISOString(),
      series,
      adherence_correlation: [{ label: "hidratação", score: Number(averageHydration.toFixed(2)) }],
      motivational_feedback:
        series.length >= 2 && series.at(-1)!.value > series[0]!.value
          ? `O marcador ${biomarker} melhorou em relação ao baseline inicial.`
          : `O marcador ${biomarker} ainda precisa de acompanhamento consistente.`,
    });
  }

  async saveVisionReviewItem(input: Omit<VisionReviewItem, "id" | "created_at">) {
    const row = unwrapData(
      await this.client
        .from("vision_review_items")
        .insert({
          tenant_id: input.tenant_id,
          profile_id: input.profile_id,
          asset_type: input.asset_type,
          content_type: input.content_type,
          source_asset_path: input.source_asset_path ?? null,
          raw_preview_text: input.raw_preview_text,
          extracted_result_json: input.extracted_result,
          reviewed_result_json: input.reviewed_result ?? null,
          confidence_score: input.confidence_score ?? null,
          status: input.status,
          review_reason: input.reason,
          captured_at: input.captured_at,
          reviewed_by: input.reviewed_by ?? null,
          reviewed_at: input.reviewed_at ?? null,
        })
        .select("*")
        .single(),
    ) as JsonRecord;

    return this.mapVisionReviewRow(row);
  }

  async getVisionReviewItem(tenantId: string, profileId: string, reviewItemId: string) {
    const row = unwrapData(
      await this.client
        .from("vision_review_items")
        .select("*")
        .eq("tenant_id", tenantId)
        .eq("profile_id", profileId)
        .eq("id", reviewItemId)
        .single(),
    ) as JsonRecord;

    return this.mapVisionReviewRow(row);
  }

  async listVisionReviewQueue(
    tenantId: string,
    statuses: VisionReviewStatus[] = ["pending_review"],
  ): Promise<VisionReviewQueueItem[]> {
    const rows = unwrapData(
      await this.client
        .from("vision_review_items")
        .select("*, profiles(name)")
        .eq("tenant_id", tenantId)
        .in("status", statuses)
        .order("created_at", { ascending: false }),
    ) as Array<JsonRecord & { profiles?: { name?: string } | { name?: string }[] | null }>;

    return rows.map((row) => ({
      ...this.mapVisionReviewRow(row),
      profile_name: Array.isArray(row.profiles)
        ? String(row.profiles[0]?.name ?? "Perfil removido")
        : String(row.profiles?.name ?? "Perfil removido"),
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
    const reviewedAt = input.reviewed_at ?? new Date().toISOString();
    const updatePayload: JsonRecord = {
      status: input.status,
      review_reason: input.reason,
      reviewed_at: reviewedAt,
      reviewed_by: input.reviewed_by ?? null,
    };

    if (input.reviewed_result) {
      updatePayload.reviewed_result_json = input.reviewed_result;
    }

    const row = unwrapData(
      await this.client
        .from("vision_review_items")
        .update(updatePayload)
        .eq("tenant_id", input.tenant_id)
        .eq("profile_id", input.profile_id)
        .eq("id", input.review_item_id)
        .select("*")
        .single(),
    ) as JsonRecord;

    return this.mapVisionReviewRow(row);
  }

  private async getProfileMedications(tenantId: string, profileId: string): Promise<Medication[]> {
    const rows = unwrapData(
      await this.client
        .from("profile_medications")
        .select("name, dosage, schedule")
        .eq("tenant_id", tenantId)
        .eq("profile_id", profileId),
    ) as JsonRecord[];

    return rows.map((row) => ({
      name: String(row.name),
      dosage: row.dosage ? String(row.dosage) : undefined,
      schedule: row.schedule ? String(row.schedule) : undefined,
    }));
  }

  private async getLabResults(
    tenantId: string,
    profileId: string,
    biomarker?: BiomarkerKey,
  ): Promise<LabResult[]> {
    let query = this.client
      .from("lab_results")
      .select("*")
      .eq("tenant_id", tenantId)
      .eq("profile_id", profileId)
      .order("captured_at", { ascending: true });

    if (biomarker) {
      query = query.eq("biomarker", biomarker);
    }

    const rows = unwrapData(await query) as JsonRecord[];
    return rows.map((row) => ({
      tenant_id: String(row.tenant_id),
      profile_id: String(row.profile_id),
      created_by: row.created_by ? String(row.created_by) : undefined,
      captured_at: String(row.captured_at),
      biomarker: row.biomarker as LabResult["biomarker"],
      value: Number(row.value),
      unit: String(row.unit),
      reference_min: row.reference_min === null ? undefined : Number(row.reference_min),
      reference_max: row.reference_max === null ? undefined : Number(row.reference_max),
      lab_name: row.lab_name ? String(row.lab_name) : undefined,
    }));
  }

  private async getLatestPayloadRow<T extends JsonRecord>(
    table: "body_composition_logs" | "sleep_logs" | "habit_adherence_logs",
    tenantId: string,
    profileId: string,
  ): Promise<T | undefined> {
    const row = maybeData(
      await this.client
        .from(table)
        .select("payload")
        .eq("tenant_id", tenantId)
        .eq("profile_id", profileId)
        .order("captured_at", { ascending: false })
        .limit(1)
        .maybeSingle(),
    ) as { payload?: T } | null;

    return row?.payload;
  }

  private mapRulesetRow(row: JsonRecord): ProtocolRuleSet {
    const rulesetJson = (row.ruleset_json ?? {}) as JsonRecord;
    return {
      ...(rulesetJson as ProtocolRuleSet),
      id: String(row.id),
      tenant_id: row.tenant_id ? String(row.tenant_id) : undefined,
      profile_id: row.profile_id ? String(row.profile_id) : undefined,
      layer: row.layer as ProtocolRuleSet["layer"],
      slug: String(row.slug),
      version: Number(row.version),
      name: String(row.name),
      summary: String(row.summary),
    };
  }

  private mapVisionReviewRow(row: JsonRecord): VisionReviewItem {
    return {
      id: String(row.id),
      tenant_id: String(row.tenant_id),
      profile_id: String(row.profile_id),
      asset_type: row.asset_type as VisionReviewItem["asset_type"],
      content_type: String(row.content_type),
      source_asset_path: row.source_asset_path ? String(row.source_asset_path) : undefined,
      raw_preview_text: String(row.raw_preview_text ?? ""),
      extracted_result: row.extracted_result_json as VisionExtractionResult,
      reviewed_result: row.reviewed_result_json
        ? (row.reviewed_result_json as VisionExtractionResult)
        : undefined,
      confidence_score: row.confidence_score === null ? undefined : Number(row.confidence_score),
      status: row.status as VisionReviewStatus,
      reason: String(row.review_reason),
      captured_at: String(row.captured_at),
      reviewed_by: row.reviewed_by ? String(row.reviewed_by) : undefined,
      reviewed_at: row.reviewed_at ? String(row.reviewed_at) : undefined,
      created_at: String(row.created_at),
    };
  }

  private async resolveActiveProtocols(tenantId: string, profileId: string) {
    const rulesets = await this.getProtocolRulesets(tenantId, profileId);
    const selections = await this.getProfileProtocolSelections(tenantId, profileId);
    return selections
      .filter((selection) => selection.enabled && selection.ruleset_id)
      .map((selection) => rulesets.find((ruleset) => ruleset.id === selection.ruleset_id))
      .filter(Boolean) as ProtocolRuleSet[];
  }

  private async resolveFallbackProtocolSelections(tenantId: string, profileId: string) {
    const rulesets = await this.getProtocolRulesets(tenantId, profileId);
    const layers: ProtocolRuleSet["layer"][] = ["core_method", "detox_layer", "biohack_layer"];

    return layers.map((layer) => {
      const ruleset = rulesets.find((item) => item.layer === layer);
      return ProfileProtocolSelectionSchema.parse({
        tenant_id: tenantId,
        profile_id: profileId,
        layer,
        ruleset_id: ruleset?.id,
        enabled: ruleset !== undefined,
        updated_at: new Date().toISOString(),
      });
    });
  }

  private resolveTrainingPlan(date = new Date()) {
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
}
