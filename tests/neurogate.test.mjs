import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, existsSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';

import {
  HH_PRESETS,
  IZHIKEVICH_REGIMES,
  compareIzhikevichRegimes,
  hhFICurve,
  hhRates,
  measureHHRestingPotential,
  rk4StepHH,
  simulateHH,
  simulateIzhikevich,
  simulateSTDPWeightEvolution,
  stdpCurve,
  stdpDeltaW
} from '../src/biophysics.js';

import {
  ENERGY_ESTIMATE_DISCLOSURE,
  FEATURE_NAMES,
  NEUROAI_CONSTANTS,
  SIGNAL_CLASSES,
  compareEnergy,
  describeDemoResult,
  describeEnergy,
  describeNoiseRow,
  encodeLatency,
  encodeRate,
  evaluateClassifier,
  evaluateLesionCurve,
  evaluateNoiseSweep,
  fitMinMaxNormalizer,
  generateDataset,
  generateNoisySample,
  generateSyntheticSample,
  noiseLeader,
  noiseShare,
  predictMLP,
  predictSNN,
  regenerateLike,
  selectLesionIndices,
  trainMLP,
  trainSNN,
  zeroAblationFeatureSensitivity
} from '../src/neuroai.js';

import {
  ACTION_CONFIRMATION_MS,
  createActionConfirmation
} from '../src/action_feedback.js';

import {
  DOSE_CHANNELS,
  DOSE_SWEEP_STEPS,
  computeDoseResponse,
  describeExtinctionThreshold,
  doseAxisLabel,
  findExtinctionThreshold,
  summarizeDoseResponse
} from '../src/dose_response.js';

import {
  buildSimUrl,
  decodeSimHash,
  encodeSimHash,
  readSimHash
} from '../src/sim_hash.js';

import {
  DEFAULT_SETTINGS,
  SETTINGS_SCHEMA,
  describeInvalidSettings,
  describeUnreadableSettings,
  isSettingsObject,
  sanitizeSettings
} from '../src/settings_schema.js';

import {
  encodeStateHash,
  isStaleStateHash,
  readStateHash,
  writeSettingsSnapshot
} from '../src/settings_store.js';

import {
  normalizePlotSeries,
  summarizeBarChart,
  summarizeLinePlot,
  summarizeRaster,
  summarizeStdpPairing
} from '../src/plot_a11y.js';

import {
  findMissingDomIds,
  findUndefinedCssTokens
} from '../scripts/check.mjs';

const root = fileURLToPath(new URL('..', import.meta.url));
const dataset = generateDataset({ samplesPerClass: 24 });
const mlp = trainMLP(dataset.train, { epochs: 420 });
const snn = trainSNN(dataset.train, { epochs: 160 });
const cleanSnn = evaluateClassifier(snn, dataset.test);
const cleanAnn = evaluateClassifier(mlp, dataset.test);
const energy = compareEnergy(snn, mlp, dataset.test);

function classMean(classIndex, featureIndex, rows = dataset.train) {
  const selected = rows.filter((sample) => sample.classIndex === classIndex);
  return selected.reduce((sum, sample) => sum + sample.features[featureIndex], 0) / selected.length;
}

// Width of the first spike above a voltage threshold, in ms. Used to measure repolarization speed.
function firstSpikeWidthAboveMs(sim, threshold = 0) {
  let start = null;
  for (let i = 1; i < sim.voltage.length; i += 1) {
    if (sim.voltage[i - 1] < threshold && sim.voltage[i] >= threshold) {
      start = sim.time[i];
      break;
    }
  }
  if (start === null) return 0;
  for (let i = 1; i < sim.voltage.length; i += 1) {
    if (sim.time[i] > start && sim.voltage[i - 1] >= threshold && sim.voltage[i] < threshold) {
      return sim.time[i] - start;
    }
  }
  return 0;
}

test('HH resting potential stays near -65 mV with no injected current', () => {
  const resting = measureHHRestingPotential({}, { duration: 60, dt: 0.01 });
  assert.ok(Math.abs(resting + 65) < 1.0, `resting potential ${resting}`);
});

test('HH model does not spike without injected current', () => {
  const sim = simulateHH({ iExt: 0 }, { duration: 90, dt: 0.01 });
  assert.equal(sim.spikeCount, 0);
});

test('HH action potential peak exceeds +20 mV', () => {
  const sim = simulateHH({ iExt: 10 }, { duration: 90, dt: 0.01 });
  assert.ok(sim.maxV > 20, `peak ${sim.maxV}`);
});

test('HH spike train includes a hyperpolarization undershoot below rest', () => {
  const sim = simulateHH({ iExt: 10 }, { duration: 90, dt: 0.01 });
  assert.ok(sim.postPeakMin < -70, `undershoot ${sim.postPeakMin}`);
});

test('HH healthy preset produces repeated spikes at 10 µA/cm²', () => {
  const sim = simulateHH({ iExt: 10, ...HH_PRESETS.healthy }, { duration: 90, dt: 0.01 });
  assert.ok(sim.spikeCount >= 4, `spike count ${sim.spikeCount}`);
});

test('TTX 88% sodium block eliminates spikes at the same drive', () => {
  const sim = simulateHH({ iExt: 10, ...HH_PRESETS.ttx }, { duration: 90, dt: 0.01 });
  assert.equal(sim.spikeCount, 0);
  assert.ok(sim.maxV < 0, `blocked peak ${sim.maxV}`);
});

test('TEA 65% potassium block broadens the spike and delays repolarization while preserving excitability', () => {
  const healthy = simulateHH({ iExt: 10, ...HH_PRESETS.healthy }, { duration: 90, dt: 0.01 });
  const tea = simulateHH({ iExt: 10, ...HH_PRESETS.tea }, { duration: 90, dt: 0.01 });
  assert.ok(tea.spikeCount > 0);
  assert.ok(tea.maxV > 20);
  const healthyWidth = firstSpikeWidthAboveMs(healthy, 0);
  const teaWidth = firstSpikeWidthAboveMs(tea, 0);
  assert.ok(healthyWidth > 0 && teaWidth > 0, 'both should produce a measurable first spike');
  assert.ok(teaWidth > healthyWidth * 1.3, `TEA spike width ${teaWidth} ms vs healthy ${healthyWidth} ms`);
});

test('hyperexcitable preset fires earlier and peaks higher than healthy at the same drive', () => {
  const healthy = simulateHH({ iExt: 10, ...HH_PRESETS.healthy }, { duration: 90, dt: 0.01 });
  const hyper = simulateHH({ iExt: 10, ...HH_PRESETS.hyperexcitable }, { duration: 90, dt: 0.01 });
  assert.ok(hyper.spikeCount > 0);
  assert.ok(hyper.maxV > 20);
  assert.ok(hyper.firstSpikeTime < healthy.firstSpikeTime, `hyper ${hyper.firstSpikeTime} vs healthy ${healthy.firstSpikeTime}`);
  assert.ok(hyper.maxV > healthy.maxV, `hyper peak ${hyper.maxV} vs healthy ${healthy.maxV}`);
  assert.equal(HH_PRESETS.hyperexcitable.leakFactor, 0.9, 'hyperexcitable preset reduces leak conductance by 10%');
});

test('RK4 timestep convergence keeps first spike time stable', () => {
  const fine = simulateHH({ iExt: 10 }, { duration: 90, dt: 0.01 });
  const coarse = simulateHH({ iExt: 10 }, { duration: 90, dt: 0.02 });
  assert.ok(Math.abs(fine.firstSpikeTime - coarse.firstSpikeTime) < 0.01);
});

test('RK4 timestep convergence keeps spike peak and count stable', () => {
  const fine = simulateHH({ iExt: 10 }, { duration: 90, dt: 0.01 });
  const coarse = simulateHH({ iExt: 10 }, { duration: 90, dt: 0.02 });
  assert.equal(fine.spikeCount, coarse.spikeCount);
  assert.ok(Math.abs(fine.maxV - coarse.maxV) < 0.05);
});

test('HH gating variables remain bounded between zero and one', () => {
  const sim = simulateHH({ iExt: 15 }, { duration: 60, dt: 0.01 });
  for (const gate of ['m', 'h', 'n']) {
    assert.ok(Math.min(...sim.gates[gate]) >= 0);
    assert.ok(Math.max(...sim.gates[gate]) <= 1);
  }
});

test('HH rate equations have finite values near voltage singularities', () => {
  for (const voltage of [-65, -55, -40, 0, 30]) {
    const rates = hhRates(voltage, 1);
    for (const value of Object.values(rates)) assert.ok(Number.isFinite(value));
  }
});

test('single RK4 step returns finite state values', () => {
  const next = rk4StepHH({ v: -65, m: 0.05, h: 0.6, n: 0.32 }, 0.01, { iExt: 10 });
  assert.ok(Object.values(next).every(Number.isFinite));
});

test('rate multiplier acceleration shortens first spike latency', () => {
  const normal = simulateHH({ iExt: 10, q10: 1 }, { duration: 90, dt: 0.01 });
  const warm = simulateHH({ iExt: 10, q10: 2 }, { duration: 90, dt: 0.01 });
  assert.ok(warm.firstSpikeTime < normal.firstSpikeTime);
});

test('HH F-I curve rises with stronger injected current', () => {
  const curve = hhFICurve({}, [6, 10, 20], { duration: 180, dt: 0.02 });
  assert.ok(curve[2].rateHz > curve[1].rateHz);
  assert.ok(curve[1].rateHz >= curve[0].rateHz);
});

test('all five Izhikevich regimes are available with canonical parameters', () => {
  assert.deepEqual(Object.keys(IZHIKEVICH_REGIMES).sort(), ['CH', 'FS', 'IB', 'LTS', 'RS']);
});

test('Izhikevich fast spiking has a higher rate than regular spiking', () => {
  const rs = simulateIzhikevich('RS', { duration: 400 });
  const fs = simulateIzhikevich('FS', { duration: 400 });
  assert.ok(fs.spikeRateHz > rs.spikeRateHz, `${fs.spikeRateHz} vs ${rs.spikeRateHz}`);
});

test('Izhikevich fast spiking has a shorter mean interval than regular spiking', () => {
  const rs = simulateIzhikevich('RS', { duration: 400 });
  const fs = simulateIzhikevich('FS', { duration: 400 });
  assert.ok(fs.meanISI < rs.meanISI);
});

test('Izhikevich chattering produces detected bursts', () => {
  const ch = simulateIzhikevich('CH', { duration: 400 });
  assert.ok(ch.burstCount > 0);
  assert.ok(ch.coefficientVariation > 0.8);
});

test('Izhikevich intrinsically bursting starts with a compact spike cluster', () => {
  const ib = simulateIzhikevich('IB', { duration: 400 });
  assert.ok(ib.isis[0] < 5);
  assert.ok(ib.maxToMinISIRatio > 5);
});

test('Izhikevich regular and fast spiking are more regular than chattering', () => {
  const all = compareIzhikevichRegimes({ duration: 400 });
  assert.ok(all.RS.coefficientVariation < all.CH.coefficientVariation);
  assert.ok(all.FS.coefficientVariation < all.CH.coefficientVariation);
});

test('Izhikevich low-threshold spiking produces a distinct finite train', () => {
  const lts = simulateIzhikevich('LTS', { duration: 400 });
  assert.ok(lts.spikeCount > 5);
  assert.ok(Number.isFinite(lts.spikeRateHz));
  assert.notEqual(lts.spikeRateHz, simulateIzhikevich('RS', { duration: 400 }).spikeRateHz);
});

test('STDP causal pairing produces LTP', () => {
  assert.ok(stdpDeltaW(10) > 0);
});

test('STDP anti-causal pairing produces LTD', () => {
  assert.ok(stdpDeltaW(-10) < 0);
});

test('STDP exactly simultaneous pairing is neutral', () => {
  assert.equal(stdpDeltaW(0), 0);
});

test('STDP positive branch decays exponentially', () => {
  const ratio = stdpDeltaW(20) / stdpDeltaW(10);
  assert.ok(Math.abs(ratio - Math.exp(-0.5)) < 1e-12);
});

test('STDP negative branch decays exponentially', () => {
  const ratio = stdpDeltaW(-20) / stdpDeltaW(-10);
  assert.ok(Math.abs(ratio - Math.exp(-0.5)) < 1e-12);
});

test('STDP magnitude is larger near zero on the causal branch', () => {
  assert.ok(stdpDeltaW(5) > stdpDeltaW(40));
});

test('STDP repeated causal pairings increase synaptic weight', () => {
  const run = simulateSTDPWeightEvolution({ deltaT: 10, repetitions: 30 });
  assert.ok(run.finalWeight > run.weights[0]);
});

test('STDP repeated anti-causal pairings decrease synaptic weight', () => {
  const run = simulateSTDPWeightEvolution({ deltaT: -10, repetitions: 30 });
  assert.ok(run.finalWeight < run.weights[0]);
});

test('STDP curve covers the requested plus and minus 60 ms window', () => {
  const curve = stdpCurve({}, { min: -60, max: 60, step: 1 });
  assert.equal(curve[0].deltaT, -60);
  assert.equal(curve.at(-1).deltaT, 60);
  assert.ok(curve.length >= 120);
});

test('synthetic sample generation is exactly reproducible for the same seed', () => {
  const a = generateSyntheticSample(2, 5, { snrDb: 20 });
  const b = generateSyntheticSample(2, 5, { snrDb: 20 });
  assert.deepEqual(a.features, b.features);
  assert.deepEqual(a.waveform, b.waveform);
  assert.deepEqual(a.spikeTrain, b.spikeTrain);
});

test('different synthetic sample seeds produce different waveforms', () => {
  const a = generateSyntheticSample(0, 0);
  const b = generateSyntheticSample(0, 1);
  assert.notDeepEqual(a.waveform, b.waveform);
});

test('dataset has stratified train and held-out test splits', () => {
  assert.equal(dataset.train.length, 64);
  assert.equal(dataset.test.length, 32);
  for (let classIndex = 0; classIndex < 4; classIndex += 1) {
    assert.equal(dataset.train.filter((sample) => sample.classIndex === classIndex).length, 16);
    assert.equal(dataset.test.filter((sample) => sample.classIndex === classIndex).length, 8);
  }
});

test('synthetic dataset contains the four required scientific classes', () => {
  assert.deepEqual(SIGNAL_CLASSES.map((item) => item.key), [
    'alpha_rest',
    'sleep_spindle',
    'motor_imagery',
    'rhythmic_spike_wave'
  ]);
});

test('waveform dimensions match the configured channels and duration', () => {
  const sample = generateSyntheticSample(0, 0);
  assert.equal(sample.waveform.length, NEUROAI_CONSTANTS.channels);
  assert.equal(sample.waveform[0].length, NEUROAI_CONSTANTS.fs * NEUROAI_CONSTANTS.duration);
});

test('spike train dimensions match the configured neurons and bins', () => {
  const sample = generateSyntheticSample(0, 0);
  assert.equal(sample.spikeTrain.length, NEUROAI_CONSTANTS.neurons);
  assert.equal(sample.spikeTrain[0].length, NEUROAI_CONSTANTS.bins);
});

test('feature extraction returns ten finite interpretable features', () => {
  const sample = generateSyntheticSample(1, 2);
  assert.equal(sample.features.length, FEATURE_NAMES.length);
  assert.equal(sample.features.length, 10);
  assert.ok(sample.features.every(Number.isFinite));
});

test('alpha rest has stronger alpha relative power than spike-wave', () => {
  assert.ok(classMean(0, 0) > classMean(3, 0) + 0.3);
});

test('sleep spindle has stronger sigma relative power than alpha rest', () => {
  assert.ok(classMean(1, 1) > classMean(0, 1) + 0.3);
});

test('motor imagery has stronger mu suppression than alpha rest', () => {
  assert.ok(classMean(2, 4) < classMean(0, 4) - 1.0);
});

test('motor imagery has stronger beta rebound than alpha rest', () => {
  assert.ok(classMean(2, 5) > classMean(0, 5) + 1.0);
});

test('rhythmic spike-wave has stronger 3-4 Hz power than other classes', () => {
  const spikeWave = classMean(3, 2);
  for (const classIndex of [0, 1, 2]) assert.ok(spikeWave > classMean(classIndex, 2) + 0.2);
});

test('lower SNR regeneration changes waveform noise while preserving shape metadata', () => {
  const clean = generateSyntheticSample(0, 0, { snrDb: 30 });
  const noisy = regenerateLike(clean, 0);
  assert.equal(noisy.classIndex, clean.classIndex);
  assert.equal(noisy.sampleIndex, clean.sampleIndex);
  assert.notDeepEqual(noisy.waveform, clean.waveform);
});

test('rate encoding produces deterministic nonzero spike events', () => {
  const mm = fitMinMaxNormalizer(dataset.train);
  const encoded = encodeRate(dataset.test[0].features, mm, NEUROAI_CONSTANTS.snnTimeSteps, 1.2);
  assert.equal(encoded.signal.length, NEUROAI_CONSTANTS.snnTimeSteps);
  assert.ok(encoded.ratesHz.every((rate) => rate >= 20 && rate <= 120));
  assert.ok(encoded.signal.every((row) => row.every((value) => value === 0 || value === 1.2)));
  assert.ok(encoded.inputEvents > 0);
  assert.equal(encoded.inputEvents, encoded.spikeCounts.reduce((a, b) => a + b, 0));
  assert.deepEqual(encoded, encodeRate(dataset.test[0].features, mm, NEUROAI_CONSTANTS.snnTimeSteps, 1.2));
});

test('latency encoding produces one spike per input feature', () => {
  const mm = fitMinMaxNormalizer(dataset.train);
  const encoded = encodeLatency(dataset.test[0].features, mm, NEUROAI_CONSTANTS.snnTimeSteps, 1.2);
  assert.equal(encoded.expectedEvents.reduce((a, b) => a + b, 0), FEATURE_NAMES.length);
  const spikes = encoded.signal.flat().filter((value) => value > 0).length;
  assert.equal(spikes, FEATURE_NAMES.length);
});

test('MLP training converges on the training split', () => {
  const evaluation = evaluateClassifier(mlp, dataset.train);
  assert.ok(evaluation.accuracy >= 0.85, `train accuracy ${evaluation.accuracy}`);
});

test('MLP reaches at least 85 percent held-out test accuracy', () => {
  assert.ok(cleanAnn.accuracy >= 0.85, `test accuracy ${cleanAnn.accuracy}`);
});

test('MLP cross-entropy loss decreases during deterministic training', () => {
  assert.ok(mlp.history.at(-1).loss < mlp.history[0].loss);
  assert.ok(mlp.history.at(-1).accuracy >= mlp.history[0].accuracy);
});

test('SNN training converges on the training split', () => {
  const evaluation = evaluateClassifier(snn, dataset.train);
  assert.ok(evaluation.accuracy >= 0.85, `train accuracy ${evaluation.accuracy}`);
});

test('SNN reaches at least 85 percent held-out test accuracy', () => {
  assert.ok(cleanSnn.accuracy >= 0.85, `test accuracy ${cleanSnn.accuracy}`);
});

test('SNN surrogate training loss decreases during deterministic training', () => {
  assert.ok(snn.history.at(-1).loss < snn.history[0].loss);
  assert.ok(snn.history.at(-1).accuracy >= snn.history[0].accuracy);
});

test('latency-encoded SNN also reaches at least 85 percent test accuracy', () => {
  const latencyModel = trainSNN(dataset.train, { epochs: 160, encoding: 'latency' });
  const evaluation = evaluateClassifier(latencyModel, dataset.test);
  assert.ok(evaluation.accuracy >= 0.85, `latency accuracy ${evaluation.accuracy}`);
});

test('MLP prediction probabilities form a normalized distribution', () => {
  const out = predictMLP(mlp, dataset.test[0].features);
  const total = out.probabilities.reduce((a, b) => a + b, 0);
  assert.ok(Math.abs(total - 1) < 1e-9);
});

test('SNN prediction probabilities form a normalized distribution', () => {
  const out = predictSNN(snn, dataset.test[0].features);
  const total = out.probabilities.reduce((a, b) => a + b, 0);
  assert.ok(Math.abs(total - 1) < 1e-9);
});

test('SNN hidden raster has the configured time and neuron dimensions', () => {
  const out = predictSNN(snn, dataset.test[0].features);
  assert.equal(out.raster.length, NEUROAI_CONSTANTS.snnTimeSteps);
  assert.equal(out.raster[0].length, NEUROAI_CONSTANTS.hiddenSize);
});

test('confusion matrices count every held-out sample exactly once', () => {
  for (const evaluation of [cleanSnn, cleanAnn]) {
    const total = evaluation.confusion.flat().reduce((a, b) => a + b, 0);
    assert.equal(total, dataset.test.length);
  }
});

test('ANN dense MAC count matches the transparent architectural formula', () => {
  const expected = NEUROAI_CONSTANTS.inputSize * NEUROAI_CONSTANTS.hiddenSize + NEUROAI_CONSTANTS.hiddenSize * NEUROAI_CONSTANTS.outputSize;
  assert.equal(energy.ann.meanMacs, expected);
  assert.equal(expected, 224);
});

test('SNN SOP count is positive and spike dependent', () => {
  assert.ok(energy.snn.meanSops > 0);
  assert.equal(energy.snn.meanMacs, 0);
});

test('energy accounting obeys the published picojoule formula', () => {
  assert.ok(Math.abs(energy.ann.meanEnergyPicojoules - energy.ann.meanMacs * 4.6) < 1e-9);
  assert.ok(Math.abs(energy.snn.meanEnergyPicojoules - energy.snn.meanSops * 0.9) < 1e-9);
});

test('energy ratio is exact formula arithmetic on positive finite estimates, not a forced win', () => {
  assert.ok(Number.isFinite(energy.snn.meanEnergyPicojoules) && energy.snn.meanEnergyPicojoules > 0);
  assert.ok(Number.isFinite(energy.ann.meanEnergyPicojoules) && energy.ann.meanEnergyPicojoules > 0);
  assert.ok(Number.isFinite(energy.efficiencyRatio) && energy.efficiencyRatio > 0);
  assert.ok(Math.abs(energy.efficiencyRatio - energy.ann.meanEnergyPicojoules / energy.snn.meanEnergyPicojoules) < 1e-12);
  assert.ok(Math.abs(energy.efficiencyRatio - (energy.ann.meanMacs * 4.6) / (energy.snn.meanSops * 0.9)) < 1e-9);
  // The operation count fact stands on its own: the SNN runs more operations per sample here.
  assert.ok(energy.operationRatio > 1, `operation ratio ${energy.operationRatio}`);
});

test('energy explanation states the operation counts and that the costs are assumed', () => {
  const text = describeEnergy(energy);
  assert.ok(text.includes(energy.snn.meanSops.toFixed(1)));
  assert.ok(text.includes(`${energy.operationRatio.toFixed(2)}x the operation count`));
  assert.match(text, /assumed cost/);
  assert.match(text, /not a hardware measurement/);
});

test('charging membrane leak updates at the MAC cost would erase the estimated energy gap', () => {
  const leakUpdates = NEUROAI_CONSTANTS.snnTimeSteps * NEUROAI_CONSTANTS.hiddenSize;
  assert.equal(leakUpdates, 384);
  assert.ok(energy.snn.meanEnergyPicojoules + leakUpdates * 4.6 > energy.ann.meanEnergyPicojoules);
});

test('noise corrupts both the waveform features and the spike features', () => {
  const clean = generateNoisySample(3, 2, { snrDb: 100 });
  const noisy = generateNoisySample(3, 2, { snrDb: -5 });
  assert.notDeepEqual(noisy.waveform, clean.waveform);
  assert.notDeepEqual(noisy.spikeTrain, clean.spikeTrain);
  for (const index of [2, 6, 7, 8]) assert.notEqual(noisy.features[index], clean.features[index], FEATURE_NAMES[index]);
});

test('waveform and spike corruption match the requested noise share', () => {
  assert.equal(noiseShare(0), 0.5);
  for (const snrDb of [10, 0, -5]) {
    let signal = 0;
    let noise = 0;
    let spikesLost = 0;
    let spikes = 0;
    for (let index = 0; index < 24; index += 1) {
      const clean = generateNoisySample(0, index, { snrDb: 100 });
      const noisy = generateNoisySample(0, index, { snrDb, spikeBackgroundHz: 0 });
      clean.waveform.forEach((row, ch) => row.forEach((value, i) => {
        signal += value ** 2;
        noise += (noisy.waveform[ch][i] - value) ** 2;
      }));
      clean.spikeTrain.forEach((row, n) => row.forEach((value, b) => {
        spikes += value;
        spikesLost += value - noisy.spikeTrain[n][b];
      }));
    }
    assert.ok(Math.abs(noise / (signal + noise) - noiseShare(snrDb)) < 0.02, `waveform share at ${snrDb}`);
    assert.ok(Math.abs(spikesLost / spikes - noiseShare(snrDb)) < 0.02, `spike share at ${snrDb}`);
  }
});

test('noise is reproducible per seed and differs between seeds', () => {
  const make = (noiseSeed) => generateNoisySample(1, 4, { snrDb: 0, noiseSeed });
  assert.deepEqual(make(101), make(101));
  assert.notDeepEqual(make(101).waveform, make(202).waveform);
  assert.notDeepEqual(make(101).spikeTrain, make(202).spikeTrain);
});

test('noise sweep averages five seeds and reports the true range', () => {
  const [row] = evaluateNoiseSweep(snn, mlp, dataset.test, [0]);
  assert.deepEqual(row.runs.map((run) => run.noiseSeed), [...NEUROAI_CONSTANTS.noiseSeeds]);
  assert.equal(row.runs.length, 5);
  for (const key of ['snn', 'ann']) {
    const values = row.runs.map((run) => run[`${key}Accuracy`]);
    assert.ok(Math.abs(row[`${key}Accuracy`] - values.reduce((a, b) => a + b, 0) / 5) < 1e-12);
    assert.deepEqual(row[`${key}Range`], [Math.min(...values), Math.max(...values)]);
  }
});

test('matched noise at -5 dB hurts both networks, including the ordinary ANN', () => {
  const [clean, harsh] = evaluateNoiseSweep(snn, mlp, dataset.test, [30, -5]);
  assert.ok(harsh.snnAccuracy < clean.snnAccuracy - 0.1, `SNN ${harsh.snnAccuracy}`);
  assert.ok(harsh.annAccuracy < clean.annAccuracy - 0.1, `ANN ${harsh.annAccuracy}`);
});

test('noise verdict names a leader only when it wins on every seed', () => {
  const row = (pairs) => ({ snrDb: 0, snnAccuracy: 0.5, annAccuracy: 0.5, runs: pairs.map(([snnAccuracy, annAccuracy]) => ({ snnAccuracy, annAccuracy })) });
  assert.equal(noiseLeader(row([[0.9, 0.8], [0.7, 0.6]])), 'snn');
  assert.equal(noiseLeader(row([[0.8, 0.9], [0.6, 0.7]])), 'ann');
  assert.equal(noiseLeader(row([[0.9, 0.8], [0.6, 0.7]])), 'mixed');
  assert.equal(noiseLeader(row([[0.9, 0.8], [0.7, 0.7]])), 'mixed');
  assert.equal(noiseLeader(row([[0.7, 0.7], [0.8, 0.8]])), 'tie');
  assert.match(describeNoiseRow(row([[0.6, 0.7], [0.8, 0.8]])), /the ANN leads on 1, the SNN leads on 0, and 1 is a tie/);
  assert.match(describeNoiseRow(row([[0.6, 0.7], [0.5, 0.8]])), /The ANN leads on all 2 noise seeds/);
  assert.match(describeNoiseRow(row([[0.9, 0.8], [0.6, 0.7]])), /Across 2 noise seeds the ANN leads on 1, the SNN leads on 1, and 0 are ties/);
});

test('noise sweep returns deterministic rows for all requested SNR values', () => {
  const rows = evaluateNoiseSweep(snn, mlp, dataset.test, [30, 20, 10]);
  assert.equal(rows.length, 3);
  assert.deepEqual(rows.map((row) => row.snrDb), [30, 20, 10]);
});

test('noise sweep keeps clean accuracy at or above the 85 percent target', () => {
  const rows = evaluateNoiseSweep(snn, mlp, dataset.test, [30, 0]);
  assert.ok(rows[0].snnAccuracy >= 0.85);
  assert.ok(rows[0].annAccuracy >= 0.85);
  assert.ok(rows[1].snnAccuracy <= rows[0].snnAccuracy + 1e-12);
  assert.ok(rows[1].annAccuracy <= rows[0].annAccuracy + 1e-12);
});

test('deterministic random lesion curve is monotonic non-increasing for both models', () => {
  const rows = evaluateLesionCurve(snn, mlp, dataset.train, dataset.test, [0, 0.1, 0.2, 0.3, 0.4, 0.5, 0.6], {
    mode: 'random',
    seed: NEUROAI_CONSTANTS.lesionSeed
  });
  for (let i = 1; i < rows.length; i += 1) {
    assert.ok(rows[i].snnAccuracy <= rows[i - 1].snnAccuracy + 1e-12, `SNN increase at ${rows[i].fraction}`);
    assert.ok(rows[i].annAccuracy <= rows[i - 1].annAccuracy + 1e-12, `ANN increase at ${rows[i].fraction}`);
  }
});

test('lesion endpoint degrades accuracy relative to the unlesioned baseline', () => {
  const rows = evaluateLesionCurve(snn, mlp, dataset.train, dataset.test, [0, 0.6], {
    mode: 'random',
    seed: NEUROAI_CONSTANTS.lesionSeed
  });
  assert.ok(rows[1].snnAccuracy < rows[0].snnAccuracy);
  assert.ok(rows[1].annAccuracy < rows[0].annAccuracy);
});

test('top-active ablation selects deterministic high-activity neurons', () => {
  const first = selectLesionIndices(snn, dataset.train, 0.5, 'top-active', 99, 'snn');
  const second = selectLesionIndices(snn, dataset.train, 0.5, 'top-active', 99, 'snn');
  assert.deepEqual(first, second);
  assert.equal(first.length, 8);
});

test('random lesion selection is deterministic for a fixed seed', () => {
  const first = selectLesionIndices(mlp, dataset.train, 0.5, 'random', 123, 'mlp');
  const second = selectLesionIndices(mlp, dataset.train, 0.5, 'random', 123, 'mlp');
  assert.deepEqual(first, second);
  assert.equal(new Set(first).size, first.length);
});

test('zero lesion fraction selects no hidden neurons', () => {
  assert.deepEqual(selectLesionIndices(snn, dataset.train, 0, 'random', 1, 'snn'), []);
  assert.deepEqual(selectLesionIndices(mlp, dataset.train, 0, 'top-active', 1, 'mlp'), []);
});

test('lesioned SNN hidden raster silences selected neurons', () => {
  const lesion = selectLesionIndices(snn, dataset.train, 0.5, 'random', 123, 'snn');
  const out = predictSNN(snn, dataset.test[0].features, { lesionIndices: lesion });
  for (const index of lesion) assert.equal(out.spikeCounts[index], 0);
});

test('zero-ablation feature sensitivity returns one nonnegative value per input feature', () => {
  const rows = zeroAblationFeatureSensitivity(snn, dataset.test.slice(0, 6));
  assert.equal(rows.length, FEATURE_NAMES.length);
  assert.ok(rows.every((row) => row.importance >= 0));
});

test('zero-ablation feature sensitivity changes when hidden neurons are lesioned', () => {
  const lesion = selectLesionIndices(snn, dataset.train, 0.5, 'random', 123, 'snn');
  const intact = zeroAblationFeatureSensitivity(snn, dataset.test.slice(0, 4));
  const lesioned = zeroAblationFeatureSensitivity(snn, dataset.test.slice(0, 4), 'snn', { lesionIndices: lesion });
  assert.notDeepEqual(intact, lesioned);
});

test('plot series normalization keeps value arrays compatible with point arrays', () => {
  const series = normalizePlotSeries([{ name: 'example', values: [2, 4, 8] }]);
  assert.deepEqual(series[0].points, [
    { x: 0, y: 2 },
    { x: 1, y: 4 },
    { x: 2, y: 8 }
  ]);
});

test('line plot accessibility summaries include series names and dynamic ranges', () => {
  const label = summarizeLinePlot([
    { name: 'LIF-SNN', points: [{ x: 0, y: 92.4 }, { x: 10, y: 84.4 }] },
    { name: 'MLP-ANN', points: [{ x: 0, y: 98.1 }, { x: 10, y: 96.9 }] }
  ], {
    ariaTitle: 'Noise sweep accuracy',
    xLabel: 'SNR (dB)',
    yLabel: 'accuracy (%)'
  });
  assert.match(label, /^Noise sweep accuracy\./);
  assert.match(label, /Series LIF-SNN, MLP-ANN/);
  assert.match(label, /SNR \(dB\) runs from 0 to 10/);
  assert.match(label, /accuracy \(%\) runs from 84\.4 to 98\.1/);
  assert.equal(
    summarizeLinePlot([], { ariaTitle: 'Noise sweep accuracy', emptyText: 'Train models for the noise sweep' }),
    'Noise sweep accuracy. Train models for the noise sweep'
  );
});

test('bar and raster accessibility summaries expose dynamic scientific values', () => {
  assert.equal(
    summarizeBarChart([
      { label: 'RS', ariaLabel: 'Regular Spiking (RS)', value: 12 },
      { label: 'FS', ariaLabel: 'Fast Spiking (FS)', value: 31 }
    ], { ariaTitle: 'Izhikevich firing-rate regime comparison', valueUnit: 'Hz' }),
    'Izhikevich firing-rate regime comparison. 2 bars. Highest is Fast Spiking (FS) at 31 Hz. Lowest is Regular Spiking (RS) at 12 Hz.'
  );
  assert.equal(
    summarizeRaster([
      [1, 0, 1],
      [0, 0, 0],
      [1, 1, 0]
    ], { title: 'Synthetic input spike train' }),
    'Synthetic input spike train. 4 spikes across 2 of 3 rows in 3 time bins.'
  );
  assert.equal(
    summarizeRaster([[0, 0], [0, 0]], { title: 'LIF hidden raster' }),
    'LIF hidden raster. No spikes in 2 rows across 2 time bins.'
  );
  assert.equal(
    summarizeRaster([[0, 0], [0, 0]], {
      title: 'LIF hidden raster waits for training',
      emptyText: 'Train both models to activate the hidden raster'
    }),
    'LIF hidden raster waits for training. Train both models to activate the hidden raster. No spikes in 2 rows across 2 time bins.'
  );
});

test('scientific SVG renderers use dynamic image labels instead of presentation semantics', () => {
  const js = readFileSync(join(root, 'app.js'), 'utf8');
  const html = readFileSync(join(root, 'index.html'), 'utf8');
  assert.equal(js.includes("role: 'presentation'"), false);
  assert.match(js, /options\.ariaLabel \|\| summarizeLinePlot/);
  assert.match(js, /options\.ariaLabel \|\| summarizeBarChart/);
  assert.match(js, /options\.ariaLabel \|\| summarizeRaster/);
  assert.equal((js.match(/appendSvgTitle\(svg, accessibilityLabel\)/g) || []).length, 3);
  assert.equal(js.includes("'aria-label': accessibilityLabel"), false, 'plots should not duplicate the title text in a matching aria-label');
  assert.match(js, /titleNode\.setAttribute\('id', titleId\)/);
  assert.match(js, /svg\.setAttribute\('aria-labelledby', titleId\)/);
  for (const id of [
    'voltagePlot', 'statePlot', 'stdpPlot', 'stdpWeightPlot', 'fiPlot', 'regimePlot',
    'waveformPlot', 'inputRasterPlot', 'hiddenRasterPlot', 'lossPlot', 'noiseSweepPlot', 'lesionCurvePlot'
  ]) {
    assert.equal(new RegExp(`<div id="${id}"[^>]*role=`).test(html), false, `${id} should not nest a static image role around its SVG`);
  }
});

test('firing rate plot accessibility names use full regime labels', () => {
  const js = readFileSync(join(root, 'app.js'), 'utf8');
  assert.equal(js.includes('${appState.izh.regime} firing rate'), false, 'raw regime key should not leak into accessible plot names');
  assert.match(js, /IZHIKEVICH_REGIMES\[appState\.izh\.regime\]\.label\} firing rate curve/);
  assert.match(js, /IZHIKEVICH_REGIMES\[appState\.izh\.regime\]\.label\} firing rate`,/);
  assert.match(js, /label: key,\s*ariaLabel: `\$\{IZHIKEVICH_REGIMES\[key\]\.label\} \(\$\{key\}\)`,/);
  assert.match(js, /label\.textContent = row\.label/);
});

function createActionConfirmationHarness() {
  const classes = new Set();
  const button = {
    textContent: 'Save lab',
    classList: {
      add: (name) => classes.add(name),
      remove: (name) => classes.delete(name),
      contains: (name) => classes.has(name)
    }
  };
  const timers = new Map();
  const cleared = [];
  let nextTimer = 0;
  const confirmAction = createActionConfirmation(button, {
    setTimer: (callback, ms) => {
      nextTimer += 1;
      timers.set(nextTimer, { callback, ms });
      return nextTimer;
    },
    clearTimer: (timer) => {
      cleared.push(timer);
      timers.delete(timer);
    }
  });
  return { button, timers, cleared, confirmAction };
}

test('visible action confirmation flashes and restores on a deterministic timer', () => {
  const { button, timers, cleared, confirmAction } = createActionConfirmationHarness();

  confirmAction('Saved');
  assert.equal(button.textContent, 'Saved');
  assert.equal(button.classList.contains('action-confirmed'), true);
  assert.deepEqual([...timers.values()].map((row) => row.ms), [ACTION_CONFIRMATION_MS]);
  const [firstTimer] = timers.keys();

  confirmAction('Saved');
  assert.deepEqual(cleared, [firstTimer]);
  assert.equal(timers.size, 1);
  const [activeTimer] = timers.values();
  activeTimer.callback();
  assert.equal(button.textContent, 'Save lab');
  assert.equal(button.classList.contains('action-confirmed'), false);
});

test('successful save followed by an immediate failure resets visible confirmation', () => {
  const { button, timers, cleared, confirmAction } = createActionConfirmationHarness();
  assert.equal(typeof confirmAction.reset, 'function');

  confirmAction('Saved');
  assert.equal(button.textContent, 'Saved');
  assert.equal(button.classList.contains('action-confirmed'), true);
  const [activeTimer] = timers.keys();

  const saved = writeSettingsSnapshot({
    setItem() {
      throw new Error('QuotaExceeded');
    }
  }, 'settings-key', { theme: 'dark' });
  if (saved) {
    confirmAction('Saved');
  } else {
    confirmAction.reset();
  }

  assert.equal(saved, false);
  assert.deepEqual(cleared, [activeTimer]);
  assert.equal(timers.size, 0);
  assert.equal(button.textContent, 'Save lab');
  assert.equal(button.classList.contains('action-confirmed'), false);
});

test('failed localStorage.setItem returns false and suppresses save success feedback', () => {
  let writeAttempts = 0;
  const failures = [];
  const failingLocalStorage = {
    setItem() {
      writeAttempts += 1;
      throw new Error('QuotaExceeded');
    }
  };
  const failed = writeSettingsSnapshot(failingLocalStorage, 'settings-key', { theme: 'dark' }, (error) => failures.push(error.message));
  assert.equal(failed, false);
  assert.equal(writeAttempts, 1);
  assert.deepEqual(failures, ['QuotaExceeded']);

  const writes = [];
  const saved = writeSettingsSnapshot({
    setItem(key, value) {
      writes.push([key, value]);
    }
  }, 'settings-key', { theme: 'dark' }, () => {
    throw new Error('failure callback should not run');
  });
  assert.equal(saved, true);
  assert.deepEqual(writes, [['settings-key', '{"theme":"dark"}']]);

  const js = readFileSync(join(root, 'app.js'), 'utf8');
  assert.match(js, /return writeSettingsSnapshot\(localStorage, STORAGE_KEY, collectSettings\(\), announceStorageUnavailable\)/);
  assert.match(js, /dom\.saveButton\.addEventListener\('click', \(\) => \{\s*if \(persistSettings\(\)\) \{\s*confirmSaveAction\('Saved'\);\s*announce\('Lab settings saved locally in this browser\.'\);\s*\} else \{\s*confirmSaveAction\.reset\(\);\s*\}\s*\}\);/);
});

test('save and bookmark actions pair live announcements with visible button feedback', () => {
  const js = readFileSync(join(root, 'app.js'), 'utf8');
  const css = readFileSync(join(root, 'styles.css'), 'utf8');
  const html = readFileSync(join(root, 'index.html'), 'utf8');
  assert.match(js, /confirmSaveAction\('Saved'\)/);
  assert.match(js, /confirmBookmarkAction\('Bookmarked'\)/);
  assert.match(js, /dom\.liveStatus\.textContent = message/);
  assert.match(js, /dom\.liveStatus\.textContent = ''/);
  const delayMatch = js.match(/dom\.liveStatus\.textContent = message;\s*\},\s*(\d+)\)/);
  assert.ok(delayMatch, 'live-region re-announcement uses a millisecond timer');
  assert.ok(Number(delayMatch[1]) >= 50 && Number(delayMatch[1]) <= 100, 're-announcement delay stays in the reliable 50 to 100 ms range');
  assert.equal(/announcementFrame/.test(js), false, 'single-frame re-announcement is too fragile to keep');
  assert.match(css, /\.button\.action-confirmed,/);
  assert.match(css, /\.button\.action-confirmed:hover:not\(:disabled\)/);
  assert.match(html, /id="liveStatus" class="sr-only" aria-live="polite"/);
});

function schemaFields(schema = SETTINGS_SCHEMA, prefix = '') {
  return Object.entries(schema).flatMap(([key, spec]) => {
    const path = prefix ? `${prefix}.${key}` : key;
    return spec.kind ? [{ path, spec }] : schemaFields(spec, path);
  });
}

const customState = {
  neuronModel: 'izh',
  hh: { preset: 'tea', iExt: 12.5, gNa: 80, gK: 20.5, gL: 0.2, q10: 1.5, naBlockPct: 30, kBlockPct: 45 },
  izh: { regime: 'CH', current: 3.5 },
  stdp: { deltaT: -25, repetitions: 115 },
  decoder: { sampleClass: 3, sampleIndex: 23, snrDb: -5, encoding: 'latency', lesionFraction: 0.55, lesionMode: 'top-active' },
  theme: 'light'
};

test('default settings satisfy their own schema and keep the bookmark key order', () => {
  const { settings, invalidFields } = sanitizeSettings(DEFAULT_SETTINGS);
  assert.deepEqual(invalidFields, []);
  assert.deepEqual(settings, DEFAULT_SETTINGS);
  assert.deepEqual(Object.keys(settings), ['neuronModel', 'hh', 'izh', 'stdp', 'decoder', 'theme']);
  assert.equal(DEFAULT_SETTINGS.hh.preset, 'healthy');
  assert.equal(DEFAULT_SETTINGS.izh.regime, 'RS');
  assert.equal(DEFAULT_SETTINGS.decoder.sampleClass, 0);
});

test('an unknown Izhikevich regime key falls back to the default regime instead of blanking the lab', () => {
  const { settings, invalidFields } = sanitizeSettings({ neuronModel: 'izh', izh: { regime: 'ZZ' } });
  assert.equal(settings.neuronModel, 'izh');
  assert.equal(settings.izh.regime, 'RS');
  assert.ok(IZHIKEVICH_REGIMES[settings.izh.regime]);
  assert.deepEqual(invalidFields, ['izh.regime']);
  assert.ok(simulateIzhikevich(settings.izh.regime, { duration: 20 }).spikeCount >= 0);
});

test('an out-of-range sample class falls back to the default class, so a sample keeps its true label', () => {
  const { settings, invalidFields, movedFields } = sanitizeSettings(JSON.parse('{"decoder":{"sampleClass":9,"sampleIndex":44}}'));
  assert.equal(settings.decoder.sampleClass, DEFAULT_SETTINGS.decoder.sampleClass);
  assert.equal(settings.decoder.sampleIndex, 23);
  assert.deepEqual(invalidFields, ['decoder.sampleClass', 'decoder.sampleIndex']);
  assert.deepEqual(movedFields, ['decoder.sampleIndex']);
  const sample = generateNoisySample(settings.decoder.sampleClass, settings.decoder.sampleIndex);
  assert.equal(sample.classIndex, 0);
  assert.equal(sample.label, 'Alpha Rest');
  assert.equal(sample.label, SIGNAL_CLASSES[sample.classIndex].label);
  for (const value of [-1, 4, 2.5, '2']) {
    assert.equal(sanitizeSettings({ decoder: { sampleClass: value } }).settings.decoder.sampleClass, DEFAULT_SETTINGS.decoder.sampleClass, String(value));
  }
});

test('unknown model, preset, encoding, lesion mode, and theme each fall back to their default', () => {
  const { settings, invalidFields } = sanitizeSettings({
    neuronModel: 'hh2',
    hh: { preset: 'ttx-full' },
    decoder: { encoding: 'ttfs', lesionMode: 'structured' },
    theme: 'sepia'
  });
  assert.equal(settings.neuronModel, 'hh');
  assert.equal(settings.hh.preset, 'healthy');
  assert.ok(HH_PRESETS[settings.hh.preset]);
  assert.equal(settings.decoder.encoding, 'rate');
  assert.equal(settings.decoder.lesionMode, 'random');
  assert.equal(settings.theme, 'dark');
  assert.deepEqual(invalidFields, ['neuronModel', 'hh.preset', 'decoder.encoding', 'decoder.lesionMode', 'theme']);
});

test('slider values outside their range are clamped and off-step values move to the nearest step', () => {
  const { settings, invalidFields, movedFields } = sanitizeSettings({
    hh: { iExt: 500, gNa: 100.6, gK: 10.25, gL: 0, q10: 10 },
    izh: { current: -5 },
    stdp: { deltaT: -60.4, repetitions: 63 },
    decoder: { snrDb: -99, lesionFraction: 0.33 }
  });
  assert.deepEqual(settings.hh, { preset: 'healthy', iExt: 30, gNa: 101, gK: 10.5, gL: 0.1, q10: 3, naBlockPct: 0, kBlockPct: 0 });
  assert.equal(settings.izh.current, 0);
  assert.deepEqual(settings.stdp, { deltaT: -60, repetitions: 65 });
  assert.equal(settings.decoder.snrDb, -5);
  assert.equal(settings.decoder.lesionFraction, 0.35);
  assert.equal(String(settings.decoder.lesionFraction), '0.35');
  assert.deepEqual(invalidFields, [
    'hh.iExt', 'hh.gNa', 'hh.gK', 'hh.gL', 'hh.q10',
    'izh.current', 'stdp.deltaT', 'stdp.repetitions', 'decoder.snrDb', 'decoder.lesionFraction'
  ]);
  assert.deepEqual(movedFields, invalidFields, 'every one of these numbers was moved onto its slider');
  assert.equal(sanitizeSettings({ decoder: { lesionFraction: 0.32 } }).settings.decoder.lesionFraction, 0.3);
  assert.equal(sanitizeSettings({ stdp: { repetitions: 61 } }).settings.stdp.repetitions, 60);
});

test('slider values that are not finite numbers reset to their defaults', () => {
  const { settings, invalidFields } = sanitizeSettings(JSON.parse('{"hh":{"gNa":"80","gK":null,"q10":1e999,"iExt":-1e999}}'));
  assert.deepEqual(settings.hh, DEFAULT_SETTINGS.hh);
  assert.deepEqual(invalidFields, ['hh.iExt', 'hh.gNa', 'hh.gK', 'hh.q10'], 'fields are reported in schema order');
  assert.equal(sanitizeSettings({ decoder: { sampleClass: true } }).settings.decoder.sampleClass, 0);
  assert.equal(sanitizeSettings({ decoder: { sampleClass: NaN } }).settings.decoder.sampleClass, 0);
});

test('absent settings take their defaults without being reported, but a malformed group is reported', () => {
  const partial = sanitizeSettings({ neuronModel: 'izh' });
  assert.deepEqual(partial.invalidFields, []);
  assert.equal(partial.settings.neuronModel, 'izh');
  assert.deepEqual(partial.settings.hh, DEFAULT_SETTINGS.hh);
  assert.deepEqual(sanitizeSettings({ hh: null }).invalidFields, ['hh']);
  assert.deepEqual(sanitizeSettings({ hh: 'healthy', decoder: [] }).invalidFields, ['hh', 'decoder']);
});

test('input that is not a settings object yields the defaults and never throws', () => {
  for (const input of [null, undefined, 'settings', 42, true, [], [{ neuronModel: 'izh' }]]) {
    assert.equal(isSettingsObject(input), false);
    assert.deepEqual(sanitizeSettings(input), { settings: DEFAULT_SETTINGS, invalidFields: [], movedFields: [] });
  }
  assert.equal(isSettingsObject({}), true);
  assert.equal(isSettingsObject(Object.create(null)), true);
});

test('unknown keys are dropped and cannot change object prototypes', () => {
  const crafted = JSON.parse('{"__proto__":{"polluted":true},"hh":{"__proto__":{"polluted":true},"iExt":5,"naFactor":0},"extra":1}');
  const { settings, invalidFields } = sanitizeSettings(crafted);
  assert.deepEqual(invalidFields, []);
  assert.equal(settings.extra, undefined);
  assert.deepEqual(Object.keys(settings.hh), Object.keys(DEFAULT_SETTINGS.hh));
  assert.equal(Object.getPrototypeOf(settings.hh), Object.prototype);
  assert.equal(Object.getPrototypeOf(settings), Object.prototype);
  assert.equal({}.polluted, undefined);
});

test('a valid custom state round-trips exactly and re-encodes to the same bookmark', () => {
  const { settings, invalidFields } = sanitizeSettings(JSON.parse(JSON.stringify(customState)));
  assert.deepEqual(invalidFields, []);
  assert.deepEqual(settings, customState);
  assert.equal(encodeStateHash(settings), encodeStateHash(customState));
});

test('every sanitized field is a value its control accepts, whatever it was given', () => {
  let seed = 20261227;
  const next = (limit) => {
    seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
    return seed % limit;
  };
  const nasty = [undefined, null, true, false, '', 'ZZ', 'RS', 'rate', 0, -0, -1, 0.5, 7, 99, 1e308, -1e308, NaN, Infinity, [], {}, { label: 'x' }, '<img>'];
  for (let round = 0; round < 300; round += 1) {
    const input = {};
    for (const { path, spec } of schemaFields()) {
      const [group, key] = path.split('.');
      if (group) {
        input[group] = input[group] || {};
        input[group][key] = nasty[next(nasty.length)];
      } else {
        input[key] = nasty[next(nasty.length)];
      }
    }
    const { settings } = sanitizeSettings(input);
    for (const { path, spec } of schemaFields()) {
      const value = path.includes('.') ? settings[path.split('.')[0]][path.split('.')[1]] : settings[path];
      if (spec.kind === 'choice') {
        assert.ok(spec.allowed.includes(value), `${path} accepted ${String(value)} in round ${round}`);
      } else {
        assert.ok(Number.isFinite(value), `${path} is not finite in round ${round}`);
        assert.ok(value >= spec.min && value <= spec.max, `${path} left its range in round ${round}`);
        const steps = (value - spec.min) / spec.step;
        assert.ok(Math.abs(steps - Math.round(steps)) < 1e-9, `${path} is off its step in round ${round}`);
      }
    }
  }
});

test('settings notices name the source and say whether each invalid setting was reset or moved', () => {
  assert.equal(describeInvalidSettings('bookmark', ['izh.regime']), 'The bookmark held 1 invalid setting, which was reset to its default.');
  assert.equal(
    describeInvalidSettings('bookmark', ['izh.regime', 'hh.preset']),
    'The bookmark held 2 invalid settings, which were reset to their defaults.'
  );
  assert.equal(
    describeInvalidSettings('saved lab state', ['hh.iExt'], ['hh.iExt']),
    'The saved lab state held 1 invalid setting, which was moved to the nearest allowed value.'
  );
  assert.equal(
    describeInvalidSettings('saved lab state', ['hh.iExt', 'stdp.repetitions'], ['hh.iExt', 'stdp.repetitions']),
    'The saved lab state held 2 invalid settings, which were moved to the nearest allowed values.'
  );
  assert.equal(
    describeInvalidSettings('bookmark', ['izh.regime', 'decoder.sampleIndex'], ['decoder.sampleIndex']),
    'The bookmark held 2 invalid settings: 1 was reset to its default and 1 was moved to the nearest allowed value.'
  );
  assert.equal(
    describeInvalidSettings('bookmark', ['izh.regime', 'theme', 'decoder.sampleIndex', 'hh.iExt'], ['decoder.sampleIndex', 'hh.iExt']),
    'The bookmark held 4 invalid settings: 2 were reset to their defaults and 2 were moved to the nearest allowed values.'
  );
  assert.equal(describeUnreadableSettings('bookmark'), 'The bookmark could not be read, so the default settings were restored.');
  assert.equal(describeUnreadableSettings('saved lab state'), 'The saved lab state could not be read, so the default settings were restored.');
});

test('state hash helpers read a bookmark, ignore section anchors, and flag only a stale bookmark', () => {
  assert.equal(readStateHash('#state=ab+c/d='), 'ab+c/d=');
  assert.equal(readStateHash('#decoder'), null);
  assert.equal(readStateHash(''), null);
  assert.equal(readStateHash(undefined), null);
  assert.equal(isStaleStateHash('#state=AAAA', 'AAAA'), false);
  assert.equal(isStaleStateHash('#state=AAAA', 'BBBB'), true);
  assert.equal(isStaleStateHash('#decoder', 'BBBB'), false);
  assert.equal(isStaleStateHash('', 'BBBB'), false);
  assert.equal(atob(encodeStateHash(customState)), JSON.stringify(customState));
});

test('page controls declare the same ranges, choices, and defaults as the settings schema', () => {
  const html = readFileSync(join(root, 'index.html'), 'utf8');
  const attributes = (id) => {
    const tag = html.match(new RegExp(`<[a-z]+ id="${id}"([^>]*)>`));
    assert.ok(tag, `${id} is missing from index.html`);
    return Object.fromEntries([...tag[1].matchAll(/([a-z-]+)="([^"]*)"/g)].map(([, name, value]) => [name, value]));
  };
  const optionValues = (id) => {
    const select = html.match(new RegExp(`<select id="${id}">([\\s\\S]*?)</select>`));
    assert.ok(select, `${id} is missing from index.html`);
    return [...select[1].matchAll(/<option value="([^"]*)"/g)].map((match) => match[1]);
  };
  const radioValues = (name) => [...html.matchAll(new RegExp(`<input type="radio" name="${name}" value="([^"]*)"`, 'g'))].map((match) => match[1]);
  const checkedRadio = (name) => [...html.matchAll(new RegExp(`<input type="radio" name="${name}" value="([^"]*)" checked`, 'g'))].map((match) => match[1]);

  const rangeControls = {
    iExt: 'hh.iExt', gNa: 'hh.gNa', gK: 'hh.gK', gL: 'hh.gL', q10: 'hh.q10',
    naBlockPct: 'hh.naBlockPct', kBlockPct: 'hh.kBlockPct',
    izhCurrent: 'izh.current', stdpDt: 'stdp.deltaT', stdpReps: 'stdp.repetitions',
    sampleIndex: 'decoder.sampleIndex', snrControl: 'decoder.snrDb', lesionFraction: 'decoder.lesionFraction'
  };
  for (const [id, path] of Object.entries(rangeControls)) {
    const [group, key] = path.split('.');
    const spec = SETTINGS_SCHEMA[group][key];
    const attrs = attributes(id);
    assert.equal(attrs.type, 'range', id);
    assert.equal(attrs.min, String(spec.min), `${id} min`);
    assert.equal(attrs.max, String(spec.max), `${id} max`);
    assert.equal(attrs.step, String(spec.step), `${id} step`);
    assert.equal(attrs.value, String(spec.fallback), `${id} default`);
  }

  const classSpec = SETTINGS_SCHEMA.decoder.sampleClass;
  assert.deepEqual(optionValues('classSelect'), classSpec.allowed.map(String));
  assert.equal(optionValues('hhPreset')[0], SETTINGS_SCHEMA.hh.preset.fallback);
  assert.deepEqual(optionValues('hhPreset'), [...SETTINGS_SCHEMA.hh.preset.allowed]);
  assert.deepEqual(optionValues('izhRegime'), [...SETTINGS_SCHEMA.izh.regime.allowed]);
  assert.deepEqual(optionValues('encodingSelect'), [...SETTINGS_SCHEMA.decoder.encoding.allowed]);
  assert.deepEqual(radioValues('neuronModel'), [...SETTINGS_SCHEMA.neuronModel.allowed]);
  assert.deepEqual(checkedRadio('neuronModel'), [SETTINGS_SCHEMA.neuronModel.fallback]);
  assert.deepEqual(radioValues('lesionMode'), [...SETTINGS_SCHEMA.decoder.lesionMode.allowed]);
  assert.deepEqual(checkedRadio('lesionMode'), [SETTINGS_SCHEMA.decoder.lesionMode.fallback]);
  assert.match(html, new RegExp(`<html lang="en" data-theme="${DEFAULT_SETTINGS.theme}">`));
});

test('STDP readout names the pairing offset, the pairing count, and the weight change together', () => {
  assert.equal(summarizeStdpPairing(10, 60), 'Delta t = 10 ms, 60 pairings, Delta w = 6.065e-3');
  assert.equal(summarizeStdpPairing(40, 120), 'Delta t = 40 ms, 120 pairings, Delta w = 1.353e-3');
  assert.equal(summarizeStdpPairing(-40, 120), 'Delta t = -40 ms, 120 pairings, Delta w = -1.421e-3');
  const js = readFileSync(join(root, 'app.js'), 'utf8');
  assert.equal((js.match(/stdpValue\.textContent =/g) || []).length, 1, 'the STDP readout has exactly one writer');
});

test('the theme button keeps one label and reports the active theme as its pressed state', () => {
  const html = readFileSync(join(root, 'index.html'), 'utf8');
  const js = readFileSync(join(root, 'app.js'), 'utf8');
  assert.match(html, /<button type="button" id="themeToggle" class="button secondary" aria-pressed="true">Dark theme<\/button>/);
  assert.equal(/themeToggle\.textContent/.test(js), false, 'the theme button label must not change with the state');
  assert.match(js, /dom\.themeToggle\.setAttribute\('aria-pressed', String\(appState\.theme === 'dark'\)\)/);
});

test('print rules keep a bench breakable, pair plots with readouts, and hold tables whole', () => {
  const css = readFileSync(join(root, 'styles.css'), 'utf8');
  const opening = '@media print {';
  const start = css.indexOf(opening);
  assert.ok(start !== -1, 'styles.css has no print block');
  const inner = css.slice(start + opening.length, css.lastIndexOf('}')).replace(/\/\*[\s\S]*?\*\//g, '');
  const rules = [...inner.matchAll(/([^{}]+)\{([^{}]*)\}/g)].map(([, selector, body]) => ({
    selectors: selector.split(',').map((item) => item.trim()).filter(Boolean),
    declarations: Object.fromEntries(body.split(';').map((line) => line.trim()).filter(Boolean).map((line) => {
      const colon = line.indexOf(':');
      return [line.slice(0, colon).trim(), line.slice(colon + 1).trim().replace(' !important', '')];
    }))
  }));
  const declarationsFor = (selector) => Object.assign({}, ...rules.filter((rule) => rule.selectors.includes(selector)).map((rule) => rule.declarations));
  const selectorsWhere = (name, value) => rules.filter((rule) => rule.declarations[name] === value).flatMap((rule) => rule.selectors);

  assert.equal(declarationsFor('.bench-section').display, 'grid');
  assert.equal(declarationsFor('.bench-section')['break-inside'], 'auto', 'a bench that cannot break moves whole to page 2 and leaves page 1 blank');
  assert.equal(declarationsFor('.readout-panel')['grid-column'], 'auto', 'a readout that spans the row leaves the second print column empty');
  assert.equal(declarationsFor('.readout-panel')['grid-row'], 'span 2', 'the readout stands beside both neuron plots');
  for (const selector of ['#biophysics article:has(#stdpPlot)', '#biophysics article:has(#fiPlot)', '#decoder article:has(#snnConfusion)']) {
    assert.equal(declarationsFor(selector)['grid-column'], '1 / -1', `${selector} takes the full row`);
  }
  assert.ok(selectorsWhere('break-inside', 'avoid').includes('table'), 'a confusion table must not split across pages');
  assert.ok(selectorsWhere('break-inside', 'avoid').includes('.panel'), 'a card must not split across pages');
  const hidden = selectorsWhere('display', 'none');
  assert.equal(hidden.includes('.app-header'), false, 'the title prints as the heading of the summary');
  for (const selector of ['.control-panel', '.inline-controls', '.section-actions']) {
    assert.ok(hidden.includes(selector), `${selector} is a screen control`);
  }
  const orders = (prefixes) => rules
    .filter((rule) => rule.selectors.some((selector) => prefixes.some((prefix) => selector.startsWith(prefix))))
    .map((rule) => Number(rule.declarations.order))
    .filter(Number.isInteger)
    .sort((first, second) => first - second);
  assert.deepEqual(orders(['#biophysics article', '.readout-panel']), [1, 2, 3, 4, 5], 'each biophysics card has its own place');
  assert.deepEqual(orders(['#decoder article', '#liveComparison', '#noiseTest', '#lesionCurvePlot']), [1, 2, 3, 4, 5, 6, 7, 8], 'each decoder card has its own place');
});

test('control, warning and print accent colors meet AA contrast', () => {
  const css = readFileSync(join(root, 'styles.css'), 'utf8');
  const channel = (hex, index) => parseInt(hex.slice(index, index + 2), 16) / 255;
  const linear = (value) => value <= 0.04045 ? value / 12.92 : ((value + 0.055) / 1.055) ** 2.4;
  const luminance = (hex) => {
    const r = linear(channel(hex, 1));
    const g = linear(channel(hex, 3));
    const b = linear(channel(hex, 5));
    return 0.2126 * r + 0.7152 * g + 0.0722 * b;
  };
  const ratio = (foreground, background) => {
    const first = luminance(foreground);
    const second = luminance(background);
    return (Math.max(first, second) + 0.05) / (Math.min(first, second) + 0.05);
  };
  const token = (block, name) => block.match(new RegExp(`--${name}: (#[0-9a-fA-F]{6})`))[1];
  const rootBlock = css.match(/:root \{([\s\S]*?)\n\}/)[1];
  const darkBlock = css.match(/html\[data-theme="dark"] \{([\s\S]*?)\n\}/)[1];
  for (const block of [rootBlock, darkBlock]) {
    for (const surface of ['bg', 'surface']) {
      for (const color of ['line-strong', 'accent', 'focus']) {
        assert.ok(ratio(token(block, color), token(block, surface)) >= 3, `${color} on ${surface}`);
      }
    }
    assert.ok(ratio(token(block, 'text'), token(block, 'surface-2')) >= 4.5);
  }
  const lightRatio = ratio(token(rootBlock, 'warning'), token(rootBlock, 'bg'));
  const darkRatio = ratio(token(darkBlock, 'warning'), token(darkBlock, 'bg'));
  const printBlock = css.match(/@media print \{\s*:root,\s*html\[data-theme="dark"] \{([\s\S]*?)\n\s*\}/)[1];
  const printAccentRatio = ratio(token(printBlock, 'accent-contrast'), token(printBlock, 'accent'));
  const printAccentStrongRatio = ratio(token(printBlock, 'accent-contrast'), token(printBlock, 'accent-strong'));
  assert.ok(lightRatio >= 4.5, `light warning contrast ${lightRatio}`);
  assert.ok(darkRatio >= 4.5, `dark warning contrast ${darkRatio}`);
  assert.ok(printAccentRatio >= 4.5, `print accent contrast ${printAccentRatio}`);
  assert.ok(printAccentStrongRatio >= 4.5, `print accent strong contrast ${printAccentStrongRatio}`);
});

const runtimeFiles = ['index.html', 'styles.css', 'app.js', 'src/biophysics.js', 'src/neuroai.js', 'src/plot_a11y.js', 'src/action_feedback.js', 'src/settings_store.js', 'src/settings_schema.js', 'src/dose_response.js', 'src/sim_hash.js'];

test('runtime source files are ASCII clean apart from the micro sign and superscript two unit symbols', () => {
  // µ (U+00B5) and ² (U+00B2) are the only non-ASCII characters the UI renders; any other
  // non-ASCII byte sequence, including UTF-8 mojibake, fails this check.
  const allowedNonAscii = new Set([0x00b5, 0x00b2]);
  for (const file of runtimeFiles) {
    const text = readFileSync(join(root, file), 'utf8');
    for (const char of text) {
      const code = char.codePointAt(0);
      assert.ok(code < 128 || allowedNonAscii.has(code), `${file} contains non-ASCII U+${code.toString(16)}`);
    }
  }
});

test('runtime source files contain no external asset, script, font, or network URL', () => {
  for (const file of runtimeFiles) {
    const text = readFileSync(join(root, file), 'utf8');
    const bannedPatterns = [
      /<script[^>]+src=["']https?:/i,
      /<link[^>]+href=["']https?:/i,
      /@import/i,
      /url\(\s*["']?https?:/i,
      /\bfetch\s*\(/,
      /XMLHttpRequest/,
      /sendBeacon/
    ];
    for (const pattern of bannedPatterns) assert.equal(pattern.test(text), false, `${file} matches ${pattern}`);
    const urls = text.match(/https?:\/\/[^\s"')<>]+/g) || [];
    assert.deepEqual(urls, [], `${file} external URLs ${urls.join(',')}`);
  }
});

test('educational and non-medical boundary is prominent in the HTML', () => {
  const html = readFileSync(join(root, 'index.html'), 'utf8');
  assert.match(html, /Educational and non-medical boundary/);
  assert.match(html, /not a medical device/);
  assert.match(html, /synthetic teaching signals/);
});

test('honest AI disclosure is present in the browser application', () => {
  const html = readFileSync(join(root, 'index.html'), 'utf8');
  assert.match(html, /Honest AI disclosure/);
  assert.match(html, /AI coding tools wrote most of the code and tests\./);
  assert.doesNotMatch(html, /under (?:solo )?human direction/i);
});

test('HTML includes semantic accessibility landmarks', () => {
  const html = readFileSync(join(root, 'index.html'), 'utf8');
  assert.match(html, /<header/);
  assert.match(html, /<nav/);
  assert.match(html, /<main/);
  assert.match(html, /<footer/);
  assert.match(html, /skip-link/);
});

test('HTML includes ARIA live status updates and labelled controls', () => {
  const html = readFileSync(join(root, 'index.html'), 'utf8');
  assert.match(html, /aria-live="polite"/);
  assert.match(html, /for="iExt"/);
  assert.match(html, /aria-label="Neuron controls"/);
});

test('CSS includes visible focus rings, responsive rules, and print rules', () => {
  const css = readFileSync(join(root, 'styles.css'), 'utf8');
  assert.match(css, /:focus-visible/);
  assert.match(css, /@media \(max-width: 820px\)/);
  assert.match(css, /@media print/);
});

test('application includes localStorage, URL hash bookmark, export, and theme code', () => {
  const js = readFileSync(join(root, 'app.js'), 'utf8');
  assert.match(js, /localStorage/);
  assert.match(js, /location\.hash/);
  assert.match(js, /Blob/);
  assert.match(js, /dataset\.theme/);
});

test('guided demo is the only primary button and the title has no line under it', () => {
  const html = readFileSync(join(root, 'index.html'), 'utf8');
  const primary = html.match(/<button[^>]*class="button primary[^>]*>/g) || [];
  assert.equal(primary.length, 1);
  assert.match(primary[0], /id="runDemo"/);
  assert.match(html, /<\/h1>\s*<div class="header-actions"/);
});

test('documents cover impact, the live demo, AI disclosure, the current test count, and contain no em or en dashes', () => {
  for (const file of ['README.md', 'DEVPOST_SUBMISSION_PACK.md']) {
    const text = readFileSync(join(root, file), 'utf8');
    assert.match(text, /^## Potential Impact$/m);
    assert.ok(text.includes('https://aariv.xyz/neurogate-studio/'));
    assert.ok(text.includes('https://youtu.be/YMkPDr59e1U'));
    assert.ok(text.includes('https://github.com/draarivpatel-ui/neurogate-studio'));
    assert.match(text, /AI coding tools wrote most of the code and tests\./);
    assert.doesNotMatch(text, /under (?:solo )?human direction/i);
    assert.equal(/[Dd]evin|[Cc]laude|[Oo]pus|[Ss][Ww][Ee]-2/.test(text), false, `${file} contains a model name`);
    assert.equal(/[\u2013\u2014]/.test(text), false, `${file} contains a dash`);
    assert.match(text, /190 deterministic tests/, `${file} should cite the current 190 test count`);
    assert.equal(/162 deterministic tests/.test(text), false, `${file} still cites the stale 162 test count`);
    assert.match(text, /dose-response/, `${file} should mention the dose-response curves`);
    assert.match(text, /#sim=/, `${file} should mention the #sim= share links`);
    assert.match(text, /lab sheet/, `${file} should mention the print lab sheet`);
  }
});

test('package metadata declares zero runtime and development dependencies', () => {
  const pkg = JSON.parse(readFileSync(join(root, 'package.json'), 'utf8'));
  assert.deepEqual(pkg.dependencies, {});
  assert.deepEqual(pkg.devDependencies, {});
  assert.equal(pkg.type, 'module');
});

test('required project documents exist', () => {
  for (const file of ['README.md', 'DEVPOST_SUBMISSION_PACK.md', 'LICENSE']) {
    assert.equal(existsSync(join(root, file)), true, `${file} missing`);
  }
});

// Regression tests for the judge audit fixes

test('FIX 1: raster panel shows the true signal-to-spikes pipeline with three stages', () => {
  const html = readFileSync(join(root, 'index.html'), 'utf8');
  const js = readFileSync(join(root, 'app.js'), 'utf8');
  assert.match(html, /Signal to spikes pipeline/, 'raster panel title should describe the pipeline');
  assert.match(html, /Recorded Signal \(24-neuron population\) -> 10 Summary Features ->/, 'pipeline strip should show the first stages');
  assert.match(html, /id="pipelineEncodingLabel"/, 'encoding stage should have a dynamic label');
  assert.match(html, /-> SNN Hidden Raster/, 'pipeline strip should end at the hidden raster');
  assert.match(html, /id="encodedRasterPlot"/, 'encoded raster plot container should exist');
  assert.match(html, /raster-grid-three/, 'three-column raster grid should exist');
  assert.match(js, /Recorded Synthetic Signal \(24-neuron population\)/, 'left raster should be labeled as recorded signal');
  assert.match(js, /SNN Hidden Raster/, 'hidden raster should be labeled');
  assert.match(js, /output\.encoded\.signal/, 'encoded signal from forwardSNN should be displayed');
  assert.equal(js.includes("title: 'Synthetic input spike train'"), false, 'misleading input spike train label should be gone');
});

test('P1-2: decoder labels are dynamic across rate and latency encoding', () => {
  const html = readFileSync(join(root, 'index.html'), 'utf8');
  const js = readFileSync(join(root, 'app.js'), 'utf8');
  assert.match(js, /function encodingLabel\(mode\) \{\s*return mode === 'latency' \? 'Latency-Encoded' : 'Rate-Encoded';\s*\}/);
  assert.match(js, /dom\.pipelineEncodingLabel\.textContent = `\$\{encodingLabel\(appState\.decoder\.encoding\)\} Input Spikes`/);
  assert.match(js, /title: `\$\{encodingLabel\(output\.encoded\.mode\)\} Input Spikes/);
  assert.match(js, /title: `\$\{encodingLabel\(appState\.decoder\.encoding\)\} Input Spikes \(waits for training\)`/);
  assert.equal(js.includes("title: `Rate-Encoded Input Spikes ("), false, 'hardcoded Rate-Encoded title should be gone');
});

test('FIX 2: preset effective conductance is displayed next to slider readouts', () => {
  const js = readFileSync(join(root, 'app.js'), 'utf8');
  assert.match(js, /effectiveGNa/, 'effective gNa should be computed');
  assert.match(js, /effectiveGK/, 'effective gK should be computed');
  assert.match(js, /set -> .* effective/, 'readout should show set -> effective pattern');
  assert.match(js, /% Na\+ \$\{direction\}/, 'Na+ block percentage should be shown');
  assert.match(js, /% K\+ \$\{direction\}/, 'K+ block percentage should be shown');
  assert.match(js, /88% of Na\+ channels/, 'guided demo should state 88% block');
});

test('FIX 2: HH preset labels state the exact block percentage', () => {
  assert.match(HH_PRESETS.ttx.label, /88% Na\+ block/);
  assert.match(HH_PRESETS.tea.label, /65% K\+ block/);
  assert.match(HH_PRESETS.hyperexcitable.label, /22% more Na\+, 18% less K\+, 10% less leak/);
  assert.equal(HH_PRESETS.ttx.naFactor, 0.12);
  assert.equal(HH_PRESETS.tea.kFactor, 0.35);
  assert.equal(HH_PRESETS.hyperexcitable.leakFactor, 0.9);
});

test('Izhikevich regimes use the canonical published parameter values', () => {
  const canonical = {
    RS: { a: 0.02, b: 0.2, c: -65, d: 8 },
    FS: { a: 0.1, b: 0.2, c: -65, d: 2 },
    IB: { a: 0.02, b: 0.2, c: -55, d: 4 },
    CH: { a: 0.02, b: 0.2, c: -50, d: 2 },
    LTS: { a: 0.02, b: 0.25, c: -65, d: 2 }
  };
  for (const [key, expected] of Object.entries(canonical)) {
    const regime = IZHIKEVICH_REGIMES[key];
    assert.ok(regime, `${key} regime exists`);
    assert.equal(regime.a, expected.a, `${key} a`);
    assert.equal(regime.b, expected.b, `${key} b`);
    assert.equal(regime.c, expected.c, `${key} c`);
    assert.equal(regime.d, expected.d, `${key} d`);
  }
});

test('Izhikevich post-first-spike minimum is a genuine measured value, not a hardcoded label', () => {
  const sim = simulateIzhikevich('RS', { duration: 350, dt: 0.025 });
  assert.ok(sim.spikeCount > 0);
  assert.ok(Number.isFinite(sim.postFirstSpikeMinV));
  const firstSpikeIndex = sim.time.findIndex((t) => t >= sim.spikes[0]);
  let expected = Infinity;
  for (let i = firstSpikeIndex; i < sim.voltage.length; i += 1) expected = Math.min(expected, sim.voltage[i]);
  assert.equal(sim.postFirstSpikeMinV, expected);
  assert.ok(sim.postFirstSpikeMinV <= sim.params.c + 1e-9, 'post-spike minimum cannot exceed the reset value');
});

test('FIX 3: zero-ablation feature sensitivity evaluates across all 32 test samples from all 4 classes', () => {
  const js = readFileSync(join(root, 'app.js'), 'utf8');
  assert.equal(js.includes('dataset.test.slice(0, 8)'), false, 'should not slice to first 8 samples');
  assert.match(js, /zeroAblationFeatureSensitivity\(appState\.snn, dataset\.test,/, 'SNN sensitivity should use full test set');
  assert.match(js, /zeroAblationFeatureSensitivity\(appState\.mlp, dataset\.test,/, 'ANN sensitivity should use full test set');
  assert.match(js, /Across all \$\{sampleCount\} test samples \(4 classes\)/, 'label should state full coverage');

  const html = readFileSync(join(root, 'index.html'), 'utf8');
  assert.match(html, /Across all 32 test samples \(4 classes\)/, 'HTML meta should state full coverage');
  assert.match(html, /Zero-Ablation Feature Sensitivity/, 'HTML title should use the zero-ablation name');

  const attribution = zeroAblationFeatureSensitivity(snn, dataset.test, 'snn');
  assert.equal(attribution.length, FEATURE_NAMES.length);
  const classes = new Set(dataset.test.map((s) => s.classIndex));
  assert.equal(classes.size, 4, 'test set should contain all 4 classes');
  assert.equal(dataset.test.length, 32, 'test set should have 32 samples');
});

test('P1-1: feature sensitivity bars render zero at zero and expose a dynamic accessible summary', () => {
  const js = readFileSync(join(root, 'app.js'), 'utf8');
  const html = readFileSync(join(root, 'index.html'), 'utf8');
  assert.equal(js.includes('Math.max(1, (rows[index].importance'), false, 'artificial minimum 1% bar width should be gone');
  assert.match(js, /fill\.style\.width = `\$\{\(rows\[index\]\.importance \/ maxValue\) \* 100\}%`/);
  assert.match(js, /dom\.featureAttributionPlot\.setAttribute\('aria-label',/);
  assert.match(js, /Zero-Ablation Feature Sensitivity, absolute change in probability of the true class when each feature is zeroed/);
  assert.match(html, /\|delta P\(true class\)\| when each feature is zeroed/);
  assert.equal(/Feature attribution</.test(html), false, 'old Feature attribution title should be gone');
});

test('FIX 4: MAC energy constant is 4.6 pJ citing Horowitz ISSCC 2014 Table 1.1', () => {
  assert.equal(NEUROAI_CONSTANTS.macPicojoules, 4.6);
  assert.equal(NEUROAI_CONSTANTS.sopPicojoules, 0.9);
  const { formula } = compareEnergy(snn, mlp, dataset.test);
  assert.match(formula, /4\.6 pJ/);
  assert.match(formula, /Horowitz/);
  assert.match(formula, /ISSCC 2014 Table 1\.1/);
  assert.match(formula, /45 nm/);
  const description = describeEnergy(compareEnergy(snn, mlp, dataset.test));
  assert.match(description, /Horowitz, ISSCC 2014 Table 1\.1/);
  assert.match(description, /3\.7 pJ \+ add 0\.9 pJ = 4\.6 pJ MAC/);
});

test('P0-2: every energy result is labeled an idealized FP32 estimate, not the browser implementation energy', () => {
  assert.match(ENERGY_ESTIMATE_DISCLOSURE, /idealized FP32 event-driven hardware estimate/);
  assert.match(ENERGY_ESTIMATE_DISCLOSURE, /not the energy of this dense FP64 browser implementation/);
  assert.match(ENERGY_ESTIMATE_DISCLOSURE, /Encoding, membrane leak, readout, and memory\/data-movement costs are omitted/);
  const { formula } = compareEnergy(snn, mlp, dataset.test);
  assert.ok(formula.includes(ENERGY_ESTIMATE_DISCLOSURE));
  const description = describeEnergy(compareEnergy(snn, mlp, dataset.test));
  assert.ok(description.includes(ENERGY_ESTIMATE_DISCLOSURE));
  const html = readFileSync(join(root, 'index.html'), 'utf8');
  const js = readFileSync(join(root, 'app.js'), 'utf8');
  assert.match(html, /idealized FP32 event-driven hardware estimate/);
  assert.match(html, /not the energy of this dense FP64 browser implementation/);
  assert.match(js, /ENERGY_ESTIMATE_DISCLOSURE/);
  assert.match(js, /energyEstimateType: ENERGY_ESTIMATE_DISCLOSURE/);
});

test('FIX 4: energy formula text in HTML and JS uses 4.6 pJ with the idealized estimate label', () => {
  const html = readFileSync(join(root, 'index.html'), 'utf8');
  const js = readFileSync(join(root, 'app.js'), 'utf8');
  assert.match(html, /MACs x 4\.6/);
  assert.match(js, /MACs x 4\.6/);
  assert.match(html, /idealized FP32 event-driven hardware estimate/);
  assert.equal(/MACs x 3\.7/.test(html), false, 'old 3.7 formula should be gone from HTML');
  assert.equal(/MACs x 3\.7/.test(js), false, 'old 3.7 formula should be gone from JS');
});

test('FIX 4: Q10 slider is relabeled as rate multiplier', () => {
  const html = readFileSync(join(root, 'index.html'), 'utf8');
  const js = readFileSync(join(root, 'app.js'), 'utf8');
  assert.match(html, /Rate multiplier/, 'HTML label should say Rate multiplier');
  assert.equal(/Temperature factor/.test(html), false, 'old Temperature factor label should be gone');
  assert.equal(/Q10<\/output>/.test(html), false, 'old Q10 output label should be gone');
  assert.match(js, /x rate/, 'JS readout should show rate multiplier');
  assert.equal(js.includes(' Q10`'), false, 'old Q10 suffix should be gone from JS');
});

test('docs sync: README and DEVPOST pack cite 4.6 pJ and Horowitz', () => {
  for (const file of ['README.md', 'DEVPOST_SUBMISSION_PACK.md']) {
    const text = readFileSync(join(root, file), 'utf8');
    assert.match(text, /4\.6 pJ/, `${file} should mention 4.6 pJ`);
    assert.match(text, /Horowitz/, `${file} should cite Horowitz`);
    assert.match(text, /ISSCC 2014/, `${file} should cite ISSCC 2014`);
    assert.equal(/3\.7 pJ for a multiply-accumulate/.test(text), false, `${file} should not have old 3.7 MAC cost`);
  }
});

test('docs sync: README describes rate multiplier not Q10 temperature factor', () => {
  const readme = readFileSync(join(root, 'README.md'), 'utf8');
  assert.match(readme, /rate multiplier/, 'README should say rate multiplier');
  assert.equal(/Q10 temperature factor/.test(readme), false, 'README should not say Q10 temperature factor');
});

// Regression tests for the Tough Judge P0 and P1 audit fixes

test('P1-2: Izhikevich measurements use honest dynamic labels and a genuine post-spike minimum', () => {
  const js = readFileSync(join(root, 'app.js'), 'utf8');
  const html = readFileSync(join(root, 'index.html'), 'utf8');
  assert.equal(js.includes("'-65.00 mV initial'"), false, 'hardcoded initial voltage readout should be gone');
  assert.equal(js.includes('Math.min(...sim.voltage)'), false, 'whole-trace minimum should not be labeled as undershoot');
  assert.match(js, /dom\.restingLabel\.textContent = 'Initial voltage'/);
  assert.match(js, /dom\.peakLabel\.textContent = 'Spike threshold'/);
  assert.match(js, /dom\.undershootLabel\.textContent = 'Min V after first spike'/);
  assert.match(js, /sim\.postFirstSpikeMinV/);
  assert.match(js, /dom\.undershootLabel\.textContent = 'Undershoot \(post-peak minimum\)'/);
  assert.match(html, /id="restingLabel"/);
  assert.match(html, /id="peakLabel"/);
  assert.match(html, /id="undershootLabel"/);
});

test('P1-2: HH report and export use the stored parameter snapshot, never mixed state', () => {
  const js = readFileSync(join(root, 'app.js'), 'utf8');
  assert.match(js, /appState\.lastHHParams = sim\.params/);
  assert.equal(/measureHHRestingPotential\(currentHHParams\(\)\)/.test(js), false, 'resting potential must not be recomputed from live controls');
  assert.match(js, /measureHHRestingPotential\(hhParams, \{ duration: 40, dt: 0\.02 \}\)/);
  assert.match(js, /measureHHRestingPotential\(appState\.lastHHParams, \{ duration: 40, dt: 0\.02 \}\)/);
  assert.match(js, /params: appState\.lastHHParams/);
  // Mode switch and reset clear the stored simulations.
  assert.match(js, /appState\.neuronModel = input\.value;\s*\/\/ Clear the previous model's simulations[\s\S]*?appState\.lastHH = null;\s*appState\.lastHHParams = null;\s*appState\.lastIzh = null;/);
  assert.match(js, /function resetBiophysics\(\) \{[\s\S]*?appState\.lastHH = null;\s*appState\.lastHHParams = null;\s*appState\.lastIzh = null;/);
});

test('P1-2: lesion curve shows a current-fraction marker and labels baseline values when a lesion is active', () => {
  const js = readFileSync(join(root, 'app.js'), 'utf8');
  const html = readFileSync(join(root, 'index.html'), 'utf8');
  assert.match(js, /const lesionMarkers = lesionActive \? \[/);
  assert.match(js, /markers: lesionMarkers/);
  assert.match(js, /dom\.lesionBaselineNote\.hidden = !lesionActive/);
  assert.match(js, /dom\.lesionBaselineNote\.hidden = true/);
  assert.match(html, /id="lesionBaselineNote"/);
  assert.match(html, /baseline measurements with no lesion applied/);
});

test('P1-1: spike corruption is labeled as matched corruption fraction with the SNR mapping', () => {
  const js = readFileSync(join(root, 'app.js'), 'utf8');
  const html = readFileSync(join(root, 'index.html'), 'utf8');
  assert.match(js, /\['Matched corruption fraction'\]/);
  assert.match(js, /noiseShare\(row\.snrDb\)/);
  assert.match(html, /matched corruption fraction/);
  assert.match(html, /1 \/ \(1 \+ 10\^\(SNR\/10\)\)/);
  assert.match(describeNoiseRow({ snrDb: 0, snnAccuracy: 0.5, annAccuracy: 0.5, runs: [{ snnAccuracy: 0.5, annAccuracy: 0.5 }] }), /matched corruption fraction 50\.0% of spike bins replaced/);
  assert.equal(noiseShare(0), 0.5);
  assert.ok(Math.abs(noiseShare(10) - 1 / (1 + 10)) < 1e-12);
  assert.ok(Math.abs(noiseShare(-5) - 1 / (1 + 10 ** -0.5)) < 1e-12);
});

test('P1-2: localStorage save failure shows a visible inline notice, not only a screen-reader announcement', () => {
  const js = readFileSync(join(root, 'app.js'), 'utf8');
  assert.match(js, /function announceStorageUnavailable\(\) \{\s*const message = 'Local storage is unavailable in this browser\. Changes are not saved\.';\s*showSettingsNotice\(message\);\s*announce\(message\);\s*\}/);
});

test('P0-1: npm run check validates syntax, DOM ids, and CSS tokens with zero dependencies', () => {
  const pkg = JSON.parse(readFileSync(join(root, 'package.json'), 'utf8'));
  assert.equal(pkg.scripts.check, 'node scripts/check.mjs');
  assert.deepEqual(pkg.dependencies, {});
  assert.deepEqual(pkg.devDependencies, {});
  const html = readFileSync(join(root, 'index.html'), 'utf8');
  const css = readFileSync(join(root, 'styles.css'), 'utf8');
  const runtimeJs = ['app.js', 'src/biophysics.js', 'src/neuroai.js', 'src/plot_a11y.js', 'src/action_feedback.js', 'src/settings_store.js', 'src/settings_schema.js']
    .map((file) => readFileSync(join(root, file), 'utf8'));
  assert.deepEqual(findMissingDomIds(html, runtimeJs), []);
  assert.deepEqual(findUndefinedCssTokens(css, runtimeJs), []);
});

test('P1-2: styles.css defines every token it uses and allows control readout wrapping', () => {
  const css = readFileSync(join(root, 'styles.css'), 'utf8');
  assert.equal(/var\(--border\)/.test(css), false, 'undefined --border token should be gone');
  assert.equal(/var\(--surface-raised\)/.test(css), false, 'undefined --surface-raised token should be gone');
  assert.match(css, /\.pipeline-strip \{[\s\S]*?border: 1px solid var\(--line\);[\s\S]*?background: var\(--surface-2\);/);
  assert.match(css, /\.control-group label,\n\.slider-row label \{\n  display: flex;\n  flex-wrap: wrap;/);
  assert.match(css, /output \{[\s\S]*?white-space: normal;[\s\S]*?overflow-wrap: break-word;/);
});

test('P1-1: derived lesion seeds are documented in README and index.html', () => {
  const readme = readFileSync(join(root, 'README.md'), 'utf8');
  const html = readFileSync(join(root, 'index.html'), 'utf8');
  for (const text of [readme, html]) {
    assert.match(text, /51 \+ 101 = 152/);
    assert.match(text, /51 \+ 202 = 253/);
  }
  assert.equal(NEUROAI_CONSTANTS.lesionSeed, 51);
});

test('P1-1: SNN hidden update is labeled a mean-field activity-gated heuristic, not BPTT through spikes', () => {
  const readme = readFileSync(join(root, 'README.md'), 'utf8');
  const devpost = readFileSync(join(root, 'DEVPOST_SUBMISSION_PACK.md'), 'utf8');
  const html = readFileSync(join(root, 'index.html'), 'utf8');
  const neuroai = readFileSync(join(root, 'src/neuroai.js'), 'utf8');
  for (const text of [readme, devpost, html]) {
    assert.match(text, /mean-field activity-gated heuristic/);
    assert.match(text, /not surrogate-gradient backpropagation through time \(BPTT\) through discrete spikes/);
  }
  assert.match(neuroai, /not surrogate-gradient\s*\n\s*\/\/ backpropagation through time \(BPTT\) through discrete spikes/);
});

test('P1-1: hyperexcitable leak reduction and illustrative TTX/TEA scaling are disclosed in README', () => {
  const readme = readFileSync(join(root, 'README.md'), 'utf8');
  assert.match(readme, /10% less leak/);
  assert.match(readme, /illustrative conductance scaling/);
  const html = readFileSync(join(root, 'index.html'), 'utf8');
  assert.match(html, /Hyperexcitable \(22% more Na\+, 18% less K\+, 10% less leak\)/);
});

test('P1-1: README narrows the Izhikevich comparison claim to firing rate', () => {
  const readme = readFileSync(join(root, 'README.md'), 'utf8');
  assert.equal(/firing-pattern statistics/.test(readme), false, 'README should not claim firing-pattern statistics comparison');
  assert.match(readme, /compares firing rate across the regimes/);
});

// Regression tests for the NeuroAI tough-judge first-place audit fixes

test('AUDIT FIX 1: hero headline states the honest default-run energy result, not a per-operation 5x claim', () => {
  const html = readFileSync(join(root, 'index.html'), 'utf8');
  assert.equal(/5x lower energy per operation/.test(html), false, 'misleading per-operation 5x framing should be gone');
  assert.match(html, /1\.79x more total operations/, 'headline should state the true operation ratio');
  assert.match(html, /2\.85x lower modeled FP32 energy/, 'headline should state the net modeled energy ratio');
  assert.match(html, /ANN holds higher accuracy under noise/, 'headline should note the ANN noise advantage');
  assert.equal(/[\u2013\u2014]/.test(html), false, 'index.html should contain no em or en dashes');
});

test('AUDIT FIX 2: Izhikevich RK4 integrator discloses the fine-step method vs the original forward Euler loop', () => {
  const bio = readFileSync(join(root, 'src/biophysics.js'), 'utf8');
  const readme = readFileSync(join(root, 'README.md'), 'utf8');
  assert.match(bio, /fine-step RK4 \(default dt = 0\.025 ms\)/, 'code comment should name the fine-step RK4 method');
  assert.match(bio, /post-step v >= 30 mV reset/, 'code comment should name the post-step reset');
  assert.match(bio, /0\.5 to 1 ms forward Euler loop/, 'code comment should contrast with the original Euler loop');
  assert.match(readme, /fine-step RK4 \(default `dt = 0\.025 ms`\)/, 'README should name the fine-step RK4 method');
  assert.match(readme, /0\.5 to 1 ms forward Euler loop/, 'README should contrast with the original Euler loop');
  // The integrator itself is unchanged: RK4 with post-step reset at v >= 30.
  const sim = simulateIzhikevich('RS', { duration: 350, dt: 0.025 });
  assert.ok(sim.spikeCount > 0, 'Izhikevich RS regime still spikes with the RK4 integrator');
  assert.equal(sim.dt, 0.025);
});

test('AUDIT FIX 3: channel-group feature variables are named for channel slicing, not temporal slicing', () => {
  const neuroai = readFileSync(join(root, 'src/neuroai.js'), 'utf8');
  assert.equal(/frontPower/.test(neuroai), false, 'frontPower should be renamed');
  assert.equal(/backPower/.test(neuroai), false, 'backPower should be renamed');
  assert.match(neuroai, /lowerChannelGroupPower/, 'lower channel group variable should exist');
  assert.match(neuroai, /upperChannelGroupPower/, 'upper channel group variable should exist');
  assert.match(neuroai, /split the channel axis \(not the time axis\)/, 'comment should clarify channel-axis slicing');
  // Numerical outputs are unchanged: feature extraction still returns 10 finite features.
  const sample = generateSyntheticSample(0, 0);
  assert.equal(sample.features.length, 10);
  assert.ok(sample.features.every(Number.isFinite));
});

test('AUDIT FIX 4: demo bar renders in flow inside the narrated panel so it never overlaps content', () => {
  const js = readFileSync(join(root, 'app.js'), 'utf8');
  const css = readFileSync(join(root, 'styles.css'), 'utf8');
  assert.match(js, /function setDemoBarOpen\(open\)/, 'app.js should define setDemoBarOpen without a floating mode');
  assert.match(js, /target\.appendChild\(dom\.demoBar\)/, 'steps 1-2 should move the bar into the narrated panel');
  assert.match(js, /dom\.noiseTest\.insertBefore\(dom\.demoBar, dom\.noiseSweepPlot\)/, 'step 3 should keep the bar under the noise test heading');
  assert.equal(/demo-bar-open/.test(js), false, 'the floating demo-bar-open body class should be gone from app.js');
  assert.equal(/demo-bar-open/.test(css), false, 'the floating demo-bar-open padding rule should be gone from styles.css');
  assert.equal(/inline-result/.test(js), false, 'the inline-result modifier should be gone from app.js');
  assert.equal(/inline-result/.test(css), false, 'the inline-result modifier should be gone from styles.css');
  const barRule = css.slice(css.indexOf('.demo-bar {')).split('}')[0];
  assert.doesNotMatch(barRule, /position: fixed/, 'the demo bar should no longer be position: fixed');
  assert.doesNotMatch(barRule, /position: absolute/, 'the demo bar should no longer be position: absolute');
});

test('AUDIT FIX 5: 30 dB baseline is labeled near-clean, not simply Clean', () => {
  const html = readFileSync(join(root, 'index.html'), 'utf8');
  const js = readFileSync(join(root, 'app.js'), 'utf8');
  assert.equal(/<th scope="col">Clean<\/th>/.test(html), false, 'bare Clean column header should be gone');
  assert.match(html, /<th scope="col">Near-clean \(30 dB\)<\/th>/, 'column header should say Near-clean (30 dB)');
  assert.match(html, /near-clean \(30 dB\) accuracy values are baseline measurements/, 'lesion baseline note should say near-clean (30 dB)');
  assert.match(js, /SNN near-clean \(30 dB\) accuracy/, 'report label should say near-clean (30 dB)');
  assert.match(js, /ANN near-clean \(30 dB\) accuracy/, 'report label should say near-clean (30 dB)');
  assert.equal(js.includes("['SNN clean accuracy'"), false, 'old report label should be gone');
  assert.equal(js.includes("['ANN clean accuracy'"), false, 'old report label should be gone');
});

test('AUDIT FIX 6: service worker cache is bumped to neurogate-v12 with scoped cleanup preserved', () => {
  const sw = readFileSync(join(root, 'sw.js'), 'utf8');
  assert.match(sw, /const CACHE_VERSION = 'neurogate-v12';/, 'cache version should be neurogate-v12');
  assert.equal(/neurogate-v11/.test(sw), false, 'old neurogate-v11 cache name should be gone');
  assert.match(sw, /const CACHE_PREFIX = 'neurogate-';/, 'cache prefix scoping should be preserved');
  assert.match(sw, /key\.startsWith\(CACHE_PREFIX\) && key !== CACHE_VERSION/, 'scoped cleanup of old neurogate caches should be preserved');
});

test('AUDIT FIX 7: service worker caches only the app shell and falls back to index.html for offline navigations', () => {
  const sw = readFileSync(join(root, 'sw.js'), 'utf8');
  assert.match(sw, /event\.request\.mode === 'navigate'/, 'navigations should be handled in their own branch');
  assert.match(sw, /ignoreSearch: true/, 'navigation cache match should ignore the query string');
  assert.match(sw, /cache\.match\('index\.html'\)/, 'offline navigations should fall back to the cached index.html');
  assert.match(sw, /url\.origin !== self\.location\.origin/, 'cross-origin GETs should not be intercepted');
  assert.match(sw, /APP_SHELL_PATHS\.has\(url\.pathname\)/, 'runtime caching should be restricted to app shell paths');
  assert.match(sw, /caches\.open\(CACHE_VERSION\)/, 'cache lookups should be scoped to the current cache version');
  assert.equal(/caches\.match\(/.test(sw), false, 'the unscoped global caches.match should be gone');
});

test('SW lifecycle: skipWaiting and clients.claim run inside waitUntil, cache.put is awaited, app-shell match ignores search', () => {
  const sw = readFileSync(join(root, 'sw.js'), 'utf8');

  // Cache version is neurogate-v12.
  assert.match(sw, /const CACHE_VERSION = 'neurogate-v12';/);

  // skipWaiting is chained inside install's event.waitUntil, never called bare.
  const installBlock = sw.slice(sw.indexOf("addEventListener('install'"), sw.indexOf("addEventListener('activate'"));
  assert.match(installBlock, /event\.waitUntil\([\s\S]*?self\.skipWaiting\(\)[\s\S]*?\);/, 'skipWaiting must be inside install waitUntil');
  assert.equal(/^\s*self\.skipWaiting\(\);?\s*$/m.test(installBlock), false, 'skipWaiting must not be a bare statement outside waitUntil');

  // clients.claim is chained inside activate's event.waitUntil, never called bare.
  const activateBlock = sw.slice(sw.indexOf("addEventListener('activate'"), sw.indexOf("addEventListener('fetch'"));
  assert.match(activateBlock, /event\.waitUntil\([\s\S]*?self\.clients\.claim\(\)[\s\S]*?\);/, 'clients.claim must be inside activate waitUntil');
  assert.equal(/^\s*self\.clients\.claim\(\);?\s*$/m.test(activateBlock), false, 'clients.claim must not be a bare statement outside waitUntil');

  // Zero origin-wide caches.match() calls; every match goes through a scoped cache object.
  assert.equal(/[^.]caches\.match\(/.test(sw), false, 'no bare caches.match( allowed');
  assert.equal(/(?<!cache\.)caches\.match\(/.test(sw), false, 'no global caches.match( allowed');

  // Both navigation and app-shell cache.match calls use ignoreSearch: true.
  const matchCalls = sw.match(/cache\.match\(event\.request[,)]/g) || [];
  assert.ok(matchCalls.length >= 2, 'both navigation and app-shell branches match event.request');
  assert.match(sw, /cache\.match\(event\.request, \{ ignoreSearch: true \}\)/, 'app-shell match must ignoreSearch');

  // cache.put is awaited inside the respondWith chain, never fire-and-forget.
  assert.equal(/cache\.put\(event\.request, copy\);(?!\s*\.then)/.test(sw), false, 'cache.put must not be fire-and-forget');
  assert.match(sw, /return cache\.put\(event\.request, copy\)\.then\(\(\) => response\);/, 'cache.put must be awaited and return the response');
});

test('AUDIT FIX 8: phone breakpoint raises every interactive control to a 44px touch target', () => {
  const css = readFileSync(join(root, 'styles.css'), 'utf8');
  const mobile = css.slice(css.indexOf('@media (max-width: 820px)'), css.indexOf('@media (forced-colors: active)'));
  assert.match(mobile, /\.header-actions \.button \{[\s\S]*?min-height: 44px;/, 'header buttons should be at least 44px tall');
  assert.match(mobile, /\.primary-nav a \{[\s\S]*?min-height: 44px;/, 'nav links should be at least 44px tall');
  assert.match(mobile, /\.button \{[\s\S]*?min-height: 44px;/, 'buttons should be at least 44px tall');
  assert.match(mobile, /select \{[\s\S]*?min-height: 44px;/, 'selects should be at least 44px tall');
  assert.match(mobile, /input\[type="range"\] \{[\s\S]*?height: 44px;/, 'range inputs should have a 44px touch area');
  assert.match(mobile, /\.segmented-control span \{[\s\S]*?min-height: 44px;/, 'segmented options should be at least 44px tall');
  assert.match(mobile, /\.note-block summary \{[\s\S]*?min-height: 44px;/, 'disclosure summaries should be at least 44px tall');
  assert.equal(/min-height: 34px/.test(mobile), false, 'the old 34px header button height should be gone');
  // v11: anchor targets clear the three-row phone header (about 321px at 390px wide).
  assert.match(mobile, /\.bench-section \{[\s\S]*?scroll-margin-top: 340px;/, 'mobile bench sections should clear the sticky header');
  assert.match(mobile, /\.plot-panel,\s*\.result-block \{[\s\S]*?scroll-margin-top: 340px;/, 'mobile plot panels should clear the sticky header');
  assert.equal(/scroll-margin-top: 190px/.test(mobile), false, 'the stale 190px mobile scroll margin should be gone');
  assert.equal(/scroll-margin-top: 205px/.test(mobile), false, 'the stale 205px mobile scroll margin should be gone');
  // The visual slider track stays thin and centered inside the taller touch area.
  for (const track of ['::-webkit-slider-runnable-track', '::-moz-range-track']) {
    const rule = css.slice(css.indexOf(track)).split('}')[0];
    assert.match(rule, /height: 6px;/, 'the visual track should stay 6px tall');
  }
});

test('AUDIT FIX 9: confusion matrices carry a descriptive caption', () => {
  const js = readFileSync(join(root, 'app.js'), 'utf8');
  const render = js.slice(js.indexOf('function renderConfusionMatrix('), js.indexOf('function renderZeroAblationSensitivity('));
  assert.match(render, /document\.createElement\('caption'\)/, 'renderConfusionMatrix should build a caption element');
  assert.match(render, /caption\.textContent = `\$\{title\} predictions on the held-out test set\./, 'caption should describe the matrix');
  assert.match(render, /table\.appendChild\(caption\)/, 'caption should be attached to the table');
  const css = readFileSync(join(root, 'styles.css'), 'utf8');
  assert.match(css, /\.confusion-table caption \{/, 'styles.css should style the confusion table caption');
});

test('demo compares measured noise accuracy with the separately labeled near-clean energy estimate', () => {
  const [row] = evaluateNoiseSweep(snn, mlp, dataset.test, [0]);
  const summary = describeDemoResult(row, energy);
  assert.match(summary, /At 0 dB, mean accuracy is 84\.4% for the SNN and 96\.9% for the ANN/);
  assert.match(summary, /Estimated FP32 energy at 30 dB \(ANN \/ SNN\) is 2\.85x/);
  const changed = describeDemoResult({ snrDb: -5, snnAccuracy: 0.75, annAccuracy: 0.625 }, { efficiencyRatio: 1.53 });
  assert.match(changed, /-5 dB.*75\.0% for the SNN and 62\.5% for the ANN.*1\.53x/);
});

test('guided noise results precede the method and keep keyboard focus at the evidence', () => {
  const html = readFileSync(join(root, 'index.html'), 'utf8');
  const js = readFileSync(join(root, 'app.js'), 'utf8');
  const css = readFileSync(join(root, 'styles.css'), 'utf8');
  assert.match(html, /id="noiseTestTitle" tabindex="-1">Noise test<\/h3>\s*<div id="demoBar"/);
  assert.match(js, /dom\.noiseTest\.insertBefore\(dom\.demoBar, dom\.noiseSweepPlot\)/);
  const barRule = css.slice(css.indexOf('.demo-bar {')).split('}')[0];
  assert.equal(/position: fixed/.test(barRule), false, 'demo bar should render in flow, not fixed');
  assert.match(html, /id="noiseSweepPlot"[^>]*><\/div>\s*<div id="noiseResult"><\/div>\s*<p [^>]*id="noiseMethod"/);
  assert.match(js, /table\.setAttribute\('aria-describedby', 'noiseMethod'\)/);
  assert.match(js, /caption\.textContent = `Mean and range over \$\{rows\[0\]\.runs\.length\} noise seeds\.`/);
  assert.match(js, /dom\.noiseTestTitle\.focus\(\{ preventScroll: true \}\)/);
});

test('raster titles can wrap outside the clipped SVG without losing the accessible name', () => {
  const js = readFileSync(join(root, 'app.js'), 'utf8');
  const raster = js.slice(js.indexOf('function renderRaster('), js.indexOf('function transpose('));
  assert.match(raster, /appendSvgTitle\(svg, accessibilityLabel\)/);
  assert.match(raster, /title\.className = 'raster-title'/);
  assert.match(raster, /container\.appendChild\(title\)/);
  assert.doesNotMatch(raster, /svg\.appendChild\(title\)/);
});

test('slider tracks use the tested control border color across rendering engines', () => {
  const css = readFileSync(join(root, 'styles.css'), 'utf8');
  for (const track of ['::-webkit-slider-runnable-track', '::-moz-range-track']) {
    const rule = css.slice(css.indexOf(track)).split('}')[0];
    assert.match(rule, /background: var\(--line-strong\)/);
  }
});

test('P1: --line border token meets WCAG 1.4.11 3.0:1 against bg and panel surfaces in both themes', () => {
  const css = readFileSync(join(root, 'styles.css'), 'utf8');
  const channel = (hex, index) => parseInt(hex.slice(index, index + 2), 16) / 255;
  const linear = (value) => value <= 0.04045 ? value / 12.92 : ((value + 0.055) / 1.055) ** 2.4;
  const luminance = (hex) => {
    const r = linear(channel(hex, 1));
    const g = linear(channel(hex, 3));
    const b = linear(channel(hex, 5));
    return 0.2126 * r + 0.7152 * g + 0.0722 * b;
  };
  const ratio = (foreground, background) => {
    const first = luminance(foreground);
    const second = luminance(background);
    return (Math.max(first, second) + 0.05) / (Math.min(first, second) + 0.05);
  };
  const token = (block, name) => block.match(new RegExp(`--${name}: (#[0-9a-fA-F]{6})`))[1];
  const rootBlock = css.match(/:root \{([\s\S]*?)\n\}/)[1];
  const darkBlock = css.match(/html\[data-theme="dark"] \{([\s\S]*?)\n\}/)[1];
  for (const [themeName, block] of [['light', rootBlock], ['dark', darkBlock]]) {
    for (const surface of ['bg', 'surface', 'surface-2']) {
      const lineRatio = ratio(token(block, 'line'), token(block, surface));
      assert.ok(lineRatio >= 3.0, `${themeName} --line on ${surface} is ${lineRatio.toFixed(2)}:1, below 3.0:1`);
    }
    for (const surface of ['bg', 'surface', 'surface-2']) {
      const strongRatio = ratio(token(block, 'line-strong'), token(block, surface));
      assert.ok(strongRatio >= 3.0, `${themeName} --line-strong on ${surface} is ${strongRatio.toFixed(2)}:1, below 3.0:1`);
    }
  }
});

test('P2: Izhikevich voltage plot carries a visible spike-apex disclosure note', () => {
  const html = readFileSync(join(root, 'index.html'), 'utf8');
  const js = readFileSync(join(root, 'app.js'), 'utf8');
  assert.match(html, /id="izhPlotNote" class="formula-note" hidden>Spike peaks are drawn at \+30 mV for display; the underlying state array stores the post-reset value\.</, 'index.html should carry the disclosure note');
  assert.match(js, /izhPlotNote: \$\('izhPlotNote'\)/, 'app.js should reference the note element');
  assert.match(js, /dom\.izhPlotNote\.hidden = false;/, 'Izhikevich bench should show the note');
  assert.match(js, /dom\.izhPlotNote\.hidden = true;/, 'HH bench should hide the note');
  // The note must sit inside the voltage plot panel, after the plot container, not under the heading.
  const panelStart = html.indexOf('aria-labelledby="voltagePlotTitle"');
  const plotDiv = html.indexOf('<div id="voltagePlot"', panelStart);
  const notePos = html.indexOf('id="izhPlotNote"', panelStart);
  const panelEnd = html.indexOf('</article>', panelStart);
  assert.ok(panelStart !== -1 && plotDiv !== -1 && notePos !== -1 && panelEnd !== -1, 'all anchors present');
  assert.ok(plotDiv < notePos && notePos < panelEnd, 'note sits between the plot div and the end of the panel');
});

// Regression tests for the Command Center v9 text, unit symbol, and alignment fixes

test('CC FIX 1: hero headline opens with a plain first sentence and keeps the honest energy numbers', () => {
  const html = readFileSync(join(root, 'index.html'), 'utf8');
  const headline = html.match(/<p class="hero-headline">([\s\S]*?)<\/p>/);
  assert.ok(headline, 'hero headline exists');
  const text = headline[1];
  assert.ok(
    text.startsWith("Break a neuron's ion channels, watch it stop firing, and see when a spiking network saves energy and when it loses accuracy."),
    'headline should open with the plain first sentence'
  );
  for (const needle of [
    '1.79x more total operations',
    '2.85x lower modeled FP32 energy',
    '0.9 pJ per spike event',
    '4.6 pJ per dense multiply-accumulate',
    'SNN',
    'ANN'
  ]) {
    assert.ok(text.includes(needle), `headline should keep ${needle}`);
  }
  assert.equal(/SOPs at|MACs at/.test(text), false, 'jargon-first opener should be gone');
});

test('CC FIX 2: real micro and superscript unit symbols replace ASCII unit text in the UI sources', () => {
  const html = readFileSync(join(root, 'index.html'), 'utf8');
  const js = readFileSync(join(root, 'app.js'), 'utf8');
  for (const [name, text] of [['index.html', html], ['app.js', js]]) {
    assert.ok(text.includes('µA/cm²'), `${name} should render µA/cm²`);
    assert.ok(text.includes('mS/cm²'), `${name} should render mS/cm²`);
    for (const ascii of ['uA/cm^2', 'uA/cm2', 'mS/cm^2', 'mS/cm2']) {
      assert.equal(text.includes(ascii), false, `${name} still contains ASCII ${ascii}`);
    }
  }
});

test('CC FIX 4: service worker cache version is neurogate-v12', () => {
  const sw = readFileSync(join(root, 'sw.js'), 'utf8');
  assert.match(sw, /const CACHE_VERSION = 'neurogate-v12';/);
  assert.equal(/neurogate-v11/.test(sw), false, 'old neurogate-v11 cache name should be gone');
});

// NeuroGate Studio v10: dose-response sweep, #sim= share links, and print lab sheet.

test('dose-response sweep returns the requested number of points spanning 0% to 100% block', () => {
  const points = computeDoseResponse({ iExt: 10 }, { channel: 'na', steps: 21, duration: 90, dt: 0.01 });
  assert.equal(points.length, 21);
  assert.equal(points[0].blockPct, 0);
  assert.equal(points[points.length - 1].blockPct, 100);
  for (const point of points) {
    assert.ok(Number.isFinite(point.blockPct));
    assert.ok(Number.isInteger(point.spikeCount));
    assert.ok(Number.isFinite(point.maxV));
  }
});

test('dose-response sweep is deterministic: same params produce identical curves', () => {
  const a = computeDoseResponse({ iExt: 10 }, { channel: 'na', steps: 11, duration: 90, dt: 0.01 });
  const b = computeDoseResponse({ iExt: 10 }, { channel: 'na', steps: 11, duration: 90, dt: 0.01 });
  assert.deepEqual(a, b);
});

test('TTX Na+ block sweep reduces spike count monotonically toward extinction', () => {
  const points = computeDoseResponse({ iExt: 10 }, { channel: 'na', steps: 21, duration: 90, dt: 0.01 });
  assert.ok(points[0].spikeCount > 0, 'healthy neuron fires at 0% block');
  const threshold = findExtinctionThreshold(points);
  assert.notEqual(threshold, null, 'TTX sweep must reach extinction before 100%');
  assert.ok(threshold > 0 && threshold <= 100);
  // After the threshold, every point has zero spikes.
  for (const point of points) {
    if (point.blockPct >= threshold) assert.equal(point.spikeCount, 0, `at ${point.blockPct}%`);
  }
});

test('TEA K+ block sweep preserves excitability longer than TTX Na+ block', () => {
  const naPoints = computeDoseResponse({ iExt: 10 }, { channel: 'na', steps: 21, duration: 90, dt: 0.01 });
  const kPoints = computeDoseResponse({ iExt: 10 }, { channel: 'k', steps: 21, duration: 90, dt: 0.01 });
  const naThreshold = findExtinctionThreshold(naPoints);
  const kThreshold = findExtinctionThreshold(kPoints);
  assert.notEqual(naThreshold, null);
  // K+ block broadens spikes but the neuron keeps firing at higher block levels than full Na+ block.
  if (kThreshold !== null) {
    assert.ok(kThreshold >= naThreshold, `K threshold ${kThreshold} vs Na threshold ${naThreshold}`);
  }
});

test('extinction threshold is the first block percentage with zero spikes', () => {
  const synthetic = [
    { blockPct: 0, spikeCount: 5, maxV: 40 },
    { blockPct: 25, spikeCount: 3, maxV: 30 },
    { blockPct: 50, spikeCount: 0, maxV: -20 },
    { blockPct: 75, spikeCount: 0, maxV: -30 },
    { blockPct: 100, spikeCount: 0, maxV: -40 }
  ];
  assert.equal(findExtinctionThreshold(synthetic), 50);
  assert.equal(findExtinctionThreshold([]), null);
  assert.equal(findExtinctionThreshold(null), null);
  assert.equal(findExtinctionThreshold([{ blockPct: 0, spikeCount: 3, maxV: 40 }]), null);
});

test('dose-response summary names the channel, endpoints, and extinction threshold', () => {
  const points = computeDoseResponse({ iExt: 10 }, { channel: 'na', steps: 11, duration: 90, dt: 0.01 });
  const summary = summarizeDoseResponse(points, 'na');
  assert.match(summary, /TTX Na\+ block/);
  assert.match(summary, /0% block/);
  assert.match(summary, /100% block/);
  assert.match(summary, /mV/);
  assert.equal(summarizeDoseResponse([], 'na'), 'TTX Na+ block: no sweep data.');
});

test('DOSE_CHANNELS exposes na and k channel metadata', () => {
  assert.equal(DOSE_CHANNELS.na.factorKey, 'naFactor');
  assert.equal(DOSE_CHANNELS.k.factorKey, 'kFactor');
  assert.match(DOSE_CHANNELS.na.label, /TTX/);
  assert.match(DOSE_CHANNELS.k.label, /TEA/);
  assert.ok(DOSE_SWEEP_STEPS >= 2);
});

test('#sim= hash round-trips a valid settings object exactly', () => {
  const encoded = encodeSimHash(customState);
  const decoded = decodeSimHash(encoded);
  assert.deepEqual(decoded, customState);
});

test('#sim= hash payload is URL-safe base64 without padding', () => {
  const encoded = encodeSimHash(customState);
  assert.match(encoded, /^[A-Za-z0-9_-]+$/);
  assert.equal(encoded.includes('='), false);
  assert.equal(encoded.includes('+'), false);
  assert.equal(encoded.includes('/'), false);
});

test('readSimHash extracts the payload and ignores section anchors and state bookmarks', () => {
  const encoded = encodeSimHash(customState);
  assert.equal(readSimHash(`#sim=${encoded}`), encoded);
  assert.equal(readSimHash('#biophysics'), null);
  assert.equal(readSimHash('#decoder'), null);
  assert.equal(readSimHash(''), null);
  assert.equal(readSimHash(undefined), null);
  assert.equal(readSimHash(null), null);
  assert.equal(readSimHash('#state=AAAA'), null);
});

test('buildSimUrl produces a complete shareable URL with the #sim= fragment', () => {
  const url = buildSimUrl('https://example.com/lab/index.html#old', customState);
  assert.match(url, /^https:\/\/example\.com\/lab\/index\.html#sim=[A-Za-z0-9_-]+$/);
  const payload = readSimHash(new URL(url).hash);
  assert.deepEqual(decodeSimHash(payload), customState);
});

test('#sim= decode returns null for empty, oversized, and non-string payloads', () => {
  assert.equal(decodeSimHash(''), null);
  assert.equal(decodeSimHash(null), null);
  assert.equal(decodeSimHash(undefined), null);
  assert.equal(decodeSimHash(42), null);
  assert.equal(decodeSimHash({}), null);
  assert.equal(decodeSimHash('A'.repeat(8193)), null);
});

test('#sim= decode survives 40+ hostile, malformed, XSS, NaN, and oversized fuzz payloads', () => {
  const hostilePayloads = [
    // Empty and whitespace
    '', ' ', '  ', '\t\n',
    // Invalid base64 characters
    '!!!', '<<<>>>', '***===', '###$$$', '%%%^^^',
    // XSS attempts (base64-encoded and raw)
    btoa('<script>alert(1)</script>').replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, ''),
    btoa('<img src=x onerror=alert(1)>').replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, ''),
    btoa('javascript:alert(1)').replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, ''),
    btoa('"><script>alert(1)</script>').replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, ''),
    // Invalid JSON
    btoa('not json at all').replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, ''),
    btoa('{invalid}').replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, ''),
    btoa('{"a":}').replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, ''),
    // Non-object JSON
    btoa('[1,2,3]').replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, ''),
    btoa('"just a string"').replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, ''),
    btoa('42').replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, ''),
    btoa('true').replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, ''),
    btoa('null').replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, ''),
    // NaN and Infinity in JSON
    btoa('{"hh":{"iExt":NaN}}').replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, ''),
    btoa('{"hh":{"iExt":Infinity}}').replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, ''),
    btoa('{"hh":{"iExt":-Infinity}}').replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, ''),
    // Prototype pollution
    btoa('{"__proto__":{"polluted":true}}').replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, ''),
    btoa('{"hh":{"__proto__":{"polluted":true}}}').replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, ''),
    btoa('{"constructor":{"prototype":{"polluted":true}}}').replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, ''),
    // SQL injection patterns
    btoa("'; DROP TABLE users; --").replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, ''),
    btoa("1' OR '1'='1").replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, ''),
    // Path traversal
    btoa('../../../etc/passwd').replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, ''),
    // Null bytes and control characters
    btoa('{"hh":"\u0000\u0001\u0002"}').replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, ''),
    // Oversized nested objects
    btoa(JSON.stringify({ hh: { iExt: 10, nested: { a: { b: { c: { d: 'deep' } } } } } })).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, ''),
    // Wrong types for known fields
    btoa('{"hh":{"iExt":"ten","gNa":[120],"q10":{}}}').replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, ''),
    btoa('{"neuronModel":123,"theme":null}').replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, ''),
    // Extreme numeric values
    btoa('{"hh":{"iExt":1e999,"gNa":-1e999}}').replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, ''),
    btoa('{"decoder":{"sampleIndex":999999,"lesionFraction":-5}}').replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, ''),
    // Unicode beyond Latin1 range (encoded via TextEncoder for btoa safety)
    btoa(String.fromCharCode(...new TextEncoder().encode('{"hh":{"preset":"healthy\u00e9\u00fc"}}'))).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, ''),
    // Very long string values
    btoa(JSON.stringify({ hh: { preset: 'A'.repeat(10000) } })).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, ''),
    // Truncated base64
    encodeSimHash(customState).slice(0, 10),
    // Base64 with standard alphabet characters that should be rejected or handled
    '++++////',
    '====',
    // Double-encoded
    btoa(btoa('{"theme":"dark"}')).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, ''),
    // Valid base64 of valid JSON but with extra unknown top-level keys
    btoa('{"unknown":"value","another":123}').replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '')
  ];

  assert.ok(hostilePayloads.length >= 40, `need 40+ payloads, got ${hostilePayloads.length}`);

  for (const payload of hostilePayloads) {
    let result;
    assert.doesNotThrow(() => {
      result = decodeSimHash(payload);
    }, `decodeSimHash threw on payload: ${String(payload).slice(0, 80)}`);
    // Result must be either null (rejected) or a fully sanitized settings object.
    if (result !== null) {
      assert.ok(isSettingsObject(result), `payload ${String(payload).slice(0, 40)} returned non-object`);
      // Verify the result passes its own schema.
      const { invalidFields } = sanitizeSettings(result);
      assert.deepEqual(invalidFields, [], `payload ${String(payload).slice(0, 40)} produced invalid settings`);
    }
    // Prototype pollution check.
    assert.equal({}.polluted, undefined, 'prototype pollution detected');
  }
});

test('#sim= decode clamps out-of-range values to slider bounds', () => {
  const payload = btoa(JSON.stringify({
    hh: { iExt: 999, naBlockPct: 250, kBlockPct: -50 },
    decoder: { sampleIndex: 999, snrDb: -999 }
  })).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
  const result = decodeSimHash(payload);
  assert.notEqual(result, null);
  assert.equal(result.hh.iExt, 30);
  assert.equal(result.hh.naBlockPct, 100);
  assert.equal(result.hh.kBlockPct, 0);
  assert.equal(result.decoder.sampleIndex, 23);
  assert.equal(result.decoder.snrDb, -5);
});

test('#sim= decode drops unknown keys and never pollutes prototypes', () => {
  const payload = btoa(JSON.stringify({
    __proto__: { polluted: true },
    extra: 'dropped',
    hh: { __proto__: { polluted: true }, iExt: 15, unknownField: 'dropped' }
  })).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
  const result = decodeSimHash(payload);
  assert.notEqual(result, null);
  assert.equal(result.extra, undefined);
  assert.equal(result.hh.unknownField, undefined);
  assert.equal({}.polluted, undefined);
  assert.equal(Object.getPrototypeOf(result), Object.prototype);
  assert.equal(Object.getPrototypeOf(result.hh), Object.prototype);
});

test('v10 UI: index.html carries the dose-response panel, blocker sliders, and share buttons', () => {
  const html = readFileSync(join(root, 'index.html'), 'utf8');
  assert.match(html, /id="dosePlot"/, 'dose plot container');
  assert.match(html, /id="doseMeta"/, 'dose meta output');
  assert.match(html, /id="doseThreshold"/, 'dose threshold note');
  assert.match(html, /id="naBlockPct" type="range" min="0" max="100" step="1" value="0"/, 'TTX block slider');
  assert.match(html, /id="kBlockPct" type="range" min="0" max="100" step="1" value="0"/, 'TEA block slider');
  assert.match(html, /id="naBlockPctValue"/, 'TTX block readout');
  assert.match(html, /id="kBlockPctValue"/, 'TEA block readout');
  assert.match(html, /id="copyLinkButton"/, 'copy experiment link button');
  assert.match(html, /id="printSheetButton"/, 'print lab sheet button');
  assert.match(html, /id="printLabSheet"/, 'print lab sheet section');
  assert.match(html, /id="printSheetBody"/, 'print lab sheet body');
  assert.match(html, /name="doseChannel" value="na" checked/, 'dose channel TTX radio');
  assert.match(html, /name="doseChannel" value="k"/, 'dose channel TEA radio');
});

test('v10 UI: dose-response rendering uses safe DOM construction, never innerHTML with dynamic data', () => {
  const js = readFileSync(join(root, 'app.js'), 'utf8');
  const renderFn = js.slice(js.indexOf('function renderDoseResponse('), js.indexOf('function renderPrintLabSheet('));
  assert.equal(/innerHTML/.test(renderFn), false, 'renderDoseResponse must not use innerHTML');
  assert.match(renderFn, /svgElement\(/, 'renderDoseResponse builds SVG via createElementNS');
  assert.match(renderFn, /textContent =/, 'renderDoseResponse sets text via textContent');
  // WCAG 2.5.5: the SVG plot itself is the interactive slider, not the tiny crowd of dots.
  assert.match(renderFn, /role: 'slider'/, 'the SVG plot exposes slider role');
  assert.match(renderFn, /tabindex: '0'/, 'the SVG plot is focusable');
  assert.match(renderFn, /'aria-valuemin': '0'/, 'slider exposes aria-valuemin');
  assert.match(renderFn, /'aria-valuemax': '100'/, 'slider exposes aria-valuemax');
  assert.match(renderFn, /'aria-valuenow': String\(currentBlock\)/, 'slider exposes aria-valuenow');
  assert.match(renderFn, /addEventListener\('pointerdown'/, 'SVG plot handles pointerdown for click/drag');
  assert.match(renderFn, /addEventListener\('pointermove'/, 'SVG plot handles pointermove for drag');
  assert.match(renderFn, /addEventListener\('keydown'/, 'SVG plot handles keyboard arrows');
  // The 21 data dots are decorative only: no role, no tabindex, pointer-events none.
  assert.equal(/role: 'button'/.test(renderFn), false, 'dose dots must not expose button role (WCAG 2.5.5)');
  assert.equal(/tabindex: '0',\s*\n\s*role:/.test(renderFn), false, 'dose dots must not be focusable (WCAG 2.5.5)');
  assert.match(renderFn, /'pointer-events': 'none'/, 'dose dots are pointer-events none');
  assert.match(renderFn, /'aria-hidden': 'true'/, 'dose dot group is aria-hidden');
});

test('v10 UI: print lab sheet is hidden on screen and shown only when printing the lab sheet', () => {
  const css = readFileSync(join(root, 'styles.css'), 'utf8');
  // Hidden on screen.
  const screenRule = css.slice(css.indexOf('.print-lab-sheet {')).split('}')[0];
  assert.match(screenRule, /display: none/, 'print lab sheet is hidden on screen');
  // Shown in print only when body has the printing-lab-sheet class.
  const printStart = css.indexOf('@media print {');
  assert.ok(printStart !== -1);
  const printCss = css.slice(printStart);
  assert.match(printCss, /body\.printing-lab-sheet \.print-lab-sheet \{[\s\S]*?display: block/, 'lab sheet shows in print mode');
  assert.match(printCss, /body\.printing-lab-sheet main > \*:not\(\.print-lab-sheet\) \{[\s\S]*?display: none/, 'benches hidden in lab sheet print mode');
  assert.match(printCss, /body\.printing-lab-sheet \.app-header/, 'header hidden in lab sheet print mode');
  assert.match(printCss, /body\.printing-lab-sheet \.app-footer/, 'footer hidden in lab sheet print mode');
});

test('v10 UI: app.js wires the copy link, print sheet, hashchange, and dose channel events', () => {
  const js = readFileSync(join(root, 'app.js'), 'utf8');
  assert.match(js, /dom\.copyLinkButton\.addEventListener\('click', copyExperimentLink\)/);
  assert.match(js, /dom\.printSheetButton\.addEventListener\('click'/);
  assert.match(js, /window\.addEventListener\('hashchange'/);
  assert.match(js, /window\.addEventListener\('afterprint'/);
  assert.match(js, /input\[name="doseChannel"\]/);
  assert.match(js, /bindRange\(dom\.naBlockPct, 'hh\.naBlockPct'\)/);
  assert.match(js, /bindRange\(dom\.kBlockPct, 'hh\.kBlockPct'\)/);
  assert.match(js, /renderDoseResponse\(\)/);
  assert.match(js, /renderPrintLabSheet\(\)/);
  assert.match(js, /applySimHash\(location\.hash\)/);
});

test('v10 UI: copy experiment link uses clipboard API and shows accessible confirmation', () => {
  const js = readFileSync(join(root, 'app.js'), 'utf8');
  const fn = js.slice(js.indexOf('async function copyExperimentLink('), js.indexOf('function applySimHash('));
  assert.match(fn, /navigator\.clipboard\.writeText/);
  assert.match(fn, /buildSimUrl\(/);
  assert.match(fn, /confirmCopyLinkAction\('Copied'\)/);
  assert.match(fn, /announce\(/);
  // The confirmation reuses the tested action-confirmed pattern with WCAG AA colors.
  assert.match(js, /const confirmCopyLinkAction = createActionConfirmation\(dom\.copyLinkButton\)/);
});

test('v10 UI: sw.js precaches the new v10 modules', () => {
  const sw = readFileSync(join(root, 'sw.js'), 'utf8');
  assert.match(sw, /'src\/dose_response\.js'/);
  assert.match(sw, /'src\/sim_hash\.js'/);
});

// NeuroGate Studio v10 review fixes: WCAG 2.5.5 touch targets, native Cmd+P print sheet,
// and scientifically clear TTX/TEA preset dose-response labeling.

test('P1 FIX: dose-response SVG is a slider and the 21 dots are non-interactive (WCAG 2.5.5)', () => {
  const js = readFileSync(join(root, 'app.js'), 'utf8');
  const renderFn = js.slice(js.indexOf('function renderDoseResponse('), js.indexOf('const DOSE_QUICK_PRESET_STEPS'));
  // The SVG plot container is the single interactive slider, well over 44x44px at every viewport.
  assert.match(renderFn, /role: 'slider'/);
  assert.match(renderFn, /tabindex: '0'/);
  assert.match(renderFn, /'aria-valuemin': '0'/);
  assert.match(renderFn, /'aria-valuemax': '100'/);
  assert.match(renderFn, /'aria-valuenow': String\(currentBlock\)/);
  assert.match(renderFn, /addEventListener\('pointerdown'/);
  assert.match(renderFn, /addEventListener\('pointermove'/);
  assert.match(renderFn, /addEventListener\('pointerup'/);
  assert.match(renderFn, /addEventListener\('keydown'/);
  assert.match(renderFn, /ArrowLeft/);
  assert.match(renderFn, /ArrowRight/);
  assert.match(renderFn, /Math\.round\(pct \/ 5\) \* 5/, 'pointer x maps to the nearest 5% step');
  // Zero sub-44px interactive elements: the dots carry no role, no tabindex, pointer-events none.
  assert.equal(/role: 'button'/.test(renderFn), false, 'no button role on tiny dots');
  assert.match(renderFn, /'aria-hidden': 'true'/, 'dot group is hidden from assistive tech');
  assert.match(renderFn, /'pointer-events': 'none'/, 'dots are pointer-events none');
});

test('P1 FIX: quick-dose preset buttons are 44x44px minimum and update the live slider', () => {
  const js = readFileSync(join(root, 'app.js'), 'utf8');
  const css = readFileSync(join(root, 'styles.css'), 'utf8');
  const html = readFileSync(join(root, 'index.html'), 'utf8');
  assert.match(html, /id="doseQuickPresets" class="dose-quick-presets" role="group" aria-label="Quick dose presets"/);
  assert.match(js, /const DOSE_QUICK_PRESET_STEPS = \[0, 25, 50, 75, 100\]/);
  assert.match(js, /function renderDoseQuickPresets\(currentBlock\)/);
  assert.match(js, /button\.className = 'button secondary dose-quick-preset'/);
  assert.match(js, /button\.addEventListener\('click', \(\) => snapToDoseBlock\(step\)\)/);
  assert.match(js, /dose-quick-preset-active/, 'active/nearest preset is highlighted');
  assert.match(js, /aria-pressed/, 'preset buttons expose aria-pressed');
  const presetRule = css.slice(css.indexOf('.dose-quick-preset {')).split('}')[0];
  assert.match(presetRule, /min-width: 44px/, 'preset buttons are at least 44px wide');
  assert.match(presetRule, /min-height: 44px/, 'preset buttons are at least 44px tall');
});

test('P2 FIX: beforeprint populates the lab sheet for native Cmd+P, afterprint cleans up', () => {
  const js = readFileSync(join(root, 'app.js'), 'utf8');
  assert.match(js, /window\.addEventListener\('beforeprint', \(\) => \{\s*renderPrintLabSheet\(\);\s*document\.body\.classList\.add\('printing-lab-sheet'\);\s*\}\)/);
  assert.match(js, /window\.addEventListener\('afterprint', \(\) => \{\s*document\.body\.classList\.remove\('printing-lab-sheet'\);\s*\}\)/);
  // The print sheet is also populated on every biophysics and report render so it is never empty.
  const bioFn = js.slice(js.indexOf('function renderBiophysics('), js.indexOf('function renderHHBench('));
  assert.match(bioFn, /renderPrintLabSheet\(\)/, 'renderBiophysics keeps the print sheet populated');
  const reportFn = js.slice(js.indexOf('function renderReport('), js.indexOf('function collectSettings('));
  assert.match(reportFn, /renderPrintLabSheet\(\)/, 'renderReport keeps the print sheet populated');
});

test('P2 FIX: non-healthy presets label the dose axis and baseline-silenced state clearly', () => {
  const js = readFileSync(join(root, 'app.js'), 'utf8');
  const html = readFileSync(join(root, 'index.html'), 'utf8');
  // The axis label helper distinguishes healthy from preset baselines.
  assert.match(js, /doseAxisLabel\(channel, presetKey, preset\.label\)/);
  assert.match(js, /describeExtinctionThreshold\(points, channel, presetKey, preset\.label\)/);
  // The extinction marker is suppressed when the baseline already silences the neuron.
  assert.match(js, /const alreadySilenced = points\[0\]\.spikeCount === 0 && presetKey !== 'healthy'/);
  assert.match(js, /if \(threshold !== null && !alreadySilenced\)/);
});

test('P2 FIX: describeExtinctionThreshold reports baseline-silenced vs extinction clearly', () => {
  // Healthy preset with a real extinction threshold keeps the exact "extinction N%" wording.
  const healthyPoints = [
    { blockPct: 0, spikeCount: 8, maxV: 40 },
    { blockPct: 50, spikeCount: 3, maxV: 20 },
    { blockPct: 75, spikeCount: 0, maxV: -20 },
    { blockPct: 100, spikeCount: 0, maxV: -40 }
  ];
  const healthyText = describeExtinctionThreshold(healthyPoints, 'na', 'healthy', 'Healthy');
  assert.match(healthyText, /extinguish at 75% block/, 'healthy preset reports the exact extinction threshold');
  assert.equal(healthyText.includes('Already silenced'), false, 'healthy preset never claims baseline silencing');

  // TTX preset already silenced at 0% additional block: no misleading "extinction 0%".
  const ttxPoints = [
    { blockPct: 0, spikeCount: 0, maxV: -55 },
    { blockPct: 50, spikeCount: 0, maxV: -60 },
    { blockPct: 100, spikeCount: 0, maxV: -65 }
  ];
  const ttxText = describeExtinctionThreshold(ttxPoints, 'na', 'ttx', 'TTX (88% Na+ block)');
  assert.match(ttxText, /Already silenced by TTX \(88% Na\+ block\) baseline \(0 spikes at 0% extra block\)/);
  assert.equal(ttxText.includes('extinction 0%'), false, 'never reports a confusing extinction 0%');

  // TEA preset still firing at 0% but extinguished later: normal threshold wording.
  const teaPoints = [
    { blockPct: 0, spikeCount: 5, maxV: 35 },
    { blockPct: 80, spikeCount: 0, maxV: -10 },
    { blockPct: 100, spikeCount: 0, maxV: -20 }
  ];
  const teaText = describeExtinctionThreshold(teaPoints, 'k', 'tea', 'TEA (65% K+ block)');
  assert.match(teaText, /extinguish at 80% block/);

  // Spikes persisting at 100% block.
  const persistent = describeExtinctionThreshold(
    [{ blockPct: 0, spikeCount: 3, maxV: 30 }, { blockPct: 100, spikeCount: 1, maxV: 10 }],
    'k', 'healthy', 'Healthy'
  );
  assert.match(persistent, /spikes persist even at 100% block/);

  // Empty sweep.
  assert.equal(describeExtinctionThreshold([], 'na', 'healthy', 'Healthy'), 'TTX Na+ block: no sweep data.');
});

test('P2 FIX: doseAxisLabel distinguishes healthy from preset baselines', () => {
  assert.equal(doseAxisLabel('na', 'healthy', 'Healthy'), 'Na+ channel block (%)');
  assert.equal(doseAxisLabel('k', 'healthy', 'Healthy'), 'K+ channel block (%)');
  assert.equal(
    doseAxisLabel('na', 'ttx', 'TTX (88% Na+ block)'),
    'Additional Na+ block on top of TTX (88% Na+ block) preset (%)'
  );
  assert.equal(
    doseAxisLabel('k', 'tea', 'TEA (65% K+ block)'),
    'Additional K+ block on top of TEA (65% K+ block) preset (%)'
  );
});

test('P1 FIX: print styles hide the quick-dose preset row', () => {
  const css = readFileSync(join(root, 'styles.css'), 'utf8');
  const printStart = css.indexOf('@media print {');
  assert.ok(printStart !== -1);
  const printCss = css.slice(printStart);
  assert.match(printCss, /\.dose-quick-presets \{[\s\S]*?display: none !important/, 'quick presets are hidden in print');
});
