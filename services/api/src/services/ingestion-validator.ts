import {
  IngestionValidationResultSchema,
  type IngestionValidationResult,
  type ProtocolDocumentInput,
} from "@integrative-health/contracts";
import { containsSuspiciousContent, isSupportedUploadType, sanitizeFreeText } from "../lib/sanitization.js";
import type { AiProvider } from "../types.js";

const healthKeywords = [
  "dieta",
  "nutri",
  "protocolo",
  "suplement",
  "fitoter",
  "sono",
  "longevidade",
  "biohack",
  "glic",
  "detox",
];

export class IngestionValidatorService {
  constructor(private readonly aiProvider?: AiProvider) {}

  async validate(document: ProtocolDocumentInput): Promise<IngestionValidationResult> {
    if (!isSupportedUploadType(document.content_type)) {
      return IngestionValidationResultSchema.parse({
        status: "rejected",
        sanitized_text: "",
        reason: "Tipo de arquivo não suportado para ingestão segura.",
        layer: document.layer,
      });
    }

    if (document.raw_text.length < 40) {
      return IngestionValidationResultSchema.parse({
        status: "rejected",
        sanitized_text: "",
        reason: "Conteúdo insuficiente para representar um protocolo estruturado.",
        layer: document.layer,
      });
    }

    const sanitizedText = sanitizeFreeText(document.raw_text);

    if (containsSuspiciousContent(document.raw_text)) {
      return IngestionValidationResultSchema.parse({
        status: "rejected",
        sanitized_text: sanitizedText,
        reason: "Conteúdo rejeitado por indícios de prompt ou SQL injection.",
        layer: document.layer,
      });
    }

    if (this.aiProvider?.validateProtocol) {
      const aiResult = await this.aiProvider.validateProtocol({
        ...document,
        raw_text: sanitizedText,
      });
      return IngestionValidationResultSchema.parse({
        ...aiResult,
        sanitized_text: aiResult.sanitized_text || sanitizedText,
        layer: aiResult.layer ?? document.layer,
      });
    }

    const lowerText = sanitizedText.toLowerCase();
    const keywordMatches = healthKeywords.filter((keyword) => lowerText.includes(keyword));

    if (keywordMatches.length < 2) {
      return IngestionValidationResultSchema.parse({
        status: "ambiguous",
        sanitized_text: sanitizedText,
        reason: "Conteúdo ambíguo: faltam sinais suficientes de um protocolo de saúde/dieta.",
        layer: document.layer,
      });
    }

    return IngestionValidationResultSchema.parse({
      status: "accepted",
      sanitized_text: sanitizedText,
      reason: "Conteúdo validado e pronto para estruturação em JSON rígido.",
      layer: document.layer,
    });
  }
}
