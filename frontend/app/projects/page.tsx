"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useRef, useState } from "react";

import {
  Button,
  Card,
  EmptyState,
  ErrorPanel,
  SectionHeading,
} from "@/components/ui";
import { SiteFooter } from "@/components/SiteFooter";
import { formatUsd } from "@/lib/format";
import {
  parseProjectJson,
  type SavedProject,
} from "@/lib/project";
import { useProjects } from "@/store/projects";
import { useWizard } from "@/store/wizard";

const DECISION_LABELS = {
  undecided: "Undecided",
  proceed: "Proceed to quote",
  investigate: "Investigate further",
  hold: "Hold",
} as const;

export default function ProjectsPage() {
  const router = useRouter();
  const projects = useProjects((s) => s.projects);
  const refresh = useProjects((s) => s.refresh);
  const save = useProjects((s) => s.save);
  const remove = useProjects((s) => s.remove);
  const restoreProject = useWizard((s) => s.restoreProject);
  const setProjectMeta = useWizard((s) => s.setProjectMeta);
  const fileRef = useRef<HTMLInputElement>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    refresh();
  }, [refresh]);

  const openProject = (project: SavedProject) => {
    restoreProject(
      project.facility,
      project.scenario,
      project.baseline,
      project.optimize,
      project.resilience,
    );
    setProjectMeta(project.id, project.name);
    router.push("/wizard/action");
  };

  const handleImport = async (file: File) => {
    try {
      const text = await file.text();
      const project = parseProjectJson(text);
      save(project);
      setError(null);
    } catch (e) {
      setError(e instanceof Error ? e.message : "Could not import this project.");
    }
  };

  return (
    <div className="min-h-screen bg-slate-50">
      <header className="border-b border-slate-200 bg-white">
        <div className="mx-auto flex w-full max-w-5xl items-center justify-between px-4 py-5">
          <div>
            <p className="text-sm font-semibold text-slate-900">
              Digital Building Optimizer
            </p>
            <p className="text-xs text-slate-600">Saved projects</p>
          </div>
          <div className="flex items-center gap-3">
            <Link
              href="/about"
              className="text-sm font-medium text-slate-600 hover:text-brand-700 hover:underline underline-offset-4"
            >
              About
            </Link>
            <Link
              href="/wizard/facility"
              className="text-sm font-medium text-brand-700 hover:underline underline-offset-4"
            >
              New analysis
            </Link>
          </div>
        </div>
      </header>

      <main className="mx-auto w-full max-w-5xl px-4 py-8">
        <div className="flex flex-wrap items-end justify-between gap-3">
          <div>
            <h1 className="text-xl font-semibold tracking-tight text-slate-900">
              Projects
            </h1>
            <p className="mt-1 text-sm text-slate-600">
              Saved in this browser. Export a JSON file to move a project to
              another machine.
            </p>
          </div>
          <div className="flex gap-2">
            <Button variant="secondary" onClick={() => fileRef.current?.click()}>
              Import project
            </Button>
            <input
              ref={fileRef}
              type="file"
              accept="application/json,.json"
              className="sr-only"
              onChange={(e) => {
                const file = e.target.files?.[0];
                if (file) void handleImport(file);
                e.target.value = "";
              }}
            />
          </div>
        </div>

        {error && (
          <div className="mt-4">
            <ErrorPanel title="Import failed" detail={error} />
          </div>
        )}

        {projects.length === 0 ? (
          <div className="mt-6">
            <EmptyState
              title="No saved projects yet"
              description="Complete an analysis, open the action plan, and choose Save project. You can also import a JSON export from a colleague."
              action={
                <Button onClick={() => router.push("/wizard/facility")}>
                  Start an analysis
                </Button>
              }
            />
          </div>
        ) : (
          <div className="mt-6 space-y-4">
            {projects.map((project) => {
              const savings = project.optimize.financials?.annual_savings_yr1_usd;
              return (
                <Card key={project.id}>
                  <div className="flex flex-wrap items-start justify-between gap-4">
                    <div className="min-w-0">
                      <h2 className="text-base font-semibold text-slate-900">
                        {project.name}
                      </h2>
                      <p className="mt-1 text-sm text-slate-600">
                        {project.facility.zip_code} ·{" "}
                        {project.facility.building_type.replace(/_/g, " ")} ·{" "}
                        {Math.round(
                          project.facility.floor_area_sqft,
                        ).toLocaleString()}{" "}
                        sqft · updated {new Date(project.updatedAt).toLocaleDateString()}
                      </p>
                      <p className="mt-2 text-xs text-slate-500">
                        {DECISION_LABELS[project.action.decision]} ·{" "}
                        {project.optimize.co2_reduction_pct.toFixed(1)}% CO₂
                        reduction
                        {savings != null
                          ? ` · ${formatUsd(savings)}/yr modeled savings`
                          : ""}
                      </p>
                    </div>
                    <div className="flex flex-wrap gap-2">
                      <Button onClick={() => openProject(project)}>
                        Open action plan
                      </Button>
                      <Button
                        variant="ghost"
                        onClick={() => {
                          if (window.confirm(`Delete "${project.name}"?`)) {
                            remove(project.id);
                          }
                        }}
                      >
                        Delete
                      </Button>
                    </div>
                  </div>
                </Card>
              );
            })}
          </div>
        )}

        <div className="mt-8">
          <Card>
            <SectionHeading
              title="How project storage works"
              hint="No account, no server database."
            />
            <p className="text-sm leading-relaxed text-slate-700">
              Projects are stored in this browser&apos;s local storage. Clearing
              site data or switching browsers removes them. Download the project
              JSON or use a share link when you need to hand the analysis to
              someone else.
            </p>
          </Card>
        </div>
      </main>
      <SiteFooter />
    </div>
  );
}
