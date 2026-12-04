import Link from "next/link";

import { AUTHOR, REPO_URL, SiteFooter } from "@/components/SiteFooter";
import { Card, SectionHeading } from "@/components/ui";
import { HONESTY_NOTE } from "@/lib/methodology";

export const metadata = {
  title: "About — Digital Building Optimizer",
};

const STACK: Array<{ label: string; value: string }> = [
  { label: "Frontend", value: "Next.js App Router, React, Tailwind, ECharts" },
  { label: "Backend", value: "FastAPI, Pydantic, scipy linear programming" },
  {
    label: "Reference data",
    value: "Census ZIP crosswalk, CBECS medians, EIA & eGRID tariffs, FEMA NRI",
  },
  {
    label: "Deliverables",
    value: "Client-side PDF report, CSV, and a saved-project JSON export",
  },
];

export default function AboutPage() {
  return (
    <div className="flex min-h-screen flex-col bg-slate-50">
      <header className="border-b border-slate-200 bg-white">
        <div className="mx-auto flex w-full max-w-5xl items-center justify-between px-4 py-4">
          <h1 className="text-base font-semibold tracking-tight text-slate-900">
            About
          </h1>
          <Link
            href="/wizard/facility"
            className="text-sm font-medium text-brand-700 hover:text-brand-800 hover:underline underline-offset-4"
          >
            ← Back to optimizer
          </Link>
        </div>
      </header>

      <main className="mx-auto w-full max-w-5xl flex-1 px-4 py-8">
        <div className="space-y-6">
          <Card>
            <SectionHeading title="Author" />
            <p className="text-lg font-semibold text-slate-900">
              {AUTHOR.name}
            </p>
            <p className="mt-0.5 text-sm text-slate-600">{AUTHOR.role}</p>
            <p className="mt-3 max-w-2xl text-sm leading-relaxed text-slate-700">
              I built this after watching small and mid-sized organizations put
              decarbonization on the &ldquo;someday&rdquo; list. A full energy
              audit means specialist consultants, weeks of metering, and a
              five-figure fee. This prototype gives you a credible first answer
              in one sitting so the conversation can start today.
            </p>
            <div className="mt-4 flex flex-wrap gap-3">
              <a
                href={AUTHOR.githubUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-sm font-medium text-slate-700 hover:bg-slate-50"
              >
                GitHub ↗
              </a>
              <a
                href={AUTHOR.linkedinUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-sm font-medium text-slate-700 hover:bg-slate-50"
              >
                LinkedIn ↗
              </a>
            </div>
          </Card>

          <Card>
            <SectionHeading title="What this is" />
            <p className="text-sm leading-relaxed text-slate-700">
              The Digital Building Optimizer turns three inputs — ZIP code,
              building type, and floor area — into a first-pass decarbonization
              plan: an energy and emissions baseline, a recommended package of
              solar, battery storage, and heat pumps, a CapEx versus
              Energy-as-a-Service comparison, a climate hazard screening, and a
              90-day action plan you can take to an installer or lender.
            </p>
            <p className="mt-3 text-sm leading-relaxed text-slate-700">
              It is aimed at small and mid-sized organizations first. Energy
              consultants and sustainability teams can also use it as a fast
              screening step that narrows the scope of a detailed audit.
            </p>
          </Card>

          <Card>
            <SectionHeading
              title="Repository"
              hint="Open source, runs locally, no account required."
            />
            <p className="text-sm leading-relaxed text-slate-700">
              The full source — backend engine, reference data, pipeline
              scripts, and frontend — lives in one repository. Clone it, install
              the backend and frontend dependencies, and run both locally to
              reproduce every number in the app.
            </p>
            <div className="mt-4 flex flex-wrap gap-3">
              <a
                href={REPO_URL}
                target="_blank"
                rel="noopener noreferrer"
                className="rounded-lg bg-brand-700 px-3 py-1.5 text-sm font-semibold text-white hover:bg-brand-800"
              >
                View on GitHub ↗
              </a>
              <a
                href={`${REPO_URL}#running-it`}
                target="_blank"
                rel="noopener noreferrer"
                className="rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-sm font-medium text-slate-700 hover:bg-slate-50"
              >
                Run it locally ↗
              </a>
            </div>
          </Card>

          <Card>
            <SectionHeading
              title="How it's built"
              hint="A transparent model, not a black box."
            />
            <dl className="divide-y divide-slate-100 text-sm">
              {STACK.map((row) => (
                <div
                  key={row.label}
                  className="flex flex-wrap gap-x-4 gap-y-1 py-2"
                >
                  <dt className="w-40 font-medium text-slate-900">
                    {row.label}
                  </dt>
                  <dd className="min-w-0 flex-1 text-slate-700">{row.value}</dd>
                </div>
              ))}
            </dl>
            <Link
              href="/methods"
              className="mt-4 inline-block text-sm font-medium text-brand-700 hover:text-brand-800 hover:underline underline-offset-4"
            >
              See the full data provenance and methods →
            </Link>
          </Card>

          <aside className="rounded-xl border border-amber-200 bg-amber-50 p-5">
            <h2 className="text-sm font-semibold text-amber-800">
              Honesty note
            </h2>
            <p className="mt-1 text-sm leading-relaxed text-amber-800">
              {HONESTY_NOTE}
            </p>
          </aside>
        </div>
      </main>

      <SiteFooter />
    </div>
  );
}
