import { readFileSync } from "node:fs";
import path from "node:path";

import { describe, expect, it } from "vitest";

import type {
  BaselineResponse,
  OptimizeResponse,
  ReferenceAssumptions,
  ResilienceResponse,
} from "@/lib/types";

const DIR = path.resolve(process.cwd(), "public/fixtures");

function fixture<T>(name: string): T {
  return JSON.parse(readFileSync(path.join(DIR, name), "utf8")) as T;
}

describe("committed fixtures", () => {
  it("reconciles baseline monthly values to annual totals", () => {
    const baseline = fixture<BaselineResponse>("baseline-office-94105.json");
    const electricity = baseline.monthly.reduce(
      (sum, m) => sum + m.electricity_kwh,
      0,
    );
    const gas = baseline.monthly.reduce((sum, m) => sum + m.gas_mmbtu, 0);
    expect(electricity).toBeCloseTo(baseline.annual_electricity_kwh, 6);
    expect(gas).toBeCloseTo(baseline.annual_gas_mmbtu, 6);
  });

  it("reconciles the New York mock fixture too", () => {
    const baseline = fixture<BaselineResponse>("baseline-office-10001.json");
    const electricity = baseline.monthly.reduce(
      (sum, m) => sum + m.electricity_kwh,
      0,
    );
    expect(electricity).toBeCloseTo(baseline.annual_electricity_kwh, 6);
    expect(baseline.zip_code).toBe("10001");
  });

  it("has a true zero-asset case", () => {
    const optimize = fixture<OptimizeResponse>(
      "optimize-office-94105-maxnpv-nosizing.json",
    );
    expect(optimize.sizing).toBeNull();
    expect(optimize.financials).toBeNull();
    expect(optimize.co2_reduction_pct).toBeCloseTo(0, 6);
    expect(optimize.evaluation_log[0].yr1_savings_usd).toBeCloseTo(0, 6);
    expect(optimize.evaluation_log[0].co2_reduction_pct).toBeCloseTo(0, 6);
  });

  it("carries hazard provenance and model version", () => {
    const resilience = fixture<ResilienceResponse>(
      "resilience-office-94105.json",
    );
    expect(resilience.hazard_source).toBeTruthy();
    const reference = fixture<{ assumptions: ReferenceAssumptions }>(
      "reference.json",
    );
    expect(reference.assumptions.engine_version).toBe("dbo-1.1");
  });
});
