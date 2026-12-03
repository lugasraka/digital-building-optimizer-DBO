import { beforeEach, describe, expect, it, vi } from "vitest";

import type { ApiClient } from "@/lib/api";
import { ApiError } from "@/lib/api";
import type {
  FacilityInput,
  OptimizeResponse,
  Problem,
  ResilienceResponse,
} from "@/lib/types";
import { createWizardStore } from "@/store/wizard";
import {
  minBaseline,
  minOptimize,
  minResilience,
} from "./helpers";

const VALID_FACILITY: FacilityInput = {
  zip_code: "94105",
  building_type: "office",
  floor_area_sqft: 50000,
};

const PROBLEM: Problem = {
  type: "about:blank",
  title: "Unsupported ZIP code",
  status: 422,
  detail: "ZIP '00000' not in bundled crosswalk",
};

function stubClient(overrides: Partial<ApiClient> = {}): ApiClient {
  const base: ApiClient = {
    getBuildingTypes: vi.fn(),
    getDemoZips: vi.fn(),
    getAssumptions: vi.fn(),
    postBaseline: vi.fn(),
    postOptimize: vi.fn(),
    postResilience: vi.fn(),
  };
  return { ...base, ...overrides };
}

describe("wizard store", () => {
  let store: ReturnType<typeof createWizardStore>;
  beforeEach(() => {
    store = createWizardStore(stubClient());
  });

  it("runBaseline stores the baseline and clears pending", async () => {
    const postBaseline = vi.fn().mockResolvedValue(minBaseline());
    store = createWizardStore(stubClient({ postBaseline }));
    store.getState().setFacility(VALID_FACILITY);
    await store.getState().runBaseline();
    const s = store.getState();
    expect(s.baseline).toEqual(minBaseline());
    expect(s.pending.baseline).toBe(false);
    expect(s.errors.baseline).toBeNull();
  });

  it("sets pending while each request is in flight", async () => {
    let resolve!: (b: ReturnType<typeof minBaseline>) => void;
    const postBaseline = vi.fn().mockReturnValue(
      new Promise<ReturnType<typeof minBaseline>>((r) => {
        resolve = r;
      }),
    );
    store = createWizardStore(stubClient({ postBaseline }));
    store.getState().setFacility(VALID_FACILITY);
    const pending = store.getState().runBaseline();
    expect(store.getState().pending.baseline).toBe(true);
    resolve(minBaseline());
    await pending;
    expect(store.getState().pending.baseline).toBe(false);
  });

  it("keeps request errors independent", async () => {
    const postBaseline = vi.fn().mockRejectedValue(new ApiError(PROBLEM));
    const postOptimize = vi.fn().mockResolvedValue(minOptimize());
    const postResilience = vi.fn().mockRejectedValue(new ApiError(PROBLEM));
    store = createWizardStore(
      stubClient({ postBaseline, postOptimize, postResilience }),
    );
    store.getState().setFacility(VALID_FACILITY);
    await store.getState().runBaseline();
    await store.getState().runOptimize();
    await store.getState().runResilience();
    const s = store.getState();
    expect(s.errors.baseline).toEqual(PROBLEM);
    expect(s.errors.resilience).toEqual(PROBLEM);
    expect(s.errors.optimize).toBeNull();
    expect(s.optimize).toEqual(minOptimize());
  });

  it("setScenario merges partial updates and invalidates optimize/resilience", async () => {
    const postBaseline = vi.fn().mockResolvedValue(minBaseline());
    const postOptimize = vi.fn().mockResolvedValue(minOptimize());
    const postResilience = vi.fn().mockResolvedValue(minResilience());
    store = createWizardStore(
      stubClient({ postBaseline, postOptimize, postResilience }),
    );
    store.getState().setFacility(VALID_FACILITY);
    await store.getState().runBaseline();
    await store.getState().runOptimize();
    await store.getState().runResilience();
    expect(store.getState().optimize).not.toBeNull();

    store.getState().setScenario({ assets: { bess: false } });
    const s = store.getState();
    expect(s.scenario.assets).toEqual({
      pv: true,
      bess: false,
      heat_pump: true,
    });
    expect(s.scenario.objective).toBe("max_npv");
    expect(s.baseline).not.toBeNull();
    expect(s.optimize).toBeNull();
    expect(s.resilience).toBeNull();
  });

  it("facility changes invalidate baseline, optimize, and resilience", async () => {
    const postBaseline = vi.fn().mockResolvedValue(minBaseline());
    store = createWizardStore(stubClient({ postBaseline }));
    store.getState().setFacility(VALID_FACILITY);
    await store.getState().runBaseline();
    store.getState().setFacility({ ...VALID_FACILITY, floor_area_sqft: 60000 });
    const s = store.getState();
    expect(s.baseline).toBeNull();
    expect(s.optimize).toBeNull();
    expect(s.resilience).toBeNull();
  });

  it("ignores a late response from an outdated request", async () => {
    let resolveOptimize!: (o: OptimizeResponse) => void;
    const postOptimize = vi.fn().mockReturnValue(
      new Promise<OptimizeResponse>((r) => {
        resolveOptimize = r;
      }),
    );
    store = createWizardStore(stubClient({ postOptimize }));
    store.getState().setFacility(VALID_FACILITY);
    const pending = store.getState().runOptimize();
    store.getState().setScenario({ assets: { pv: false } });
    resolveOptimize(minOptimize());
    await pending;
    expect(store.getState().optimize).toBeNull();
    expect(store.getState().pending.optimize).toBe(false);
  });

  it("passes the scenario asset portfolio to resilience", async () => {
    const postResilience = vi.fn().mockResolvedValue(minResilience());
    store = createWizardStore(stubClient({ postResilience }));
    store.getState().setFacility(VALID_FACILITY);
    store.getState().setScenario({ assets: { bess: false } });
    await store.getState().runResilience();
    expect(postResilience).toHaveBeenCalledWith({
      zip_code: "94105",
      building_type: "office",
      portfolio: { pv: true, bess: false, heat_pump: true },
    });
  });

  it("reset clears all results and returns to the facility step", async () => {
    const postBaseline = vi.fn().mockResolvedValue(minBaseline());
    const postOptimize = vi.fn().mockResolvedValue(minOptimize());
    const postResilience = vi.fn().mockResolvedValue(minResilience());
    store = createWizardStore(
      stubClient({ postBaseline, postOptimize, postResilience }),
    );
    store.getState().setFacility(VALID_FACILITY);
    await store.getState().runBaseline();
    await store.getState().runOptimize();
    await store.getState().runResilience();
    store.getState().setActiveStep("action");
    store.getState().reset();
    const s = store.getState();
    expect(s.facility).toBeNull();
    expect(s.baseline).toBeNull();
    expect(s.optimize).toBeNull();
    expect(s.resilience).toBeNull();
    expect(s.activeStep).toBe("facility");
    expect(s.pending).toEqual({
      baseline: false,
      optimize: false,
      resilience: false,
    });
    expect(s.scenario).toEqual({
      objective: "max_npv",
      co2_reduction_target_pct: null,
      assets: { pv: true, bess: true, heat_pump: true },
    });
  });

  it("canNavigateTo gates forward navigation on prerequisites", () => {
    expect(store.getState().canNavigateTo("baseline")).toBe(false);
    store.getState().setFacility(VALID_FACILITY);
    expect(store.getState().canNavigateTo("baseline")).toBe(true);
    expect(store.getState().canNavigateTo("scenario")).toBe(false);
  });
});
