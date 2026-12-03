import { cumulative } from "./chartOptions";
import type { ActionPlan } from "./actionPlan";
import type {
  BaselineResponse,
  FacilityInput,
  OptimizeResponse,
  ResilienceResponse,
  ScenarioConfig,
} from "./types";
import type { ProjectActionState } from "./project";

export interface SummaryData {
  baseline: BaselineResponse;
  optimize: OptimizeResponse;
  resilience: ResilienceResponse;
  facility?: FacilityInput;
  scenario?: ScenarioConfig;
  projectName?: string;
  engineVersion?: string;
  savedAt?: string;
  actionPlan?: ActionPlan;
  actionState?: ProjectActionState;
}

function csvEscape(value: string | number | boolean | null | undefined): string {
  const text = value == null ? "" : String(value);
  return /[",\n]/.test(text) ? `"${text.replace(/"/g, '""')}"` : text;
}

function row(values: Array<string | number | boolean | null | undefined>): string {
  return values.map(csvEscape).join(",");
}

// One CSV with the core data plus metadata, package, finance, resilience, and
// action-plan sections. Values are round-trippable numbers, not formatted strings.
export function summaryCsv(data: SummaryData): string {
  const rows: string[][] = [];

  rows.push(["Baseline monthly"]);
  rows.push(["month", "electricity_kwh", "gas_mmbtu"]);
  for (const m of data.baseline.monthly) {
    rows.push([String(m.month), String(m.electricity_kwh), String(m.gas_mmbtu)]);
  }

  rows.push([]);
  rows.push(["Emissions trajectory"]);
  rows.push(["year", "scope1_tco2e", "scope2_tco2e"]);
  for (const y of data.optimize.emissions_trajectory) {
    rows.push([String(y.year), String(y.scope1_tco2e), String(y.scope2_tco2e)]);
  }

  rows.push([]);
  rows.push(["Cashflows (cumulative)"]);
  rows.push(["year", "capex_cumulative_usd", "eaas_cumulative_usd"]);
  const capex = cumulative(data.optimize.financials?.capex_cashflow ?? []);
  const eaas = cumulative(data.optimize.financials?.eaas_net_cashflow ?? []);
  const years = Math.max(capex.length, eaas.length);
  for (let i = 0; i < years; i++) {
    rows.push([String(i), String(capex[i] ?? ""), String(eaas[i] ?? "")]);
  }

  rows.push([]);
  rows.push(["Project metadata"]);
  rows.push(["field", "value"]);
  const meta: Array<[string, string | number | null | undefined]> = [
    ["project_name", data.projectName],
    ["saved_at", data.savedAt],
    ["engine_version", data.engineVersion],
    ["zip_code", data.facility?.zip_code ?? data.baseline.zip_code],
    ["building_type", data.facility?.building_type],
    ["floor_area_sqft", data.facility?.floor_area_sqft],
    ["vintage", data.facility?.vintage],
    ["objective", data.scenario?.objective],
    ["co2_target_pct", data.scenario?.co2_reduction_target_pct],
    ["hazard_source", data.resilience.hazard_source],
    ["action_decision", data.actionState?.decision],
    ["action_notes", data.actionState?.notes],
  ];
  for (const [key, value] of meta) {
    rows.push([key, value == null ? "" : String(value)]);
  }

  rows.push([]);
  rows.push(["Recommended package"]);
  rows.push(["asset", "value"]);
  const sizing = data.optimize.sizing;
  rows.push(["pv_kw", String(sizing?.pv_kw ?? 0)]);
  rows.push(["bess_kwh", String(sizing?.bess_kwh ?? 0)]);
  rows.push(["bess_kw", String(sizing?.bess_kw ?? 0)]);
  rows.push(["hp_fraction", String(sizing?.hp_fraction ?? 0)]);
  rows.push(["hp_capacity_tons", String(sizing?.hp_capacity_tons ?? 0)]);
  rows.push(["co2_reduction_pct", String(data.optimize.co2_reduction_pct)]);

  rows.push([]);
  rows.push(["Financial summary"]);
  rows.push(["metric", "value_usd_or_ratio"]);
  const f = data.optimize.financials;
  rows.push(["capex_gross_usd", String(f?.capex_gross_usd ?? "")]);
  rows.push(["incentives_usd", String(f?.incentives_usd ?? "")]);
  rows.push(["capex_net_usd", String(f?.capex_net_usd ?? "")]);
  rows.push(["annual_savings_yr1_usd", String(f?.annual_savings_yr1_usd ?? "")]);
  rows.push(["npv_usd", String(f?.npv_usd ?? "")]);
  rows.push(["irr", String(f?.irr ?? "")]);
  rows.push(["simple_payback_years", String(f?.simple_payback_years ?? "")]);
  rows.push(["eaas_annual_fee_yr1_usd", String(f?.eaas_annual_fee_yr1_usd ?? "")]);
  rows.push([
    "eaas_npv_customer_benefit_usd",
    String(f?.eaas_npv_customer_benefit_usd ?? ""),
  ]);

  rows.push([]);
  rows.push(["Resilience"]);
  rows.push(["hazard", "before", "after", "mitigations"]);
  for (const h of data.resilience.hazards) {
    rows.push([
      h.hazard,
      String(h.before),
      String(h.after),
      h.mitigations.join("; "),
    ]);
  }

  if (data.actionPlan) {
    rows.push([]);
    rows.push(["Action plan"]);
    rows.push(["phase", "item", "owner", "status", "due_date", "note"]);
    for (const phase of data.actionPlan.phases) {
      for (const item of phase.items) {
        const entry = data.actionState?.checklist[item.id];
        rows.push([
          phase.title,
          item.title,
          entry?.owner || item.ownerRole,
          entry?.status ?? "todo",
          entry?.dueDate ?? "",
          entry?.note ?? "",
        ]);
      }
    }
  }

  return rows.map(row).join("\n") + "\n";
}

export function downloadCsv(filename: string, csv: string): void {
  const blob = new Blob([csv], { type: "text/csv;charset=utf-8" });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  a.remove();
  URL.revokeObjectURL(url);
}
