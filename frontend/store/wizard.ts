import { create } from "zustand";

import { ApiError, getApiClient } from "@/lib/api";
import type { ApiClient } from "@/lib/api";
import type {
  AssetToggles,
  BaselineResponse,
  FacilityInput,
  OptimizeResponse,
  Problem,
  ResilienceResponse,
  ScenarioConfig,
} from "@/lib/types";
import { validateFacility, validateScenario } from "@/lib/validation";

export type StepId =
  | "facility"
  | "baseline"
  | "scenario"
  | "results"
  | "summary"
  | "action";

export const STEPS: StepId[] = [
  "facility",
  "baseline",
  "scenario",
  "results",
  "summary",
  "action",
];

export const STEP_TITLES: Record<StepId, string> = {
  facility: "Facility",
  baseline: "Baseline",
  scenario: "Scenario",
  results: "Results",
  summary: "Summary",
  action: "Action plan",
};

type RequestKind = "baseline" | "optimize" | "resilience";

type PendingState = Record<RequestKind, boolean>;
type ErrorState = Record<RequestKind, Problem | null>;

function emptyPending(): PendingState {
  return { baseline: false, optimize: false, resilience: false };
}

function emptyErrors(): ErrorState {
  return { baseline: null, optimize: null, resilience: null };
}

const DEFAULT_SCENARIO: ScenarioConfig = {
  objective: "max_npv",
  co2_reduction_target_pct: null,
  assets: { pv: true, bess: true, heat_pump: true },
};

function toProblem(err: unknown): Problem {
  if (err instanceof ApiError) {
    return err.problem;
  }
  return {
    type: "about:blank",
    title: "Request failed",
    status: 0,
    detail: err instanceof Error ? err.message : String(err),
  };
}

function sameFacility(a: FacilityInput | null, b: FacilityInput | null): boolean {
  if (a === b) return true;
  if (!a || !b) return false;
  return (
    a.zip_code === b.zip_code &&
    a.building_type === b.building_type &&
    a.floor_area_sqft === b.floor_area_sqft &&
    (a.vintage ?? null) === (b.vintage ?? null)
  );
}

function sameScenario(a: ScenarioConfig, b: ScenarioConfig): boolean {
  return (
    a.objective === b.objective &&
    (a.co2_reduction_target_pct ?? null) ===
      (b.co2_reduction_target_pct ?? null) &&
    a.assets.pv === b.assets.pv &&
    a.assets.bess === b.assets.bess &&
    a.assets.heat_pump === b.assets.heat_pump
  );
}

export interface WizardState {
  facility: FacilityInput | null;
  scenario: ScenarioConfig;
  baseline: BaselineResponse | null;
  optimize: OptimizeResponse | null;
  resilience: ResilienceResponse | null;
  activeStep: StepId;
  pending: PendingState;
  errors: ErrorState;
  notice: string | null;
  projectId: string | null;
  projectName: string | null;
  setNotice: (notice: string | null) => void;
  setProjectMeta: (id: string | null, name: string | null) => void;
  setFacility: (f: FacilityInput) => void;
  setScenario: (
    s: Partial<Omit<ScenarioConfig, "assets">> & { assets?: Partial<AssetToggles> },
  ) => void;
  hydrateFromShare: (facility: FacilityInput, scenario: ScenarioConfig) => void;
  restoreProject: (
    facility: FacilityInput,
    scenario: ScenarioConfig,
    baseline: BaselineResponse,
    optimize: OptimizeResponse,
    resilience: ResilienceResponse,
  ) => void;
  runBaseline: () => Promise<void>;
  runOptimize: () => Promise<void>;
  runResilience: () => Promise<void>;
  setActiveStep: (s: StepId) => void;
  reset: () => void;
  stepComplete: (step: StepId) => boolean;
  canNavigateTo: (target: StepId) => boolean;
}

export function createWizardStore(client: ApiClient = getApiClient()) {
  // Epoch per request kind. Input changes increment the relevant epochs so a
  // late response from an older request can never overwrite newer state.
  let baselineEpoch = 0;
  let optimizeEpoch = 0;
  let resilienceEpoch = 0;

  return create<WizardState>()((set, get) => ({
    facility: null,
    scenario: { ...DEFAULT_SCENARIO },
    baseline: null,
    optimize: null,
    resilience: null,
    activeStep: "facility",
    pending: emptyPending(),
    errors: emptyErrors(),
    notice: null,
    projectId: null,
    projectName: null,

    setNotice: (notice) => set({ notice }),
    setProjectMeta: (projectId, projectName) =>
      set({ projectId, projectName }),

    setFacility: (facility) =>
      set((s) => {
        if (sameFacility(s.facility, facility)) {
          return { facility };
        }
        baselineEpoch += 1;
        optimizeEpoch += 1;
        resilienceEpoch += 1;
        return {
          facility,
          baseline: null,
          optimize: null,
          resilience: null,
          pending: emptyPending(),
          errors: emptyErrors(),
        };
      }),

    setScenario: (partial) =>
      set((s) => {
        const next: ScenarioConfig = {
          ...s.scenario,
          ...partial,
          assets: partial.assets
            ? { ...s.scenario.assets, ...partial.assets }
            : s.scenario.assets,
        };
        if (sameScenario(s.scenario, next)) {
          return { scenario: next };
        }
        optimizeEpoch += 1;
        resilienceEpoch += 1;
        return {
          scenario: next,
          optimize: null,
          resilience: null,
          pending: { ...s.pending, optimize: false, resilience: false },
          errors: { ...s.errors, optimize: null, resilience: null },
        };
      }),

    hydrateFromShare: (facility, scenario) =>
      set(() => {
        baselineEpoch += 1;
        optimizeEpoch += 1;
        resilienceEpoch += 1;
        return {
          facility,
          scenario,
          baseline: null,
          optimize: null,
          resilience: null,
          activeStep: "results",
          pending: emptyPending(),
          errors: emptyErrors(),
          notice: null,
          projectId: null,
          projectName: null,
        };
      }),

    restoreProject: (facility, scenario, baseline, optimize, resilience) =>
      set(() => {
        baselineEpoch += 1;
        optimizeEpoch += 1;
        resilienceEpoch += 1;
        return {
          facility,
          scenario,
          baseline,
          optimize,
          resilience,
          activeStep: "action",
          pending: emptyPending(),
          errors: emptyErrors(),
          notice: null,
        };
      }),

    runBaseline: async () => {
      const { facility, pending } = get();
      if (!facility || pending.baseline) return;
      const epoch = baselineEpoch;
      set((s) => ({
        pending: { ...s.pending, baseline: true },
        errors: { ...s.errors, baseline: null },
      }));
      try {
        const baseline = await client.postBaseline(facility);
        if (epoch !== baselineEpoch) return;
        set((s) => ({
          baseline,
          pending: { ...s.pending, baseline: false },
        }));
      } catch (err) {
        if (epoch !== baselineEpoch) return;
        set((s) => ({
          errors: { ...s.errors, baseline: toProblem(err) },
          pending: { ...s.pending, baseline: false },
        }));
      }
    },

    runOptimize: async () => {
      const { facility, scenario, pending } = get();
      if (!facility || pending.optimize) return;
      const epoch = optimizeEpoch;
      set((s) => ({
        pending: { ...s.pending, optimize: true },
        errors: { ...s.errors, optimize: null },
      }));
      try {
        const optimize = await client.postOptimize({ facility, scenario });
        if (epoch !== optimizeEpoch) return;
        set((s) => ({
          optimize,
          pending: { ...s.pending, optimize: false },
        }));
      } catch (err) {
        if (epoch !== optimizeEpoch) return;
        set((s) => ({
          errors: { ...s.errors, optimize: toProblem(err) },
          pending: { ...s.pending, optimize: false },
        }));
      }
    },

    runResilience: async () => {
      const { facility, scenario, pending } = get();
      if (!facility || pending.resilience) return;
      const epoch = resilienceEpoch;
      set((s) => ({
        pending: { ...s.pending, resilience: true },
        errors: { ...s.errors, resilience: null },
      }));
      try {
        const resilience = await client.postResilience({
          zip_code: facility.zip_code,
          building_type: facility.building_type,
          portfolio: scenario.assets,
        });
        if (epoch !== resilienceEpoch) return;
        set((s) => ({
          resilience,
          pending: { ...s.pending, resilience: false },
        }));
      } catch (err) {
        if (epoch !== resilienceEpoch) return;
        set((s) => ({
          errors: { ...s.errors, resilience: toProblem(err) },
          pending: { ...s.pending, resilience: false },
        }));
      }
    },

    setActiveStep: (activeStep) => set({ activeStep }),

    reset: () =>
      set(() => {
        baselineEpoch += 1;
        optimizeEpoch += 1;
        resilienceEpoch += 1;
        return {
          facility: null,
          scenario: { ...DEFAULT_SCENARIO },
          baseline: null,
          optimize: null,
          resilience: null,
          activeStep: "facility",
          pending: emptyPending(),
          errors: emptyErrors(),
          notice: null,
          projectId: null,
          projectName: null,
        };
      }),

    stepComplete: (step) => {
      const s = get();
      switch (step) {
        case "facility":
          return (
            s.facility !== null &&
            Object.keys(validateFacility(s.facility)).length === 0
          );
        case "baseline":
          return s.baseline !== null;
        case "scenario":
          return Object.keys(validateScenario(s.scenario)).length === 0;
        case "results":
          return s.optimize !== null && s.resilience !== null;
        case "summary":
          return s.optimize !== null && s.resilience !== null;
        case "action":
          return false;
      }
    },

    canNavigateTo: (target) => {
      const idx = STEPS.indexOf(target);
      if (idx <= STEPS.indexOf(get().activeStep)) {
        // Backwards or same-step navigation is always allowed.
        return true;
      }
      for (let i = 0; i < idx; i++) {
        if (!get().stepComplete(STEPS[i])) {
          return false;
        }
      }
      return true;
    },
  }));
}

export const useWizard = createWizardStore();
