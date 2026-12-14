# PolyTwin

A simulated pilot line for recycled-plastics pre-treatment and twin-screw extrusion. It runs entirely in the browser and shows how PLC/OPC UA process data, an ISA-101 style operator display and a data-driven soft sensor work together.

Live demo: https://polytwin-xi.vercel.app

Built by Iman Noorbakhsh as a concept demo for an application to the Intelligent Automation Expert position (Plastics Processing) at VTT, Tampere, October 2026. All data is simulated. Nothing here comes from VTT, Beckhoff or Siemens.

## What it does

- **Process simulation.** Silo, washer, dryer, NIR flake sorter, gravimetric feeder, twin-screw extruder (4 barrel zones), screen changer, die and pelletiser, stepped at 10 Hz with first-order lags and seeded noise. Melt flow index (MFI) is the hidden truth. Material is tracked through the line with transport delays, so a contamination event shows up downstream only after it has travelled there.
- **Faults.** Dryer upset, sorting miss, screen pack loading and feedstock grade shift, each with a physical effect: moisture causes pressure oscillation (no hydrolysis in polyolefins), unmelted PET loads the screen, PVC degradation raises MFI.
- **Soft sensor.** PLS regression on ten process, drive and NIR inputs, fitted offline in Python and applied in the browser. Lab samples every 60 s correct its bias.
- **Supervisory control.** Mode A holds fixed setpoints. Mode B runs a slow PI on predicted MFI that trims zone 3/4 setpoints and screw speed within rate and range limits, and freezes when an EWMA anomaly detector fires or inputs leave the training range.
- **OPC UA address space.** Component and zone names follow the OPC 40084 (EUROMAP 84) extrusion companion specification. Every tag has a TwinCAT-style symbol and a Siemens S7 address (both illustrative), and the tag inspector includes an asyncua subscription example.
- **Alarms.** ISA-18.2-style priorities (shape plus number), 2 s on-delay, deadband and acknowledge states.
- **Guided demo.** A scripted 90-second walkthrough of a sorting miss, from the sorter to the screen change and lab confirmation. Captions read live simulated values.
- **CSV export** of the last 5 minutes, with ISO timestamps and units in the headers.

## Design system

- **Rules:** ISA-101 high-performance HMI. Grey process graphics, colour only for abnormal states and the demo slug, analog bars with normal bands.
- **Proportions:** measured from the Beckhoff TwinCAT HMI framework's base theme (28 px rows, 12 px control labels, 1 px borders, flat panels) and rebuilt in this project's own CSS tokens (`src/ui/tokens.css`). No Beckhoff code, styles or assets are included.
- **Components:** buttons and the mode toggle are [OpenBridge](https://github.com/Ocean-Industries-Concept-Lab/openbridge-webcomponents) web components, v1.0.1, Apache-2.0, day palette. Charts, the process diagram and gauges are hand-written SVG.

## Results (simulated)

| | Value |
|---|---|
| Soft sensor, held-out runs | R² 0.91, RMSE 0.47 g/10 min (CV RMSE 0.43) |
| Mean \|MFI − 18\| after grade shift, mode A vs B | 2.30 vs 1.00 |
| Mean \|MFI − 18\| after sorting miss, mode A vs B | 0.32 vs 0.26 |
| Mean \|MFI − 18\| after dryer upset, mode A vs B | 0.23 vs 0.21 |

The mode comparison runs in the test suite (`tests/engine.test.ts`) over three seeds.

## Run it

```bash
npm install
npm run dev      # development server
npm test         # 25 Vitest tests
npm run build    # production build into dist/
```

Retrain the soft sensor (optional, Python 3.11):

```bash
cd python
python -m venv .venv
.venv/Scripts/python -m pip install -r requirements.txt   # macOS/Linux: .venv/bin/python
.venv/Scripts/python generate_and_fit.py
```

This rewrites `src/model/model.json` and `src/model/reference.json`. A test checks that the browser's predictions match Python to within 1e-6.

Deploy: `npx vercel --prod` (static Vite build, no server).

## Structure

```
src/
  domain/     tags (OPC UA registry), limits, units
  sim/        process model, material transport, NIR, faults
  control/    PI loops, supervisory control
  analytics/  soft sensor, anomaly detection
  alarms/     alarm evaluation
  demo/       guided demo script
  runtime/    engine, React hook, CSV export
  model/      generated model files
  ui/         tokens, components, pages
python/       offline data generation and PLS fit (not deployed)
tests/
```

Lower layers never import higher ones, and nothing below `ui/` imports React.

## Limitations

All data is simulated. The physics is simplified and has not been validated against a real line. The soft sensor is trained on the same simulator it predicts. PLC symbols and S7 addresses are illustrative, and there is no live OPC UA connection.

## Credits

OpenBridge web components by Ocean Industries Concept Lab, Apache License 2.0. Full notices: `public/THIRD_PARTY_NOTICES.txt`.
