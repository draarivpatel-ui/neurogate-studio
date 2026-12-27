import { simulateHH } from './biophysics.js';

// Number of dose points across the 0% to 100% block sweep, inclusive of both endpoints.
export const DOSE_SWEEP_STEPS = 21;

export const DOSE_CHANNELS = Object.freeze({
  na: Object.freeze({ key: 'na', label: 'TTX Na+ block', factorKey: 'naFactor' }),
  k: Object.freeze({ key: 'k', label: 'TEA K+ block', factorKey: 'kFactor' })
});

function finiteOr(value, fallback) {
  return Number.isFinite(value) ? value : fallback;
}

// Runs the existing Hodgkin-Huxley RK4 engine at each block percentage from 0% to 100% and records
// spike count and peak membrane voltage. The sweep is deterministic: same params, same curve.
// The channel factor is scaled multiplicatively on top of whatever the base params already hold,
// so a sweep from a healthy baseline (factor 1) covers the full 0% to 100% block range.
export function computeDoseResponse(baseParams = {}, options = {}) {
  const channel = DOSE_CHANNELS[options.channel] ? options.channel : 'na';
  const { factorKey } = DOSE_CHANNELS[channel];
  const steps = Math.max(2, Math.min(101, Math.floor(finiteOr(options.steps, DOSE_SWEEP_STEPS))));
  const duration = Math.max(1, finiteOr(options.duration, 90));
  const dt = Math.min(0.1, Math.max(0.001, finiteOr(options.dt, 0.01)));
  const baseFactor = finiteOr(baseParams[factorKey], 1);
  const points = [];
  for (let i = 0; i < steps; i += 1) {
    const blockPct = (i / (steps - 1)) * 100;
    const remaining = 1 - blockPct / 100;
    const params = { ...baseParams, [factorKey]: baseFactor * remaining };
    const sim = simulateHH(params, { duration, dt });
    points.push({
      blockPct: Number(blockPct.toFixed(6)),
      spikeCount: sim.spikeCount,
      maxV: sim.maxV
    });
  }
  return points;
}

// The first block percentage at which the spike count drops to zero, or null when the neuron
// still fires at 100% block. Because the sweep is ordered from 0% upward, the first zero is
// the extinction threshold.
export function findExtinctionThreshold(points) {
  if (!Array.isArray(points)) return null;
  for (const point of points) {
    if (point && point.spikeCount === 0) return point.blockPct;
  }
  return null;
}

// Returns the x-axis label for the dose-response plot. On a non-healthy preset the sweep applies
// additional block on top of the preset baseline, so the axis says so explicitly.
export function doseAxisLabel(channel, presetKey = 'healthy', presetLabel = 'Healthy') {
  const meta = DOSE_CHANNELS[channel] || DOSE_CHANNELS.na;
  const ion = channel === 'k' ? 'K+' : 'Na+';
  if (presetKey === 'healthy') return `${ion} channel block (%)`;
  return `Additional ${ion} block on top of ${presetLabel} preset (%)`;
}

// Describes the extinction threshold in a way that is scientifically clear about the baseline.
// When the neuron is already silenced at 0% additional block (for example the 88% TTX preset),
// the sweep cannot show an extinction event, so the message says so instead of reporting a
// misleading "extinction 0%". The healthy preset keeps the exact "extinction N%" wording.
export function describeExtinctionThreshold(points, channel, presetKey = 'healthy', presetLabel = 'Healthy') {
  const meta = DOSE_CHANNELS[channel] || DOSE_CHANNELS.na;
  if (!Array.isArray(points) || points.length === 0) {
    return `${meta.label}: no sweep data.`;
  }
  const threshold = findExtinctionThreshold(points);
  const first = points[0];
  const alreadySilenced = first.spikeCount === 0;
  if (alreadySilenced && presetKey !== 'healthy') {
    return `Already silenced by ${presetLabel} baseline (0 spikes at 0% extra block).`;
  }
  if (threshold === null) {
    return `${meta.label}: spikes persist even at 100% block. No extinction threshold in this range.`;
  }
  return `${meta.label}: action potentials extinguish at ${threshold}% block (first dose with 0 spikes).`;
}

// A compact text summary of a dose-response sweep for the print sheet and aria labels.
export function summarizeDoseResponse(points, channel) {
  const meta = DOSE_CHANNELS[channel] || DOSE_CHANNELS.na;
  if (!Array.isArray(points) || points.length === 0) {
    return `${meta.label}: no sweep data.`;
  }
  const threshold = findExtinctionThreshold(points);
  const first = points[0];
  const last = points[points.length - 1];
  const thresholdText = threshold === null
    ? 'spikes persist at 100% block'
    : `action potentials extinguish at ${threshold}% block`;
  return `${meta.label}: ${first.spikeCount} spikes and peak ${first.maxV.toFixed(1)} mV at 0% block, ${last.spikeCount} spikes and peak ${last.maxV.toFixed(1)} mV at 100% block, ${thresholdText}.`;
}
