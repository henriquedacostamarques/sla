import type { HydrationTarget, TrainingType } from "@integrative-health/contracts";

const workoutBonuses: Record<TrainingType, number> = {
  strength: 750,
  hiit: 1000,
  zone2: 500,
  active_recovery: 250,
  off: 0,
};

export function calculateHydrationTarget(
  weightKg: number,
  trainingType: TrainingType,
  extraBoostMl = 0,
  mlPerKg = 40,
): HydrationTarget {
  const baseMl = Math.round(weightKg * mlPerKg);
  const workoutBonusMl = (workoutBonuses[trainingType] ?? 0) + extraBoostMl;

  return {
    target_ml: baseMl + workoutBonusMl,
    base_ml: baseMl,
    workout_bonus_ml: workoutBonusMl,
    rule_ml_per_kg: mlPerKg,
    focus_until_hour: 16,
  };
}
