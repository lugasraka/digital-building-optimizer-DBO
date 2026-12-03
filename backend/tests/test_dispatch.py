import numpy as np
import pytest

from engine.data import Tariff, get_repo
from engine.optimizer import LPParams, Sizing, cop_curve, dispatch_lp


def _scenario():
    repo = get_repo()
    tmy = repo.tmy("KCHI")
    temps = tmy["temp_c"].to_numpy()
    rng = np.random.default_rng(7)
    load = 400 + 200 * rng.random(8760)
    gas = np.clip(rng.normal(0.4, 0.2, 8760), 0, None)
    return load, gas, temps


def test_unconstrained_import_needs_no_unmet_and_matches_naive_cost():
    load, gas, temps = _scenario()
    tariff = get_repo().tariff("IL")
    naive = (load.sum() * tariff.elec_usd_kwh
             + load.max() * tariff.demand_usd_kw_month * 12
             + gas.sum() * 10.0 * tariff.gas_usd_therm)
    r = dispatch_lp(load, gas, temps, tariff, None, Sizing())
    assert r.unmet_kw.sum() == pytest.approx(0, abs=1e-6)
    assert r.annual_cost_usd == pytest.approx(naive, rel=1e-6)


def test_energy_balance_holds_with_all_assets():
    load, gas, temps = _scenario()
    tariff = get_repo().tariff("IL")
    pv = np.clip(get_repo().tmy("KCHI")["ghi_wm2"].to_numpy() / 1000, 0, None)
    s = Sizing(pv_kw=300.0, bess_kwh=500.0, bess_kw=150.0, hp_fraction=0.9)
    r = dispatch_lp(load, gas, temps, tariff, pv, s)
    lhs = (r.import_kw + r.discharge_kw + r.unmet_kw
           - r.export_kw - r.charge_kw - r.hp_elec_kw)
    net = load - pv * s.pv_kw
    assert np.max(np.abs(lhs - net)) < 1e-5
    assert (r.gas_after_mmbtu >= -1e-9).all()
    assert (r.gas_after_mmbtu <= gas + 1e-9).all()


def test_soc_stays_within_bounds_and_returns_empty():
    load, gas, temps = _scenario()
    tariff = get_repo().tariff("IL")
    s = Sizing(bess_kwh=400.0, bess_kw=120.0)
    r = dispatch_lp(load, gas, temps, tariff, None, s)
    assert (r.soc_kwh >= -1e-7).all() and (r.soc_kwh <= 400.0 + 1e-7).all()
    assert abs(r.soc_kwh[0]) < 1e-6 and abs(r.soc_kwh[-1]) < 1e-3


def test_hp_reduces_gas_and_adds_load():
    load, gas, temps = _scenario()
    # Force the HP to be economic: expensive gas, cheap electricity.
    tariff = Tariff(co2e_kg_per_mwh=400.0, elec_usd_kwh=0.05,
                    demand_usd_kw_month=0.0, gas_usd_therm=1.5)
    base = dispatch_lp(load, gas, temps, tariff, None, Sizing())
    retro = dispatch_lp(load, gas, temps, tariff, None, Sizing(hp_fraction=0.9))
    assert retro.gas_after_mmbtu.sum() < 0.15 * gas.sum()
    assert retro.import_kw.sum() > base.import_kw.sum()
    assert retro.hp_elec_kw.sum() > 0


def test_pv_exports_somewhere():
    load, gas, temps = _scenario()
    tariff = get_repo().tariff("IL")
    pv = np.ones(8760)  # 1 kW per kWp flat — guarantees midday surplus on min load hours
    r = dispatch_lp(load, gas, temps, tariff, pv, Sizing(pv_kw=800.0))
    assert r.export_kw.sum() > 0


def test_deterministic():
    load, gas, temps = _scenario()
    tariff = get_repo().tariff("IL")
    a = dispatch_lp(load, gas, temps, tariff, None, Sizing(pv_kw=100))
    b = dispatch_lp(load, gas, temps, tariff, None, Sizing(pv_kw=100))
    assert np.array_equal(a.import_kw, b.import_kw)


def test_cop_curve_bounds():
    cops = cop_curve(np.array([-20.0, 5.0, 15.0]))
    assert cops[0] == pytest.approx(1.8)
    assert cops[1] < cops[2] == pytest.approx(3.5)
