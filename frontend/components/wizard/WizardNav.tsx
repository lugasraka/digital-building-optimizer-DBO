"use client";

import { useRouter } from "next/navigation";
import { useShallow } from "zustand/react/shallow";

import { Button } from "@/components/ui";
import { STEPS, useWizard } from "@/store/wizard";

export function WizardNav() {
  const router = useRouter();
  // Subscribe to the gating data (not the stable helper functions) so the
  // nav re-renders when prerequisite state changes.
  useWizard(
    useShallow((s) => [
      s.facility,
      s.baseline,
      s.optimize,
      s.resilience,
      s.scenario,
    ]),
  );
  const activeStep = useWizard((s) => s.activeStep);
  const canNavigateTo = useWizard((s) => s.canNavigateTo);

  const idx = STEPS.indexOf(activeStep);
  const prev = idx > 0 ? STEPS[idx - 1] : undefined;
  const next = idx < STEPS.length - 1 ? STEPS[idx + 1] : undefined;
  const canNext = next !== undefined && canNavigateTo(next);

  return (
    <footer className="sticky bottom-0 border-t bg-white/95 backdrop-blur">
      <div className="mx-auto grid max-w-5xl grid-cols-2 gap-3 px-4 py-4 pb-[max(1rem,env(safe-area-inset-bottom))] sm:flex sm:items-center sm:justify-between">
        <Button
          variant="secondary"
          onClick={() => prev && router.push(`/wizard/${prev}`)}
          disabled={!prev}
          className="w-full sm:w-auto"
        >
          Back
        </Button>
        {next ? (
          <Button
            onClick={() => router.push(`/wizard/${next}`)}
            disabled={!canNext}
            className="w-full sm:w-auto"
          >
            Next
          </Button>
        ) : (
          <Button
            variant="secondary"
            onClick={() => router.push("/projects")}
            className="w-full sm:w-auto"
          >
            View projects
          </Button>
        )}
      </div>
    </footer>
  );
}
