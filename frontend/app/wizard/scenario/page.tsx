"use client";

import { useEffect } from "react";

import { AssetToggles } from "@/components/inputs/AssetToggles";
import { ObjectiveSelector } from "@/components/inputs/ObjectiveSelector";
import { TargetSlider } from "@/components/inputs/TargetSlider";
import { AssumptionsPanel } from "@/components/results/AssumptionsPanel";
import { Card, SectionHeading } from "@/components/ui";
import type { AssetToggles as AssetTogglesType, ObjectiveMode } from "@/lib/types";
import { useWizard } from "@/store/wizard";

export default function ScenarioPage() {
  const scenario = useWizard((s) => s.scenario);
  const setScenario = useWizard((s) => s.setScenario);

  // When the target mode is first selected, default the target to 40%.
  useEffect(() => {
    if (
      scenario.objective === "target_co2" &&
      scenario.co2_reduction_target_pct === null
    ) {
      setScenario({ co2_reduction_target_pct: 40 });
    }
  }, [scenario.objective, scenario.co2_reduction_target_pct, setScenario]);

  const setObjective = (objective: ObjectiveMode) =>
    setScenario({ objective });

  const setAssets = (assets: AssetTogglesType) => setScenario({ assets });

  return (
    <div className="space-y-8">
      <Card>
        <SectionHeading
          title="What should the optimizer target?"
          hint="If a CO₂ target is not reachable, results show the best achievable package and the gap."
        />
        <div className="mt-4">
          <ObjectiveSelector value={scenario.objective} onChange={setObjective} />
        </div>
        {scenario.objective === "target_co2" && (
          <div className="mt-6">
            <TargetSlider
              value={scenario.co2_reduction_target_pct ?? null}
              onChange={(v) => setScenario({ co2_reduction_target_pct: v })}
            />
          </div>
        )}
      </Card>

      <Card>
        <SectionHeading title="Which assets can be deployed?" />
        <div className="mt-4">
          <AssetToggles value={scenario.assets} onChange={setAssets} />
        </div>
      </Card>

      <Card>
        <SectionHeading
          title="Model assumptions (prototype)"
          hint="These constants drive the sizing and financial comparison."
        />
        <div className="mt-3">
          <AssumptionsPanel />
        </div>
      </Card>
    </div>
  );
}
