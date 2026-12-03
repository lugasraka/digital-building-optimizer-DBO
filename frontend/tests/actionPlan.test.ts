import { describe, expect, it } from "vitest";

import { buildActionPlan } from "@/lib/actionPlan";
import type { OptimizeResponse } from "@/lib/types";
import { minOptimize, minResilience } from "./helpers";

const FACILITY = {
  zip_code: "94105",
  building_type: "office" as const,
  floor_area_sqft: 50_000,
  vintage: null,
};

const SCENARIO = {
  objective: "max_npv" as const,
  co2_reduction_target_pct: null,
  assets: { pv: true, bess: true, heat_pump: true },
};

describe("buildActionPlan", () => {
  it("builds asset-specific design and finance actions", () => {
    const plan = buildActionPlan({
      facility: FACILITY,
      scenario: SCENARIO,
      optimize: minOptimize(),
      resilience: minResilience(),
    });
    expect(plan.headline).toContain("kW PV");
    expect(plan.financing).toBe("eaas");
    const ids = plan.phases.flatMap((p) => p.items.map((i) => i.id));
    expect(ids).toEqual(expect.arrayContaining([
      "design-pv-roof",
      "design-bess-loads",
      "design-hp-capacity",
      "finance-eaas",
      "verify-mv",
    ]));
    expect(plan.contractorQuestions.length).toBeGreaterThan(3);
    expect(plan.lenderQuestions.length).toBeGreaterThan(3);
  });

  it("marks a no-asset result as a no-procurement decision", () => {
    const noAssets: OptimizeResponse = {
      ...minOptimize(),
      sizing: null,
      financials: null,
      co2_reduction_pct: 0,
      dispatch: { ...minOptimize().dispatch, unmet_hours: 0 },
    };
    const plan = buildActionPlan({
      facility: FACILITY,
      scenario: SCENARIO,
      optimize: noAssets,
      resilience: minResilience(),
    });
    expect(plan.headline).toContain("No-investment");
    expect(plan.financing).toBe("none");
    expect(plan.decisionGates.join(" ")).toContain("do not procure");
    const ids = plan.phases.flatMap((p) => p.items.map((i) => i.id));
    expect(ids).toContain("validate-no-assets");
    expect(ids).toContain("install-hold");
    expect(ids).not.toContain("install-permits");
  });

  it("reports a missed CO2 target and the achieved percentage", () => {
    const missed: OptimizeResponse = {
      ...minOptimize(),
      objective_mode: "target_co2",
      target_met: false,
      co2_reduction_pct: 18.4,
    };
    const plan = buildActionPlan({
      facility: FACILITY,
      scenario: {
        ...SCENARIO,
        objective: "target_co2",
        co2_reduction_target_pct: 40,
      },
      optimize: missed,
      resilience: minResilience(),
    });
    expect(plan.targetStatus).toBe("not_met");
    expect(plan.targetPct).toBe(40);
    expect(plan.decisionGates.join(" ")).toContain("18.4%");
  });

  it("flags state-level hazard fallback and unmet hours", () => {
    const optimize: OptimizeResponse = {
      ...minOptimize(),
      dispatch: { ...minOptimize().dispatch, unmet_hours: 12 },
    };
    const plan = buildActionPlan({
      facility: FACILITY,
      scenario: SCENARIO,
      optimize,
      resilience: {
        ...minResilience(),
        hazard_source: "embedded state-level fallback",
      },
    });
    expect(plan.decisionGates.join(" ")).toContain("unmet hours");
    expect(plan.decisionGates.join(" ")).toContain("state-level fallback");
    expect(plan.cautions.join(" ")).toContain("not investment-grade");
  });
});
