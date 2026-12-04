"use client";

import { useEffect } from "react";

import { CostBreakdown } from "@/components/charts/CostBreakdown";
import { EmissionsDonut } from "@/components/charts/EmissionsDonut";
import { MonthlyLoadChart } from "@/components/charts/MonthlyLoadChart";
import { MetricCard } from "@/components/results/MetricCard";
import { Card, ErrorPanel, LoadingState, SectionHeading } from "@/components/ui";
import {
  formatKwh,
  formatKw,
  formatMmbtu,
  formatTco2e,
  formatUsd,
} from "@/lib/format";
import { useWizard } from "@/store/wizard";

export default function BaselinePage() {
  const facility = useWizard((s) => s.facility);
  const baseline = useWizard((s) => s.baseline);
  const pending = useWizard((s) => s.pending.baseline);
  const error = useWizard((s) => s.errors.baseline);
  const runBaseline = useWizard((s) => s.runBaseline);

  useEffect(() => {
    if (facility && !baseline && !pending) {
      runBaseline();
    }
  }, [facility, baseline, pending, runBaseline]);

  if (!facility) {
    return <p className="text-sm text-slate-500">Enter facility details first.</p>;
  }

  if (!baseline) {
    return (
      <div className="space-y-4">
        {error ? (
          <ErrorPanel
            title={error.title}
            detail={error.detail}
            onRetry={runBaseline}
          />
        ) : (
          <LoadingState
            label={`Building the baseline for ZIP ${facility.zip_code}…`}
            hint="Resolving climate zone and tariffs, then synthesizing 8,760 hourly load values. This usually takes a few seconds."
          />
        )}
      </div>
    );
  }

  return (
    <div className="space-y-8">
      <div className="grid grid-cols-2 gap-4 sm:grid-cols-3 lg:grid-cols-5">
        <MetricCard
          label="Annual electricity"
          value={formatKwh(baseline.annual_electricity_kwh)}
        />
        <MetricCard
          label="Annual gas"
          value={formatMmbtu(baseline.annual_gas_mmbtu)}
        />
        <MetricCard
          label="Total emissions"
          value={formatTco2e(baseline.total_tco2e)}
          hint={`Scope 1 ${formatTco2e(baseline.scope1_tco2e)} · Scope 2 ${formatTco2e(baseline.scope2_tco2e)}`}
        />
        <MetricCard label="Peak demand" value={formatKw(baseline.peak_kw)} />
        <MetricCard
          label="Annual spend"
          value={formatUsd(baseline.spend.total_usd)}
        />
      </div>

      <div className="grid gap-6 lg:grid-cols-2">
        <Card>
          <SectionHeading title="Emissions by scope" />
          <EmissionsDonut baseline={baseline} />
        </Card>
        <Card>
          <SectionHeading title="Annual utility spend" />
          <CostBreakdown baseline={baseline} />
          <p className="mt-2 text-xs text-slate-500">
            Electricity {formatUsd(baseline.spend.electricity_usd)} · Demand
            charges {formatUsd(baseline.spend.demand_charges_usd)} · Gas{" "}
            {formatUsd(baseline.spend.gas_usd)}
          </p>
        </Card>
      </div>

      <Card>
        <SectionHeading title="Monthly load profile" />
        <MonthlyLoadChart baseline={baseline} />
      </Card>

      <p className="text-xs text-slate-500">{baseline.data_provenance}</p>
    </div>
  );
}
