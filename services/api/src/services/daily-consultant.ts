import { DailyScriptSchema, type DailyScript, type HealthSnapshot } from "@integrative-health/contracts";
import { PipelineEngine } from "./pipeline-engine.js";
import { InteractionSafetyService } from "./interaction-safety-service.js";
import type { AiProvider, ClinicalRepository } from "../types.js";

export class DailyConsultantService {
  constructor(
    private readonly repository: ClinicalRepository,
    private readonly pipelineEngine: PipelineEngine,
    private readonly interactionSafetyService: InteractionSafetyService,
    private readonly aiProvider?: AiProvider,
  ) {}

  async generate(tenantId: string, profileId: string): Promise<DailyScript> {
    const snapshot = await this.repository.getHealthSnapshot(tenantId, profileId);
    return this.generateFromSnapshot(snapshot);
  }

  async generateFromSnapshot(snapshot: HealthSnapshot): Promise<DailyScript> {
    const pipeline = this.pipelineEngine.execute(snapshot);
    const interactionRules = await this.repository.getInteractionRules();
    const safety = this.interactionSafetyService.apply(
      pipeline.supplement_suggestions,
      snapshot.medications,
      interactionRules,
    );

    const blockedCount = safety.recommendations.filter((item) => item.blocked).length;
    const visibleSuggestions = safety.recommendations.filter((item) => !item.blocked);
    const summaryParts = [
      `Hoje o foco de ${snapshot.profile_name} é recuperar energia com segurança.`,
      `Meta hídrica: ${pipeline.hydration_target.target_ml}ml com 70% até 16h.`,
      `Treino ajustado para ${pipeline.training_adjustment.adjusted}.`,
      visibleSuggestions.length
        ? `Há ${visibleSuggestions.length} sugestões naturais ativas no script do dia.`
        : "Sem sugestões naturais novas além da base alimentar.",
      blockedCount > 0
        ? `${blockedCount} recomendação(ões) foram bloqueadas por interação medicamentosa.`
        : "Nenhum bloqueio crítico por interação foi identificado.",
    ];

    const summarySeed = summaryParts.join(" ");
    const summary = this.aiProvider?.summarizeDailyScript
      ? await this.aiProvider.summarizeDailyScript({
          snapshot,
          summarySeed,
          blockedCount,
          visibleSuggestionCount: visibleSuggestions.length,
        })
      : summarySeed;

    const script = DailyScriptSchema.parse({
      tenant_id: snapshot.tenant_id,
      profile_id: snapshot.profile_id,
      generated_at: new Date().toISOString(),
      summary,
      hydration_target: pipeline.hydration_target,
      meal_ordering_guidance: pipeline.meal_ordering_guidance,
      fasting_guidance: pipeline.fasting_guidance,
      training_adjustment: pipeline.training_adjustment,
      supplement_suggestions: safety.recommendations,
      interaction_alerts: safety.alerts,
      confidence_flags: pipeline.confidence_flags,
      missing_data_fallbacks: pipeline.missing_data_fallbacks,
      recovery_actions: pipeline.recovery_actions,
    });

    await this.repository.saveDailyScript(script);
    await this.repository.saveRecommendationRun({
      tenant_id: snapshot.tenant_id,
      profile_id: snapshot.profile_id,
      snapshot_json: snapshot,
      output_json: script,
    });
    await this.repository.saveAuditEvent({
      tenant_id: snapshot.tenant_id,
      profile_id: snapshot.profile_id,
      entity_type: "daily_script",
      action: "generated",
      payload: {
        blocked_recommendations: blockedCount,
        visible_suggestions: visibleSuggestions.length,
      },
    });
    return script;
  }
}
