import type {
  FacilityInput,
  OptimizeResponse,
  ResilienceResponse,
  ScenarioConfig,
} from "./types";

export type ActionPhaseId =
  | "validate"
  | "design"
  | "finance"
  | "install"
  | "verify";

export type FinancingChoice = "capex" | "eaas" | "none";
export type TargetStatus = "met" | "not_met" | "not_applicable";

export interface ActionItem {
  id: string;
  phase: ActionPhaseId;
  title: string;
  detail: string;
  ownerRole: string;
  offsetDays: number;
  asset?: "pv" | "bess" | "heat_pump";
}

export interface ActionPhase {
  id: ActionPhaseId;
  title: string;
  window: string;
  items: ActionItem[];
}

export interface ActionPlan {
  headline: string;
  financing: FinancingChoice;
  targetStatus: TargetStatus;
  achievedCo2Pct: number;
  targetPct: number | null;
  phases: ActionPhase[];
  contractorQuestions: string[];
  lenderQuestions: string[];
  decisionGates: string[];
  cautions: string[];
}

export interface ActionPlanInput {
  facility: FacilityInput;
  scenario: ScenarioConfig;
  optimize: OptimizeResponse;
  resilience: ResilienceResponse;
}

function recommendedPackage(optimize: OptimizeResponse): string {
  const sizing = optimize.sizing;
  if (!sizing) return "No clean-energy package clears the current objective.";
  const parts: string[] = [];
  if (sizing.pv_kw > 0) parts.push(`${Math.round(sizing.pv_kw)} kW PV`);
  if (sizing.bess_kwh > 0)
    parts.push(`${Math.round(sizing.bess_kwh)} kWh / ${Math.round(sizing.bess_kw)} kW battery`);
  if (sizing.hp_fraction > 0)
    parts.push(
      `heat pump covering ${Math.round(sizing.hp_fraction * 100)}% of peak thermal load`,
    );
  return parts.length > 0 ? parts.join(" · ") : "No assets selected.";
}

function financingChoice(optimize: OptimizeResponse): FinancingChoice {
  if (!optimize.financials) return "none";
  return optimize.financials.npv_usd >=
    optimize.financials.eaas_npv_customer_benefit_usd
    ? "capex"
    : "eaas";
}

function targetStatus(
  scenario: ScenarioConfig,
  optimize: OptimizeResponse,
): TargetStatus {
  if (scenario.objective !== "target_co2") return "not_applicable";
  return optimize.target_met ? "met" : "not_met";
}

export function buildActionPlan({
  facility,
  scenario,
  optimize,
  resilience,
}: ActionPlanInput): ActionPlan {
  const sizing = optimize.sizing;
  const hasAssets = sizing !== null;
  const financing = financingChoice(optimize);
  const status = targetStatus(scenario, optimize);
  const targetPct = scenario.co2_reduction_target_pct ?? null;
  const unmet = optimize.dispatch.unmet_hours;

  const validate: ActionItem[] = [
    {
      id: "validate-bills",
      phase: "validate",
      title: "Collect 12 months of utility bills and interval data",
      detail:
        "Use actual consumption and demand to test the modeled baseline before committing capital. If interval data is unavailable, start with monthly bills and the utility rate schedule.",
      ownerRole: "Facility lead",
      offsetDays: 7,
    },
    {
      id: "validate-inputs",
      phase: "validate",
      title: "Confirm floor area, vintage, operating hours, and tariff",
      detail: `The model assumes ${Math.round(facility.floor_area_sqft).toLocaleString()} sqft, ${facility.building_type.replace(/_/g, " ")}, ZIP ${facility.zip_code}. Verify these against drawings and the current utility account.`,
      ownerRole: "Facility lead",
      offsetDays: 10,
    },
    {
      id: "validate-baseline",
      phase: "validate",
      title: "Compare actual bills with the modeled baseline",
      detail:
        "A material variance changes the savings case. Re-run the scenario with corrected inputs before using the package for procurement.",
      ownerRole: "Sustainability lead",
      offsetDays: 14,
    },
  ];

  if (!hasAssets) {
    validate.push({
      id: "validate-no-assets",
      phase: "validate",
      title: "Re-test the objective and asset mix",
      detail:
        "No package clears the current assumptions. Try a CO₂ target, enable all assets, or commission a scoped audit before treating this as a no-go decision.",
      ownerRole: "Sustainability lead",
      offsetDays: 14,
    });
  }

  const design: ActionItem[] = [];
  if (hasAssets) {
    design.push({
      id: "design-quotes",
      phase: "design",
      title: "Obtain 2–3 itemized installer quotes",
      detail:
        "Ask each bidder to price the same scope, separate equipment from labor, and state assumptions, warranties, and commissioning responsibilities.",
      ownerRole: "Procurement lead",
      offsetDays: 35,
    });
  }
  if (sizing && sizing.pv_kw > 0) {
    design.push(
      {
        id: "design-pv-roof",
        phase: "design",
        title: "Verify roof condition, shading, and structural capacity",
        detail:
          "The model sizes PV from floor area, not an actual roof survey. Confirm usable area, tilt/azimuth, penetrations, and structural load before design.",
        ownerRole: "Installer / structural engineer",
        offsetDays: 28,
        asset: "pv",
      },
      {
        id: "design-pv-production",
        phase: "design",
        title: "Request a site-specific production estimate",
        detail:
          "Compare the installer's kWh/kW estimate and degradation assumption with the screening model. Confirm interconnection and export limits.",
        ownerRole: "Installer / EPC",
        offsetDays: 35,
        asset: "pv",
      },
    );
  }
  if (sizing && sizing.bess_kwh > 0) {
    design.push(
      {
        id: "design-bess-loads",
        phase: "design",
        title: "Define critical loads and backup duration",
        detail:
          "Battery sizing is not the same as backup autonomy. List critical circuits, desired outage duration, and whether islanding is required.",
        ownerRole: "Facility lead / electrical engineer",
        offsetDays: 30,
        asset: "bess",
      },
      {
        id: "design-bess-site",
        phase: "design",
        title: "Confirm siting, fire code, and warranty terms",
        detail:
          "Check clearances, ventilation, fire suppression, service capacity, round-trip efficiency, usable capacity, and augmentation obligations.",
        ownerRole: "Installer / electrical engineer",
        offsetDays: 35,
        asset: "bess",
      },
    );
  }
  if (sizing && sizing.hp_fraction > 0) {
    design.push(
      {
        id: "design-hp-capacity",
        phase: "design",
        title: "Check design-day heating capacity and cold-weather COP",
        detail:
          "The screening model uses a simplified COP curve. Verify capacity at the local design temperature, backup heat, defrost, and controls.",
        ownerRole: "Mechanical engineer",
        offsetDays: 35,
        asset: "heat_pump",
      },
      {
        id: "design-hp-electrical",
        phase: "design",
        title: "Review electrical service and panel capacity",
        detail:
          "Electrification can require a service upgrade. Confirm panel capacity, voltage, new circuits, and utility coordination before ordering equipment.",
        ownerRole: "Electrical engineer",
        offsetDays: 35,
        asset: "heat_pump",
      },
    );
  }
  if (!hasAssets) {
    design.push({
      id: "design-scope-audit",
      phase: "design",
      title: "Scope an ASHRAE Level 2 audit if the decision is still open",
      detail:
        "A focused audit can calibrate the baseline, identify no-regrets measures, and produce installer-ready scope where this screening tool cannot.",
      ownerRole: "Sustainability lead",
      offsetDays: 30,
    });
  }

  const finance: ActionItem[] = [];
  if (hasAssets && financing === "capex") {
    finance.push(
      {
        id: "finance-incentives",
        phase: "finance",
        title: "Confirm incentive and tax-credit eligibility",
        detail:
          "The model assumes a 30% ITC on PV and storage and a simplified MACRS benefit. Confirm eligibility, basis, timing, and any domestic-content or prevailing-wage rules with a tax adviser.",
        ownerRole: "Finance / tax adviser",
        offsetDays: 45,
      },
      {
        id: "finance-lender",
        phase: "finance",
        title: "Test the CapEx case with a lender or internal capital process",
        detail:
          "Bring the project brief, net CapEx, year-1 savings, and sensitivity questions. Do not treat the screening NPV as a lending decision.",
        ownerRole: "Finance lead",
        offsetDays: 50,
      },
    );
  } else if (hasAssets && financing === "eaas") {
    finance.push(
      {
        id: "finance-eaas",
        phase: "finance",
        title: "Compare EaaS term sheets",
        detail:
          "Ask about term, fee escalator, ownership and transfer, maintenance, insurance, end-of-term options, and who keeps the tax credits.",
        ownerRole: "Finance lead",
        offsetDays: 45,
      },
      {
        id: "finance-eaas-guarantee",
        phase: "finance",
        title: "Separate guaranteed savings from modeled savings",
        detail:
          "The model's EaaS fee is 85% of year-1 savings. Provider guarantees, measurement rules, and exclusions are the real decision variables.",
        ownerRole: "Finance lead",
        offsetDays: 50,
      },
    );
  } else {
    finance.push({
      id: "finance-wait",
      phase: "finance",
      title: "Do not arrange financing for an unapproved package",
      detail:
        "Resolve the technical scope and re-run the economics before starting a lender or EaaS process.",
      ownerRole: "Finance lead",
      offsetDays: 30,
    });
  }

  const install: ActionItem[] = hasAssets
    ? [
        {
          id: "install-permits",
          phase: "install",
          title: "Confirm permits, interconnection, and utility approvals",
          detail:
            "Build the approval sequence into the schedule. Interconnection and service-upgrade lead times can dominate the project.",
          ownerRole: "Installer / EPC",
          offsetDays: 75,
        },
        {
          id: "install-commissioning",
          phase: "install",
          title: "Require commissioning and a closeout package",
          detail:
            "Include as-built drawings, equipment schedules, warranties, monitoring access, and commissioning results before final payment.",
          ownerRole: "Installer / EPC",
          offsetDays: 110,
        },
        {
          id: "install-safety",
          phase: "install",
          title: "Plan outage, safety, and tenant coordination",
          detail:
            "Confirm shutdown windows, lockout/tagout, fire watch, and who communicates with occupants.",
          ownerRole: "Facility lead",
          offsetDays: 90,
        },
      ]
    : [
        {
          id: "install-hold",
          phase: "install",
          title: "Do not schedule installation yet",
          detail:
            "There is no approved package to install. Re-run the scenario with corrected inputs, a different objective, or a scoped audit before requesting permits or installer schedules.",
          ownerRole: "Facility lead",
          offsetDays: 30,
        },
      ];

  const verify: ActionItem[] = hasAssets
    ? [
        {
          id: "verify-mv",
          phase: "verify",
          title: "Set the measurement and verification baseline",
          detail:
            "Agree on the pre-install baseline, weather normalization, and reporting cadence before the system is commissioned.",
          ownerRole: "M&V provider",
          offsetDays: 100,
        },
        {
          id: "verify-track",
          phase: "verify",
          title: "Track savings and compare with the model",
          detail:
            "Review monthly consumption, demand, and emissions against the screening case. Investigate material deviations rather than assuming savings.",
          ownerRole: "Sustainability lead",
          offsetDays: 120,
        },
        {
          id: "verify-om",
          phase: "verify",
          title: "Schedule O&M and warranty reviews",
          detail:
            "Add inverter, battery augmentation, heat-pump servicing, and monitoring checks to the operating calendar.",
          ownerRole: "Facility lead",
          offsetDays: 120,
        },
      ]
    : [
        {
          id: "verify-hold",
          phase: "verify",
          title: "Revisit the decision after the next analysis",
          detail:
            "There is no installed system to measure. Review the no-go reasoning, update the inputs, and re-run before revisiting procurement.",
          ownerRole: "Sustainability lead",
          offsetDays: 45,
        },
      ];

  const phases: ActionPhase[] = [
    {
      id: "validate",
      title: "Confirm the inputs",
      window: "Days 0–14",
      items: validate,
    },
    {
      id: "design",
      title: "Design and quote",
      window: "Days 15–45",
      items: design,
    },
    {
      id: "finance",
      title: "Finance and incentives",
      window: "Days 30–60",
      items: finance,
    },
    {
      id: "install",
      title: "Approve and install",
      window: "Days 60–120",
      items: install,
    },
    {
      id: "verify",
      title: "Measure and verify",
      window: "Ongoing",
      items: verify,
    },
  ];

  const decisionGates: string[] = [];
  if (!hasAssets) {
    decisionGates.push(
      "No-asset result: do not procure. Re-test the objective or asset mix and validate the baseline first.",
    );
  }
  if (status === "not_met") {
    decisionGates.push(
      `Target missed: the best evaluated package reaches ${optimize.co2_reduction_pct.toFixed(
        1,
      )}% versus the ${targetPct ?? "requested"}% target. Adjust the target or asset mix before committing.`,
    );
  }
  if (unmet > 0) {
    decisionGates.push(
      `Dispatch leaves ${unmet} unmet hours. Confirm whether load shedding is acceptable or whether backup capacity is required.`,
    );
  }
  if (resilience.hazard_source.toLowerCase().includes("fallback")) {
    decisionGates.push(
      "Hazard scores are using a state-level fallback, not county-specific FEMA NRI data. Treat resilience comparisons as indicative.",
    );
  }
  decisionGates.push(
    "This is a screening model. Do not sign an EPC, loan, or EaaS agreement without engineering, tariff, and tax review.",
  );

  const cautions = [
    "Weather and solar profiles are synthetic representative-year approximations, not measured TMY data.",
    "Tariffs and grid factors are state-level approximations; confirm the actual utility rate schedule.",
    "ZIP resolution uses a ZIP3-to-county crosswalk and a representative weather station.",
    "The financial model is a simplified DCF: no O&M, insurance, roof/electrical upgrades, or financing fees.",
    "Demand charges use a single annual peak, and the emissions trajectory repeats year-one emissions.",
    resilience.hazard_source.toLowerCase().includes("fallback")
      ? "Resilience scores use an embedded state-level hazard table."
      : `Resilience scores use ${resilience.hazard_source}.`,
    "Results are directionally credible, not investment-grade.",
  ];

  return {
    headline: hasAssets
      ? `${recommendedPackage(optimize)} recommended.`
      : "No-investment case under the current assumptions.",
    financing,
    targetStatus: status,
    achievedCo2Pct: optimize.co2_reduction_pct,
    targetPct,
    phases,
    contractorQuestions: [
      "What production or capacity do you guarantee, and under what weather assumptions?",
      "What is included in the quote, and what is excluded?",
      "What warranties, workmanship terms, and performance guarantees apply?",
      "How will commissioning, monitoring, and measurement be handled?",
      "What permits, interconnection upgrades, and utility costs are still unknown?",
      "Who owns and maintains the assets, and what happens at the end of the term?",
    ],
    lenderQuestions: [
      "What term, rate, fees, and covenants apply?",
      "How is the ITC or MACRS benefit treated in the cash flow?",
      "What savings or production guarantee is required?",
      "Who bears O&M, insurance, inverter replacement, and battery augmentation?",
      "What happens if actual savings underperform the screening case?",
      "What security, credit support, or property restrictions are required?",
    ],
    decisionGates,
    cautions,
  };
}
