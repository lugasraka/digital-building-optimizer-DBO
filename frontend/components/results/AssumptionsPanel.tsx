"use client";

import { useCallback, useEffect, useState } from "react";

import { ErrorPanel, TableWrapper } from "@/components/ui";
import { getApiClient } from "@/lib/api";
import { formatPercent, formatUsd } from "@/lib/format";
import type { ReferenceAssumptions } from "@/lib/types";

export function AssumptionsPanel() {
  const [assumptions, setAssumptions] = useState<ReferenceAssumptions | null>(null);
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(() => {
    setError(null);
    getApiClient()
      .getAssumptions()
      .then(setAssumptions)
      .catch((e) =>
        setError(e instanceof Error ? e.message : "Could not load assumptions."),
      );
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  if (!assumptions) {
    return error ? (
      <ErrorPanel title="Assumptions unavailable" detail={error} onRetry={load} />
    ) : (
      <p className="text-xs text-slate-500">Loading model assumptions…</p>
    );
  }

  const rows: Array<[string, string]> = [
    ["Model version", assumptions.engine_version],
    ["Solar PV", `${formatUsd(assumptions.pv_usd_per_kw)}/kW installed`],
    ["Battery", `${formatUsd(assumptions.bess_usd_per_kwh)}/kWh installed`],
    ["Heat pump", `${formatUsd(assumptions.hp_usd_per_ton)}/ton installed`],
    ["ITC", formatPercent(assumptions.itc_rate * 100)],
    ["Discount rate", formatPercent(assumptions.discount_rate * 100)],
    ["Utility escalation", formatPercent(assumptions.utility_escalation * 100)],
    ["EaaS fee share", formatPercent(assumptions.eaas_fee_share * 100)],
    ["Analysis horizon", `${assumptions.analysis_years} years`],
    ["Corporate tax rate", formatPercent(assumptions.tax_rate * 100)],
    [
      "MACRS-5 schedule",
      assumptions.macrs_schedule
        .map((v: number) => formatPercent(v * 100))
        .join(" / "),
    ],
    ["PV degradation", `${formatPercent(assumptions.pv_degradation * 100)}/yr`],
    [
      "Battery augmentation",
      `Year ${assumptions.augmentation_year}, ${formatPercent(
        assumptions.augmentation_fraction * 100,
      )} of CapEx`,
    ],
    [
      "PV packing",
      `${assumptions.pv_packing_kw_per_sqft} kW/sqft floor area`,
    ],
    [
      "Battery power ratio",
      `${formatPercent(assumptions.bess_power_ratio * 100)} of baseline peak`,
    ],
    [
      "Battery efficiency",
      `${formatPercent(assumptions.battery_efficiency * 100)} each direction`,
    ],
    [
      "Export credit",
      `${formatPercent(assumptions.export_credit_fraction * 100)} of retail`,
    ],
    [
      "Unmet-load penalty",
      `${formatUsd(assumptions.unmet_penalty_usd_per_kwh)}/kWh`,
    ],
  ];

  return (
    <div>
      <TableWrapper>
        <table className="w-full min-w-[420px] text-sm">
          <tbody>
            {rows.map(([label, value]) => (
              <tr key={label} className="border-b border-slate-100 last:border-0">
                <td className="py-1.5 pr-4 text-slate-600">{label}</td>
                <td className="num py-1.5 text-right font-medium text-slate-800">
                  {value}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </TableWrapper>
      <p className="mt-2 text-xs text-slate-500">{assumptions.provenance}</p>
    </div>
  );
}
