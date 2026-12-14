"""
PolyTwin offline soft-sensor training (simulated data only).

numpy re-implementation of the TypeScript simulator. The equations below are kept IDENTICAL to
src/sim/line.ts, src/sim/nir.ts, src/control/pid.ts and the zone/feed handling in src/runtime/engine.ts;
only the random number generator differs (numpy vs mulberry32). Change both together.

Generates ~200 runs x 10 min at 1 Hz with random setpoints / feed / moisture / contamination / feedstock MFI,
fits sklearn PLSRegression (n_components by 5-fold grouped CV, max 6) and writes
src/model/model.json and src/model/reference.json.

Run:  python generate_and_fit.py   (Python 3.11, numpy, pandas, scikit-learn)
"""
from __future__ import annotations

import json
from datetime import datetime, timezone
from pathlib import Path

import numpy as np
import pandas as pd
from sklearn.cross_decomposition import PLSRegression
from sklearn.metrics import mean_squared_error, r2_score
from sklearn.model_selection import GroupKFold, GroupShuffleSplit

RNG = np.random.default_rng(20261124)
OUT = Path(__file__).resolve().parent.parent / "src" / "model"

DT = 0.1
RUNS = 200
RUN_S = 600
WARMUP_S = 120  # discard start-up transients
INPUTS = ["meltTemp", "meltPressure", "torque", "sme", "screwSpeed", "feed",
          "zone3PV", "zone4PV", "nirMoistureIndex", "nirContaminantIndex"]

# ---- constants mirrored from line.ts
BASE = dict(moisture=0.15, pet=0.8, pvc=0.2, other=0.5)
T_AMB, HEATER_GAIN, T_MELT_NOM = 25.0, 2.6, 218.0
SHEAR = np.array([0.0, 2.0, 4.0, 6.0])
ZONE_KP, ZONE_TI = 4.0, 40.0  # pid.ts ZONE_PI


def lag(tau: float) -> float:
    return 1.0 - np.exp(-DT / tau)


# ---- NIR, mirrored from nir.ts
NIR_N = 40
WL = 900 + np.arange(NIR_N) * 800 / (NIR_N - 1)


def g(wl, c, w):
    return np.exp(-((wl - c) ** 2) / (2 * w * w))


def nir_clean(moisture, pet, pvc):
    wl = WL[None, :]
    m, pe, pv = (np.atleast_1d(x)[:, None] for x in (moisture, pet, pvc))
    return (0.15 + 0.0001 * (wl - 900) + 0.45 * g(wl, 1210, 25) + 0.3 * g(wl, 1395, 20)
            + 0.28 * g(wl, 1420, 20) + 0.22 * m * g(wl, 1450, 35)
            + 0.03 * pe * g(wl, 1660, 20) + 0.03 * pv * g(wl, 1700, 20))


def idx(wl):
    return int(np.floor((wl - 900) / (800 / (NIR_N - 1)) + 0.5))


I_W, I_WREF, I_PET, I_PVC, I_CREF = idx(1450), idx(1300), idx(1660), idx(1700), idx(1600)


def raw_m(s):
    return s[:, I_W] - s[:, I_WREF]


def raw_c(s):
    return s[:, I_PET] + s[:, I_PVC] - 2 * s[:, I_CREF]


_CLEAN = nir_clean(0.0, 0.0, 0.0)
REF_M, REF_C = raw_m(_CLEAN)[0], raw_c(_CLEAN)[0]


def nir_features(moisture, pet, pvc):
    s = nir_clean(moisture, pet, pvc) + 0.003 * RNG.standard_normal((len(np.atleast_1d(moisture)), NIR_N))
    return (raw_m(s) - REF_M) / 0.22, (raw_c(s) - REF_C) / 0.03


def simulate() -> pd.DataFrame:
    n = RUNS
    near = RNG.random(n) < 0.5  # half the runs near nominal, like real historian data (mostly normal operation)

    def u(lo, hi, nom=None, half=None):
        wide = RNG.uniform(lo, hi, n)
        if nom is None:
            return wide
        return np.where(near, RNG.uniform(nom - half, nom + half, n), wide)
    # random operating conditions per run (constant over the run)
    sp3, sp4 = u(195, 225, 210, 6), u(195, 225, 210, 6)
    speed_sp, feed_sp = u(250, 350, 300, 20), u(20, 30, 25, 1)
    moist_t, pet_t, pvc_t = u(0.05, 1.5, 0.2, 0.15), u(0.3, 4.0, 0.8, 0.4), u(0.05, 2.0, 0.2, 0.15)
    mfi_base = 18.0 + u(-3, 3, 0, 0.5)  # feedstock variation (grade shifts)
    zone_sp = np.stack([np.full(n, 180.0), np.full(n, 200.0), sp3, sp4], axis=1)

    # state, started near steady state for each run's conditions
    zone_pv = zone_sp.copy()
    zone_i = (zone_sp - T_AMB - SHEAR[None, :] * (speed_sp[:, None] / 300)) / HEATER_GAIN
    moist, pet, pvc = moist_t.copy(), pet_t.copy(), pvc_t.copy()  # barrel composition (transport already filled)
    melt_t = np.full(n, T_MELT_NOM)
    p_lag = np.full(n, 60.0)
    torque = np.full(n, 55.0)
    screen = RNG.uniform(0, 15, n)
    phase = np.zeros(n)
    mfi_lag = mfi_base.copy()
    scatter = np.zeros(n)
    rows = []

    for k in range(1, int(RUN_S / DT) + 1):
        N = speed_sp + 0.3 * RNG.standard_normal(n)  # engine.ts: drive noise
        F = feed_sp + 0.1 * RNG.standard_normal(n)  # engine.ts: feeder noise
        # zone PI (pid.ts) with conditional-integration anti-windup
        e = zone_sp - zone_pv
        raw = ZONE_KP * e + zone_i
        heater = np.clip(raw, 0, 100)
        sat = ((raw > 100) & (e > 0)) | ((raw < 0) & (e < 0))
        zone_i = np.where(sat, zone_i, zone_i + ZONE_KP * DT / ZONE_TI * e)
        # --- line.ts stepLine (pre-treatment is constant per run; composition small noise as in sorter lag)
        pet = pet + lag(2) * (pet_t + 0.03 * RNG.standard_normal(n) - pet)
        pvc = pvc + lag(2) * (pvc_t + 0.01 * RNG.standard_normal(n) - pvc)
        moist = moist + lag(5) * (moist_t + 0.01 * RNG.standard_normal(n) - moist)
        m = moist
        zone_pv = zone_pv + lag(30) * (T_AMB + HEATER_GAIN * heater + SHEAR[None, :] * (N[:, None] / 300) - zone_pv)
        tm_ss = 0.3 * zone_pv[:, 2] + 0.7 * zone_pv[:, 3] + 8 + 0.06 * (N - 300) - 0.2 * (F - 25) - 4 * m
        melt_t = melt_t + lag(8) * (tm_ss + 0.2 * RNG.standard_normal(n) - melt_t)
        dT = melt_t - T_MELT_NOM
        visc = np.exp(-0.012 * dT) * (18 / mfi_lag) ** 0.35
        torque_ss = 55 * (F / 25) ** 0.8 * (300 / N) ** 0.6 * visc * (1 - 0.04 * m)
        torque = torque + lag(2) * (torque_ss + 0.4 * RNG.standard_normal(n) - torque)
        sme = (torque / 100) * 22 * (N / 600) / F
        screen = screen + 0.35 * np.maximum(0, pet - BASE["pet"]) * DT
        screen = np.where(screen > 35, 0.0, screen)  # operator changes the screen (training data only)
        p_ss = 45 * (F / 25) ** 0.8 * visc * (N / 300) ** 0.1 + 15 + screen
        p_lag = p_lag + lag(3) * (p_ss - p_lag)
        phase = (phase + 2 * np.pi * 0.3 * DT) % (2 * np.pi)
        osc = 10 * np.maximum(0, m - 0.2) * np.sin(phase) * (0.8 + 0.4 * RNG.random(n))
        p = p_lag + osc + 0.3 * RNG.standard_normal(n)
        mfi_ss = mfi_base + 0.12 * dT + 10 * (sme - 0.242) + 0.6 * (pvc - BASE["pvc"]) * np.exp(0.03 * dT)
        mfi_lag = mfi_lag + lag(5) * (mfi_ss - mfi_lag)
        sd = 0.05 + 0.12 * pet
        scatter = 0.98 * scatter + sd * np.sqrt(1 - 0.98 ** 2) * RNG.standard_normal(n)
        mfi = mfi_lag + scatter

        if k % 10 == 0 and k * DT > WARMUP_S:  # 1 Hz sampling, same instant values the TS soft sensor sees
            mi, ci = nir_features(m, pet, pvc)
            rows.append(pd.DataFrame({
                "run": np.arange(n), "t": k * DT,
                "meltTemp": melt_t, "meltPressure": p, "torque": torque, "sme": sme, "screwSpeed": N,
                "feed": F, "zone3PV": zone_pv[:, 2], "zone4PV": zone_pv[:, 3],
                "nirMoistureIndex": mi, "nirContaminantIndex": ci, "mfi": mfi,
            }))
    return pd.concat(rows, ignore_index=True)


def main() -> None:
    df = simulate()
    X, y, groups = df[INPUTS].to_numpy(), df["mfi"].to_numpy(), df["run"].to_numpy()
    tr, te = next(GroupShuffleSplit(n_splits=1, test_size=0.2, random_state=0).split(X, y, groups))
    Xtr, ytr, gtr = X[tr], y[tr], groups[tr]
    x_mean, x_std = Xtr.mean(axis=0), Xtr.std(axis=0, ddof=0)
    Z = lambda A: (A - x_mean) / x_std  # noqa: E731

    cv_rmse = {}
    for nc in range(1, 7):
        errs = []
        for a, b in GroupKFold(n_splits=5).split(Xtr, ytr, gtr):
            m = PLSRegression(n_components=nc, scale=False).fit(Z(Xtr[a]), ytr[a])
            errs.append(mean_squared_error(ytr[b], m.predict(Z(Xtr[b])).ravel()))
        cv_rmse[nc] = float(np.sqrt(np.mean(errs)))
        print(f"n_components={nc}: CV RMSE={cv_rmse[nc]:.4f}")
    best = min(cv_rmse, key=cv_rmse.get)

    pls = PLSRegression(n_components=best, scale=False).fit(Z(Xtr), ytr)
    # Version-independent export of the linear map on standardised inputs: y = intercept + coef·z
    intercept = float(pls.predict(np.zeros((1, len(INPUTS)))).ravel()[0])
    coef = (pls.predict(np.eye(len(INPUTS))).ravel() - intercept).tolist()
    yhat = pls.predict(Z(X[te])).ravel()
    rmse_test = float(np.sqrt(mean_squared_error(y[te], yhat)))
    r2_test = float(r2_score(y[te], yhat))
    print(f"chosen n_components={best}  CV RMSE={cv_rmse[best]:.4f}  held-out RMSE={rmse_test:.4f}  R2={r2_test:.4f}")

    model = {
        "inputs": INPUTS,
        "x_mean": x_mean.tolist(),
        "x_std": x_std.tolist(),
        "coef": coef,
        "intercept": intercept,
        "n_components": int(best),
        "rmse_cv": cv_rmse[best],
        "rmse_test": rmse_test,
        "r2_test": r2_test,
        "training_ranges": {k: [float(Xtr[:, i].min()), float(Xtr[:, i].max())] for i, k in enumerate(INPUTS)},
        "n_train": int(len(tr)),
        "generated_at": datetime.now(timezone.utc).isoformat(timespec="seconds"),
        "note": "trained on simulated data",
    }
    OUT.mkdir(parents=True, exist_ok=True)
    (OUT / "model.json").write_text(json.dumps(model, indent=1))

    ref_rows = X[te][:5]
    expected = pls.predict(Z(ref_rows)).ravel()
    (OUT / "reference.json").write_text(json.dumps({
        "rows": [dict(zip(INPUTS, map(float, r))) for r in ref_rows],
        "expected": expected.tolist(),
    }, indent=1))
    print(f"wrote {OUT / 'model.json'} and reference.json ({len(df)} samples)")


if __name__ == "__main__":
    main()
