"""Capture the committed frontend fixtures from the current backend contract.

Uses FastAPI's TestClient, so the backend does not need to be running. Run from
the repo root with the backend dependencies installed:
    python scripts/capture_fixtures.py
"""
import json
import subprocess
import sys
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
BACKEND = ROOT / "backend"
FIXTURES = ROOT / "frontend" / "public" / "fixtures"
sys.path.insert(0, str(BACKEND))

from fastapi.testclient import TestClient  # noqa: E402

from app.main import create_app  # noqa: E402

FACILITY = {
    "zip_code": "94105",
    "building_type": "office",
    "floor_area_sqft": 50_000,
}
FACILITY_NY = {**FACILITY, "zip_code": "10001"}
ALL_ON = {"pv": True, "bess": True, "heat_pump": True}
ALL_OFF = {"pv": False, "bess": False, "heat_pump": False}

SHA = subprocess.check_output(
    ["git", "rev-parse", "--short", "HEAD"], cwd=ROOT, text=True
).strip()
DIRTY = bool(subprocess.check_output(
    ["git", "status", "--porcelain"], cwd=ROOT, text=True
).strip())


def source(description: str) -> str:
    return f"captured from backend {SHA}{'-dirty' if DIRTY else ''} ({description})"


def write(name: str, payload: dict, description: str) -> None:
    payload = {**payload, "meta": {"source": source(description)}}
    path = FIXTURES / name
    path.write_text(json.dumps(payload, indent=1) + "\n")
    print(f"wrote {path.relative_to(ROOT)}")


def main() -> None:
    client = TestClient(create_app())

    baseline = client.post("/api/v1/baseline", json=FACILITY).json()
    write("baseline-office-94105.json", baseline,
          "POST /api/v1/baseline, office 94105 50000 sqft")

    optimize_body = {
        "facility": FACILITY,
        "scenario": {"objective": "max_npv", "assets": ALL_ON},
    }
    write("optimize-office-94105-maxnpv.json",
          client.post("/api/v1/optimize", json=optimize_body).json(),
          "POST /api/v1/optimize, max_npv, office 94105 50000 sqft")

    no_sizing_body = {
        "facility": FACILITY,
        "scenario": {"objective": "max_npv", "assets": ALL_OFF},
    }
    write("optimize-office-94105-maxnpv-nosizing.json",
          client.post("/api/v1/optimize", json=no_sizing_body).json(),
          "POST /api/v1/optimize, max_npv, all assets off")

    target_body = {
        "facility": FACILITY,
        "scenario": {
            "objective": "target_co2",
            "co2_reduction_target_pct": 40,
            "assets": ALL_ON,
        },
    }
    write("optimize-office-94105-targetco2.json",
          client.post("/api/v1/optimize", json=target_body).json(),
          "POST /api/v1/optimize, target_co2 40%, office 94105 50000 sqft")

    resilience_office = {
        "zip_code": "94105",
        "building_type": "office",
        "portfolio": ALL_ON,
    }
    write("resilience-office-94105.json",
          client.post("/api/v1/resilience", json=resilience_office).json(),
          "POST /api/v1/resilience, office 94105")

    resilience_hospital = {
        "zip_code": "94105",
        "building_type": "hospital",
        "portfolio": ALL_ON,
    }
    write("resilience-hospital-94105.json",
          client.post("/api/v1/resilience", json=resilience_hospital).json(),
          "POST /api/v1/resilience, hospital 94105")

    # Second mock-mode location, kept small by capturing only office defaults.
    write("baseline-office-10001.json",
          client.post("/api/v1/baseline", json=FACILITY_NY).json(),
          "POST /api/v1/baseline, office 10001 50000 sqft")
    write("optimize-office-10001-maxnpv.json",
          client.post("/api/v1/optimize", json={
              "facility": FACILITY_NY,
              "scenario": {"objective": "max_npv", "assets": ALL_ON},
          }).json(),
          "POST /api/v1/optimize, max_npv, office 10001 50000 sqft")
    write("optimize-office-10001-maxnpv-nosizing.json",
          client.post("/api/v1/optimize", json={
              "facility": FACILITY_NY,
              "scenario": {"objective": "max_npv", "assets": ALL_OFF},
          }).json(),
          "POST /api/v1/optimize, max_npv, all assets off, 10001")
    write("optimize-office-10001-targetco2.json",
          client.post("/api/v1/optimize", json={
              "facility": FACILITY_NY,
              "scenario": {
                  "objective": "target_co2",
                  "co2_reduction_target_pct": 40,
                  "assets": ALL_ON,
              },
          }).json(),
          "POST /api/v1/optimize, target_co2 40%, office 10001 50000 sqft")
    write("resilience-office-10001.json",
          client.post("/api/v1/resilience", json={
              "zip_code": "10001",
              "building_type": "office",
              "portfolio": ALL_ON,
          }).json(),
          "POST /api/v1/resilience, office 10001")

    reference = {
        "building_types": client.get("/api/v1/reference/building-types").json(),
        "demo_zips": client.get("/api/v1/reference/demo-zips").json(),
        "assumptions": client.get("/api/v1/reference/assumptions").json(),
    }
    path = FIXTURES / "reference.json"
    path.write_text(json.dumps(
        {**reference, "meta": {"source": source("GET /api/v1/reference/*")}},
        indent=1) + "\n")
    print(f"wrote {path.relative_to(ROOT)}")


if __name__ == "__main__":
    main()
