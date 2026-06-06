import type {
  DailyScript,
  HealthSnapshot,
  ProtocolRuleSet,
  Recommendation,
  TrainingType,
} from "@integrative-health/contracts";
import { calculateHydrationTarget } from "../lib/hydration.js";

const layerOrder = ["core_method", "detox_layer", "biohack_layer"] as const;

function isBiomarkerOutOfRange(value: number, referenceMin?: number, referenceMax?: number) {
  if (referenceMin !== undefined && value < referenceMin) {
    return true;
  }
  if (referenceMax !== undefined && value > referenceMax) {
    return true;
  }
  return false;
}

function biomarkerSignalMatches(snapshot: HealthSnapshot, targets: string[]) {
  if (targets.length === 0) {
    return true;
  }

  return snapshot.lab_results.some(
    (result) =>
      targets.includes(result.biomarker) &&
      isBiomarkerOutOfRange(result.value, result.reference_min, result.reference_max),
  );
}

function symptomSignalMatches(snapshot: HealthSnapshot, targets: string[]) {
  if (targets.length === 0) {
    return true;
  }

  const symptoms = snapshot.latest_symptoms?.symptoms.map((item) => item.toLowerCase()) ?? [];
  return targets.some((target) => symptoms.includes(target.toLowerCase()));
}

function ageMatches(
  snapshot: HealthSnapshot,
  rule: ProtocolRuleSet["constraints"]["supplement_rules"][number],
) {
  if (rule.min_age !== undefined && snapshot.age_years < rule.min_age) {
    return false;
  }
  if (rule.max_age !== undefined && snapshot.age_years > rule.max_age) {
    return false;
  }
  return true;
}

function buildTrainingAdjustment(snapshot: HealthSnapshot, protocols: ProtocolRuleSet[]) {
  const lowSleep =
    !snapshot.latest_sleep ||
    snapshot.latest_sleep.score < 70 ||
    snapshot.latest_sleep.deep_sleep_percent < 15 ||
    snapshot.latest_sleep.total_sleep_minutes < 360;
  const highFatigue = (snapshot.latest_symptoms?.fatigue_score ?? 0) >= 7;
  const schedulingRules = protocols.map((item) => item.constraints.scheduling_rules);
  const canDowngrade =
    (lowSleep && schedulingRules.some((item) => item.downgrade_on_low_sleep)) ||
    (highFatigue && schedulingRules.some((item) => item.downgrade_on_high_fatigue));

  let adjusted: TrainingType = snapshot.today_training;
  const activeLabel = snapshot.today_schedule_entry?.label;
  let rationale = activeLabel
    ? `Treino mantido conforme agenda ativa: ${activeLabel}.`
    : "Treino mantido conforme agenda base.";

  if (canDowngrade && snapshot.today_training !== "off") {
    adjusted = "active_recovery";
    rationale =
      "Carga reduzida por baixa recuperação percebida em sono/fadiga para proteger massa muscular e cognição.";
  }

  return {
    planned: snapshot.today_training,
    adjusted,
    rationale,
    lowSleep,
    highFatigue,
  };
}

export interface PipelineResult {
  meal_ordering_guidance: string[];
  hydration_target: DailyScript["hydration_target"];
  fasting_guidance: DailyScript["fasting_guidance"];
  training_adjustment: DailyScript["training_adjustment"];
  supplement_suggestions: Recommendation[];
  confidence_flags: string[];
  missing_data_fallbacks: string[];
  recovery_actions: string[];
}

export class PipelineEngine {
  execute(snapshot: HealthSnapshot): PipelineResult {
    const protocols = [...snapshot.active_protocols].sort(
      (left, right) => layerOrder.indexOf(left.layer) - layerOrder.indexOf(right.layer),
    );
    const training = buildTrainingAdjustment(snapshot, protocols);

    const mealSequence =
      protocols.find((item) => item.constraints.nutritional_rules.meal_sequence.length > 0)
        ?.constraints.nutritional_rules.meal_sequence ?? [
        "Fibras",
        "Proteínas/Gorduras",
        "Carboidratos",
      ];

    const configuredMlPerKg = snapshot.preferences.hydration_ml_per_kg;
    const mlPerKg = snapshot.latest_body_composition?.weight_kg
      ? configuredMlPerKg
      : Math.max(35, configuredMlPerKg - 5);
    const weightKg = snapshot.latest_body_composition?.weight_kg ?? 70;
    const hydrationBoost = protocols.reduce(
      (sum, protocol) => sum + protocol.constraints.scheduling_rules.hydration_boost_ml,
      0,
    );

    const supplementSuggestions: Recommendation[] = protocols.flatMap((protocol) =>
      protocol.constraints.supplement_rules
        .filter(
          (rule) =>
            ageMatches(snapshot, rule) &&
            symptomSignalMatches(snapshot, rule.target_symptoms) &&
            biomarkerSignalMatches(snapshot, rule.target_biomarkers),
        )
        .map((rule) => ({
          type: rule.category === "supplement" ? "supplement" : "herbal",
          slug: rule.slug,
          title: rule.title,
          rationale: rule.description,
          blocked: false,
        })),
    );

    const confidenceFlags: string[] = [];
    const missingDataFallbacks: string[] = [];
    const recoveryActions: string[] = [];

    if (!snapshot.latest_sleep) {
      confidenceFlags.push("Sem sono recente; recomendações conservadoras foram aplicadas.");
      missingDataFallbacks.push("Sono ausente: treino reduzido e intervenção agressiva evitada.");
    }

    if (!snapshot.latest_body_composition) {
      confidenceFlags.push("Sem peso recente; hidratação calculada em faixa conservadora.");
      missingDataFallbacks.push("Peso ausente: alvo hídrico baseado em 70kg de segurança.");
    }

    if (snapshot.lab_results.length === 0) {
      confidenceFlags.push("Sem exames atuais; sugestões limitadas a hábitos gerais.");
      missingDataFallbacks.push(
        "Exames ausentes: fitoterapia e suplementação ficaram em baixa confiança.",
      );
    }

    if (training.lowSleep) {
      recoveryActions.push(
        "Priorizar luz solar matinal, mobilidade leve e redução de intensidade física.",
      );
    }

    if (training.highFatigue) {
      recoveryActions.push(
        "Adicionar pausa cognitiva curta, respiração nasal e refeição anti-inflamatória.",
      );
    }

    const fastingGuidance = snapshot.preferences.fasting_enabled
      ? {
          enabled: true,
          start_hour: snapshot.preferences.fasting_start_hour,
          end_hour: snapshot.preferences.fasting_end_hour,
          rationale:
            training.lowSleep || training.highFatigue
              ? "Janela de jejum mantida com tom conservador por sinais de baixa recuperação."
              : "Janela de jejum mantida conforme preferência ativa do perfil.",
        }
      : {
          enabled: false,
          rationale: "Janela de jejum desativada para este perfil.",
        };

    return {
      meal_ordering_guidance: mealSequence,
      hydration_target: {
        ...calculateHydrationTarget(weightKg, training.adjusted, hydrationBoost, mlPerKg),
        focus_until_hour: snapshot.preferences.hydration_focus_until_hour,
      },
      fasting_guidance: fastingGuidance,
      training_adjustment: {
        planned: training.planned,
        adjusted: training.adjusted,
        rationale: training.rationale,
      },
      supplement_suggestions: supplementSuggestions,
      confidence_flags: confidenceFlags,
      missing_data_fallbacks: missingDataFallbacks,
      recovery_actions: recoveryActions,
    };
  }
}
