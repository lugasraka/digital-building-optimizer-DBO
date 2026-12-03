import { beforeEach, describe, expect, it } from "vitest";

import {
  PROJECTS_KEY,
  createProject,
  decodeSharePayload,
  deleteProject,
  emptyActionState,
  encodeSharePayload,
  isSavedProject,
  loadProjects,
  parseProjectJson,
  saveProject,
} from "@/lib/project";
import { minBaseline, minOptimize, minResilience } from "./helpers";

const FACILITY = {
  zip_code: "94105",
  building_type: "office" as const,
  floor_area_sqft: 50_000,
};
const SCENARIO = {
  objective: "max_npv" as const,
  co2_reduction_target_pct: null,
  assets: { pv: true, bess: true, heat_pump: true },
};

function project(name = "Test project") {
  return createProject({
    name,
    engineVersion: "dbo-1.1",
    facility: FACILITY,
    scenario: SCENARIO,
    baseline: minBaseline(),
    optimize: minOptimize(),
    resilience: minResilience(),
    action: emptyActionState(),
  });
}

describe("project storage", () => {
  beforeEach(() => window.localStorage.clear());

  it("round-trips a saved project through localStorage", () => {
    const saved = project();
    saveProject(saved);
    const loaded = loadProjects();
    expect(loaded).toHaveLength(1);
    expect(loaded[0].name).toBe("Test project");
    expect(loaded[0].optimize).toEqual(minOptimize());
    expect(window.localStorage.getItem(PROJECTS_KEY)).toContain("Test project");
  });

  it("updates an existing project instead of duplicating it", () => {
    const saved = project();
    saveProject(saved);
    saveProject({ ...saved, name: "Renamed" });
    const loaded = loadProjects();
    expect(loaded).toHaveLength(1);
    expect(loaded[0].name).toBe("Renamed");
  });

  it("deletes a project", () => {
    const saved = project();
    saveProject(saved);
    deleteProject(saved.id);
    expect(loadProjects()).toHaveLength(0);
  });

  it("rejects unsupported imports", () => {
    expect(() => parseProjectJson('{"version": 99}')).toThrow();
    expect(isSavedProject({ version: 1 })).toBe(false);
  });
});

describe("share links", () => {
  it("encodes and decodes the input payload", () => {
    const encoded = encodeSharePayload(FACILITY, SCENARIO, "dbo-1.1");
    const decoded = decodeSharePayload(encoded);
    expect(decoded.f).toEqual(FACILITY);
    expect(decoded.s).toEqual(SCENARIO);
    expect(decoded.e).toBe("dbo-1.1");
  });

  it("rejects malformed payloads", () => {
    expect(() => decodeSharePayload("not-a-payload")).toThrow();
  });
});
