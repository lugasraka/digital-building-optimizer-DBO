# DBO Decision Support & UX Improvement Plan

**Date:** 2026-12-03  
**Status:** Implemented (2026-12-03)  
**Scope:** Turn DBO from a five-screen report generator into a decision workspace: trustworthy results, saved/shareable projects, a concrete action plan, and a handoff pack.

## Why this plan starts with model correctness

The current flow ends at Summary with PDF/CSV and “Start over.” There is no next-step surface, no saved state, and editing facility or scenario leaves stale downstream results. More importantly, three engine issues would undermine any “real project” recommendation built on top:

- **Baseline/profile mismatch.** `_degree_term()` returns zeros when a climate has no degree-hours, so that end-use share disappears from the hourly profile. In the committed SF office fixture, annual electricity is 735,000 kWh but monthly values sum to 529,200 kWh — exactly the missing cooling share. The zero-asset dispatch then reports ~$49k savings and ~19% CO₂ reduction with no assets.
- **Heat-pump sign error.** In `dispatch_lp`, `hp_elec` is added to the supply side of the energy balance, so a heat pump reduces grid import instead of adding load. The existing dispatch test codifies this behavior.
- **Resilience weighting error.** `assess()` divides an unweighted hazard sum by the weighted denominator, so building sensitivity does not behave as documented.

These are gating fixes. Do not build the action plan on top of the current numbers.

## Decisions taken

- **Outcome:** action plan + handoff pack as the final user deliverable.
- **Persistence:** local projects in `localStorage` plus JSON import/export and a compact re-run link. No backend database or accounts.
- **Modeling:** fix the engine and regenerate goldens/fixtures before decision features.
- **UX:** trust-and-clarity pass, not a visual redesign. Preserve the existing clean-tech visual language.

## Phase 0 — Model correctness gate

### 0.1 Make baseline profiles conserve annual energy

**Files:** `backend/engine/profiles.py`, `backend/tests/test_profiles.py`, `backend/tests/test_baseline.py`

- Replace the zero-total fallback in `_degree_term()` with a normalized fallback shape. Compute cooling/heating degree weights separately; if the weight total is zero, use the occupancy shape (already normalized to sum to 1).
- Apply the same normalization helper to `synthesize_electric()` and `synthesize_gas()`. The annual total must always be conserved exactly.
- Add tests:
  - SF office electric profile conserves annual kWh (the current failure case).
  - Gas profile conserves annual MMBtu in a mild climate where heating degree-hours are zero.
  - Monthly totals equal the annual value for both carriers.
  - `compute_baseline()` hourly sums reconcile to `annual_electricity_kwh` / `annual_gas_mmbtu`.

### 0.2 Correct the heat-pump energy balance and price gas inside the LP

**Files:** `backend/engine/optimizer.py`, `backend/tests/test_dispatch.py`, `backend/tests/test_search.py`

- Change the energy balance to subtract `hp_elec`: `imp - exp - ch + dis + unmet - hp_elec = load - pv`. A heat pump is an electric load, not a supply.
- Add a `gas_after` variable per hour instead of applying gas cost only after the LP. Extend the variable layout to `8*n + 1`:
  - `0n` import, `1n` export, `2n` charge, `3n` discharge, `4n` unmet, `5n` SOC, `6n` HP electric, `7n` gas after, trailing `P`.
- Add a gas-balance equality per hour: `gas_after + (cop / MMBTUH_TO_KW) * hp_elec = gas_input`, with `gas_after` bounded `[0, gas_input]`. Add gas cost `tariff.gas_usd_therm * 10` to the objective.
- Make `annual_cost_usd` the full cost (electricity + demand + gas + unmet penalty - export credit). Simplify `total_energy_cost()` to return it.
- Update tests:
  - Zero-asset dispatch cost equals baseline total spend (electricity + demand + gas).
  - Zero-asset dispatch CO₂ equals baseline Scope 1 + Scope 2.
  - HP-only dispatch increases grid import and reduces gas; use a synthetic tariff with high gas price so the HP is economically dispatched.
  - All-asset energy balance uses the corrected sign.
  - Existing naive-cost test includes gas cost.

### 0.3 Fix resilience weighting and expose hazard provenance

**Files:** `backend/engine/resilience.py`, `backend/engine/data.py`, `backend/engine/models.py`, `backend/app/api/v1/resilience.py`, `backend/tests/test_resilience.py`

- Compute the overall score as `sum(weight[h] * score[h]) / sum(weight[h])` for both before and after.
- Add `DataRepo.hazard_source()` reading `backend/data/hazard_source.json`.
- Add `hazard_source: str` to `ResilienceResult` and `ResilienceResponse`; pass it through the endpoint.
- Add tests for the weighted average and for the source field.
- Pass the actual scenario portfolio from the frontend (Phase 1), so “after” scores match the recommended package.

### 0.4 Stop making an infeasible CO₂ target a dead end

**Files:** `backend/engine/models.py`, `backend/engine/optimizer.py`, `backend/app/api/v1/optimize.py`, `backend/app/main.py`, `backend/tests/test_search.py`, `backend/tests/test_api_optimize.py`

- Add a `ScenarioConfig` model validator: when `objective == "target_co2"`, require `co2_reduction_target_pct` in `1..100`. This prevents the current `float >= None` 500.
- Add `co2_reduction_pct: float` to `OptimizeResponse` (computed from the selected dispatch vs. baseline).
- In `search_optimal` target mode, if no package meets the target, choose the package with the highest CO₂ reduction and return `target_met=False` instead of raising `InfeasibleTarget`. Keep the exception for a defensive empty-candidate case only.
- Add a `RequestValidationError` handler in `app/main.py` that returns RFC 7807 `application/problem+json` with field-level `errors`.
- Update the frontend `TargetBanner` to show “target not met — achieved X% of Y%” and offer a direct link back to Scenario.

### 0.5 Expose the assumptions that drive decisions

**Files:** `backend/app/api/v1/reference.py`, `backend/engine/__init__.py` (or a small `engine/version.py`), `backend/tests/test_reference.py`, `frontend/lib/types.ts`, `frontend/public/fixtures/reference.json`

- Add an `ENGINE_VERSION` constant (for example `"dbo-1.1"`).
- Extend `/api/v1/reference/assumptions` with the constants currently missing from the UI: engine version, battery efficiency, export-credit fraction, tax rate, MACRS schedule, PV degradation, augmentation year/fraction, PV packing factor, battery power ratio, and unmet-load penalty.
- Surface these in `AssumptionsPanel` and in project metadata. This is what makes a saved project auditable later.

### 0.6 Regenerate snapshots and fixtures

**Files:** `backend/tests/golden/*.json`, `frontend/public/fixtures/*.json`, `scripts/capture_fixtures.py` (new)

- Run `python scripts/make_golden.py`, inspect every numeric diff, and only then commit the new goldens.
- Add a small `scripts/capture_fixtures.py` that POSTs the fixed fixture cases to a running local backend and writes the response plus `meta.source = "captured from backend <git sha>"`. Use it to regenerate all frontend fixtures.
- Add a frontend test that validates fixture conservation: monthly sums equal annual values and the zero-asset optimize fixture has ~zero savings/reduction.

**Phase 0 gate:** backend tests pass; zero-asset dispatch reconciles to baseline cost and emissions; HP adds load; resilience scores are weighted; new target behavior and hazard source are covered; goldens and fixtures are reviewed.

## Phase 1 — Trustworthy state and UX foundations

### 1.1 Request-scoped state, invalidation, and stale-response protection

**Files:** `frontend/store/wizard.ts`, `frontend/tests/store.test.ts`, `frontend/lib/validation.ts`

- Replace the single `loading`/`error` slots with:
  - `pending: { baseline: boolean; optimize: boolean; resilience: boolean }`
  - `errors: { baseline: Problem | null; optimize: Problem | null; resilience: Problem | null }`
- Keep one epoch counter per request kind. `setFacility` clears baseline/optimize/resilience and increments all epochs when the facility actually changes (deep compare to avoid clearing on the initial form sync). `setScenario` clears optimize/resilience and increments their epochs when objective/target/assets actually change.
- `runBaseline`, `runOptimize`, and `runResilience` capture their epoch; on resolution they only write if the epoch still matches. This prevents a late response from overwriting a newer request.
- `runResilience` must send `portfolio: scenario.assets`, not just ZIP and building type.
- Update `stepComplete` to rely on non-null fresh results after invalidation.
- Update tests for invalidation, stale-response discard, independent errors, portfolio passing, and reset.

### 1.2 Results and summary UX

**Files:** `frontend/app/wizard/results/page.tsx`, `frontend/app/wizard/summary/page.tsx`, `frontend/components/results/*`, `frontend/components/ui/index.tsx`

- Add a compact “recommendation at a glance” KPI strip above the detailed sections: annual savings, net CapEx, NPV (CapEx vs EaaS), simple payback, CO₂ reduction, target status.
- Give each result panel its own loading skeleton, error panel, and Retry button. Never show the same shared error in two panels.
- Add an explicit “Re-run analysis” button and show the facility/scenario snapshot used for the current run.
- Replace one-line guard states (“Enter facility details first”) with actionable empty states containing links back to the relevant step.
- In Summary, add a scenario recap (objective, target, asset toggles), a “Continue to action plan” primary CTA, and a “Edit scenario and re-run” link.
- Fix the no-assets branch: it should still show baseline/resilience context and a direct route to adjust the objective/asset mix.

### 1.3 Form, accessibility, and responsive fixes

**Files:** `frontend/app/wizard/facility/page.tsx`, `frontend/app/wizard/scenario/page.tsx`, `frontend/components/inputs/*`, `frontend/components/wizard/*`, `frontend/app/wizard/layout.tsx`

- Track touched/submitted state in the facility form; do not show ZIP/floor-area errors before the user interacts or attempts to continue.
- Add `aria-invalid`, `aria-describedby`, and inline error IDs to ZIP, floor area, and target controls. Use `role="alert"` for submitted errors.
- Fix the floor-area copy: `500 < sqft <= 5_000_000` means “greater than 500,” not “between 500.” Align the target slider to the backend `1..100` range and add `aria-valuetext`.
- Add a skip link, route-change focus to the main heading, and `aria-live` status for async result completion.
- Replace meaningful `text-slate-400` helper/provenance text with `slate-500/600` where it is content, not decoration.
- Make `WizardNav` full-width/split buttons on small screens with safe-area padding. Derive `StepIndicator` completion from `stepComplete(step)`, not from array position, and use a compact “Step X of N” treatment on narrow screens.
- Wrap the financial table in an overflow region or stack it below `sm`; add a mobile summary/table fallback for the 24×12 heatmap.

### 1.4 Consolidate the design system and labels

**Files:** `frontend/components/ui/index.tsx`, `frontend/lib/labels.ts` (new), `frontend/lib/format.ts`, wizard pages

- Add shared `ErrorPanel`, `EmptyState`, `LoadingState`, `KpiStrip`, and `TableWrapper` primitives; replace duplicated card/heading/error markup.
- Add `lib/labels.ts` for objective, climate-zone, hazard, and asset labels so raw enums such as `max_npv` never reach the UI. Keep building-type labels coming from `/reference`.
- Apply `.num` consistently to KPI values and use `formatKw`, `formatYears`, etc. instead of ad-hoc `toLocaleString()`.

## Phase 2 — Action plan and handoff pack

### 2.1 Pure action-plan logic

**Files:** `frontend/lib/actionPlan.ts` (new), `frontend/tests/actionPlan.test.ts`

Build a pure, unit-tested function over `facility`, `baseline`, `optimize`, `resilience`, and the current scenario. It returns:

- **Decision summary:** recommended package, financing preference (CapEx vs EaaS), target status, CO₂ reduction, top hazard.
- **Phases:** Confirm inputs → Design & quote → Finance & incentives → Approve & install → Measure & verify, with a time window and owner role per item.
- **Asset-specific checklist:** PV roof/shading/structural/interconnection; BESS backup loads/islanding/fire code/warranty/augmentation; HP design-day capacity/cold-weather COP/electrical service/controls. Add generic meter/bill validation for every project.
- **Decision gates:** no-assets → do not procure, re-run with target/all assets; target not met → show achieved vs. requested and offer scenario edit; unmet hours > 0 → design flag; hazard fallback → state-level caveat.
- **Contractor questions:** production estimate, equipment warranties, commissioning, monitoring, O&M.
- **Lender/EaaS questions:** term, fee escalator, ownership/transfer, maintenance, end-of-term, tax-credit treatment.
- **Cautions:** synthetic weather/solar, state-average tariffs, ZIP3 geography, simplified DCF, no O&M/insurance/roof/electrical costs, prototype not investment-grade.

Do not invent a MACC or financial advice; every action must trace to an existing output and be labeled as a planning aid.

### 2.2 Add the final Action Plan step

**Files:** `frontend/store/wizard.ts`, `frontend/app/wizard/action/page.tsx` (new), `frontend/components/wizard/StepIndicator.tsx`, `frontend/components/wizard/WizardNav.tsx`, `frontend/app/wizard/summary/page.tsx`

- Add `action` as a sixth step: Facility → Baseline → Scenario → Results → Summary → Action plan.
- The action page renders:
  - A decision card with “Proceed to quote / Investigate further / Hold” selection and notes.
  - A 90-day phase timeline.
  - An editable checklist with status, owner, due date, and note per item, stored in project state.
  - A handoff-pack panel: download project brief PDF, CSV, project JSON, copy share link, save project.
- Summary links forward to Action plan; the final nav no longer ends with a dead “Done” label.
- Keep the action plan disabled until baseline, optimize, and resilience exist.

### 2.3 Local projects and re-run links

**Files:** `frontend/lib/project.ts` (new), `frontend/store/projects.ts` (new), `frontend/app/projects/page.tsx` (new), `frontend/app/wizard/layout.tsx`, `frontend/components/wizard/ShareLinkHandler.tsx` (new)

- Define `SavedProject` schema v1 containing: id, name, createdAt, updatedAt, engineVersion, facility, scenario, baseline, optimize, resilience, action checklist state, and decision notes.
- Store projects under `dbo.projects.v1` in `localStorage`; guard all access with `typeof window`.
- `/projects` lists saved projects with facility, date, package, and decision status; supports open, rename, delete, and JSON import.
- Save project from the Action plan page with a generated default name; allow updates to the same project.
- Share link encodes only the input request and engine version (base64url JSON in `?d=`), not the 8,760-hour results. On load, `ShareLinkHandler` hydrates facility/scenario, navigates to Results, and runs baseline/optimize/resilience. Show a warning if the payload’s engine version differs from the current one.
- Keep results reproducible from inputs; do not claim the link is a frozen snapshot.

### 2.4 Upgrade exports

**Files:** `frontend/lib/csv.ts`, `frontend/lib/pdf/narrative.ts`, `frontend/lib/pdf/download.ts`, `frontend/components/pdf/SummaryReport.tsx`, `frontend/tests/csv.test.ts`, `frontend/tests/narrative.test.ts`

- CSV: add metadata (project name, saved date, engine version, facility, scenario), recommended package, financial summary, resilience hazards, and action-plan checklist/status. Add a reusable CSV escape helper. Preserve the existing monthly/trajectory/cashflow sections.
- PDF: extend the project brief with a second page containing the action plan, phase timeline, checklist, contractor/lender questions, and limitations. Keep the existing summary page.
- JSON: download the full `SavedProject` so a colleague can import it later.
- Include the hazard source and model caveats in both PDF and CSV.

## Phase 3 — Verification, docs, and acceptance

### Commands

```bash
# Backend
cd backend && python -m pytest
cd .. && python scripts/make_golden.py   # review git diff before committing
cd backend && uvicorn app.main:create_app --factory --reload --port 8000

# Frontend
cd frontend && npm test
cd frontend && npm run build
cd frontend && npm run e2e               # needs `npx playwright install chromium`
cd .. && ./scripts/smoke_demo.sh
```

### Manual checks

1. SF office, 50,000 sq ft: monthly electricity/gas sums equal annual values; zero-asset optimize reports ~0 savings, ~0% reduction, ~$0 NPV.
2. Chicago warehouse with all assets vs. HP-only: HP increases grid import and reduces gas; no phantom HP savings.
3. Target mode at 99%: returns 200 with `target_met=false` and a visible achieved percentage; no 500 or dead-end error.
4. Edit facility and scenario after results: downstream results clear, step rail updates, and a late response cannot overwrite new results.
5. Save a project, reload the browser, reopen it from `/projects`, export JSON, re-import it, and verify facility/scenario/results/checklist survive.
6. Copy a share link in a clean browser profile: inputs hydrate, analysis re-runs, engine-version mismatch warning appears when applicable.
7. Download PDF/CSV/JSON: metadata, action checklist, resilience, hazard source, and caveats are present.
8. Mobile viewport 390×844: no horizontal overflow; nav buttons are usable; financial table and heatmap have readable alternatives.

### Acceptance criteria

- No stale result can be displayed after an input change.
- Every async panel has independent loading, error, and retry behavior.
- The facility form does not show errors before interaction.
- The step rail reflects actual completion, and every terminal screen has a clear next action.
- A user can save, reopen, export, import, and share a project without a backend database.
- The action plan is generated from real outputs, includes explicit decision gates and limitations, and is exportable as a handoff pack.
- All backend/frontend tests, build, e2e, and smoke checks pass.

### Documentation updates

- `README.md`: describe the action plan, saved projects, share links, and the corrected model caveats.
- `AGENTS.md`: add invariants for request invalidation, action-plan purity, project schema versioning, fixture capture, and “do not present outputs as investment-grade.”
- `docs/superpowers/specs/2026-08-26-dbo-prototype-design.md`: note the corrected HP/gas dispatch, target behavior, and hazard provenance.
- Add a short `docs/superpowers/plans/2026-12-03-decision-support.md` if the team wants a durable record of this phase.

## Files to touch

| Area | Files |
|---|---|
| Baseline fix | `backend/engine/profiles.py`, `backend/engine/baseline.py`, `backend/tests/test_profiles.py`, `backend/tests/test_baseline.py` |
| Dispatch fix | `backend/engine/optimizer.py`, `backend/tests/test_dispatch.py`, `backend/tests/test_search.py` |
| Resilience fix | `backend/engine/resilience.py`, `backend/engine/data.py`, `backend/engine/models.py`, `backend/app/api/v1/resilience.py`, `backend/tests/test_resilience.py` |
| API contract | `backend/engine/models.py`, `backend/app/api/v1/optimize.py`, `backend/app/api/v1/reference.py`, `backend/app/main.py`, `frontend/lib/types.ts` |
| Snapshots/fixtures | `scripts/make_golden.py`, `scripts/capture_fixtures.py` (new), `backend/tests/golden/*.json`, `frontend/public/fixtures/*.json` |
| Wizard state | `frontend/store/wizard.ts`, `frontend/tests/store.test.ts` |
| Results/summary | `frontend/app/wizard/results/page.tsx`, `frontend/app/wizard/summary/page.tsx`, `frontend/components/results/*` |
| Forms/accessibility | `frontend/app/wizard/facility/page.tsx`, `frontend/app/wizard/scenario/page.tsx`, `frontend/components/inputs/*` |
| Navigation/layout | `frontend/app/wizard/layout.tsx`, `frontend/components/wizard/StepIndicator.tsx`, `frontend/components/wizard/WizardNav.tsx`, `frontend/components/wizard/ShareLinkHandler.tsx` (new) |
| Design system | `frontend/components/ui/index.tsx`, `frontend/lib/labels.ts` (new), `frontend/lib/format.ts`, `frontend/components/charts/EChart.tsx` |
| Action plan | `frontend/lib/actionPlan.ts` (new), `frontend/app/wizard/action/page.tsx` (new), `frontend/tests/actionPlan.test.ts` (new) |
| Projects/share | `frontend/lib/project.ts` (new), `frontend/store/projects.ts` (new), `frontend/app/projects/page.tsx` (new), `frontend/components/wizard/ShareLinkHandler.tsx` (new) |
| Exports | `frontend/lib/csv.ts`, `frontend/lib/pdf/narrative.ts`, `frontend/lib/pdf/download.ts`, `frontend/components/pdf/SummaryReport.tsx` |
| Tests | `backend/tests/*`, `frontend/tests/*`, `frontend/tests/e2e/*`, `frontend/playwright.config.ts` |

## Out of scope

- Server-side accounts, cloud sync, databases, or multi-tenancy.
- Live utility/weather/contractor APIs at runtime.
- Contractor marketplace, lender underwriting, or guaranteed savings.
- CRREM, embodied carbon, MACC, dynamic tariffs.
- A full visual rebrand or dark mode.

## Order of work

1. Phase 0 (backend correctness + regenerated artifacts).
2. Phase 1 (state invalidation, per-request UX, accessibility/responsive).
3. Phase 2 (action plan, projects/share, exports).
4. Phase 3 (verification, docs, final acceptance).

Do not start Phase 2 until the Phase 0 gate passes — otherwise the action plan will package misleading numbers more persuasively.

## Implementation status (2026-12-03)

Phases 0–3 are implemented:

- Baseline/profile conservation, heat-pump energy balance + in-LP gas pricing, weighted resilience scores, hazard provenance, missed-target results, and RFC 7807 validation errors.
- Request-epoch invalidation, per-request pending/errors, results KPI strip, form accessibility, responsive navigation/tables/heatmap, and shared state primitives.
- Six-step flow with a final Action Plan page, local saved projects, share-link re-run, JSON import/export, and action-plan PDF/CSV sections.
- Regenerated goldens and fixtures; added backend, Vitest, and Playwright coverage.

Validation run:

- Backend: 69 pytest tests passed.
- Frontend: 62 Vitest tests passed; standalone `tsc --noEmit` passed; `next build` passed.
- Browser: 6 Playwright tests passed in mock mode (including the New York mock ZIP and mobile viewport); live-API run passed.
- API: `./scripts/smoke_demo.sh` passed for all eight demo ZIPs.
