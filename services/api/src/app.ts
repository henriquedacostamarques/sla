import { randomUUID } from "node:crypto";
import cors from "@fastify/cors";
import Fastify from "fastify";
import {
  ProfileProtocolSelectionSchema,
  BodyCompositionLogInputSchema,
  CreateProfileInputSchema,
  HabitAdherenceLogSchema,
  LabResultSchema,
  ProfilePreferencesSchema,
  ProfileMedicationsUpdateSchema,
  ProtocolDocumentInputSchema,
  ProtocolDocumentReviewInputSchema,
  SleepLogInputSchema,
  SymptomLogInputSchema,
  TrainingScheduleSchema,
  VisionExtractionInputSchema,
  VisionReviewDecisionInputSchema,
  type VisionExtractionResult,
  type BiomarkerKey,
} from "@integrative-health/contracts";
import { z } from "zod";
import { config } from "./config.js";
import { containsSuspiciousContent, sanitizeFreeText } from "./lib/sanitization.js";
import { decodeBase64ToText } from "./lib/text.js";
import { OpenAiProvider } from "./providers/openai-ai-provider.js";
import { buildStorageProvider } from "./providers/storage-provider.js";
import { MemoryClinicalRepository, demoProfileId, demoTenantId } from "./repositories/memory-clinical-repository.js";
import { SupabaseClinicalRepository } from "./repositories/supabase-clinical-repository.js";
import { DailyConsultantService } from "./services/daily-consultant.js";
import { IngestionValidatorService } from "./services/ingestion-validator.js";
import { InteractionSafetyService } from "./services/interaction-safety-service.js";
import { PipelineEngine } from "./services/pipeline-engine.js";
import { DefaultShoppingListService } from "./services/shopping-list-service.js";
import { StructuredExtractorService } from "./services/structured-extractor.js";
import { VisionExtractorService } from "./services/vision-extractor.js";
import type { AiProvider, ClinicalRepository, ShoppingListService, StorageProvider } from "./types.js";

const DailyScriptRequestSchema = z.object({
  tenant_id: z.string().uuid(),
  profile_id: z.string().uuid(),
});

const EvolutionReportQuerySchema = z.object({
  tenant_id: z.string().uuid(),
  profile_id: z.string().uuid(),
  biomarker: z.string(),
});

const UploadPresignRequestSchema = z.object({
  asset_kind: z.enum(["protocol_document", "vision_input"]),
  file_name: z.string().min(1),
  content_type: z.string().min(1),
});

const TenantParamsSchema = z.object({
  tenantId: z.string().uuid(),
});

const ProfileParamsSchema = z.object({
  profileId: z.string().uuid(),
});

const ProtocolDocumentParamsSchema = z.object({
  documentId: z.string().uuid(),
});

const VisionReviewItemParamsSchema = z.object({
  reviewItemId: z.string().uuid(),
});

const TenantProfileQuerySchema = z.object({
  tenant_id: z.string().uuid(),
  profile_id: z.string().uuid(),
});

const ProtocolReviewQueueQuerySchema = z.object({
  statuses: z.string().optional(),
});

const VisionReviewQueueQuerySchema = z.object({
  statuses: z.string().optional(),
});

const MealReviewInputSchema = VisionExtractionInputSchema.extend({
  asset_type: z.literal("meal_photo"),
});

const AuditEventsQuerySchema = z.object({
  tenant_id: z.string().uuid(),
  profile_id: z.string().uuid().optional(),
});

export interface AppDependencies {
  repository: ClinicalRepository;
  ingestionValidator: IngestionValidatorService;
  structuredExtractor: StructuredExtractorService;
  visionExtractor: VisionExtractorService;
  dailyConsultant: DailyConsultantService;
  shoppingListService: ShoppingListService;
  storageProvider: StorageProvider;
  aiProvider: AiProvider | undefined;
}

export function buildDependencies(overrides: Partial<AppDependencies> = {}): AppDependencies {
  const repository =
    overrides.repository ??
    (config.REPOSITORY_PROVIDER === "supabase" &&
    config.SUPABASE_URL &&
    config.SUPABASE_SERVICE_ROLE_KEY
      ? new SupabaseClinicalRepository(config.SUPABASE_URL, config.SUPABASE_SERVICE_ROLE_KEY)
      : new MemoryClinicalRepository());
  const aiProvider =
    overrides.aiProvider ??
    (config.AI_PROVIDER === "openai" && config.OPENAI_API_KEY
      ? new OpenAiProvider(config.OPENAI_API_KEY, config.OPENAI_MODEL, config.OPENAI_VISION_MODEL)
      : undefined);
  const storageProvider = overrides.storageProvider ?? buildStorageProvider(config);
  const ingestionValidator =
    overrides.ingestionValidator ?? new IngestionValidatorService(aiProvider);
  const structuredExtractor =
    overrides.structuredExtractor ?? new StructuredExtractorService(aiProvider);
  const visionExtractor = overrides.visionExtractor ?? new VisionExtractorService(aiProvider);
  const dailyConsultant =
    overrides.dailyConsultant ??
    new DailyConsultantService(
      repository,
      new PipelineEngine(),
      new InteractionSafetyService(),
      aiProvider,
    );
  const shoppingListService =
    overrides.shoppingListService ?? new DefaultShoppingListService(repository);

  return {
    repository,
    ingestionValidator,
    structuredExtractor,
    visionExtractor,
    dailyConsultant,
    shoppingListService,
    storageProvider,
    aiProvider,
  };
}

export async function buildApp(overrides: Partial<AppDependencies> = {}) {
  const services = buildDependencies(overrides);
  const app = Fastify({ logger: true });

  const normalizeReviewedVisionResult = (
    result: VisionExtractionResult,
  ): VisionExtractionResult => ({
    ...result,
    requires_review: false,
  });

  const persistApprovedVisionResult = async (result: VisionExtractionResult) => {
    if (result.kind === "body_composition") {
      await services.repository.saveBodyCompositionLog(result.record);
      return result.record;
    }

    if (result.kind === "sleep") {
      await services.repository.saveSleepLog(result.record);
      return result.record;
    }

    return undefined;
  };

  const getVisionConfidenceScore = (result: VisionExtractionResult) => {
    if (result.kind === "body_composition" || result.kind === "sleep") {
      return result.record.confidence;
    }

    return undefined;
  };

  const buildVisionReviewReason = (result: VisionExtractionResult) => {
    if (result.kind === "body_composition") {
      return `Baixa confianca na bioimpedancia (${Math.round((result.record.confidence ?? 0) * 100)}%).`;
    }

    if (result.kind === "sleep") {
      return `Baixa confianca na extracao do sono (${Math.round((result.record.confidence ?? 0) * 100)}%).`;
    }

    return "A refeicao precisa de revisao humana complementar.";
  };

  const buildVisionPreviewText = (input: z.infer<typeof VisionExtractionInputSchema>) => {
    if (!input.content_type.startsWith("text/")) {
      return "";
    }

    return sanitizeFreeText(decodeBase64ToText(input.base64_data)).slice(0, 500);
  };

  const queueVisionReviewItem = async (
    input: z.infer<typeof VisionExtractionInputSchema>,
    result: VisionExtractionResult,
  ) => {
    const item = await services.repository.saveVisionReviewItem({
      tenant_id: input.tenant_id,
      profile_id: input.profile_id,
      asset_type: input.asset_type,
      content_type: input.content_type,
      source_asset_path: input.source_asset_path,
      raw_preview_text: buildVisionPreviewText(input),
      extracted_result: result,
      confidence_score: getVisionConfidenceScore(result),
      status: "pending_review",
      reason: buildVisionReviewReason(result),
      captured_at: input.captured_at,
    });

    await services.repository.saveAuditEvent({
      tenant_id: input.tenant_id,
      profile_id: input.profile_id,
      entity_type: "vision_review",
      entity_id: item.id,
      action: "queued",
      payload: {
        asset_type: input.asset_type,
        confidence_score: item.confidence_score,
      },
    });

    return item;
  };

  await app.register(cors, { origin: true });

  app.get("/v1/health", async () => ({
    status: "ok",
    demo_tenant_id: demoTenantId,
    demo_profile_id: demoProfileId,
  }));

  app.post("/v1/uploads/presign", async (request, reply) => {
    const input = UploadPresignRequestSchema.parse(request.body);
    const upload = await services.storageProvider.createSignedUpload({
      assetKind: input.asset_kind,
      fileName: input.file_name,
      contentType: input.content_type,
    });

    reply.code(201);
    return upload;
  });

  app.get("/v1/tenants/:tenantId/overview", async (request) => {
    const params = TenantParamsSchema.parse(request.params);
    return services.repository.getTenantOverview(params.tenantId);
  });

  app.get("/v1/tenants/:tenantId/profiles", async (request) => {
    const params = TenantParamsSchema.parse(request.params);
    return services.repository.listProfiles(params.tenantId);
  });

  app.get("/v1/tenants/:tenantId/protocol-review-queue", async (request) => {
    const params = TenantParamsSchema.parse(request.params);
    const query = ProtocolReviewQueueQuerySchema.parse(request.query);
    const statuses = query.statuses
      ?.split(",")
      .map((item) => item.trim())
      .filter(Boolean) as
      | ("pending_review" | "accepted" | "rejected" | "ambiguous")[]
      | undefined;

    return services.repository.listProtocolReviewQueue(params.tenantId, statuses);
  });

  app.get("/v1/tenants/:tenantId/vision-review-queue", async (request) => {
    const params = TenantParamsSchema.parse(request.params);
    const query = VisionReviewQueueQuerySchema.parse(request.query);
    const statuses = query.statuses
      ?.split(",")
      .map((item) => item.trim())
      .filter(Boolean) as ("pending_review" | "approved" | "rejected")[] | undefined;

    return services.repository.listVisionReviewQueue(params.tenantId, statuses);
  });

  app.post("/v1/profiles", async (request, reply) => {
    const input = CreateProfileInputSchema.parse(request.body);
    const created = await services.repository.createProfile(input);
    await services.repository.saveAuditEvent({
      tenant_id: created.tenant_id,
      profile_id: created.id,
      entity_type: "profile",
      entity_id: created.id,
      action: "created",
      payload: {
        name: created.name,
        relationship: created.relationship,
      },
    });
    reply.code(201);
    return created;
  });

  app.put("/v1/profiles/:profileId/medications", async (request) => {
    const params = ProfileParamsSchema.parse(request.params);
    const input = ProfileMedicationsUpdateSchema.parse({
      ...(request.body as object),
      profile_id: params.profileId,
    });
    const updated = await services.repository.updateProfileMedications(input);
    await services.repository.saveAuditEvent({
      tenant_id: input.tenant_id,
      profile_id: input.profile_id,
      entity_type: "profile_medications",
      entity_id: input.profile_id,
      action: "updated",
      payload: {
        medication_count: input.medications.length,
      },
    });
    return updated;
  });

  app.get("/v1/profiles/:profileId/preferences", async (request) => {
    const params = ProfileParamsSchema.parse(request.params);
    const query = z.object({ tenant_id: z.string().uuid() }).parse(request.query);
    return services.repository.getProfilePreferences(query.tenant_id, params.profileId);
  });

  app.put("/v1/profiles/:profileId/preferences", async (request) => {
    const params = ProfileParamsSchema.parse(request.params);
    const input = ProfilePreferencesSchema.parse({
      ...(request.body as object),
      profile_id: params.profileId,
    });
    const updated = await services.repository.upsertProfilePreferences(input);
    await services.repository.saveAuditEvent({
      tenant_id: updated.tenant_id,
      profile_id: updated.profile_id,
      entity_type: "profile_preferences",
      entity_id: updated.profile_id,
      action: "updated",
      payload: {
        hydration_ml_per_kg: updated.hydration_ml_per_kg,
        fasting_enabled: updated.fasting_enabled,
      },
    });
    return updated;
  });

  app.get("/v1/profiles/:profileId/training-schedule", async (request) => {
    const params = ProfileParamsSchema.parse(request.params);
    const query = z.object({ tenant_id: z.string().uuid() }).parse(request.query);
    return services.repository.getTrainingSchedule(query.tenant_id, params.profileId);
  });

  app.put("/v1/profiles/:profileId/training-schedule", async (request) => {
    const params = ProfileParamsSchema.parse(request.params);
    const input = TrainingScheduleSchema.parse({
      ...(request.body as object),
      profile_id: params.profileId,
    });
    const updated = await services.repository.replaceTrainingSchedule(input);
    await services.repository.saveAuditEvent({
      tenant_id: updated.tenant_id,
      profile_id: updated.profile_id,
      entity_type: "training_schedule",
      entity_id: updated.profile_id,
      action: "replaced",
      payload: {
        entries: updated.entries.length,
      },
    });
    return updated;
  });

  app.get("/v1/profiles/:profileId/protocol-selections", async (request) => {
    const params = ProfileParamsSchema.parse(request.params);
    const query = z.object({ tenant_id: z.string().uuid() }).parse(request.query);
    return services.repository.getProfileProtocolSelections(query.tenant_id, params.profileId);
  });

  app.put("/v1/profiles/:profileId/protocol-selections/:layer", async (request) => {
    const params = z
      .object({
        profileId: z.string().uuid(),
        layer: z.enum(["core_method", "detox_layer", "biohack_layer"]),
      })
      .parse(request.params);
    const input = ProfileProtocolSelectionSchema.parse({
      ...(request.body as object),
      profile_id: params.profileId,
      layer: params.layer,
    });
    const updated = await services.repository.upsertProfileProtocolSelection(input);
    await services.repository.saveAuditEvent({
      tenant_id: updated.tenant_id,
      profile_id: updated.profile_id,
      entity_type: "protocol_selection",
      entity_id: updated.ruleset_id,
      action: updated.enabled ? "selected" : "disabled",
      payload: {
        layer: updated.layer,
        ruleset_id: updated.ruleset_id,
      },
    });
    return updated;
  });

  app.get("/v1/snapshots/:tenantId/:profileId", async (request) => {
    const params = z
      .object({
        tenantId: z.string().uuid(),
        profileId: z.string().uuid(),
      })
      .parse(request.params);

    return services.repository.getHealthSnapshot(params.tenantId, params.profileId);
  });

  app.post("/v1/logs/body-composition", async (request, reply) => {
    const input = BodyCompositionLogInputSchema.parse(request.body);
    const saved = await services.repository.saveBodyCompositionLog(input);
    reply.code(201);
    return saved;
  });

  app.post("/v1/logs/sleep", async (request, reply) => {
    const input = SleepLogInputSchema.parse(request.body);
    const saved = await services.repository.saveSleepLog(input);
    reply.code(201);
    return saved;
  });

  app.post("/v1/logs/symptoms", async (request, reply) => {
    const input = SymptomLogInputSchema.parse(request.body);
    const saved = await services.repository.saveSymptomLog(input);
    reply.code(201);
    return saved;
  });

  app.post("/v1/logs/adherence", async (request, reply) => {
    const input = HabitAdherenceLogSchema.parse(request.body);
    const saved = await services.repository.saveHabitAdherenceLog(input);
    reply.code(201);
    return saved;
  });

  app.post("/v1/labs", async (request, reply) => {
    const input = LabResultSchema.parse(request.body);
    const saved = await services.repository.saveLabResult(input);
    reply.code(201);
    return saved;
  });

  app.post("/v1/protocols/documents", async (request, reply) => {
    const document = ProtocolDocumentInputSchema.parse(request.body);
    const validation = await services.ingestionValidator.validate(document);
    const documentId = randomUUID();

    await services.repository.saveProtocolDocument({
      ...document,
      id: documentId,
      status: validation.status,
      reason: validation.reason,
      sanitized_text: validation.sanitized_text,
      created_at: new Date().toISOString(),
    });

    if (validation.status !== "accepted") {
      reply.code(validation.status === "rejected" ? 422 : 202);
      return {
        document_id: documentId,
        validation,
      };
    }

    const ruleset = await services.structuredExtractor.extract(document, validation.sanitized_text);
    const persistedRuleset = await services.repository.saveProtocolRuleset({
      ...ruleset,
      metadata: {
        ...ruleset.metadata,
        source_document_id: documentId,
      },
    });
    await services.repository.saveAuditEvent({
      tenant_id: document.tenant_id,
      profile_id: document.profile_id,
      entity_type: "protocol_ruleset",
      entity_id: persistedRuleset.id,
      action: "created_from_upload",
      payload: {
        layer: persistedRuleset.layer,
        source_document_id: documentId,
      },
    });

    reply.code(201);
    return {
      document_id: documentId,
      validation,
      ruleset: persistedRuleset,
    };
  });

  app.get("/v1/protocols/documents", async (request) => {
    const query = TenantProfileQuerySchema.parse(request.query);
    return services.repository.listProtocolDocuments(query.tenant_id, query.profile_id);
  });

  app.post("/v1/protocols/documents/:documentId/review", async (request, reply) => {
    const params = ProtocolDocumentParamsSchema.parse(request.params);
    const input = ProtocolDocumentReviewInputSchema.parse(request.body);
    const existing = await services.repository.getProtocolDocument(
      input.tenant_id,
      input.profile_id,
      params.documentId,
    );

    if (["accepted", "rejected"].includes(existing.status)) {
      throw new Error("Este documento já teve revisão finalizada.");
    }

    const sanitizedText = sanitizeFreeText(
      input.sanitized_text_override ?? existing.sanitized_text ?? existing.raw_text,
    );

    if (containsSuspiciousContent(input.sanitized_text_override ?? existing.raw_text)) {
      throw new Error("Conteúdo revisado rejeitado por indícios de instrução maliciosa.");
    }

    if (input.action === "reject") {
      const reviewed = await services.repository.reviewProtocolDocument({
        tenant_id: input.tenant_id,
        profile_id: input.profile_id,
        document_id: params.documentId,
        status: "rejected",
        reason: input.review_reason,
        sanitized_text: sanitizedText,
        reviewed_at: new Date().toISOString(),
        layer: input.layer_override ?? existing.layer,
        ...(input.actor_user_id ? { reviewed_by: input.actor_user_id } : {}),
      });

      await services.repository.saveAuditEvent({
        tenant_id: input.tenant_id,
        profile_id: input.profile_id,
        actor_user_id: input.actor_user_id,
        entity_type: "protocol_document",
        entity_id: reviewed.id,
        action: "review_rejected",
        payload: {
          layer: reviewed.layer,
          review_reason: input.review_reason,
        },
      });

      return {
        document: reviewed,
      };
    }

    if (sanitizedText.length < 40) {
      throw new Error("Conteúdo revisado insuficiente para estruturar um protocolo.");
    }

    const reviewedLayer = input.layer_override ?? existing.layer;
    const ruleset = await services.structuredExtractor.extract(
      {
        tenant_id: existing.tenant_id,
        profile_id: existing.profile_id,
        created_by: existing.created_by,
        layer: reviewedLayer,
        file_name: existing.file_name,
        content_type: existing.content_type,
        raw_text: input.sanitized_text_override ?? existing.raw_text,
      },
      sanitizedText,
    );
    const persistedRuleset = await services.repository.saveProtocolRuleset({
      ...ruleset,
      tenant_id: existing.tenant_id,
      profile_id: existing.profile_id,
      layer: reviewedLayer,
      metadata: {
        ...ruleset.metadata,
        source_document_id: existing.id,
      },
    });

    const reviewed = await services.repository.reviewProtocolDocument({
      tenant_id: input.tenant_id,
      profile_id: input.profile_id,
      document_id: params.documentId,
      status: "accepted",
      reason: input.review_reason,
      sanitized_text: sanitizedText,
      reviewed_at: new Date().toISOString(),
      layer: reviewedLayer,
      ...(input.actor_user_id ? { reviewed_by: input.actor_user_id } : {}),
      ...(persistedRuleset.id ? { derived_ruleset_id: persistedRuleset.id } : {}),
    });

    await services.repository.saveAuditEvent({
      tenant_id: input.tenant_id,
      profile_id: input.profile_id,
      actor_user_id: input.actor_user_id,
      entity_type: "protocol_document",
      entity_id: reviewed.id,
      action: "review_approved",
      payload: {
        layer: reviewed.layer,
        review_reason: input.review_reason,
        derived_ruleset_id: persistedRuleset.id,
      },
    });
    await services.repository.saveAuditEvent({
      tenant_id: input.tenant_id,
      profile_id: input.profile_id,
      actor_user_id: input.actor_user_id,
      entity_type: "protocol_ruleset",
      entity_id: persistedRuleset.id,
      action: "created_from_review",
      payload: {
        source_document_id: reviewed.id,
        layer: persistedRuleset.layer,
      },
    });

    reply.code(201);
    return {
      document: reviewed,
      ruleset: persistedRuleset,
    };
  });

  app.get("/v1/protocols/rulesets", async (request) => {
    const query = TenantProfileQuerySchema.parse(request.query);
    return services.repository.getProtocolRulesets(query.tenant_id, query.profile_id);
  });

  app.post("/v1/vision/extract", async (request, reply) => {
    const input = VisionExtractionInputSchema.parse(request.body);
    const extracted = await services.visionExtractor.extract(input);

    if (extracted.requires_review) {
      const reviewItem = await queueVisionReviewItem(input, extracted);
      reply.code(202);
      return {
        extracted,
        review_item: reviewItem,
      };
    }

    const approvedResult = normalizeReviewedVisionResult(extracted);
    await persistApprovedVisionResult(approvedResult);

    reply.code(201);
    return approvedResult;
  });

  app.post("/v1/vision/meal-review", async (request, reply) => {
    const input = MealReviewInputSchema.parse(request.body);
    const extracted = await services.visionExtractor.extract(input);

    if (extracted.requires_review) {
      const reviewItem = await queueVisionReviewItem(input, extracted);
      reply.code(202);
      return {
        extracted,
        review_item: reviewItem,
      };
    }

    reply.code(201);
    return normalizeReviewedVisionResult(extracted);
  });

  app.post("/v1/vision/review-items/:reviewItemId/review", async (request, reply) => {
    const params = VisionReviewItemParamsSchema.parse(request.params);
    const input = VisionReviewDecisionInputSchema.parse(request.body);
    const existing = await services.repository.getVisionReviewItem(
      input.tenant_id,
      input.profile_id,
      params.reviewItemId,
    );

    if (existing.status !== "pending_review") {
      throw new Error("Esta extração de visão já teve revisão finalizada.");
    }

    if (input.action === "reject") {
      const reviewed = await services.repository.reviewVisionReviewItem({
        tenant_id: input.tenant_id,
        profile_id: input.profile_id,
        review_item_id: params.reviewItemId,
        status: "rejected",
        reason: input.review_reason,
        reviewed_at: new Date().toISOString(),
        ...(input.actor_user_id ? { reviewed_by: input.actor_user_id } : {}),
      });

      await services.repository.saveAuditEvent({
        tenant_id: input.tenant_id,
        profile_id: input.profile_id,
        actor_user_id: input.actor_user_id,
        entity_type: "vision_review",
        entity_id: reviewed.id,
        action: "review_rejected",
        payload: {
          asset_type: reviewed.asset_type,
          review_reason: input.review_reason,
        },
      });

      return {
        review_item: reviewed,
      };
    }

    const overrideResult = input.override_result ?? existing.extracted_result;
    if (overrideResult.kind !== existing.asset_type) {
      throw new Error("O resultado revisado precisa manter o mesmo tipo de ativo visual.");
    }

    const approvedResult = normalizeReviewedVisionResult(overrideResult);
    const persistedRecord = await persistApprovedVisionResult(approvedResult);
    const reviewed = await services.repository.reviewVisionReviewItem({
      tenant_id: input.tenant_id,
      profile_id: input.profile_id,
      review_item_id: params.reviewItemId,
      status: "approved",
      reason: input.review_reason,
      reviewed_result: approvedResult,
      reviewed_at: new Date().toISOString(),
      ...(input.actor_user_id ? { reviewed_by: input.actor_user_id } : {}),
    });

    await services.repository.saveAuditEvent({
      tenant_id: input.tenant_id,
      profile_id: input.profile_id,
      actor_user_id: input.actor_user_id,
      entity_type: "vision_review",
      entity_id: reviewed.id,
      action: "review_approved",
      payload: {
        asset_type: reviewed.asset_type,
        review_reason: input.review_reason,
      },
    });

    reply.code(201);
    return {
      review_item: reviewed,
      result: approvedResult,
      persisted_record: persistedRecord,
    };
  });

  app.post("/v1/consultations/daily-script", async (request) => {
    const input = DailyScriptRequestSchema.parse(request.body);
    return services.dailyConsultant.generate(input.tenant_id, input.profile_id);
  });

  app.post("/v1/consultations/shopping-list", async (request) => {
    const input = DailyScriptRequestSchema.parse(request.body);
    return services.shoppingListService.generate(input.tenant_id, input.profile_id);
  });

  app.get("/v1/daily-scripts", async (request) => {
    const query = TenantProfileQuerySchema.parse(request.query);
    return services.repository.listDailyScripts(query.tenant_id, query.profile_id);
  });

  app.get("/v1/recommendation-runs", async (request) => {
    const query = TenantProfileQuerySchema.parse(request.query);
    return services.repository.listRecommendationRuns(query.tenant_id, query.profile_id);
  });

  app.get("/v1/alerts", async (request) => {
    const query = TenantProfileQuerySchema.parse(request.query);
    return services.repository.listAlerts(query.tenant_id, query.profile_id);
  });

  app.get("/v1/reports/evolution", async (request) => {
    const query = EvolutionReportQuerySchema.parse(request.query);
    return services.repository.getEvolutionReport(
      query.tenant_id,
      query.profile_id,
      query.biomarker as BiomarkerKey,
    );
  });

  app.get("/v1/audit-events", async (request) => {
    const query = AuditEventsQuerySchema.parse(request.query);
    return services.repository.listAuditEvents(query.tenant_id, query.profile_id);
  });

  app.setErrorHandler((error, _request, reply) => {
    const message = error instanceof Error ? error.message : "Unexpected error";
    const name = error instanceof Error ? error.name : "UnknownError";
    reply.code(400).send({
      error: name,
      message,
    });
  });

  return app;
}
