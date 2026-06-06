import { ShoppingListSchema, type ProtocolLayer, type ShoppingList } from "@integrative-health/contracts";
import type { ClinicalRepository, ShoppingListService } from "../types.js";

function inferCategory(label: string) {
  const normalized = label.toLowerCase();
  if (["frango", "ovo", "peixe", "proteína", "proteinas limpas"].some((item) => normalized.includes(item))) {
    return "proteins" as const;
  }
  if (
    [
      "couve",
      "rúcula",
      "rucula",
      "brócolis",
      "brocolis",
      "folha",
      "vegetal",
      "fibra",
      "polifenóis",
      "polifenois",
    ].some((item) => normalized.includes(item))
  ) {
    return "vegetables" as const;
  }
  if (["água", "agua", "eletrólito", "eletrolito"].some((item) => normalized.includes(item))) {
    return "hydration" as const;
  }
  if (["camapu", "ginkgo", "alecrim", "chá", "cha"].some((item) => normalized.includes(item))) {
    return "herbals" as const;
  }
  if (["vitamina", "magnésio", "magnesio", "suplemento"].some((item) => normalized.includes(item))) {
    return "supplements" as const;
  }
  return "misc" as const;
}

export class DefaultShoppingListService implements ShoppingListService {
  constructor(private readonly repository: ClinicalRepository) {}

  async generate(tenantId: string, profileId: string): Promise<ShoppingList> {
    const snapshot = await this.repository.getHealthSnapshot(tenantId, profileId);
    const itemsMap = new Map<
      string,
      { category: ReturnType<typeof inferCategory>; label: string; reason: string; source_layers: ProtocolLayer[] }
    >();

    for (const protocol of snapshot.active_protocols) {
      for (const food of protocol.constraints.nutritional_rules.required_foods) {
        const key = `${protocol.layer}:${food.toLowerCase()}`;
        if (!itemsMap.has(key)) {
          itemsMap.set(key, {
            category: inferCategory(food),
            label: food,
            reason: `Necessário para a camada ${protocol.name}.`,
            source_layers: [protocol.layer],
          });
        }
      }

      for (const rule of protocol.constraints.supplement_rules) {
        const key = `${protocol.layer}:${rule.slug}`;
        if (!itemsMap.has(key)) {
          itemsMap.set(key, {
            category: inferCategory(rule.title),
            label: rule.title,
            reason: `Sugestão prevista em ${protocol.name}.`,
            source_layers: [protocol.layer],
          });
        }
      }
    }

    itemsMap.set("hydration:water", {
      category: "hydration",
      label: "Água e apoio eletrolítico leve",
      reason: `Suportar meta hídrica configurada em ${snapshot.preferences.hydration_ml_per_kg} ml/kg.`,
      source_layers: [],
    });

    return ShoppingListSchema.parse({
      tenant_id: tenantId,
      profile_id: profileId,
      generated_at: new Date().toISOString(),
      items: [...itemsMap.values()],
    });
  }
}
