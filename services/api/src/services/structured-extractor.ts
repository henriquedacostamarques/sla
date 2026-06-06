import { randomUUID } from "node:crypto";
import { ProtocolRuleSetSchema, type ProtocolDocumentInput, type ProtocolRuleSet } from "@integrative-health/contracts";
import { slugify } from "../lib/text.js";
import type { AiProvider } from "../types.js";

const keywordGroups = {
  requiredFoods: ["brocolis", "brócolis", "couve", "rucula", "rúcula", "alecrim", "açafrão", "acafrao"],
  blockedIngredients: ["alho", "cebola"],
  blockedFoods: ["ultraprocessado", "açúcar", "alcool", "álcool"],
};

function detectRequiredFoods(text: string) {
  return keywordGroups.requiredFoods.filter((item) => text.includes(item));
}

function detectBlockedIngredients(text: string) {
  return keywordGroups.blockedIngredients.filter((item) => text.includes(item));
}

function detectBlockedFoods(text: string) {
  return keywordGroups.blockedFoods.filter((item) => text.includes(item));
}

function detectSupplementRules(text: string): ProtocolRuleSet["constraints"]["supplement_rules"] {
  const suggestions: ProtocolRuleSet["constraints"]["supplement_rules"] = [];

  if (text.includes("camapu")) {
    suggestions.push({
      slug: "camapu",
      title: "Camapu",
      category: "herbal",
      description: "Suporte natural voltado para recuperação cognitiva e vitalidade.",
      min_age: 45,
      target_symptoms: ["lapsos de memória", "brain fog"],
      target_biomarkers: ["vitamin_b12"],
      contraindications: ["hipotensão"],
    });
  }

  if (text.includes("ginkgo")) {
    suggestions.push({
      slug: "ginkgo-biloba",
      title: "Ginkgo Biloba",
      category: "herbal",
      description: "Apoio à atenção e circulação cerebral.",
      min_age: 40,
      target_symptoms: ["lapsos de memória", "fadiga"],
      target_biomarkers: [],
      contraindications: ["uso de anticoagulante"],
    });
  }

  if (text.includes("alecrim")) {
    suggestions.push({
      slug: "alecrim",
      title: "Alecrim",
      category: "tea",
      description: "Infusão leve para rotina antioxidante e foco.",
      target_symptoms: ["brain fog"],
      target_biomarkers: ["homocysteine"],
      contraindications: [],
    });
  }

  return suggestions;
}

export class StructuredExtractorService {
  constructor(private readonly aiProvider?: AiProvider) {}

  async extract(document: ProtocolDocumentInput, sanitizedText: string): Promise<ProtocolRuleSet> {
    if (this.aiProvider?.extractProtocolRuleset) {
      return this.aiProvider.extractProtocolRuleset({
        document,
        sanitizedText,
      });
    }

    const lowered = sanitizedText.toLowerCase();
    const fileSlug = slugify(document.file_name.replace(/\.[a-z0-9]+$/i, ""));
    const requiredFoods = detectRequiredFoods(lowered);
    const blockedIngredients = detectBlockedIngredients(lowered);
    const blockedFoods = detectBlockedFoods(lowered);
    const supplementRules = detectSupplementRules(lowered);

    const ruleset: ProtocolRuleSet = {
      id: randomUUID(),
      tenant_id: document.tenant_id,
      profile_id: document.profile_id,
      layer: document.layer,
      slug: fileSlug || `${document.layer}-custom`,
      version: 1,
      name: document.file_name.replace(/\.[a-z0-9]+$/i, ""),
      summary: sanitizedText.slice(0, 180),
      eligibility: {
        required_symptoms: [],
        blocked_symptoms: [],
      },
      constraints: {
        nutritional_rules: {
          glycemic_control: lowered.includes("glic") || lowered.includes("glucose"),
          meal_sequence: ["Fibras", "Proteínas/Gorduras", "Carboidratos"],
          required_foods: requiredFoods,
          blocked_foods: blockedFoods,
          blocked_ingredients: blockedIngredients,
        },
        supplement_rules: supplementRules,
        scheduling_rules: {
          hydration_boost_ml: lowered.includes("hidrata") ? 500 : 0,
          downgrade_on_low_sleep: true,
          downgrade_on_high_fatigue: true,
        },
        safety_flags: lowered.includes("intera") ? ["interaction_review"] : [],
      },
      metadata: {
        source_document_id: undefined,
        curated_by_ai: true,
        tags: [document.layer, "custom-upload"].filter(Boolean),
      },
    };

    return ProtocolRuleSetSchema.parse(ruleset);
  }
}
