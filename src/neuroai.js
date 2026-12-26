export const NEUROAI_CONSTANTS = Object.freeze({
  seed: 20261227,
  fs: 128,
  duration: 2,
  channels: 4,
  neurons: 24,
  bins: 64,
  inputSize: 10,
  hiddenSize: 16,
  outputSize: 4,
  snnTimeSteps: 24,
  macPicojoules: 4.6,
  sopPicojoules: 0.9,
  cleanSnrDb: 30,
  spikeBackgroundHz: 8,
  noiseSeeds: Object.freeze([101, 202, 303, 404, 505]),
  lesionSeed: 51
});

// Every energy number in the app is this idealized estimate, not a measurement of the browser implementation.
// The per-operation costs come from Horowitz, ISSCC 2014 Table 1.1 (45 nm CMOS). The estimate omits encoding,
// membrane leak, readout, and memory/data-movement costs, and the browser runs dense FP64 arithmetic.
export const ENERGY_ESTIMATE_DISCLOSURE = 'idealized FP32 event-driven hardware estimate (Horowitz, ISSCC 2014 Table 1.1: 45 nm FP32 multiply 3.7 pJ + add 0.9 pJ = 4.6 pJ MAC; 0.9 pJ accumulate SOP), not the energy of this dense FP64 browser implementation. Encoding, membrane leak, readout, and memory/data-movement costs are omitted.';

export const SIGNAL_CLASSES = Object.freeze([
  Object.freeze({ key: 'alpha_rest', label: 'Alpha Rest', band: '8-12 Hz calm occipital rhythm' }),
  Object.freeze({ key: 'sleep_spindle', label: 'Sleep Spindle', band: '12-15 Hz thalamocortical burst' }),
  Object.freeze({ key: 'motor_imagery', label: 'Motor Imagery', band: '9-11 Hz desynchronization plus beta rebound' }),
  Object.freeze({ key: 'rhythmic_spike_wave', label: 'Rhythmic Spike-Wave', band: '3-4 Hz synchronous burst' })
]);

export function makeRng(seed) {
  let a = (seed >>> 0) || 1;
  return function rng() {
    a += 0x6D2B79F5;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export function makeNormalRng(seed) {
  const rng = makeRng(seed);
  let spare = null;
  return function normal() {
    if (spare !== null) {
      const value = spare;
      spare = null;
      return value;
    }
    let u = 0;
    let v = 0;
    while (u === 0) u = rng();
    while (v === 0) v = rng();
    const radius = Math.sqrt(-2 * Math.log(u));
    const angle = 2 * Math.PI * v;
    spare = radius * Math.sin(angle);
    return radius * Math.cos(angle);
  };
}

function finiteOr(value, fallback) {
  return Number.isFinite(value) ? value : fallback;
}

function clamp(value, min, max) {
  return Math.min(max, Math.max(min, value));
}

function mean(values) {
  return values.length ? values.reduce((a, b) => a + b, 0) / values.length : 0;
}

function sampleSeed(baseSeed, classIndex, sampleIndex) {
  return (baseSeed + classIndex * 100003 + sampleIndex * 7919) >>> 0;
}

function makeTimeSeries(length, fs) {
  const t = new Array(length);
  for (let i = 0; i < length; i += 1) t[i] = i / fs;
  return t;
}

function addWaveforms(classIndex, time, channels, rng) {
  const alphaFreq = 9.2 + rng() * 2.2;
  const spindleFreq = 12.4 + rng() * 2.1;
  const muFreq = 9.5 + rng() * 1.4;
  const betaFreq = 18 + rng() * 5;
  const spikeWaveFreq = 3.15 + rng() * 0.7;
  const slowFreq = 1.2 + rng() * 1.5;
  const phase = Array.from({ length: channels }, () => rng() * Math.PI * 2);
  const spindleCenter = 0.82 + rng() * 0.36;
  const spindleWidth = 0.18 + rng() * 0.09;
  const alphaAmp = 10 + rng() * 5;
  const spindleAmp = 11 + rng() * 5;
  const muAmp = 9 + rng() * 4;
  const betaAmp = 5 + rng() * 3;
  const spikeAmp = 24 + rng() * 9;
  const data = Array.from({ length: channels }, () => new Array(time.length).fill(0));
  for (let ch = 0; ch < channels; ch += 1) {
    for (let i = 0; i < time.length; i += 1) {
      const t = time[i];
      let value = 1.1 * Math.sin(2 * Math.PI * slowFreq * t + phase[ch]);
      if (classIndex === 0) {
        value += alphaAmp * Math.sin(2 * Math.PI * alphaFreq * t + phase[ch]);
        value += 0.22 * alphaAmp * Math.sin(2 * Math.PI * (alphaFreq * 0.5) * t + phase[ch] * 0.7);
      } else if (classIndex === 1) {
        const envelope = Math.exp(-(((t - spindleCenter) / spindleWidth) ** 2));
        value += spindleAmp * envelope * Math.sin(2 * Math.PI * spindleFreq * t + phase[ch]);
        value += 2.2 * Math.sin(2 * Math.PI * 7.5 * t + phase[ch]);
      } else if (classIndex === 2) {
        const sideSuppression = ch < channels / 2 ? 0.24 : 0.48;
        const muEnvelope = t < 0.82 ? 1 : (t < 1.58 ? sideSuppression : 0.72);
        const reboundEnvelope = t < 1.55 ? 0 : Math.min(1, (t - 1.55) / 0.16) * Math.max(0.25, 1 - (t - 1.55) / 0.55);
        value += muAmp * muEnvelope * Math.sin(2 * Math.PI * muFreq * t + phase[ch]);
        value += betaAmp * reboundEnvelope * Math.sin(2 * Math.PI * betaFreq * t + phase[ch] * 1.3);
      } else {
        const phaseInCycle = (t * spikeWaveFreq) % 1;
        const spikeShape = phaseInCycle < 0.07 ? 1 - Math.abs(phaseInCycle / 0.035 - 1) : 0;
        const waveShape = -0.46 * (0.5 + 0.5 * Math.sin(2 * Math.PI * spikeWaveFreq * t - 0.85));
        value += spikeAmp * (spikeShape + waveShape) * (0.92 + 0.08 * Math.sin(2 * Math.PI * 0.7 * t + phase[ch]));
      }
      data[ch][i] = value;
    }
  }
  return data;
}

function generateSpikeTrain(classIndex, neurons, bins, duration, rng) {
  const train = Array.from({ length: neurons }, () => new Array(bins).fill(0));
  const binDuration = duration / bins;
  const synchronousBins = new Set();
  if (classIndex === 3) {
    const periodBins = Math.max(7, Math.round(bins / (3.55 * duration)));
    for (let b = 2; b < bins; b += periodBins) synchronousBins.add(b);
  }
  if (classIndex === 1) {
    for (let b = Math.floor(bins * 0.38); b < Math.floor(bins * 0.72); b += 4) synchronousBins.add(b);
  }
  for (let n = 0; n < neurons; n += 1) {
    const neuronBias = 0.75 + rng() * 0.5;
    for (let b = 0; b < bins; b += 1) {
      const t = b * binDuration;
      let rateHz = 8 * neuronBias;
      if (classIndex === 0) rateHz = 12 * neuronBias;
      if (classIndex === 1) {
        rateHz = 7 * neuronBias;
        if (t > 0.72 && t < 1.48) rateHz += 18 * neuronBias;
        if (synchronousBins.has(b)) rateHz += 12;
      }
      if (classIndex === 2) {
        rateHz = 10 * neuronBias;
        if (t > 0.82 && t < 1.58) rateHz *= n < neurons / 2 ? 0.45 : 0.72;
        if (t >= 1.58) rateHz += 10 * neuronBias;
      }
      if (classIndex === 3) {
        rateHz = synchronousBins.has(b) ? 34 * neuronBias : 4 * neuronBias;
      }
      const probability = clamp(rateHz * binDuration, 0, 0.92);
      train[n][b] = rng() < probability ? 1 : 0;
    }
  }
  return train;
}

function addNoise(clean, fs, snrDb, normal) {
  if (!Number.isFinite(snrDb) || snrDb >= 60) return clean.map((channel) => channel.slice());
  return clean.map((channel) => {
    const power = mean(channel.map((x) => x * x));
    const noisePower = power / (10 ** (snrDb / 10));
    const sigma = Math.sqrt(Math.max(0, noisePower));
    return channel.map((x) => x + sigma * normal());
  });
}

function buildRawSample(classIndex, sampleIndex, options) {
  const fs = finiteOr(options.fs, NEUROAI_CONSTANTS.fs);
  const duration = finiteOr(options.duration, NEUROAI_CONSTANTS.duration);
  const channels = finiteOr(options.channels, NEUROAI_CONSTANTS.channels);
  const neurons = finiteOr(options.neurons, NEUROAI_CONSTANTS.neurons);
  const bins = finiteOr(options.bins, NEUROAI_CONSTANTS.bins);
  const baseSeed = finiteOr(options.seed, NEUROAI_CONSTANTS.seed);
  const snrDb = finiteOr(options.snrDb, NEUROAI_CONSTANTS.cleanSnrDb);
  const seed = sampleSeed(baseSeed, classIndex, sampleIndex);
  const rng = makeRng(seed);
  const normal = makeNormalRng(seed ^ 0x9E3779B9);
  const length = Math.round(fs * duration);
  const time = makeTimeSeries(length, fs);
  const clean = addWaveforms(classIndex, time, channels, rng);
  const waveform = addNoise(clean, fs, snrDb, normal);
  const spikeTrain = generateSpikeTrain(classIndex, neurons, bins, duration, rng);
  const info = SIGNAL_CLASSES[classIndex] || SIGNAL_CLASSES[0];
  return {
    classIndex,
    sampleIndex,
    seed,
    label: info.label,
    classKey: info.key,
    fs,
    duration,
    channels,
    neurons,
    bins,
    snrDb,
    time,
    waveform,
    spikeTrain
  };
}

export function generateSyntheticSample(classIndex, sampleIndex = 0, options = {}) {
  const sample = buildRawSample(classIndex, sampleIndex, options);
  sample.features = extractFeatures(sample.waveform, sample.spikeTrain, { fs: sample.fs, duration: sample.duration });
  return sample;
}

function fftPowerSpectrum(values) {
  const n = values.length;
  if ((n & (n - 1)) !== 0 || n < 4) return null;
  const re = new Float64Array(n);
  const im = new Float64Array(n);
  const meanValue = mean(values);
  for (let i = 0; i < n; i += 1) re[i] = values[i] - meanValue;
  for (let i = 1, j = 0; i < n; i += 1) {
    let bit = n >> 1;
    for (; j & bit; bit >>= 1) j ^= bit;
    j ^= bit;
    if (i < j) {
      const tr = re[i];
      re[i] = re[j];
      re[j] = tr;
    }
  }
  for (let length = 2; length <= n; length <<= 1) {
    const angle = (-2 * Math.PI) / length;
    const rootRe = Math.cos(angle);
    const rootIm = Math.sin(angle);
    const half = length >> 1;
    for (let start = 0; start < n; start += length) {
      let wRe = 1;
      let wIm = 0;
      for (let j = 0; j < half; j += 1) {
        const even = start + j;
        const odd = even + half;
        const oddRe = re[odd] * wRe - im[odd] * wIm;
        const oddIm = re[odd] * wIm + im[odd] * wRe;
        re[odd] = re[even] - oddRe;
        im[odd] = im[even] - oddIm;
        re[even] += oddRe;
        im[even] += oddIm;
        const nextRe = wRe * rootRe - wIm * rootIm;
        wIm = wRe * rootIm + wIm * rootRe;
        wRe = nextRe;
      }
    }
  }
  const power = new Float64Array(n / 2 + 1);
  for (let k = 0; k <= n / 2; k += 1) power[k] = (re[k] * re[k] + im[k] * im[k]) / (n * n);
  return power;
}

function dftBandPower(signal, fs, fmin, fmax, startIndex = 0, endIndex = signal.length) {
  const start = clamp(Math.floor(startIndex), 0, signal.length - 1);
  const end = clamp(Math.ceil(endIndex), start + 2, signal.length);
  const slice = signal.slice(start, end);
  const n = slice.length;
  const kMin = Math.max(1, Math.floor((fmin * n) / fs));
  const kMax = Math.min(Math.floor(n / 2), Math.ceil((fmax * n) / fs));
  const spectrum = fftPowerSpectrum(slice);
  if (spectrum) {
    let total = 0;
    for (let k = kMin; k <= kMax; k += 1) total += spectrum[k];
    return total;
  }
  let total = 0;
  const meanValue = mean(slice);
  for (let k = kMin; k <= kMax; k += 1) {
    let re = 0;
    let im = 0;
    for (let i = 0; i < n; i += 1) {
      const angle = (-2 * Math.PI * k * i) / n;
      const centered = slice[i] - meanValue;
      re += centered * Math.cos(angle);
      im += centered * Math.sin(angle);
    }
    total += (re * re + im * im) / (n * n);
  }
  return total;
}

function relativeBandPower(signal, fs, fmin, fmax) {
  const band = dftBandPower(signal, fs, fmin, fmax);
  const total = dftBandPower(signal, fs, 1, 40) + 1e-12;
  return band / total;
}

function windowPower(signal, fs, fmin, fmax, startSec, endSec) {
  return dftBandPower(signal, fs, fmin, fmax, Math.floor(startSec * fs), Math.ceil(endSec * fs));
}

function averageAcrossChannels(waveform, fn) {
  return mean(waveform.map((channel) => fn(channel)));
}

export function extractFeatures(waveform, spikeTrain, meta = {}) {
  const fs = finiteOr(meta.fs, NEUROAI_CONSTANTS.fs);
  const duration = finiteOr(meta.duration, NEUROAI_CONSTANTS.duration);
  const alphaRel = averageAcrossChannels(waveform, (s) => relativeBandPower(s, fs, 8, 12));
  const sigmaRel = averageAcrossChannels(waveform, (s) => relativeBandPower(s, fs, 12, 15));
  const spikeWaveRel = averageAcrossChannels(waveform, (s) => relativeBandPower(s, fs, 3, 4));
  const thetaRel = averageAcrossChannels(waveform, (s) => relativeBandPower(s, fs, 4, 7));
  const muBase = averageAcrossChannels(waveform, (s) => windowPower(s, fs, 9, 11, 0.15, 0.78));
  const muEvent = averageAcrossChannels(waveform, (s) => windowPower(s, fs, 9, 11, 0.86, 1.55));
  const betaBase = averageAcrossChannels(waveform, (s) => windowPower(s, fs, 18, 24, 0.2, 1.2));
  const betaPost = averageAcrossChannels(waveform, (s) => windowPower(s, fs, 18, 24, 1.58, Math.min(duration, 1.98)));
  const half = Math.max(1, Math.floor(waveform.length / 2));
  // Channel-group asymmetry: split the channel axis (not the time axis) into lower and upper index groups.
  const lowerChannelGroupPower = mean(waveform.slice(0, half).map((s) => dftBandPower(s, fs, 9, 11)));
  const upperChannelGroupPower = mean(waveform.slice(half).map((s) => dftBandPower(s, fs, 9, 11)));
  const channelAsymmetry = Math.abs(lowerChannelGroupPower - upperChannelGroupPower) / (lowerChannelGroupPower + upperChannelGroupPower + 1e-12);
  const neurons = spikeTrain.length;
  const bins = spikeTrain[0] ? spikeTrain[0].length : 1;
  let totalSpikes = 0;
  let synchronousBins = 0;
  let maxBinCount = 0;
  const binCounts = new Array(bins).fill(0);
  for (let b = 0; b < bins; b += 1) {
    let count = 0;
    for (let n = 0; n < neurons; n += 1) {
      count += spikeTrain[n][b] ? 1 : 0;
    }
    binCounts[b] = count;
    totalSpikes += count;
    maxBinCount = Math.max(maxBinCount, count);
    if (count >= Math.max(3, neurons * 0.25)) synchronousBins += 1;
  }
  const meanRateHz = totalSpikes / Math.max(1e-9, neurons * duration);
  const meanCount = mean(binCounts);
  const countVariance = mean(binCounts.map((x) => (x - meanCount) ** 2));
  const synchrony = synchronousBins / bins;
  const burstIndex = maxBinCount / Math.max(1, neurons);
  const temporalCV = meanCount ? Math.sqrt(countVariance) / meanCount : 0;
  return [
    alphaRel,
    sigmaRel,
    spikeWaveRel,
    thetaRel,
    Math.log((muEvent + 1e-9) / (muBase + 1e-9)),
    Math.log((betaPost + 1e-9) / (betaBase + 1e-9)),
    synchrony,
    meanRateHz / 60,
    burstIndex,
    clamp(channelAsymmetry + 0.12 * temporalCV, 0, 1)
  ];
}

export const FEATURE_NAMES = Object.freeze([
  'alpha relative power',
  'sigma relative power',
  '3-4 Hz relative power',
  'theta relative power',
  'mu suppression log ratio',
  'beta rebound log ratio',
  'spike synchrony',
  'mean spike rate',
  'synchronous burst index',
  'channel asymmetry plus variability'
]);

export function generateDataset(options = {}) {
  const samplesPerClass = Math.max(8, Math.floor(finiteOr(options.samplesPerClass, 24)));
  const trainFraction = clamp(finiteOr(options.trainFraction, 2 / 3), 0.4, 0.85);
  const trainPerClass = Math.max(4, Math.floor(samplesPerClass * trainFraction));
  const seed = finiteOr(options.seed, NEUROAI_CONSTANTS.seed);
  const snrDb = finiteOr(options.snrDb, NEUROAI_CONSTANTS.cleanSnrDb);
  const all = [];
  const train = [];
  const test = [];
  for (let classIndex = 0; classIndex < SIGNAL_CLASSES.length; classIndex += 1) {
    for (let sampleIndex = 0; sampleIndex < samplesPerClass; sampleIndex += 1) {
      const sample = generateSyntheticSample(classIndex, sampleIndex, { ...options, seed, snrDb });
      sample.split = sampleIndex < trainPerClass ? 'train' : 'test';
      all.push(sample);
      if (sample.split === 'train') train.push(sample);
      else test.push(sample);
    }
  }
  return {
    all,
    train,
    test,
    meta: {
      seed,
      samplesPerClass,
      trainPerClass,
      testPerClass: samplesPerClass - trainPerClass,
      snrDb,
      synthetic: true,
      classLabels: SIGNAL_CLASSES.map((x) => x.label)
    }
  };
}

// Matched corruption fraction: the share of the recorded power that is noise at a given waveform SNR in dB.
// The waveform receives Gaussian noise of that power share, and each spike bin is replaced with that same
// probability (the matched corruption fraction), so both inputs are corrupted by the same share.
// Example mapping: 0 dB -> fraction 0.5, 10 dB -> about 0.091, -5 dB -> about 0.76.
export function noiseShare(snrDb) {
  return 1 / (1 + 10 ** (snrDb / 10));
}

// Replaces each spike bin, with probability equal to the matched corruption fraction, by class-neutral background firing.
export function corruptSpikeTrain(spikeTrain, snrDb, rng, options = {}) {
  const duration = finiteOr(options.duration, NEUROAI_CONSTANTS.duration);
  const backgroundHz = finiteOr(options.spikeBackgroundHz, NEUROAI_CONSTANTS.spikeBackgroundHz);
  const share = noiseShare(snrDb);
  return spikeTrain.map((row) => {
    const probability = clamp((backgroundHz * duration) / row.length, 0, 1);
    return row.map((value) => {
      const replaceDraw = rng();
      const spikeDraw = rng();
      if (replaceDraw >= share) return value;
      return spikeDraw < probability ? 1 : 0;
    });
  });
}

// Same underlying sample, with noise matched across the waveform and the spike train.
export function generateNoisySample(classIndex, sampleIndex = 0, options = {}) {
  const snrDb = finiteOr(options.snrDb, NEUROAI_CONSTANTS.cleanSnrDb);
  const noiseSeed = finiteOr(options.noiseSeed, NEUROAI_CONSTANTS.noiseSeeds[0]);
  // 60 dB and above is the generator's noise-free setting.
  const clean = buildRawSample(classIndex, sampleIndex, { ...options, snrDb: 60 });
  const normal = makeNormalRng((clean.seed ^ Math.imul(noiseSeed, 0x9E3779B1)) >>> 0);
  const rng = makeRng((clean.seed ^ Math.imul(noiseSeed, 0x85EBCA6B)) >>> 0);
  const waveform = addNoise(clean.waveform, clean.fs, snrDb, normal);
  const spikeTrain = corruptSpikeTrain(clean.spikeTrain, snrDb, rng, {
    duration: clean.duration,
    spikeBackgroundHz: options.spikeBackgroundHz
  });
  return {
    ...clean,
    snrDb,
    noiseSeed,
    waveform,
    spikeTrain,
    features: extractFeatures(waveform, spikeTrain, { fs: clean.fs, duration: clean.duration })
  };
}

export function regenerateLike(sample, snrDb, options = {}) {
  return generateNoisySample(sample.classIndex, sample.sampleIndex, {
    noiseSeed: options.noiseSeed,
    spikeBackgroundHz: options.spikeBackgroundHz,
    seed: finiteOr(options.seed, NEUROAI_CONSTANTS.seed),
    snrDb,
    fs: sample.fs,
    duration: sample.duration,
    channels: sample.channels,
    neurons: sample.neurons,
    bins: sample.bins
  });
}

function zeros(rows, cols) {
  return Array.from({ length: rows }, () => new Array(cols).fill(0));
}

function softmax(logits) {
  const maxLogit = Math.max(...logits);
  const exps = logits.map((x) => Math.exp(x - maxLogit));
  const sum = exps.reduce((a, b) => a + b, 0);
  return exps.map((x) => x / sum);
}

function argmax(values) {
  let best = 0;
  for (let i = 1; i < values.length; i += 1) if (values[i] > values[best]) best = i;
  return best;
}

export function fitZScoreNormalizer(samples) {
  const size = samples[0].features.length;
  const means = new Array(size).fill(0);
  const stds = new Array(size).fill(0);
  for (const sample of samples) {
    for (let i = 0; i < size; i += 1) means[i] += sample.features[i] / samples.length;
  }
  for (const sample of samples) {
    for (let i = 0; i < size; i += 1) stds[i] += (sample.features[i] - means[i]) ** 2 / samples.length;
  }
  for (let i = 0; i < size; i += 1) stds[i] = Math.max(1e-6, Math.sqrt(stds[i]));
  return { type: 'zscore', mean: means, std: stds };
}

export function normalizeZScore(features, normalizer) {
  return features.map((x, i) => (x - normalizer.mean[i]) / normalizer.std[i]);
}

function randomMatrix(rows, cols, rng, scale) {
  return Array.from({ length: rows }, () => Array.from({ length: cols }, () => (rng() * 2 - 1) * scale));
}

export function createMLP(options = {}, normalizer = null) {
  const inputSize = finiteOr(options.inputSize, NEUROAI_CONSTANTS.inputSize);
  const hiddenSize = finiteOr(options.hiddenSize, NEUROAI_CONSTANTS.hiddenSize);
  const outputSize = finiteOr(options.outputSize, NEUROAI_CONSTANTS.outputSize);
  const rng = makeRng(finiteOr(options.seed, 90417));
  return {
    kind: 'mlp',
    inputSize,
    hiddenSize,
    outputSize,
    w1: randomMatrix(inputSize, hiddenSize, rng, Math.sqrt(2 / inputSize) * 0.7),
    b1: new Array(hiddenSize).fill(0),
    w2: randomMatrix(hiddenSize, outputSize, rng, Math.sqrt(2 / hiddenSize) * 0.5),
    b2: new Array(outputSize).fill(0),
    normalizer,
    history: [],
    epochsTrained: 0
  };
}

function forwardMLPFromNormalized(model, x, lesionSet = null) {
  const z1 = new Array(model.hiddenSize).fill(0);
  const a1 = new Array(model.hiddenSize).fill(0);
  for (let h = 0; h < model.hiddenSize; h += 1) {
    let sum = model.b1[h];
    for (let i = 0; i < model.inputSize; i += 1) sum += x[i] * model.w1[i][h];
    z1[h] = sum;
    a1[h] = lesionSet && lesionSet.has(h) ? 0 : Math.max(0, sum);
  }
  const logits = new Array(model.outputSize).fill(0);
  for (let j = 0; j < model.outputSize; j += 1) {
    let sum = model.b2[j];
    for (let h = 0; h < model.hiddenSize; h += 1) sum += a1[h] * model.w2[h][j];
    logits[j] = sum;
  }
  const probabilities = softmax(logits);
  return { z1, hidden: a1, logits, probabilities, predicted: argmax(probabilities) };
}

export function predictMLP(model, features, options = {}) {
  const x = normalizeZScore(features, model.normalizer);
  const lesionSet = options.lesionIndices ? new Set(options.lesionIndices) : null;
  const out = forwardMLPFromNormalized(model, x, lesionSet);
  const macs = model.inputSize * model.hiddenSize + model.hiddenSize * model.outputSize;
  return {
    ...out,
    normalizedInput: x,
    operations: { macs, denseMacs: macs, sops: 0 },
    energyPicojoules: macs * NEUROAI_CONSTANTS.macPicojoules
  };
}

export function trainMLP(trainSamples, options = {}, existingModel = null, onProgress = null) {
  const epochs = Math.max(1, Math.floor(finiteOr(options.epochs, 420)));
  const learningRate = finiteOr(options.learningRate, 0.55);
  const l2 = finiteOr(options.l2, 1e-4);
  const model = existingModel || createMLP(options, fitZScoreNormalizer(trainSamples));
  if (!model.normalizer) model.normalizer = fitZScoreNormalizer(trainSamples);
  const normalized = trainSamples.map((sample) => ({
    x: normalizeZScore(sample.features, model.normalizer),
    y: sample.classIndex
  }));
  const n = normalized.length;
  const startEpoch = model.epochsTrained || 0;
  for (let epoch = 1; epoch <= epochs; epoch += 1) {
    const gW1 = zeros(model.inputSize, model.hiddenSize);
    const gB1 = new Array(model.hiddenSize).fill(0);
    const gW2 = zeros(model.hiddenSize, model.outputSize);
    const gB2 = new Array(model.outputSize).fill(0);
    let loss = 0;
    let correct = 0;
    for (const item of normalized) {
      const out = forwardMLPFromNormalized(model, item.x);
      loss += -Math.log(Math.max(1e-12, out.probabilities[item.y]));
      if (out.predicted === item.y) correct += 1;
      const dz2 = out.probabilities.slice();
      dz2[item.y] -= 1;
      const hiddenError = new Array(model.hiddenSize).fill(0);
      for (let j = 0; j < model.outputSize; j += 1) {
        gB2[j] += dz2[j] / n;
        for (let h = 0; h < model.hiddenSize; h += 1) {
          gW2[h][j] += (out.hidden[h] * dz2[j]) / n;
          hiddenError[h] += dz2[j] * model.w2[h][j];
        }
      }
      for (let h = 0; h < model.hiddenSize; h += 1) {
        const dz1 = out.z1[h] > 0 ? hiddenError[h] : 0;
        gB1[h] += dz1 / n;
        for (let i = 0; i < model.inputSize; i += 1) gW1[i][h] += (item.x[i] * dz1) / n;
      }
    }
    for (let h = 0; h < model.hiddenSize; h += 1) {
      model.b1[h] -= learningRate * gB1[h];
      for (let i = 0; i < model.inputSize; i += 1) {
        model.w1[i][h] -= learningRate * (gW1[i][h] + l2 * model.w1[i][h]);
      }
      for (let j = 0; j < model.outputSize; j += 1) {
        model.w2[h][j] -= learningRate * (gW2[h][j] + l2 * model.w2[h][j]);
      }
    }
    for (let j = 0; j < model.outputSize; j += 1) model.b2[j] -= learningRate * gB2[j];
    const entry = {
      epoch: startEpoch + epoch,
      loss: loss / n,
      accuracy: correct / n
    };
    model.history.push(entry);
    if (onProgress) onProgress(entry, model);
  }
  model.epochsTrained = startEpoch + epochs;
  return model;
}

export function createSNN(options = {}, minMax = null) {
  const inputSize = finiteOr(options.inputSize, NEUROAI_CONSTANTS.inputSize);
  const hiddenSize = finiteOr(options.hiddenSize, NEUROAI_CONSTANTS.hiddenSize);
  const outputSize = finiteOr(options.outputSize, NEUROAI_CONSTANTS.outputSize);
  const rng = makeRng(finiteOr(options.seed, 61937));
  const w1 = Array.from({ length: inputSize }, () => Array.from({ length: hiddenSize }, () => -0.08 + rng() * 0.74));
  const b1 = Array.from({ length: hiddenSize }, () => -0.04 + rng() * 0.1);
  const w2 = randomMatrix(hiddenSize, outputSize, rng, 0.24);
  return {
    kind: 'snn',
    inputSize,
    hiddenSize,
    outputSize,
    timeSteps: finiteOr(options.timeSteps, NEUROAI_CONSTANTS.snnTimeSteps),
    decay: finiteOr(options.decay, 0.88),
    threshold: finiteOr(options.threshold, 1),
    inputGain: finiteOr(options.inputGain, 1.2),
    readoutScale: finiteOr(options.readoutScale, 7),
    encoding: options.encoding || 'rate',
    w1,
    b1,
    w2,
    b2: new Array(outputSize).fill(0),
    minMax,
    history: [],
    epochsTrained: 0
  };
}

export function fitMinMaxNormalizer(samples) {
  const size = samples[0].features.length;
  const min = new Array(size).fill(Infinity);
  const max = new Array(size).fill(-Infinity);
  for (const sample of samples) {
    for (let i = 0; i < size; i += 1) {
      min[i] = Math.min(min[i], sample.features[i]);
      max[i] = Math.max(max[i], sample.features[i]);
    }
  }
  for (let i = 0; i < size; i += 1) {
    if (max[i] - min[i] < 1e-9) max[i] = min[i] + 1;
  }
  return { type: 'minmax', min, max };
}

export function normalizeMinMax(features, minMax) {
  return features.map((x, i) => clamp((x - minMax.min[i]) / (minMax.max[i] - minMax.min[i]), 0, 1));
}

function deterministicUnitNoise(index, timeStep) {
  let x = (Math.imul(index + 1, 0x9E3779B1) ^ Math.imul(timeStep + 1, 0x85EBCA6B) ^ 0xC2B2AE35) >>> 0;
  x ^= x >>> 16;
  x = Math.imul(x, 0x7FEB352D);
  x ^= x >>> 15;
  x = Math.imul(x, 0x846CA68B);
  x ^= x >>> 16;
  return (x >>> 0) / 4294967296;
}

export function encodeRate(features, minMax, timeSteps, gain = 1) {
  const x = normalizeMinMax(features, minMax);
  const ratesHz = x.map((v) => 20 + 100 * v);
  const signal = Array.from({ length: timeSteps }, () => new Array(features.length).fill(0));
  const spikeCounts = new Array(features.length).fill(0);
  for (let i = 0; i < features.length; i += 1) {
    const probability = clamp(ratesHz[i] / 1000, 0, 0.95);
    for (let t = 0; t < timeSteps; t += 1) {
      if (deterministicUnitNoise(i, t) < probability) {
        signal[t][i] = gain;
        spikeCounts[i] += 1;
      }
    }
  }
  const expectedEvents = ratesHz.map((hz) => (hz * timeSteps) / 1000);
  return { mode: 'rate', normalized: x, ratesHz, signal, expectedEvents, spikeCounts, inputEvents: spikeCounts.reduce((a, b) => a + b, 0) };
}

export function encodeLatency(features, minMax, timeSteps, gain = 1) {
  const x = normalizeMinMax(features, minMax);
  const signal = Array.from({ length: timeSteps }, () => new Array(features.length).fill(0));
  const spikeTimes = x.map((v, i) => {
    const time = clamp(Math.round((1 - v) * (timeSteps - 2)) + 1, 0, timeSteps - 1);
    signal[time][i] = gain * 6;
    return time;
  });
  return { mode: 'latency', normalized: x, spikeTimes, signal, expectedEvents: new Array(features.length).fill(1) };
}

export function forwardSNN(model, features, options = {}) {
  const encodingMode = options.encoding || model.encoding || 'rate';
  const encoded = encodingMode === 'latency'
    ? encodeLatency(features, model.minMax, model.timeSteps, model.inputGain)
    : encodeRate(features, model.minMax, model.timeSteps, model.inputGain);
  const lesionSet = options.lesionIndices ? new Set(options.lesionIndices) : null;
  const v = new Array(model.hiddenSize).fill(0);
  const spikeCounts = new Array(model.hiddenSize).fill(0);
  const meanV = new Array(model.hiddenSize).fill(0);
  const raster = [];
  let hiddenEvents = 0;
  for (let t = 0; t < model.timeSteps; t += 1) {
    const row = new Array(model.hiddenSize).fill(0);
    for (let h = 0; h < model.hiddenSize; h += 1) {
      let input = model.b1[h];
      for (let i = 0; i < model.inputSize; i += 1) input += encoded.signal[t][i] * model.w1[i][h];
      v[h] = model.decay * v[h] + input;
      let spike = 0;
      if (v[h] >= model.threshold) {
        spike = 1;
        v[h] -= model.threshold;
      }
      if (lesionSet && lesionSet.has(h)) {
        spike = 0;
        v[h] = 0;
      }
      row[h] = spike;
      spikeCounts[h] += spike;
      hiddenEvents += spike;
      meanV[h] += Math.max(0, v[h]) / model.timeSteps;
    }
    raster.push(row);
  }
  const hiddenRates = spikeCounts.map((count) => count / model.timeSteps);
  const logits = new Array(model.outputSize).fill(0);
  for (let j = 0; j < model.outputSize; j += 1) {
    let sum = model.b2[j];
    for (let h = 0; h < model.hiddenSize; h += 1) sum += model.readoutScale * hiddenRates[h] * model.w2[h][j];
    logits[j] = sum;
  }
  const probabilities = softmax(logits);
  const inputEvents = Number.isFinite(encoded.inputEvents) ? encoded.inputEvents : encoded.expectedEvents.reduce((a, b) => a + b, 0);
  const sops = Math.round(inputEvents * model.hiddenSize + hiddenEvents * model.outputSize);
  return {
    encoded,
    raster,
    spikeCounts,
    hiddenRates,
    meanV,
    logits,
    probabilities,
    predicted: argmax(probabilities),
    inputEvents,
    hiddenEvents,
    operations: { sops, macs: 0, inputEvents, hiddenEvents },
    energyPicojoules: sops * NEUROAI_CONSTANTS.sopPicojoules
  };
}

export function predictSNN(model, features, options = {}) {
  return forwardSNN(model, features, options);
}

export function trainSNN(trainSamples, options = {}, existingModel = null, onProgress = null) {
  const epochs = Math.max(1, Math.floor(finiteOr(options.epochs, 160)));
  const learningRate = finiteOr(options.learningRate, 0.75);
  const hiddenLearningRate = finiteOr(options.hiddenLearningRate, 0.018);
  const l2 = finiteOr(options.l2, 2e-4);
  const model = existingModel || createSNN(options, fitMinMaxNormalizer(trainSamples));
  if (!model.minMax) model.minMax = fitMinMaxNormalizer(trainSamples);
  const n = trainSamples.length;
  const startEpoch = model.epochsTrained || 0;
  for (let epoch = 1; epoch <= epochs; epoch += 1) {
    const gW2 = zeros(model.hiddenSize, model.outputSize);
    const gB2 = new Array(model.outputSize).fill(0);
    const gW1 = zeros(model.inputSize, model.hiddenSize);
    const gB1 = new Array(model.hiddenSize).fill(0);
    let loss = 0;
    let correct = 0;
    for (const sample of trainSamples) {
      const out = forwardSNN(model, sample.features);
      loss += -Math.log(Math.max(1e-12, out.probabilities[sample.classIndex]));
      if (out.predicted === sample.classIndex) correct += 1;
      const dz2 = out.probabilities.slice();
      dz2[sample.classIndex] -= 1;
      const hiddenError = new Array(model.hiddenSize).fill(0);
      for (let j = 0; j < model.outputSize; j += 1) {
        gB2[j] += dz2[j] / n;
        for (let h = 0; h < model.hiddenSize; h += 1) {
          gW2[h][j] += (model.readoutScale * out.hiddenRates[h] * dz2[j]) / n;
          hiddenError[h] += dz2[j] * model.w2[h][j];
        }
      }
      for (let h = 0; h < model.hiddenSize; h += 1) {
        // The hidden-layer update is a mean-field activity-gated heuristic, not surrogate-gradient
        // backpropagation through time (BPTT) through discrete spikes. The readout error is scaled by a
        // smooth function of the time-averaged membrane potential and by an activity gate, then applied
        // to the input weights as a mean-field approximation averaged over time steps.
        const surrogate = 1 / (1 + (Math.PI * Math.abs(out.meanV[h]) / 2) ** 2);
        const activityGate = out.hiddenRates[h] > 0 ? 1 : 0.18;
        const delta = hiddenError[h] * surrogate * activityGate;
        gB1[h] += delta / n;
        for (let i = 0; i < model.inputSize; i += 1) {
          const inputMean = out.encoded.ratesHz ? out.encoded.ratesHz[i] / 1000 : 1 / model.timeSteps;
          gW1[i][h] += (inputMean * delta) / n;
        }
      }
    }
    for (let h = 0; h < model.hiddenSize; h += 1) {
      for (let j = 0; j < model.outputSize; j += 1) {
        model.w2[h][j] -= learningRate * (gW2[h][j] + l2 * model.w2[h][j]);
      }
      model.b1[h] -= hiddenLearningRate * gB1[h];
      for (let i = 0; i < model.inputSize; i += 1) {
        model.w1[i][h] -= hiddenLearningRate * (gW1[i][h] + l2 * model.w1[i][h]);
        model.w1[i][h] = clamp(model.w1[i][h], -0.7, 1.2);
      }
    }
    for (let j = 0; j < model.outputSize; j += 1) model.b2[j] -= learningRate * gB2[j];
    const entry = { epoch: startEpoch + epoch, loss: loss / n, accuracy: correct / n };
    model.history.push(entry);
    if (onProgress) onProgress(entry, model);
  }
  model.epochsTrained = startEpoch + epochs;
  return model;
}

export function confusionMatrix(size) {
  return Array.from({ length: size }, () => new Array(size).fill(0));
}

export function evaluateClassifier(model, samples, options = {}) {
  const kind = model.kind || options.kind || 'mlp';
  const predictions = [];
  const matrix = confusionMatrix(SIGNAL_CLASSES.length);
  let correct = 0;
  let energy = 0;
  let sops = 0;
  let macs = 0;
  for (const sample of samples) {
    const out = kind === 'snn'
      ? predictSNN(model, sample.features, options)
      : predictMLP(model, sample.features, options);
    predictions.push({ sample, output: out, predicted: out.predicted, actual: sample.classIndex });
    matrix[sample.classIndex][out.predicted] += 1;
    if (out.predicted === sample.classIndex) correct += 1;
    energy += out.energyPicojoules;
    sops += out.operations.sops || 0;
    macs += out.operations.macs || 0;
  }
  return {
    kind,
    accuracy: samples.length ? correct / samples.length : 0,
    correct,
    total: samples.length,
    confusion: matrix,
    predictions,
    meanEnergyPicojoules: samples.length ? energy / samples.length : 0,
    meanSops: samples.length ? sops / samples.length : 0,
    meanMacs: samples.length ? macs / samples.length : 0
  };
}

export function compareEnergy(snnModel, annModel, samples, options = {}) {
  const snn = evaluateClassifier(snnModel, samples, { ...options, kind: 'snn' });
  const ann = evaluateClassifier(annModel, samples, { ...options, kind: 'mlp' });
  const ratio = snn.meanEnergyPicojoules > 0 ? ann.meanEnergyPicojoules / snn.meanEnergyPicojoules : Infinity;
  return {
    snn,
    ann,
    efficiencyRatio: ratio,
    operationRatio: ann.meanMacs > 0 ? snn.meanSops / ann.meanMacs : Infinity,
    formula: `All energy values are an ${ENERGY_ESTIMATE_DISCLOSURE} ANN energy = dense MACs x 4.6 pJ. SNN energy = spike-triggered SOPs x 0.9 pJ. Ratio = ANN pJ / SNN pJ. Per-operation costs are assumed, not measured.`,
    constants: {
      macPicojoules: NEUROAI_CONSTANTS.macPicojoules,
      sopPicojoules: NEUROAI_CONSTANTS.sopPicojoules
    }
  };
}

export function describeEnergy(energy) {
  return `The SNN runs ${energy.snn.meanSops.toFixed(1)} sparse synaptic operations per sample and the ANN runs ${energy.ann.meanMacs.toFixed(0)} dense MACs, so the SNN does ${energy.operationRatio.toFixed(2)}x the operation count. Both energy numbers are an ${ENERGY_ESTIMATE_DISCLOSURE} The estimated difference comes from the assumed cost of ${energy.constants.sopPicojoules} pJ per accumulate (AC) and ${energy.constants.macPicojoules} pJ per multiply-accumulate (MAC). It is not a hardware measurement.`;
}

export function hiddenActivityRanking(model, samples, kind = model.kind) {
  const totals = new Array(model.hiddenSize).fill(0);
  for (const sample of samples) {
    const out = kind === 'snn' ? predictSNN(model, sample.features) : predictMLP(model, sample.features);
    for (let h = 0; h < model.hiddenSize; h += 1) {
      totals[h] += kind === 'snn' ? out.hiddenRates[h] : out.hidden[h];
    }
  }
  return totals
    .map((activity, index) => ({ index, activity: activity / Math.max(1, samples.length) }))
    .sort((a, b) => b.activity - a.activity)
    .map((x) => x.index);
}

export function selectLesionIndices(model, samples, fraction, mode = 'random', seed = 11, kind = model.kind) {
  const count = clamp(Math.round(finiteOr(fraction, 0) * model.hiddenSize), 0, model.hiddenSize);
  if (count === 0) return [];
  if (mode === 'top-active') return hiddenActivityRanking(model, samples, kind).slice(0, count);
  const indices = Array.from({ length: model.hiddenSize }, (_, i) => i);
  const rng = makeRng(seed);
  for (let i = indices.length - 1; i > 0; i -= 1) {
    const j = Math.floor(rng() * (i + 1));
    [indices[i], indices[j]] = [indices[j], indices[i]];
  }
  return indices.slice(0, count);
}

export function evaluateLesionCurve(snnModel, annModel, referenceSamples, testSamples, fractions, options = {}) {
  const mode = options.mode || 'random';
  const seed = finiteOr(options.seed, NEUROAI_CONSTANTS.lesionSeed);
  return fractions.map((fraction) => {
    const snnIndices = selectLesionIndices(snnModel, referenceSamples, fraction, mode, seed + 101, 'snn');
    const annIndices = selectLesionIndices(annModel, referenceSamples, fraction, mode, seed + 202, 'mlp');
    const snn = evaluateClassifier(snnModel, testSamples, { kind: 'snn', lesionIndices: snnIndices });
    const ann = evaluateClassifier(annModel, testSamples, { kind: 'mlp', lesionIndices: annIndices });
    return { fraction, snnAccuracy: snn.accuracy, annAccuracy: ann.accuracy, snnIndices, annIndices };
  });
}

export function evaluateNoiseSweep(snnModel, annModel, testSamples, snrValues, options = {}) {
  const noiseSeeds = options.noiseSeeds || NEUROAI_CONSTANTS.noiseSeeds;
  return snrValues.map((snrDb) => {
    const runs = noiseSeeds.map((noiseSeed) => {
      const noisy = testSamples.map((sample) => regenerateLike(sample, snrDb, { ...options, noiseSeed }));
      return {
        noiseSeed,
        snnAccuracy: evaluateClassifier(snnModel, noisy, { kind: 'snn' }).accuracy,
        annAccuracy: evaluateClassifier(annModel, noisy, { kind: 'mlp' }).accuracy
      };
    });
    const snn = runs.map((run) => run.snnAccuracy);
    const ann = runs.map((run) => run.annAccuracy);
    return {
      snrDb,
      snnAccuracy: mean(snn),
      annAccuracy: mean(ann),
      snnRange: [Math.min(...snn), Math.max(...snn)],
      annRange: [Math.min(...ann), Math.max(...ann)],
      runs
    };
  });
}

// A network leads only when it beats the other on every noise seed. Anything else is not a clear win.
export function noiseLeader(row) {
  if (row.runs.every((run) => run.snnAccuracy === run.annAccuracy)) return 'tie';
  if (row.runs.every((run) => run.snnAccuracy > run.annAccuracy)) return 'snn';
  if (row.runs.every((run) => run.annAccuracy > run.snnAccuracy)) return 'ann';
  return 'mixed';
}

export function describeDemoResult(row, energy) {
  const snn = (row.snnAccuracy * 100).toFixed(1);
  const ann = (row.annAccuracy * 100).toFixed(1);
  return `At ${row.snrDb} dB, mean accuracy is ${snn}% for the SNN and ${ann}% for the ANN. Estimated FP32 energy at ${NEUROAI_CONSTANTS.cleanSnrDb} dB (ANN / SNN) is ${energy.efficiencyRatio.toFixed(2)}x.`;
}

export function describeNoiseRow(row) {
  const percent = (value) => `${(value * 100).toFixed(1)}%`;
  const total = row.runs.length;
  const snnWins = row.runs.filter((run) => run.snnAccuracy > run.annAccuracy).length;
  const annWins = row.runs.filter((run) => run.annAccuracy > run.snnAccuracy).length;
  const ties = total - snnWins - annWins;
  const verdict = {
    tie: `The two networks tie on all ${total} noise seeds`,
    snn: `The SNN leads on all ${total} noise seeds`,
    ann: `The ANN leads on all ${total} noise seeds`,
    mixed: `Across ${total} noise seeds the ANN leads on ${annWins}, the SNN leads on ${snnWins}, and ${ties} ${ties === 1 ? 'is a tie' : 'are ties'}`
  }[noiseLeader(row)];
  return `At ${row.snrDb} dB waveform SNR (matched corruption fraction ${(noiseShare(row.snrDb) * 100).toFixed(1)}% of spike bins replaced) the SNN averages ${percent(row.snnAccuracy)} and the ANN averages ${percent(row.annAccuracy)}. ${verdict}.`;
}

// Zero-ablation feature sensitivity: the mean absolute change in the probability of the true class
// (|delta P(true class)|) when each input feature is zeroed, averaged over the given samples.
export function zeroAblationFeatureSensitivity(model, samples, kind = model.kind, options = {}) {
  const size = samples[0].features.length;
  const totals = new Array(size).fill(0);
  for (const sample of samples) {
    const baseline = kind === 'snn' ? predictSNN(model, sample.features, options) : predictMLP(model, sample.features, options);
    const baseScore = baseline.probabilities[sample.classIndex];
    for (let i = 0; i < size; i += 1) {
      const copy = sample.features.slice();
      copy[i] = 0;
      const out = kind === 'snn' ? predictSNN(model, copy, options) : predictMLP(model, copy, options);
      totals[i] += Math.abs(baseScore - out.probabilities[sample.classIndex]) / samples.length;
    }
  }
  return totals.map((importance, index) => ({ index, name: FEATURE_NAMES[index], importance }));
}
