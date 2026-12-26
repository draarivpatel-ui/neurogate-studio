export const HH_CONSTANTS = Object.freeze({
  capacitance: 1.0,
  eNa: 55,
  eK: -77,
  eL: -54.4,
  restingVoltage: -65
});

export const HH_DEFAULTS = Object.freeze({
  iExt: 10,
  gNa: 120,
  gK: 36,
  gL: 0.3,
  q10: 1,
  naFactor: 1,
  kFactor: 1,
  leakFactor: 1
});

export const HH_PRESETS = Object.freeze({
  healthy: Object.freeze({ label: 'Healthy', naFactor: 1, kFactor: 1, leakFactor: 1 }),
  ttx: Object.freeze({ label: 'TTX (88% Na+ block)', naFactor: 0.12, kFactor: 1, leakFactor: 1 }),
  tea: Object.freeze({ label: 'TEA (65% K+ block)', naFactor: 1, kFactor: 0.35, leakFactor: 1 }),
  hyperexcitable: Object.freeze({ label: 'Hyperexcitable (22% more Na+, 18% less K+, 10% less leak)', naFactor: 1.22, kFactor: 0.82, leakFactor: 0.9 })
});

function vtrap(x, y) {
  const z = x / y;
  if (Math.abs(z) < 1e-7) return y * (1 + z / 2);
  return x / (1 - Math.exp(-z));
}

export function hhRates(v, q10 = 1) {
  const q = Number.isFinite(q10) && q10 > 0 ? q10 : 1;
  return {
    alphaM: q * 0.1 * vtrap(v + 40, 10),
    betaM: q * 4 * Math.exp(-(v + 65) / 18),
    alphaH: q * 0.07 * Math.exp(-(v + 65) / 20),
    betaH: q * 1 / (1 + Math.exp(-(v + 35) / 10)),
    alphaN: q * 0.01 * vtrap(v + 55, 10),
    betaN: q * 0.125 * Math.exp(-(v + 65) / 80)
  };
}

export function hhSteadyState(v = HH_CONSTANTS.restingVoltage, q10 = 1) {
  const r = hhRates(v, q10);
  return {
    v,
    m: r.alphaM / (r.alphaM + r.betaM),
    h: r.alphaH / (r.alphaH + r.betaH),
    n: r.alphaN / (r.alphaN + r.betaN)
  };
}

export function normalizeHHParams(params = {}) {
  const p = { ...HH_DEFAULTS, ...params };
  return {
    iExt: finiteOr(p.iExt, HH_DEFAULTS.iExt),
    gNa: Math.max(0, finiteOr(p.gNa, HH_DEFAULTS.gNa) * finiteOr(p.naFactor, 1)),
    gK: Math.max(0, finiteOr(p.gK, HH_DEFAULTS.gK) * finiteOr(p.kFactor, 1)),
    gL: Math.max(0, finiteOr(p.gL, HH_DEFAULTS.gL) * finiteOr(p.leakFactor, 1)),
    q10: Math.max(0.1, finiteOr(p.q10, 1)),
    capacitance: Math.max(0.05, finiteOr(p.capacitance, HH_CONSTANTS.capacitance))
  };
}

function finiteOr(value, fallback) {
  return Number.isFinite(value) ? value : fallback;
}

export function hhDerivatives(state, params = {}) {
  const p = normalizeHHParams(params);
  const r = hhRates(state.v, p.q10);
  const iNa = p.gNa * state.m ** 3 * state.h * (state.v - HH_CONSTANTS.eNa);
  const iK = p.gK * state.n ** 4 * (state.v - HH_CONSTANTS.eK);
  const iL = p.gL * (state.v - HH_CONSTANTS.eL);
  return {
    dv: (p.iExt - iNa - iK - iL) / p.capacitance,
    dm: r.alphaM * (1 - state.m) - r.betaM * state.m,
    dh: r.alphaH * (1 - state.h) - r.betaH * state.h,
    dn: r.alphaN * (1 - state.n) - r.betaN * state.n,
    currents: { iNa, iK, iL }
  };
}

export function rk4StepHH(state, dt, params = {}) {
  const p = normalizeHHParams(params);
  const step = Math.max(1e-5, finiteOr(dt, 0.01));
  const d = (s) => hhDerivatives(s, p);
  const k1 = d(state);
  const s2 = {
    v: state.v + 0.5 * step * k1.dv,
    m: state.m + 0.5 * step * k1.dm,
    h: state.h + 0.5 * step * k1.dh,
    n: state.n + 0.5 * step * k1.dn
  };
  const k2 = d(s2);
  const s3 = {
    v: state.v + 0.5 * step * k2.dv,
    m: state.m + 0.5 * step * k2.dm,
    h: state.h + 0.5 * step * k2.dh,
    n: state.n + 0.5 * step * k2.dn
  };
  const k3 = d(s3);
  const s4 = {
    v: state.v + step * k3.dv,
    m: state.m + step * k3.dm,
    h: state.h + step * k3.dh,
    n: state.n + step * k3.dn
  };
  const k4 = d(s4);
  return {
    v: state.v + step * (k1.dv + 2 * k2.dv + 2 * k3.dv + k4.dv) / 6,
    m: clamp01(state.m + step * (k1.dm + 2 * k2.dm + 2 * k3.dm + k4.dm) / 6),
    h: clamp01(state.h + step * (k1.dh + 2 * k2.dh + 2 * k3.dh + k4.dh) / 6),
    n: clamp01(state.n + step * (k1.dn + 2 * k2.dn + 2 * k3.dn + k4.dn) / 6)
  };
}

function clamp01(x) {
  return Math.min(1, Math.max(0, x));
}

function crossingTimes(time, voltage, threshold) {
  const times = [];
  for (let i = 1; i < voltage.length; i += 1) {
    if (voltage[i - 1] < threshold && voltage[i] >= threshold) {
      const span = voltage[i] - voltage[i - 1];
      const fraction = span === 0 ? 0 : (threshold - voltage[i - 1]) / span;
      times.push(time[i - 1] + fraction * (time[i] - time[i - 1]));
    }
  }
  return times;
}

export function simulateHH(params = {}, options = {}) {
  const p = normalizeHHParams(params);
  const duration = Math.max(1, finiteOr(options.duration, 90));
  const dt = Math.min(0.1, Math.max(0.001, finiteOr(options.dt, 0.01)));
  const initial = options.initialState || hhSteadyState(finiteOr(options.initialVoltage, HH_CONSTANTS.restingVoltage), p.q10);
  const steps = Math.max(1, Math.ceil(duration / dt));
  const time = new Array(steps + 1);
  const voltage = new Array(steps + 1);
  const mGate = new Array(steps + 1);
  const hGate = new Array(steps + 1);
  const nGate = new Array(steps + 1);
  let state = { v: initial.v, m: initial.m, h: initial.h, n: initial.n };
  time[0] = 0;
  voltage[0] = state.v;
  mGate[0] = state.m;
  hGate[0] = state.h;
  nGate[0] = state.n;
  for (let i = 1; i <= steps; i += 1) {
    state = rk4StepHH(state, dt, p);
    time[i] = i * dt;
    voltage[i] = state.v;
    mGate[i] = state.m;
    hGate[i] = state.h;
    nGate[i] = state.n;
  }
  const spikes = crossingTimes(time, voltage, 0);
  let maxV = -Infinity;
  let minV = Infinity;
  let maxIndex = 0;
  for (let i = 0; i < voltage.length; i += 1) {
    if (voltage[i] > maxV) {
      maxV = voltage[i];
      maxIndex = i;
    }
    if (voltage[i] < minV) minV = voltage[i];
  }
  let postPeakMin = Infinity;
  for (let i = maxIndex; i < voltage.length; i += 1) postPeakMin = Math.min(postPeakMin, voltage[i]);
  return {
    time,
    voltage,
    gates: { m: mGate, h: hGate, n: nGate },
    spikes,
    spikeCount: spikes.length,
    firstSpikeTime: spikes.length ? spikes[0] : null,
    maxV,
    minV,
    postPeakMin: postPeakMin === Infinity ? minV : postPeakMin,
    finalV: voltage[voltage.length - 1],
    dt,
    duration: time[time.length - 1],
    params: p
  };
}

export function measureHHRestingPotential(params = {}, options = {}) {
  const sim = simulateHH({ ...params, iExt: 0 }, { duration: options.duration || 60, dt: options.dt || 0.01 });
  const start = Math.floor(sim.voltage.length * 0.6);
  let sum = 0;
  let count = 0;
  for (let i = start; i < sim.voltage.length; i += 1) {
    sum += sim.voltage[i];
    count += 1;
  }
  return sum / count;
}

export function hhFICurve(params = {}, currents = null, options = {}) {
  const values = currents || [0, 2, 4, 6, 8, 10, 12, 15, 20, 25, 30];
  return values.map((current) => {
    const sim = simulateHH({ ...params, iExt: current }, {
      duration: options.duration || 180,
      dt: options.dt || 0.02
    });
    return {
      current,
      spikes: sim.spikeCount,
      rateHz: sim.spikeCount / (sim.duration / 1000)
    };
  });
}

export const IZHIKEVICH_REGIMES = Object.freeze({
  RS: Object.freeze({ label: 'Regular Spiking', a: 0.02, b: 0.2, c: -65, d: 8, current: 10 }),
  FS: Object.freeze({ label: 'Fast Spiking', a: 0.1, b: 0.2, c: -65, d: 2, current: 10 }),
  IB: Object.freeze({ label: 'Intrinsically Bursting', a: 0.02, b: 0.2, c: -55, d: 4, current: 10 }),
  CH: Object.freeze({ label: 'Chattering', a: 0.02, b: 0.2, c: -50, d: 2, current: 10 }),
  LTS: Object.freeze({ label: 'Low-Threshold Spiking', a: 0.02, b: 0.25, c: -65, d: 2, current: 10 })
});

export function izhikevichDerivatives(state, params) {
  return {
    dv: 0.04 * state.v * state.v + 5 * state.v + 140 - state.u + params.current,
    du: params.a * (params.b * state.v - state.u)
  };
}

// Methodological note: this bench uses deterministic fine-step RK4 (default dt = 0.025 ms) with a
// post-step v >= 30 mV reset for smooth sub-threshold integration, rather than Izhikevich's original
// 0.5 to 1 ms forward Euler loop. The finer RK4 step keeps the sub-threshold trajectory smooth and
// spike times stable across timesteps; the canonical (a, b, c, d) parameters and the reset rule
// (v := c, u := u + d when v reaches 30) are unchanged from the published model.
export function rk4StepIzhikevich(state, dt, params) {
  const d = (s) => izhikevichDerivatives(s, params);
  const k1 = d(state);
  const k2 = d({ v: state.v + 0.5 * dt * k1.dv, u: state.u + 0.5 * dt * k1.du });
  const k3 = d({ v: state.v + 0.5 * dt * k2.dv, u: state.u + 0.5 * dt * k2.du });
  const k4 = d({ v: state.v + dt * k3.dv, u: state.u + dt * k3.du });
  return {
    v: state.v + dt * (k1.dv + 2 * k2.dv + 2 * k3.dv + k4.dv) / 6,
    u: state.u + dt * (k1.du + 2 * k2.du + 2 * k3.du + k4.du) / 6
  };
}

function spikeStats(times) {
  const isis = [];
  for (let i = 1; i < times.length; i += 1) isis.push(times[i] - times[i - 1]);
  const mean = isis.length ? isis.reduce((a, b) => a + b, 0) / isis.length : 0;
  const variance = isis.length ? isis.reduce((a, b) => a + (b - mean) ** 2, 0) / isis.length : 0;
  const cv = mean ? Math.sqrt(variance) / mean : 0;
  const minISI = isis.length ? Math.min(...isis) : 0;
  const maxISI = isis.length ? Math.max(...isis) : 0;
  let burstCount = 0;
  let inBurst = false;
  if (isis.length && maxISI > minISI * 1.8) {
    const threshold = minISI + (maxISI - minISI) * 0.35;
    let run = 0;
    for (const isi of isis) {
      if (isi <= threshold) {
        run += 1;
        inBurst = run >= 2;
      } else {
        if (inBurst) burstCount += 1;
        run = 0;
        inBurst = false;
      }
    }
    if (inBurst) burstCount += 1;
  }
  return {
    isis,
    meanISI: mean,
    coefficientVariation: cv,
    minISI,
    maxISI,
    maxToMinISIRatio: minISI ? maxISI / minISI : 0,
    burstCount
  };
}

export function simulateIzhikevich(regime = 'RS', options = {}) {
  const base = IZHIKEVICH_REGIMES[regime] || IZHIKEVICH_REGIMES.RS;
  const params = {
    a: finiteOr(options.a, base.a),
    b: finiteOr(options.b, base.b),
    c: finiteOr(options.c, base.c),
    d: finiteOr(options.d, base.d),
    current: finiteOr(options.current, base.current)
  };
  const duration = Math.max(10, finiteOr(options.duration, 350));
  const dt = Math.min(0.2, Math.max(0.005, finiteOr(options.dt, 0.025)));
  const steps = Math.max(1, Math.ceil(duration / dt));
  let state = { v: finiteOr(options.initialVoltage, -65), u: finiteOr(options.initialU, -13) };
  const time = [0];
  const voltage = [state.v];
  const recovery = [state.u];
  const displayVoltage = [state.v];
  const spikes = [];
  let firstSpikeStep = null;
  for (let i = 1; i <= steps; i += 1) {
    state = rk4StepIzhikevich(state, dt, params);
    const fired = state.v >= 30;
    if (fired) {
      if (firstSpikeStep === null) firstSpikeStep = i;
      spikes.push(i * dt);
      state = { v: params.c, u: state.u + params.d };
    }
    time.push(i * dt);
    voltage.push(state.v);
    recovery.push(state.u);
    displayVoltage.push(fired ? 30 : state.v);
  }
  // Genuine post-spike minimum: the lowest membrane variable at or after the first spike reset.
  let postFirstSpikeMinV = null;
  if (firstSpikeStep !== null) {
    postFirstSpikeMinV = Infinity;
    for (let i = firstSpikeStep; i < voltage.length; i += 1) {
      postFirstSpikeMinV = Math.min(postFirstSpikeMinV, voltage[i]);
    }
  }
  const stats = spikeStats(spikes);
  return {
    regime,
    label: base.label,
    params,
    time,
    voltage,
    recovery,
    displayVoltage,
    spikes,
    spikeCount: spikes.length,
    spikeRateHz: spikes.length / (time[time.length - 1] / 1000),
    postFirstSpikeMinV,
    ...stats,
    dt,
    duration: time[time.length - 1]
  };
}

export function compareIzhikevichRegimes(options = {}) {
  const result = {};
  for (const key of Object.keys(IZHIKEVICH_REGIMES)) result[key] = simulateIzhikevich(key, options);
  return result;
}

export const STDP_DEFAULTS = Object.freeze({
  aPlus: 0.01,
  aMinus: 0.0105,
  tauPlus: 20,
  tauMinus: 20
});

export function stdpDeltaW(deltaT, params = {}) {
  const p = { ...STDP_DEFAULTS, ...params };
  const dt = finiteOr(deltaT, 0);
  if (dt > 0) return p.aPlus * Math.exp(-dt / p.tauPlus);
  if (dt < 0) return -p.aMinus * Math.exp(dt / p.tauMinus);
  return 0;
}

export function stdpCurve(params = {}, options = {}) {
  const min = finiteOr(options.min, -60);
  const max = finiteOr(options.max, 60);
  const step = Math.max(0.1, finiteOr(options.step, 1));
  const points = [];
  for (let dt = min; dt <= max + 1e-9; dt += step) {
    points.push({ deltaT: Number(dt.toFixed(6)), deltaW: stdpDeltaW(dt, params) });
  }
  return points;
}

export function simulateSTDPWeightEvolution(options = {}) {
  const deltaT = finiteOr(options.deltaT, 10);
  const repetitions = Math.max(1, Math.floor(finiteOr(options.repetitions, 60)));
  const initialWeight = finiteOr(options.initialWeight, 0.5);
  const minWeight = finiteOr(options.minWeight, 0);
  const maxWeight = finiteOr(options.maxWeight, 1);
  const params = options.params || {};
  const weights = [initialWeight];
  let weight = initialWeight;
  for (let i = 1; i <= repetitions; i += 1) {
    weight = Math.min(maxWeight, Math.max(minWeight, weight + stdpDeltaW(deltaT, params)));
    weights.push(weight);
  }
  return { deltaT, repetitions, weights, finalWeight: weight, deltaW: stdpDeltaW(deltaT, params) };
}
