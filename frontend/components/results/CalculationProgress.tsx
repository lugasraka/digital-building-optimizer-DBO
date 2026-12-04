"use client";

import { ProgressBar } from "@/components/ui";

export interface CalculationStage {
  id: string;
  label: string;
  detail: string;
  done: boolean;
  active: boolean;
  /** Relative weight of this stage in the overall progress bar. */
  weight?: number;
}

export function CalculationProgress({
  stages,
}: {
  stages: CalculationStage[];
}) {
  const totalWeight = stages.reduce((sum, s) => sum + (s.weight ?? 1), 0);
  const doneWeight = stages.reduce(
    (sum, s) => sum + (s.done ? (s.weight ?? 1) : 0),
    0,
  );
  const progress = totalWeight === 0 ? 0 : doneWeight / totalWeight;
  // Stages run concurrently, but showing two "running" badges reads as broken.
  // Only the first unfinished stage gets the active treatment.
  const activeIndex = stages.findIndex((s) => s.active);
  const current = activeIndex >= 0 ? stages[activeIndex] : undefined;

  return (
    <div className="rounded-xl border border-slate-200 bg-white p-4 shadow-sm">
      <ProgressBar
        label={
          current ? `Calculating: ${current.label}` : "Finishing the analysis…"
        }
        value={progress}
        hint={
          current?.detail ??
          "All calculations have finished. Results are up to date."
        }
      />
      <ol className="mt-4 space-y-2">
        {stages.map((stage, index) => {
          const isActive = stage.active && index === activeIndex;
          return (
            <li key={stage.id} className="flex items-start gap-2.5 text-sm">
              <span
                aria-hidden="true"
                className={`mt-0.5 flex h-5 w-5 shrink-0 items-center justify-center rounded-full text-[11px] font-semibold ${
                  stage.done
                    ? "bg-emerald-100 text-emerald-700"
                    : isActive
                      ? "bg-brand-700 text-white"
                      : "bg-slate-100 text-slate-500"
                }`}
              >
                {stage.done ? "✓" : index + 1}
              </span>
              <span className="min-w-0">
                <span
                  className={`block ${
                    isActive ? "font-semibold text-slate-900" : "text-slate-600"
                  }`}
                >
                  {stage.label}
                  {isActive && (
                    <span className="ml-2 text-xs font-medium text-brand-700">
                      running
                    </span>
                  )}
                </span>
                <span className="mt-0.5 block text-xs text-slate-500">
                  {stage.detail}
                </span>
              </span>
            </li>
          );
        })}
      </ol>
    </div>
  );
}
