"use client";

import { useState } from "react";

import { bessSocHeatmapOption, dispatchHeatmapOption } from "@/lib/chartOptions";
import type { OptimizeResponse } from "@/lib/types";
import { EChart } from "./EChart";

type View = "import" | "soc";

export function DispatchHeatmap({ optimize }: { optimize: OptimizeResponse }) {
  const [view, setView] = useState<View>("import");
  const option =
    view === "import"
      ? dispatchHeatmapOption(optimize.hourly_import_kw)
      : bessSocHeatmapOption(optimize.hourly_bess_soc_kwh);

  const btn = (v: View, label: string) => (
    <button
      type="button"
      onClick={() => setView(v)}
      aria-pressed={view === v}
      className={`min-h-9 rounded-full px-3 py-1.5 text-xs font-medium focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand-700 ${
        view === v
          ? "bg-brand-700 text-white"
          : "bg-slate-100 text-slate-700 hover:bg-slate-200"
      }`}
    >
      {label}
    </button>
  );

  return (
    <div>
      <div className="mb-2 flex gap-2">
        {btn("import", "Grid import")}
        {btn("soc", "Battery state of charge")}
      </div>
      <div className="overflow-x-auto">
        <div className="min-w-[560px] sm:min-w-0">
          <EChart
            option={option}
            height={360}
            ariaLabel={
              view === "import"
                ? "Hourly grid import heatmap by month and hour"
                : "Hourly battery state of charge heatmap by month and hour"
            }
          />
        </div>
      </div>
      <p className="mt-2 text-xs text-slate-500 sm:hidden">
        Scroll horizontally to inspect all 24 hours. Values are aggregated into
        12 month × 24 hour bins.
      </p>
    </div>
  );
}
