import {
  BodyCompositionLogInputSchema,
  SleepLogInputSchema,
  VisionExtractionResultSchema,
  type BodyCompositionLogInput,
  type SleepLogInput,
  type VisionExtractionResult,
  type VisionExtractionInput,
} from "@integrative-health/contracts";
import { decodeBase64ToText, parseNumericToken, parseSleepDurationToMinutes } from "../lib/text.js";
import type { AiProvider } from "../types.js";

function extractValue(text: string, patterns: RegExp[]) {
  for (const pattern of patterns) {
    const match = text.match(pattern);
    const parsed = parseNumericToken(match?.[1]);
    if (parsed !== undefined) {
      return parsed;
    }
  }

  return undefined;
}

export class VisionExtractorService {
  constructor(private readonly aiProvider?: AiProvider) {}

  async extract(input: VisionExtractionInput): Promise<VisionExtractionResult> {
    if (this.aiProvider?.extractVision) {
      const extracted = await this.aiProvider.extractVision(input);
      return VisionExtractionResultSchema.parse(extracted);
    }

    const rawText = decodeBase64ToText(input.base64_data).toLowerCase();

    if (input.asset_type === "body_composition") {
      const weightKg = extractValue(rawText, [/peso[:\s]+([\d.,]+)/i]);
      const bmi = extractValue(rawText, [/imc[:\s]+([\d.,]+)/i]);
      const bodyFatPercent = extractValue(rawText, [/(?:% gordura|gordura)[:\s]+([\d.,]+)/i]);
      const visceralFatLevel = extractValue(rawText, [/(?:visceral|gordura visceral)[:\s]+([\d.,]+)/i]);
      const bodyWaterPercent = extractValue(rawText, [/(?:agua|água)[:\s]+([\d.,]+)/i]);
      const muscleMassKg = extractValue(rawText, [/massa muscular[:\s]+([\d.,]+)/i]);
      const metabolicAgeYears = extractValue(rawText, [/idade metab[oó]lica[:\s]+([\d.,]+)/i]);

      if (weightKg === undefined) {
        throw new Error("Não foi possível extrair o peso da imagem.");
      }

      const detectedFields = [
        weightKg,
        bmi,
        bodyFatPercent,
        visceralFatLevel,
        bodyWaterPercent,
        muscleMassKg,
        metabolicAgeYears,
      ].filter((item) => item !== undefined).length;
      const confidence = detectedFields / 7;

      return VisionExtractionResultSchema.parse({
        kind: "body_composition",
        record: BodyCompositionLogInputSchema.parse({
          tenant_id: input.tenant_id,
          profile_id: input.profile_id,
          source: "vision",
          captured_at: input.captured_at,
          weight_kg: weightKg,
          bmi,
          body_fat_percent: bodyFatPercent,
          visceral_fat_level: visceralFatLevel,
          body_water_percent: bodyWaterPercent,
          muscle_mass_kg: muscleMassKg,
          metabolic_age_years: metabolicAgeYears ? Math.round(metabolicAgeYears) : undefined,
          confidence,
        }),
        requires_review: confidence < 0.75,
      });
    }

    if (input.asset_type === "sleep") {
      const score = extractValue(rawText, [/(?:nota|score)[:\s]+([\d.,]+)/i]);
      const deepSleepPercent = extractValue(rawText, [/(?:profundo|sono profundo)[:\s]+([\d.,]+)/i]);
      const awakenings = extractValue(rawText, [/(?:despertares|acordou)[:\s]+([\d.,]+)/i]);
      const durationMatch = rawText.match(
        /(?:tempo total|sono total|total)[:\s]+([\dhm\s]+)/i,
      )?.[1];
      const totalSleepMinutes = parseSleepDurationToMinutes(durationMatch ?? "");

      if (score === undefined || totalSleepMinutes === undefined) {
        throw new Error("Não foi possível extrair score e duração total do sono.");
      }

      const detectedFields = [score, totalSleepMinutes, deepSleepPercent, awakenings].filter(
        (item) => item !== undefined,
      ).length;
      const confidence = detectedFields / 4;

      return VisionExtractionResultSchema.parse({
        kind: "sleep",
        record: SleepLogInputSchema.parse({
          tenant_id: input.tenant_id,
          profile_id: input.profile_id,
          source: "vision",
          captured_at: input.captured_at,
          score,
          total_sleep_minutes: totalSleepMinutes,
          deep_sleep_percent: deepSleepPercent ?? 0,
          awakenings_count: awakenings ? Math.round(awakenings) : 0,
          confidence,
        }),
        requires_review: confidence < 0.75,
      });
    }

    const hints = [
      rawText.includes("proteina") ? "proteína" : null,
      rawText.includes("salada") ? "salada" : null,
      rawText.includes("arroz") ? "carboidrato" : null,
      rawText.includes("azeite") ? "gordura boa" : null,
    ].filter(Boolean) as string[];
    const followsMealSequence =
      rawText.includes("salada") &&
      (rawText.includes("frango") || rawText.includes("proteina")) &&
      (rawText.includes("arroz") || rawText.includes("batata") || rawText.includes("carbo"));

    return VisionExtractionResultSchema.parse({
      kind: "meal_photo",
      meal_analysis: {
        summary: hints.length
          ? `Refeição com componentes detectados: ${hints.join(", ")}.`
          : "Imagem recebida para validação manual complementar.",
        estimated_components: hints,
        follows_meal_sequence: followsMealSequence,
        suggested_improvement: followsMealSequence
          ? "Sequência alimentar parece adequada para o protocolo ativo."
          : "Priorize fibras primeiro, depois proteína/gorduras e carboidratos por último.",
      },
      requires_review: hints.length === 0,
    });
  }
}
