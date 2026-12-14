/** Applies the PLS model exported by python/generate_and_fit.py: y = intercept + Σ coef·(x − mean)/std. */
export interface SoftSensorModel {
  inputs: string[];
  x_mean: number[];
  x_std: number[];
  coef: number[];
  intercept: number;
  n_components: number;
  rmse_cv: number;
  rmse_test: number;
  r2_test: number;
  training_ranges: Record<string, [number, number]>;
  n_train: number;
  generated_at: string;
  note: string;
}

export interface SoftSensorOut {
  mfi: number;
  ciLow: number;
  ciHigh: number;
  inRange: boolean;
}

export function predictMfi(model: SoftSensorModel, x: Readonly<Record<string, number>>, bias = 0): SoftSensorOut {
  let y = model.intercept + bias;
  let inRange = true;
  model.inputs.forEach((name, i) => {
    const v = x[name] ?? NaN;
    y += ((model.coef[i] ?? 0) * (v - (model.x_mean[i] ?? 0))) / (model.x_std[i] ?? 1);
    const r = model.training_ranges[name];
    if (!r || !(v >= r[0] && v <= r[1])) inRange = false;
  });
  const half = 1.96 * model.rmse_cv;
  return { mfi: y, ciLow: y - half, ciHigh: y + half, inRange };
}

/** Lab bias update (classic soft-sensor practice): move the bias part-way towards the lab residual. */
export const updateBias = (bias: number, lab: number, predictedAtSample: number, gain = 0.3) => bias + gain * (lab - predictedAtSample);
