"use client";

import { useRouter } from "next/navigation";
import { useEffect, useMemo, useState } from "react";

import {
  Button,
  Card,
  ErrorPanel,
  SectionHeading,
} from "@/components/ui";
import { buildActionPlan } from "@/lib/actionPlan";
import { getApiClient } from "@/lib/api";
import { downloadCsv, summaryCsv } from "@/lib/csv";
import { formatPercent, formatUsd, formatYears } from "@/lib/format";
import { downloadPdfReport } from "@/lib/pdf/download";
import {
  buildShareUrl,
  createProject,
  downloadProject,
  emptyActionState,
  getProject,
  saveProject,
  type ChecklistEntry,
  type DecisionChoice,
  type ProjectActionState,
} from "@/lib/project";
import { useWizard } from "@/store/wizard";

const DECISIONS: Array<{ value: DecisionChoice; label: string; blurb: string }> = [
  {
    value: "proceed",
    label: "Proceed to quote",
    blurb: "Use this package as the basis for installer and finance conversations.",
  },
  {
    value: "investigate",
    label: "Investigate further",
    blurb: "Validate bills, site conditions, or incentive eligibility before committing.",
  },
  {
    value: "hold",
    label: "Hold",
    blurb: "Do not procure yet; record the reason and review later.",
  },
];

const STATUSES: Array<ChecklistEntry["status"]> = ["todo", "in_progress", "done"];
const STATUS_LABELS: Record<ChecklistEntry["status"], string> = {
  todo: "To do",
  in_progress: "In progress",
  done: "Done",
};

export default function ActionPlanPage() {
  const router = useRouter();
  const facility = useWizard((s) => s.facility);
  const scenario = useWizard((s) => s.scenario);
  const baseline = useWizard((s) => s.baseline);
  const optimize = useWizard((s) => s.optimize);
  const resilience = useWizard((s) => s.resilience);
  const projectId = useWizard((s) => s.projectId);
  const projectName = useWizard((s) => s.projectName);
  const setProjectMeta = useWizard((s) => s.setProjectMeta);

  const [action, setAction] = useState<ProjectActionState>(emptyActionState);
  const [name, setName] = useState(projectName ?? "");
  const [engineVersion, setEngineVersion] = useState("unknown");
  const [buildingTypeLabel, setBuildingTypeLabel] = useState("");
  const [savedAt, setSavedAt] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [status, setStatus] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    const client = getApiClient();
    client
      .getAssumptions()
      .then((a) => setEngineVersion(a.engine_version))
      .catch(() => {});
    client
      .getBuildingTypes()
      .then((types) => {
        const match = types.find((t) => t.value === facility?.building_type);
        setBuildingTypeLabel(match?.label ?? facility?.building_type ?? "");
      })
      .catch(() => {});
  }, [facility?.building_type]);

  useEffect(() => {
    if (projectId) {
      const saved = getProject(projectId);
      if (saved) {
        setAction(saved.action);
        setName(saved.name);
        setSavedAt(saved.updatedAt);
      }
    }
  }, [projectId]);

  useEffect(() => {
    if (projectName) setName(projectName);
  }, [projectName]);

  const plan = useMemo(
    () =>
      facility && baseline && optimize && resilience
        ? buildActionPlan({ facility, scenario, optimize, resilience })
        : null,
    [facility, baseline, optimize, resilience, scenario],
  );

  if (!facility || !baseline || !optimize || !resilience || !plan) {
    return (
      <Card>
        <SectionHeading
          title="Finish the analysis first"
          hint="The action plan is generated from your baseline, optimization, and resilience results."
        />
        <Button onClick={() => router.push("/wizard/results")}>
          Go to results
        </Button>
      </Card>
    );
  }

  const resolvedName =
    name.trim() ||
    `${facility.building_type.replace(/_/g, " ")} — ${facility.zip_code}`;

  const updateChecklist = (
    id: string,
    patch: Partial<ChecklistEntry>,
  ) => {
    setAction((current) => {
      const previous = current.checklist[id];
      const entry: ChecklistEntry = {
        status: previous?.status ?? "todo",
        owner: previous?.owner ?? "",
        dueDate: previous?.dueDate ?? "",
        note: previous?.note ?? "",
        ...patch,
      };
      return {
        ...current,
        checklist: { ...current.checklist, [id]: entry },
      };
    });
  };

  const buildProject = () => {
    const existing = projectId ? getProject(projectId) : null;
    if (existing) {
      return {
        ...existing,
        name: resolvedName,
        engineVersion,
        action,
        updatedAt: new Date().toISOString(),
      };
    }
    return createProject({
      name: resolvedName,
      engineVersion,
      facility,
      scenario,
      baseline,
      optimize,
      resilience,
      action,
    });
  };

  const handleSave = () => {
    const project = buildProject();
    saveProject(project);
    setProjectMeta(project.id, project.name);
    setSavedAt(project.updatedAt);
    setStatus("Project saved in this browser.");
    setError(null);
  };

  const handleCopyLink = async () => {
    const url = buildShareUrl(facility, scenario, engineVersion);
    try {
      await navigator.clipboard.writeText(url);
      setStatus("Share link copied. It re-runs the analysis from the inputs.");
      setError(null);
    } catch {
      setStatus(url);
    }
  };

  const handlePdf = async () => {
    setBusy(true);
    setError(null);
    try {
      await downloadPdfReport({
        facility,
        baseline,
        optimize,
        resilience,
        buildingTypeLabel: buildingTypeLabel || facility.building_type,
        projectName: resolvedName,
        engineVersion,
        savedAt: savedAt ?? undefined,
        actionPlan: plan,
        actionState: action,
      });
    } catch (e) {
      setError(
        `PDF generation failed${e instanceof Error ? `: ${e.message}` : ""}`,
      );
    } finally {
      setBusy(false);
    }
  };

  const handleCsv = () => {
    downloadCsv(
      `dbo-handoff-${facility.zip_code}.csv`,
      summaryCsv({
        baseline,
        optimize,
        resilience,
        facility,
        scenario,
        projectName: resolvedName,
        engineVersion,
        savedAt: savedAt ?? undefined,
        actionPlan: plan,
        actionState: action,
      }),
    );
  };

  const handleJson = () => {
    downloadProject(buildProject());
  };

  const completed = Object.values(action.checklist).filter(
    (entry) => entry.status === "done",
  ).length;
  const totalItems = plan.phases.reduce((n, phase) => n + phase.items.length, 0);

  return (
    <div className="space-y-8">
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <h1 className="text-xl font-semibold tracking-tight text-slate-900">
            Action plan
          </h1>
          <p className="mt-1 max-w-2xl text-sm text-slate-600">
            A practical path from this screening result to a real project.
            Confirm the inputs, get quotes, finance, install, and measure — with
            explicit gates before you commit.
          </p>
        </div>
        <div className="w-full max-w-xs">
          <label
            htmlFor="project-name"
            className="block text-xs font-medium uppercase tracking-wide text-slate-500"
          >
            Project name
          </label>
          <input
            id="project-name"
            value={name}
            onChange={(e) => setName(e.target.value)}
            placeholder={resolvedName}
            className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm shadow-sm focus:border-brand-500 focus:outline-none focus:ring-1 focus:ring-brand-500"
          />
        </div>
      </div>

      {status && (
        <p role="status" className="text-sm text-emerald-700">
          {status}
        </p>
      )}
      {error && <ErrorPanel title="Export failed" detail={error} />}

      <Card>
        <SectionHeading
          title="Decision"
          hint={`${plan.headline} ${completed} of ${totalItems} checklist items complete.`}
        />
        <div className="grid gap-3 sm:grid-cols-3">
          {DECISIONS.map((decision) => {
            const selected = action.decision === decision.value;
            return (
              <button
                key={decision.value}
                type="button"
                aria-pressed={selected}
                onClick={() =>
                  setAction((current) => ({
                    ...current,
                    decision: decision.value,
                  }))
                }
                className={`rounded-lg border p-4 text-left transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand-700 ${
                  selected
                    ? "border-brand-700 bg-brand-50 ring-1 ring-brand-700"
                    : "border-slate-300 bg-white hover:bg-slate-50"
                }`}
              >
                <span className="block text-sm font-semibold text-slate-900">
                  {decision.label}
                </span>
                <span className="mt-1 block text-xs text-slate-600">
                  {decision.blurb}
                </span>
              </button>
            );
          })}
        </div>
        <label
          htmlFor="decision-notes"
          className="mt-4 block text-sm font-medium text-slate-700"
        >
          Decision notes
        </label>
        <textarea
          id="decision-notes"
          rows={3}
          value={action.notes}
          onChange={(e) =>
            setAction((current) => ({ ...current, notes: e.target.value }))
          }
          placeholder="Record why you chose this path, who needs to approve it, and what would change your mind."
          className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm shadow-sm focus:border-brand-500 focus:outline-none focus:ring-1 focus:ring-brand-500"
        />
      </Card>

      <Card>
        <SectionHeading title="Recommendation snapshot" />
        <dl className="grid grid-cols-2 gap-4 text-sm sm:grid-cols-4">
          <div>
            <dt className="text-xs uppercase tracking-wide text-slate-500">CO₂ reduction</dt>
            <dd className="num mt-1 font-semibold text-slate-900">
              {formatPercent(plan.achievedCo2Pct)}
            </dd>
          </div>
          <div>
            <dt className="text-xs uppercase tracking-wide text-slate-500">Annual savings</dt>
            <dd className="num mt-1 font-semibold text-slate-900">
              {optimize.financials
                ? formatUsd(optimize.financials.annual_savings_yr1_usd)
                : "—"}
            </dd>
          </div>
          <div>
            <dt className="text-xs uppercase tracking-wide text-slate-500">Net CapEx</dt>
            <dd className="num mt-1 font-semibold text-slate-900">
              {optimize.financials
                ? formatUsd(optimize.financials.capex_net_usd)
                : "—"}
            </dd>
          </div>
          <div>
            <dt className="text-xs uppercase tracking-wide text-slate-500">Payback</dt>
            <dd className="num mt-1 font-semibold text-slate-900">
              {optimize.financials?.simple_payback_years != null
                ? formatYears(optimize.financials.simple_payback_years)
                : "—"}
            </dd>
          </div>
        </dl>
      </Card>

      <Card>
        <SectionHeading
          title="Decision gates"
          hint="Resolve these before spending material time or money."
        />
        <ul className="space-y-2 text-sm text-slate-700">
          {plan.decisionGates.map((gate) => (
            <li key={gate} className="flex gap-2">
              <span aria-hidden="true" className="text-amber-600">•</span>
              <span>{gate}</span>
            </li>
          ))}
        </ul>
      </Card>

      <div className="space-y-6">
        {plan.phases.map((phase) => (
          <Card key={phase.id}>
            <SectionHeading
              title={phase.title}
              hint={phase.window}
            />
            <div className="space-y-4">
              {phase.items.map((item) => {
                const entry: ChecklistEntry =
                  action.checklist[item.id] ?? {
                    status: "todo",
                    owner: item.ownerRole,
                    dueDate: "",
                    note: "",
                  };
                return (
                  <div
                    key={item.id}
                    className="rounded-lg border border-slate-200 p-4"
                  >
                    <div className="flex flex-wrap items-start justify-between gap-3">
                      <div className="min-w-0 flex-1">
                        <p className="text-sm font-semibold text-slate-900">
                          {item.title}
                        </p>
                        <p className="mt-1 text-xs leading-relaxed text-slate-600">
                          {item.detail}
                        </p>
                      </div>
                      <div className="flex flex-wrap gap-2">
                        <label className="text-xs text-slate-600">
                          <span className="sr-only">Status for {item.title}</span>
                          <select
                            value={entry.status}
                            onChange={(e) =>
                              updateChecklist(item.id, {
                                status: e.target.value as ChecklistEntry["status"],
                              })
                            }
                            className="rounded-lg border border-slate-300 bg-white px-2 py-1.5 text-xs"
                          >
                            {STATUSES.map((value) => (
                              <option key={value} value={value}>
                                {STATUS_LABELS[value]}
                              </option>
                            ))}
                          </select>
                        </label>
                        <label className="text-xs text-slate-600">
                          <span className="sr-only">Owner for {item.title}</span>
                          <input
                            value={entry.owner}
                            onChange={(e) =>
                              updateChecklist(item.id, { owner: e.target.value })
                            }
                            placeholder="Owner"
                            className="w-28 rounded-lg border border-slate-300 px-2 py-1.5 text-xs"
                          />
                        </label>
                        <label className="text-xs text-slate-600">
                          <span className="sr-only">Due date for {item.title}</span>
                          <input
                            type="date"
                            value={entry.dueDate}
                            onChange={(e) =>
                              updateChecklist(item.id, {
                                dueDate: e.target.value,
                              })
                            }
                            className="rounded-lg border border-slate-300 px-2 py-1.5 text-xs"
                          />
                        </label>
                      </div>
                    </div>
                    <input
                      value={entry.note}
                      onChange={(e) =>
                        updateChecklist(item.id, { note: e.target.value })
                      }
                      placeholder="Add a note, link, or next action…"
                      className="mt-3 w-full rounded-lg border border-slate-200 bg-slate-50 px-3 py-1.5 text-xs"
                    />
                  </div>
                );
              })}
            </div>
          </Card>
        ))}
      </div>

      <Card>
        <SectionHeading
          title="Handoff pack"
          hint="Everything a colleague, installer, or lender needs to review the case."
        />
        <div className="flex flex-wrap gap-3">
          <Button onClick={handleSave}>Save project</Button>
          <Button variant="accent" onClick={handlePdf} disabled={busy}>
            {busy ? "Generating PDF…" : "Download project brief (PDF)"}
          </Button>
          <Button variant="secondary" onClick={handleCsv}>
            Download CSV
          </Button>
          <Button variant="secondary" onClick={handleJson}>
            Download project JSON
          </Button>
          <Button variant="ghost" onClick={handleCopyLink}>
            Copy share link
          </Button>
        </div>
        <p className="mt-3 text-xs text-slate-500">
          Saved projects live in this browser only. Share links contain the
          inputs, not the results; they re-run the analysis with the current
          model.
        </p>
      </Card>

      <Card>
        <SectionHeading title="Questions to ask" />
        <div className="grid gap-6 md:grid-cols-2">
          <div>
            <h3 className="text-sm font-semibold text-slate-900">Contractors</h3>
            <ul className="mt-2 space-y-1.5 text-sm text-slate-700">
              {plan.contractorQuestions.map((question) => (
                <li key={question}>• {question}</li>
              ))}
            </ul>
          </div>
          <div>
            <h3 className="text-sm font-semibold text-slate-900">
              Lenders / EaaS providers
            </h3>
            <ul className="mt-2 space-y-1.5 text-sm text-slate-700">
              {plan.lenderQuestions.map((question) => (
                <li key={question}>• {question}</li>
              ))}
            </ul>
          </div>
        </div>
      </Card>

      <Card>
        <SectionHeading
          title="Limits of this screening"
          hint="Keep these caveats attached to the handoff."
        />
        <ul className="space-y-1.5 text-sm text-slate-700">
          {plan.cautions.map((caution) => (
            <li key={caution}>• {caution}</li>
          ))}
        </ul>
      </Card>
    </div>
  );
}
