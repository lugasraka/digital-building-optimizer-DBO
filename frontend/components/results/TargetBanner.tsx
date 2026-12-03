"use client";

import type { OptimizeResponse } from "@/lib/types";

export function TargetBanner({
  optimize,
  targetPct,
}: {
  optimize: OptimizeResponse;
  targetPct?: number | null;
}) {
  if (optimize.objective_mode !== "target_co2") {
    return null;
  }
  const met = optimize.target_met === true;
  const achieved = optimize.co2_reduction_pct.toFixed(1);
  return (
    <div
      role="status"
      className={`rounded-lg border px-4 py-3 text-sm ${
        met
          ? "border-emerald-200 bg-emerald-50 text-emerald-800"
          : "border-amber-200 bg-amber-50 text-amber-800"
      }`}
    >
      {met
        ? `Decarbonization target met — ${achieved}% reduction in year one.`
        : `Decarbonization target not met — the best package reaches ${achieved}%${
            targetPct != null ? ` against a ${targetPct}% target` : ""
          }. Adjust the target or asset mix to compare options.`}
    </div>
  );
}
