import { describe, expect, it } from "vitest";

import { buildActionPlan } from "@/lib/actionPlan";
import { summaryCsv } from "@/lib/csv";
import { minBaseline, minOptimize, minResilience } from "./helpers";

const FACILITY = {
  zip_code: "94105",
  building_type: "office" as const,
  floor_area_sqft: 50_000,
};
const SCENARIO = {
  objective: "max_npv" as const,
  co2_reduction_target_pct: null,
  assets: { pv: true, bess: true, heat_pump: true },
};

describe("summaryCsv", () => {
  it("contains every handoff section", () => {
    const csv = summaryCsv({
      baseline: minBaseline(),
      optimize: minOptimize(),
      resilience: minResilience(),
    });
    expect(csv).toContain("Baseline monthly");
    expect(csv).toContain("Emissions trajectory");
    expect(csv).toContain("Cashflows (cumulative)");
    expect(csv).toContain("Project metadata");
    expect(csv).toContain("Recommended package");
    expect(csv).toContain("Financial summary");
    expect(csv).toContain("Resilience");
    // 12 monthly + 15 trajectory + 16 cashflow + metadata/package/finance/resilience
    expect(csv.split("\n")).toHaveLength(96);
  });

  it("emits cumulative cashflow values", () => {
    const csv = summaryCsv({
      baseline: minBaseline(),
      optimize: minOptimize(),
      resilience: minResilience(),
    });
    const lines = csv.split("\n");
    const cashIdx = lines.indexOf("Cashflows (cumulative)");
    const year0 = lines[cashIdx + 2].split(",");
    expect(year0).toEqual(["0", "-595000", "12000"]);
  });

  it("ends with a trailing newline", () => {
    const csv = summaryCsv({
      baseline: minBaseline(),
      optimize: minOptimize(),
      resilience: minResilience(),
    });
    expect(csv.endsWith("\n")).toBe(true);
  });

  it("includes the action plan with checklist status", () => {
    const plan = buildActionPlan({
      facility: FACILITY,
      scenario: SCENARIO,
      optimize: minOptimize(),
      resilience: minResilience(),
    });
    const csv = summaryCsv({
      baseline: minBaseline(),
      optimize: minOptimize(),
      resilience: minResilience(),
      facility: FACILITY,
      scenario: SCENARIO,
      projectName: "Test project",
      engineVersion: "dbo-1.1",
      actionPlan: plan,
      actionState: {
        decision: "proceed",
        notes: "",
        checklist: {
          "validate-bills": {
            status: "done",
            owner: "Facilities",
            dueDate: "2026-12-15",
            note: "Bills uploaded",
          },
        },
      },
    });
    expect(csv).toContain("Action plan");
    expect(csv).toContain(
      'Facilities,done,2026-12-15,Bills uploaded',
    );
  });
});
