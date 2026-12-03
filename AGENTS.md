# AGENTS.md

## What this project is

Digital Building Optimizer (DBO) is a prototype web app that turns a ZIP code, building type, and floor area into a first-pass commercial-building decarbonization plan: energy/emissions baseline, asset sizing, hourly dispatch, CapEx vs. Energy-as-a-Service financing, climate resilience, and exportable report/CSV.

It is a technical proof-of-concept, not an investment-grade audit. Outputs are directional. Weather and solar profiles are synthetic. Keep that honesty visible in UI copy, docs, and any new outputs.

Scope is US-only, stateless, and demo-oriented. Do not add authentication, multi-tenancy, databases, background jobs, live external API calls at runtime, or Phase 4 items (CRREM, embodied carbon, MACC, dynamic tariffs) unless explicitly requested.

## Repository map

- `backend/app/` — thin FastAPI shell: app factory, CORS, exception handlers, router mounting under `/api/v1`.
- `backend/engine/` — pure analysis engine: Pydantic contract models, data loading, profiles, baseline, solar, dispatch LP, sizing search, finance, resilience. No web-framework imports here.
- `backend/data/` — committed reference datasets (JSON/Parquet). Runtime reads these only.
- `backend/tests/` — pytest suites plus golden baseline snapshots in `tests/golden/`.
- `frontend/` — Next.js App Router wizard, zustand store, ECharts components, client-side PDF/CSV export, Vitest unit tests, Playwright e2e.
- `frontend/public/fixtures/` — captured API responses used by offline mock mode.
- `frontend/lib/actionPlan.ts` — pure rule-based action plan generator; no API calls or browser state.
- `frontend/lib/project.ts` — local project schema, JSON import/export, and share-link codec.
- `data_pipeline/` — run-once scripts that regenerate `backend/data/` artifacts from public or synthetic sources.
- `scripts/` — `smoke_demo.sh` for API smoke testing, `make_golden.py` for golden snapshots, and `capture_fixtures.py` for frontend fixtures.
- `docs/superpowers/` — approved design spec and implementation plans; consult these before changing model assumptions or architecture. The decision-support plan lives at `docs/superpowers/plans/2026-12-03-decision-support.md`.

## Non-negotiable invariants

- `backend/engine/` imports only stdlib plus numpy, pandas, scipy, and pydantic. Never import FastAPI in `engine/`.
- FastAPI endpoints stay stateless: every POST carries full inputs. Wizard state lives only in the browser zustand store.
- Editing facility or scenario invalidates downstream results and bumps request epochs. A late response from an older request must never overwrite newer state. Keep per-request `pending`/`errors`, not a shared loading/error slot.
- A missed CO₂ target is a result, not a 422: `target_met=false` plus `co2_reduction_pct` lets the action plan show the gap. Only malformed requests are problem+json validation errors.
- Resilience responses must carry `hazard_source`, and the frontend must pass the scenario asset portfolio so “after” scores match the recommended package.
- Runtime has zero network dependency. All lookups resolve from committed `backend/data/` files via `engine.data.DataRepo`.
- Exact enum values are contractual: building types `office`, `retail_standalone`, `warehouse`, `k12_school`, `hospital`, `hotel`; vintages `pre1980`, `1980_2004`, `post2004`; objectives `max_npv`, `target_co2`.
- ZIP format is `^\d{5}$`; resolution uses the committed crosswalk and raises `UnsupportedZip` for unsupported ZIPs. Floor area is `500 < sqft <= 5_000_000`; CO₂ target is `1 <= pct <= 100`.
- API errors are RFC 7807 `application/problem+json`, normalized in the frontend into `ApiError` and shown as retryable step-level banners.
- `frontend/lib/types.ts` mirrors `backend/engine/models.py` field-for-field by hand. When changing a contract, update the models, TypeScript types, mock fixtures, and tests together.
- Saved projects use the versioned schema in `frontend/lib/project.ts`. Bump `PROJECT_SCHEMA_VERSION` for breaking changes; share links carry inputs plus `engine_version`, never 8760-hour results.
- The action plan is derived only from existing outputs and must keep its model cautions, decision gates, and “not investment-grade” language.
- Keep 8760-hour arrays out of raw chart lines; aggregate for display (for example, dispatch heatmaps use 12×24 month/hour bins).
- Preserve the documented unit and finance constants unless a task explicitly changes model assumptions. They are listed in `docs/superpowers/plans/2026-08-26-backend-engine-api.md`.

## Commands

Backend dependencies and server, from `backend/`:

```bash
pip install -r requirements.txt
python -m pytest
uvicorn app.main:create_app --factory --reload --port 8000
```

Frontend, from `frontend/`:

```bash
npm install
cp .env.local.example .env.local
npm run dev
npm test
npm run build
npm run e2e            # needs `npx playwright install chromium` once
```

`npm run e2e` defaults to mock mode. Set `PLAYWRIGHT_USE_MOCKS=0` to exercise a live backend at `NEXT_PUBLIC_API_BASE`.

End-to-end API smoke test, from repo root with the backend running:

```bash
./scripts/smoke_demo.sh [base-url]
```

## Work-area guidance

- Backend changes: put shared request/response shapes in `engine/models.py`, calculations in `engine/`, and keep `app/api/v1/` routers thin. Map domain errors through `engine/errors.py` and `app/main.py`.
- Frontend changes: use the App Router under `app/`, keep derived API logic in `lib/`, shared state in `store/wizard.ts`, reusable UI in `components/`, and formatting in `lib/format.ts`. Labels come from `/reference` endpoints, not hardcoded component constants.
- Mock mode: add fixtures under `frontend/public/fixtures/` and wire them in `lib/mock.ts`; include a provenance `meta.source` when capturing from a backend revision.
- Data changes: regenerate with `python data_pipeline/build_crosswalk.py`, `python data_pipeline/build_tmy.py`, or `python data_pipeline/build_nri.py` from repo root. TMY generation is deterministic (seed 42); the NRI script can fall back to an embedded state-level table and records the chosen source in `backend/data/hazard_source.json`.
- Fixture changes: after a backend contract or model change, run `python scripts/capture_fixtures.py` from repo root, then update `frontend/tests/fixtures.test.ts` expectations if the shape changed.
- Golden snapshots: `scripts/make_golden.py` deletes and regenerates `backend/tests/golden/*.json` through the failing-test path. Review every diff before committing; never auto-accept numeric drift.

## Validation before finishing

Run the relevant checks for the area touched: backend `python -m pytest`, frontend `npm test` and `npm run build`, browser flow `npm run e2e` when UI behavior changes, and `./scripts/smoke_demo.sh` when API behavior changes. Keep the mock and live paths aligned.

## Deployment

`render.yaml` deploys the backend on Render; set `CORS_ORIGINS` to the frontend origin. The frontend deploys on Vercel with root directory `frontend` and `NEXT_PUBLIC_API_BASE` pointing at the Render service. Leave `NEXT_PUBLIC_USE_MOCKS` unset for a live demo.

## Background

Read `README.md` for user-facing behavior, `docs/superpowers/specs/2026-08-26-dbo-prototype-design.md` for the approved architecture and data rules, and the two plans in `docs/superpowers/plans/` for exact models, constants, and original implementation intent.
