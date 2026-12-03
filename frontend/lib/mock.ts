import type { ApiClient } from "./api";
import type {
  BaselineRequest,
  BaselineResponse,
  OptimizeRequest,
  OptimizeResponse,
  ReferenceAssumptions,
  ReferenceBuildingType,
  ReferenceDemoZip,
  ResilienceRequest,
  ResilienceResponse,
} from "./types";

const LATENCY_MS = 200;

type FixtureWithMeta<T> = T & { meta?: { source: string } };

async function fixture<T>(path: string): Promise<T> {
  await new Promise((resolve) => setTimeout(resolve, LATENCY_MS));
  const resp = await fetch(path);
  if (!resp.ok) {
    throw new Error(`mock fixture missing: ${path} (HTTP ${resp.status})`);
  }
  const data = (await resp.json()) as FixtureWithMeta<T>;
  // Strip the provenance header captured into fixtures before handing to callers.
  const { meta: _meta, ...rest } = data;
  return rest as T;
}

const MOCK_ZIPS = new Set(["94105", "10001"]);

const BASELINE_FIXTURES: Record<string, string> = {
  "office:94105": "/fixtures/baseline-office-94105.json",
  "office:10001": "/fixtures/baseline-office-10001.json",
};

const OPTIMIZE_FIXTURES: Record<string, string> = {
  "office:94105:max_npv:on": "/fixtures/optimize-office-94105-maxnpv.json",
  "office:94105:max_npv:off":
    "/fixtures/optimize-office-94105-maxnpv-nosizing.json",
  "office:94105:target_co2:on": "/fixtures/optimize-office-94105-targetco2.json",
  "office:10001:max_npv:on": "/fixtures/optimize-office-10001-maxnpv.json",
  "office:10001:max_npv:off":
    "/fixtures/optimize-office-10001-maxnpv-nosizing.json",
  "office:10001:target_co2:on": "/fixtures/optimize-office-10001-targetco2.json",
};

const RESILIENCE_FIXTURES: Record<string, string> = {
  "office:94105": "/fixtures/resilience-office-94105.json",
  "office:10001": "/fixtures/resilience-office-10001.json",
  "hospital:94105": "/fixtures/resilience-hospital-94105.json",
};

function assetsOff(assets: { pv: boolean; bess: boolean; heat_pump: boolean }): boolean {
  return !assets.pv && !assets.bess && !assets.heat_pump;
}

function mockError(kind: string, key: string): Error {
  return new Error(
    `mock mode has no ${kind} fixture for ${key}. Offline demo supports Office in ZIPs 94105 (San Francisco) and 10001 (New York); set NEXT_PUBLIC_USE_MOCKS=0 for the full live API.`,
  );
}

export function createMockClient(): ApiClient {
  return {
    getBuildingTypes: () =>
      fixture<ReferenceBuildingType[]>("/fixtures/reference.json").then(
        (r) => (r as unknown as { building_types: ReferenceBuildingType[] }).building_types,
      ),
    getDemoZips: () =>
      fixture<ReferenceDemoZip[]>("/fixtures/reference.json").then((r) =>
        (r as unknown as { demo_zips: ReferenceDemoZip[] }).demo_zips.filter(
          (z) => MOCK_ZIPS.has(z.zip),
        ),
      ),
    getAssumptions: () =>
      fixture<ReferenceAssumptions>("/fixtures/reference.json").then(
        (r) => (r as unknown as { assumptions: ReferenceAssumptions }).assumptions,
      ),

    postBaseline: (req: BaselineRequest) => {
      const key = `${req.building_type}:${req.zip_code}`;
      const path = BASELINE_FIXTURES[key];
      if (!path) throw mockError("baseline", key);
      return fixture<BaselineResponse>(path);
    },

    postOptimize: (req: OptimizeRequest) => {
      const { building_type, zip_code } = req.facility;
      const { objective } = req.scenario;
      // Mirror the backend default: ScenarioConfig.assets defaults to all-on.
      const assets = req.scenario.assets ?? { pv: true, bess: true, heat_pump: true };
      const key = `${building_type}:${zip_code}:${objective}:${
        assetsOff(assets) ? "off" : "on"
      }`;
      const path = OPTIMIZE_FIXTURES[key];
      if (!path) throw mockError("optimize", key);
      return fixture<OptimizeResponse>(path);
    },

    postResilience: (req: ResilienceRequest) => {
      const key = `${req.building_type}:${req.zip_code}`;
      const path = RESILIENCE_FIXTURES[key];
      if (!path) throw mockError("resilience", key);
      return fixture<ResilienceResponse>(path);
    },
  };
}
