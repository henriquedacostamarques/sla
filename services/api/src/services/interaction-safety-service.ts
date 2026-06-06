import type { Alert, InteractionRule, Medication, Recommendation } from "@integrative-health/contracts";

function normalize(value: string) {
  return value.trim().toLowerCase();
}

export class InteractionSafetyService {
  apply(
    recommendations: Recommendation[],
    medications: Medication[],
    rules: InteractionRule[],
  ): { recommendations: Recommendation[]; alerts: Alert[] } {
    const medicationNames = medications.map((item) => normalize(item.name));
    const alerts: Alert[] = [];

    const safeRecommendations = recommendations.map((recommendation) => {
      const matchedRule = rules.find(
        (rule) =>
          normalize(rule.herb_slug) === normalize(recommendation.slug) &&
          medicationNames.includes(normalize(rule.medication_name)),
      );

      if (!matchedRule) {
        return recommendation;
      }

      alerts.push({
        severity: matchedRule.severity,
        title: `Interação potencial: ${recommendation.title}`,
        message: matchedRule.rationale,
        source: "interaction-safety-service",
      });

      return {
        ...recommendation,
        blocked: true,
        block_reason: matchedRule.action,
      };
    });

    return { recommendations: safeRecommendations, alerts };
  }
}

