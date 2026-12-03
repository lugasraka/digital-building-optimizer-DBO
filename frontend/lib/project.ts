import type {
  BaselineResponse,
  FacilityInput,
  OptimizeResponse,
  ResilienceResponse,
  ScenarioConfig,
} from "./types";

export const PROJECT_SCHEMA_VERSION = 1;
export const PROJECTS_KEY = "dbo.projects.v1";

export type DecisionChoice = "undecided" | "proceed" | "investigate" | "hold";
export type ChecklistStatus = "todo" | "in_progress" | "done";

export interface ChecklistEntry {
  status: ChecklistStatus;
  owner: string;
  dueDate: string;
  note: string;
}

export interface ProjectActionState {
  decision: DecisionChoice;
  notes: string;
  checklist: Record<string, ChecklistEntry>;
}

export interface SavedProject {
  version: number;
  id: string;
  name: string;
  createdAt: string;
  updatedAt: string;
  engineVersion: string;
  facility: FacilityInput;
  scenario: ScenarioConfig;
  baseline: BaselineResponse;
  optimize: OptimizeResponse;
  resilience: ResilienceResponse;
  action: ProjectActionState;
}

export interface SharePayload {
  v: number;
  f: FacilityInput;
  s: ScenarioConfig;
  e: string;
}

export function emptyActionState(): ProjectActionState {
  return { decision: "undecided", notes: "", checklist: {} };
}

function newId(): string {
  if (typeof crypto !== "undefined" && "randomUUID" in crypto) {
    return crypto.randomUUID();
  }
  return `project-${Date.now()}-${Math.random().toString(16).slice(2)}`;
}

export function createProject(
  data: Omit<SavedProject, "version" | "id" | "createdAt" | "updatedAt" | "name"> & {
    name?: string;
  },
): SavedProject {
  const now = new Date().toISOString();
  return {
    ...data,
    version: PROJECT_SCHEMA_VERSION,
    id: newId(),
    name:
      data.name?.trim() ||
      `${data.facility.building_type.replace(/_/g, " ")} — ${
        data.facility.zip_code
      } — ${now.slice(0, 10)}`,
    createdAt: now,
    updatedAt: now,
  };
}

export function loadProjects(): SavedProject[] {
  if (typeof window === "undefined") return [];
  try {
    const raw = window.localStorage.getItem(PROJECTS_KEY);
    if (!raw) return [];
    const parsed: unknown = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    return parsed.filter(isSavedProject).sort((a, b) =>
      b.updatedAt.localeCompare(a.updatedAt),
    );
  } catch {
    return [];
  }
}

export function saveProject(project: SavedProject): SavedProject[] {
  if (typeof window === "undefined") return [];
  const next = { ...project, updatedAt: new Date().toISOString() };
  const existing = loadProjects();
  const index = existing.findIndex((p) => p.id === project.id);
  const projects = [...existing];
  if (index >= 0) projects[index] = next;
  else projects.unshift(next);
  window.localStorage.setItem(PROJECTS_KEY, JSON.stringify(projects));
  return projects.sort((a, b) => b.updatedAt.localeCompare(a.updatedAt));
}

export function deleteProject(id: string): SavedProject[] {
  if (typeof window === "undefined") return [];
  const projects = loadProjects().filter((p) => p.id !== id);
  window.localStorage.setItem(PROJECTS_KEY, JSON.stringify(projects));
  return projects;
}

export function getProject(id: string): SavedProject | null {
  return loadProjects().find((p) => p.id === id) ?? null;
}

export function isSavedProject(value: unknown): value is SavedProject {
  if (!value || typeof value !== "object") return false;
  const p = value as Partial<SavedProject>;
  return (
    p.version === PROJECT_SCHEMA_VERSION &&
    typeof p.id === "string" &&
    typeof p.name === "string" &&
    typeof p.facility === "object" &&
    p.facility !== null &&
    typeof p.scenario === "object" &&
    p.scenario !== null &&
    typeof p.baseline === "object" &&
    p.baseline !== null &&
    typeof p.optimize === "object" &&
    p.optimize !== null &&
    typeof p.resilience === "object" &&
    p.resilience !== null &&
    typeof p.action === "object" &&
    p.action !== null
  );
}

export function parseProjectJson(text: string): SavedProject {
  const parsed: unknown = JSON.parse(text);
  if (!isSavedProject(parsed)) {
    throw new Error("This file is not a supported DBO project export.");
  }
  return parsed;
}

export function downloadProject(project: SavedProject): void {
  const blob = new Blob([JSON.stringify(project, null, 2)], {
    type: "application/json",
  });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = `dbo-project-${project.facility.zip_code}.json`;
  document.body.appendChild(a);
  a.click();
  a.remove();
  URL.revokeObjectURL(url);
}

function toBase64Url(text: string): string {
  const bytes = new TextEncoder().encode(text);
  let binary = "";
  bytes.forEach((b) => {
    binary += String.fromCharCode(b);
  });
  return btoa(binary)
    .replace(/\+/g, "-")
    .replace(/\//g, "_")
    .replace(/=+$/, "");
}

function fromBase64Url(value: string): string {
  const padded = value.replace(/-/g, "+").replace(/_/g, "/");
  const binary = atob(padded + "=".repeat((4 - (padded.length % 4)) % 4));
  const bytes = Uint8Array.from(binary, (c) => c.charCodeAt(0));
  return new TextDecoder().decode(bytes);
}

export function encodeSharePayload(
  facility: FacilityInput,
  scenario: ScenarioConfig,
  engineVersion: string,
): string {
  const payload: SharePayload = {
    v: PROJECT_SCHEMA_VERSION,
    f: facility,
    s: scenario,
    e: engineVersion,
  };
  return toBase64Url(JSON.stringify(payload));
}

export function decodeSharePayload(value: string): SharePayload {
  const parsed: unknown = JSON.parse(fromBase64Url(value));
  if (!parsed || typeof parsed !== "object") {
    throw new Error("Invalid share link.");
  }
  const p = parsed as Partial<SharePayload>;
  if (
    p.v !== PROJECT_SCHEMA_VERSION ||
    !p.f ||
    !p.s ||
    typeof p.e !== "string"
  ) {
    throw new Error("This share link uses an unsupported project version.");
  }
  return p as SharePayload;
}

export function buildShareUrl(
  facility: FacilityInput,
  scenario: ScenarioConfig,
  engineVersion: string,
): string {
  const encoded = encodeSharePayload(facility, scenario, engineVersion);
  const origin = typeof window === "undefined" ? "" : window.location.origin;
  return `${origin}/wizard/results?d=${encoded}`;
}
