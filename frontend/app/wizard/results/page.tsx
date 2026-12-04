"use client";

import { useRouter } from "next/navigation";
import { useEffect } from "react";

import { CashflowChart } from "@/components/charts/CashflowChart";
import { DispatchHeatmap } from "@/components/charts/DispatchHeatmap";
import { EmissionsTrajectoryChart } from "@/components/charts/EmissionsTrajectoryChart";
import { ResilienceRadar } from "@/components/charts/ResilienceRadar";
import {
  CalculationProgress,
  type CalculationStage,
} from "@/components/results/CalculationProgress";
import { FinancialComparison } from "@/components/results/FinancialComparison";
import { ResilienceCard } from "@/components/results/ResilienceCard";
import { SizingCard } from "@/components/results/SizingCard";
import { TargetBanner } from "@/components/results/TargetBanner";
import {
  Button,
  Card,
  EmptyState,
  ErrorPanel,
  KpiStrip,
  LoadingState,
  SectionHeading,
} from "@/components/ui";
import {
  formatKwh,
  formatPercent,
  formatTco2e,
  formatUsd,
  formatYears,
} from "@/lib/format";
import { OBJECTIVE_LABELS } from "@/lib/labels";
import { useWizard } from "@/store/wizard";

export default function ResultsPage() {
  const router = useRouter();
  const facility = useWizard((s) => s.facility);
  const scenario = useWizard((s) => s.scenario);
  const baseline = useWizard((s) => s.baseline);
  const optimize = useWizard((s) => s.optimize);
  const resilience = useWizard((s) => s.resilience);
  const baselinePending = useWizard((s) => s.pending.baseline);
  const optimizePending = useWizard((s) => s.pending.optimize);
  const resiliencePending = useWizard((s) => s.pending.resilience);
  const baselineError = useWizard((s) => s.errors.baseline);
  const optimizeError = useWizard((s) => s.errors.optimize);
  const resilienceError = useWizard((s) => s.errors.resilience);
  const runBaseline = useWizard((s) => s.runBaseline);
  const runOptimize = useWizard((s) => s.runOptimize);
  const runResilience = useWizard((s) => s.runResilience);
  const notice = useWizard((s) => s.notice);
  const setNotice = useWizard((s) => s.setNotice);

  useEffect(() => {
    if (!facility) return;
    if (!baseline && !baselinePending) runBaseline();
    if (!optimize && !optimizePending) runOptimize();
    if (!resilience && !resiliencePending) runResilience();
  }, [
    facility,
    baseline,
    baselinePending,
    optimize,
    optimizePending,
    resilience,
    resiliencePending,
    runBaseline,
    runOptimize,
    runResilience,
  ]);

  if (!facility) {
    return (
      <EmptyState
        title="Enter your facility first"
        description="Results need a ZIP code, building type, and floor area. It only takes three inputs."
        action={
          <Button onClick={() => router.push("/wizard/facility")}>
            Go to facility
          </Button>
        }
      />
    );
  }

  const calculating = baselinePending || optimizePending || resiliencePending;
  const stages: CalculationStage[] = [
    {
      id: "baseline",
      label: "Baseline load profile",
      detail: `Resolving ZIP ${facility.zip_code} and building 8,760 hourly electricity and gas values.`,
      done: baseline !== null,
      active: baselinePending,
      weight: 1,
    },
    {
      id: "optimize",
      label: "Asset sizing and hourly dispatch",
      detail:
        "Evaluating candidate PV, battery, and heat-pump packages with the linear program.",
      done: optimize !== null,
      active: optimizePending,
      weight: 3,
    },
    {
      id: "resilience",
      label: "Climate hazard scoring",
      detail:
        "Matching the county hazard index to the selected asset portfolio.",
      done: resilience !== null,
      active: resiliencePending,
      weight: 1,
    },
  ];

  const target = scenario.co2_reduction_target_pct;
  const kpis = optimize
    ? [
        {
          label: "Annual savings",
          value: optimize.financials
            ? formatUsd(optimize.financials.annual_savings_yr1_usd)
            : "—",
        },
        {
          label: "Net CapEx",
          value: optimize.financials
            ? formatUsd(optimize.financials.capex_net_usd)
            : "—",
        },
        {
          label: "NPV",
          value: optimize.financials
            ? formatUsd(
                Math.max(
                  optimize.financials.npv_usd,
                  optimize.financials.eaas_npv_customer_benefit_usd,
                ),
              )
            : "—",
          hint: optimize.financials
            ? optimize.financials.npv_usd >=
              optimize.financials.eaas_npv_customer_benefit_usd
              ? "Direct CapEx"
              : "EaaS"
            : undefined,
        },
        {
          label: "Payback",
          value:
            optimize.financials?.simple_payback_years != null
              ? formatYears(optimize.financials.simple_payback_years)
              : "—",
        },
        {
          label: "CO₂ reduction",
          value: formatPercent(optimize.co2_reduction_pct),
        },
        {
          label: "Target",
          value:
            scenario.objective === "target_co2" && target != null
              ? optimize.target_met
                ? "Met"
                : "Not met"
              : "Financial",
        },
      ]
    : [];

  return (
    <div className="space-y-8">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h1 className="text-xl font-semibold tracking-tight text-slate-900">
            Results
          </h1>
          <p className="mt-1 text-sm text-slate-600">
            {facility.zip_code} · {facility.building_type.replace(/_/g, " ")} ·{" "}
            {Math.round(facility.floor_area_sqft).toLocaleString()} sqft ·{" "}
            {OBJECTIVE_LABELS[scenario.objective]}
            {scenario.objective === "target_co2" && target != null
              ? ` (${target}%)`
              : ""}
          </p>
        </div>
        <Button
          variant="secondary"
          onClick={() => {
            void runOptimize();
            void runResilience();
          }}
          disabled={optimizePending || resiliencePending}
        >
          {optimizePending || resiliencePending
            ? optimize
              ? "Re-running…"
              : "Running analysis…"
            : "Re-run analysis"}
        </Button>
      </div>

      {notice && (
        <div
          role="status"
          className="flex items-start justify-between gap-3 rounded-lg border border-amber-200 bg-amber-50 px-4 py-3 text-sm text-amber-800"
        >
          <span>{notice}</span>
          <button
            type="button"
            onClick={() => setNotice(null)}
            className="text-xs font-semibold underline underline-offset-4"
          >
            Dismiss
          </button>
        </div>
      )}

      {calculating && <CalculationProgress stages={stages} />}

      {baselineError && (
        <ErrorPanel
          title={baselineError.title}
          detail={`${baselineError.detail} The summary needs a baseline, so retry before continuing.`}
          onRetry={runBaseline}
        />
      )}

      {optimize ? (
        <KpiStrip items={kpis} />
      ) : optimizeError ? (
        <ErrorPanel
          title={optimizeError.title}
          detail={optimizeError.detail}
          onRetry={runOptimize}
        />
      ) : null}

      <Card>
        <SectionHeading
          title="Recommended asset package"
          hint="Sizing comes from the hourly dispatch model under your selected objective."
        />
        {optimize === null ? (
          optimizePending ? (
            <LoadingState label="Evaluating asset packages…" />
          ) : optimizeError ? (
            <ErrorPanel
              title={optimizeError.title}
              detail={optimizeError.detail}
              onRetry={runOptimize}
            />
          ) : (
            <LoadingState label="Waiting to run the optimization…" />
          )
        ) : optimize.sizing === null ? (
          <EmptyState
            title="No assets recommended"
            description="Keeping current operations is optimal for this objective — modeled savings do not justify the investment. Try a different objective or enable more assets."
            action={
              <Button onClick={() => router.push("/wizard/scenario")}>
                Adjust scenario
              </Button>
            }
          />
        ) : (
          <>
            <SizingCard sizing={optimize.sizing} />
            {optimize.financials && (
              <div className="mt-6">
                <FinancialComparison financials={optimize.financials} />
              </div>
            )}
          </>
        )}
      </Card>

      {optimize && <TargetBanner optimize={optimize} targetPct={target} />}

      {optimize?.sizing && optimize.financials && (
        <>
          <Card>
            <SectionHeading
              title="Dispatch"
              hint={`Annual import ${formatKwh(
                optimize.dispatch.annual_import_kwh,
              )}${
                optimize.dispatch.unmet_hours > 0
                  ? ` · ${optimize.dispatch.unmet_hours} unmet hours (load-shed slack)`
                  : " · no unmet load"
              }`}
            />
            <DispatchHeatmap optimize={optimize} />
          </Card>

          <div className="grid gap-6 lg:grid-cols-2">
            <Card>
              <SectionHeading title="CapEx vs Energy-as-a-Service" />
              <CashflowChart financials={optimize.financials} />
            </Card>
            <Card>
              <SectionHeading title="Emissions trajectory" />
              <EmissionsTrajectoryChart optimize={optimize} />
              <p className="mt-2 text-xs text-slate-500">
                Baseline total {formatTco2e(optimize.baseline_total_tco2e)} ·
                Scope 1 {formatTco2e(optimize.baseline_scope1_tco2e)} · Scope 2{" "}
                {formatTco2e(optimize.baseline_scope2_tco2e)}
              </p>
            </Card>
          </div>
        </>
      )}

      <div className="grid gap-6 lg:grid-cols-2">
        <Card>
          <SectionHeading title="Climate resilience" />
          {resilience ? (
            <ResilienceCard resilience={resilience} />
          ) : resiliencePending ? (
            <LoadingState label="Scoring climate hazards…" />
          ) : resilienceError ? (
            <ErrorPanel
              title={resilienceError.title}
              detail={resilienceError.detail}
              onRetry={runResilience}
            />
          ) : (
            <LoadingState label="Waiting to score climate hazards…" />
          )}
        </Card>
        <Card>
          <SectionHeading title="Hazard scores" />
          {resilience ? (
            <ResilienceRadar resilience={resilience} />
          ) : (
            <p className="text-sm text-slate-600">
              Hazard scores appear once the resilience request finishes.
            </p>
          )}
        </Card>
      </div>

      {resilience && (
        <p className="text-xs text-slate-500">
          Hazard source: {resilience.hazard_source}. Scores are relative
          screening indices, not site-specific risk assessments.
        </p>
      )}
    </div>
  );
}
