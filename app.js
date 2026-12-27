import {
  HH_PRESETS,
  IZHIKEVICH_REGIMES,
  compareIzhikevichRegimes,
  hhFICurve,
  measureHHRestingPotential,
  simulateHH,
  simulateIzhikevich,
  simulateSTDPWeightEvolution,
  stdpCurve,
  stdpDeltaW
} from './src/biophysics.js';

import {
  ENERGY_ESTIMATE_DISCLOSURE,
  FEATURE_NAMES,
  NEUROAI_CONSTANTS,
  SIGNAL_CLASSES,
  compareEnergy,
  describeDemoResult,
  describeEnergy,
  describeNoiseRow,
  evaluateClassifier,
  evaluateLesionCurve,
  evaluateNoiseSweep,
  generateDataset,
  generateNoisySample,
  noiseShare,
  predictSNN,
  selectLesionIndices,
  trainMLP,
  trainSNN,
  zeroAblationFeatureSensitivity
} from './src/neuroai.js';

import { createActionConfirmation } from './src/action_feedback.js';
import {
  DOSE_CHANNELS,
  computeDoseResponse,
  describeExtinctionThreshold,
  doseAxisLabel,
  findExtinctionThreshold,
  summarizeDoseResponse
} from './src/dose_response.js';
import {
  DEFAULT_SETTINGS,
  describeInvalidSettings,
  describeUnreadableSettings,
  isSettingsObject,
  sanitizeSettings
} from './src/settings_schema.js';
import {
  encodeStateHash,
  isStaleStateHash,
  readStateHash,
  writeSettingsSnapshot
} from './src/settings_store.js';
import {
  buildSimUrl,
  decodeSimHash,
  encodeSimHash,
  readSimHash
} from './src/sim_hash.js';

import {
  normalizePlotSeries,
  summarizeBarChart,
  summarizeLinePlot,
  summarizeRaster,
  summarizeStdpPairing
} from './src/plot_a11y.js';

const $ = (id) => document.getElementById(id);
const STORAGE_KEY = 'neurogate-studio-state-v1';
const REPORT_VERSION = 2;
const NOISE_SWEEP_SNR_DB = [30, 20, 10, 0, -5];
const READY_MESSAGE = 'NeuroGate Studio ready. Synthetic biophysics and decoder benches loaded.';

const dom = {
  themeToggle: $('themeToggle'),
  saveButton: $('saveButton'),
  bookmarkButton: $('bookmarkButton'),
  copyLinkButton: $('copyLinkButton'),
  exportButton: $('exportButton'),
  printButton: $('printButton'),
  printSheetButton: $('printSheetButton'),
  liveStatus: $('liveStatus'),
  settingsNotice: $('settingsNotice'),
  runDemo: $('runDemo'),
  demoBar: $('demoBar'),
  demoText: $('demoText'),
  demoClose: $('demoClose'),
  biophysics: $('biophysics'),
  decoder: $('decoder'),
  noiseTest: $('noiseTest'),
  noiseTestTitle: $('noiseTestTitle'),
  noiseResult: $('noiseResult'),
  energyFormula: $('energyFormula'),
  lesionBaselineNote: $('lesionBaselineNote'),
  resetBiophysics: $('resetBiophysics'),
  hhControls: $('hhControls'),
  izhControls: $('izhControls'),
  hhPreset: $('hhPreset'),
  iExt: $('iExt'),
  gNa: $('gNa'),
  gK: $('gK'),
  gL: $('gL'),
  q10: $('q10'),
  naBlockPct: $('naBlockPct'),
  kBlockPct: $('kBlockPct'),
  iExtValue: $('iExtValue'),
  gNaValue: $('gNaValue'),
  gKValue: $('gKValue'),
  gLValue: $('gLValue'),
  q10Value: $('q10Value'),
  naBlockPctValue: $('naBlockPctValue'),
  kBlockPctValue: $('kBlockPctValue'),
  dosePlot: $('dosePlot'),
  doseMeta: $('doseMeta'),
  doseThreshold: $('doseThreshold'),
  doseQuickPresets: $('doseQuickPresets'),
  printLabSheet: $('printLabSheet'),
  printSheetBody: $('printSheetBody'),
  izhRegime: $('izhRegime'),
  izhCurrent: $('izhCurrent'),
  izhCurrentValue: $('izhCurrentValue'),
  voltagePlotTitle: $('voltagePlotTitle'),
  voltageMeta: $('voltageMeta'),
  voltagePlot: $('voltagePlot'),
  izhPlotNote: $('izhPlotNote'),
  statePlotTitle: $('statePlotTitle'),
  stateMeta: $('stateMeta'),
  statePlot: $('statePlot'),
  restingReadout: $('restingReadout'),
  restingLabel: $('restingLabel'),
  peakReadout: $('peakReadout'),
  peakLabel: $('peakLabel'),
  undershootReadout: $('undershootReadout'),
  undershootLabel: $('undershootLabel'),
  spikeReadout: $('spikeReadout'),
  firstSpikeReadout: $('firstSpikeReadout'),
  stdpDt: $('stdpDt'),
  stdpReps: $('stdpReps'),
  stdpValue: $('stdpValue'),
  stdpPlot: $('stdpPlot'),
  stdpWeightPlot: $('stdpWeightPlot'),
  fiMeta: $('fiMeta'),
  fiPlot: $('fiPlot'),
  regimePlot: $('regimePlot'),
  trainBoth: $('trainBoth'),
  resetDecoder: $('resetDecoder'),
  classSelect: $('classSelect'),
  sampleIndex: $('sampleIndex'),
  sampleIndexValue: $('sampleIndexValue'),
  snrControl: $('snrControl'),
  snrValue: $('snrValue'),
  encodingSelect: $('encodingSelect'),
  snnProgress: $('snnProgress'),
  annProgress: $('annProgress'),
  snnProgressText: $('snnProgressText'),
  annProgressText: $('annProgressText'),
  lesionFraction: $('lesionFraction'),
  lesionValue: $('lesionValue'),
  waveformMeta: $('waveformMeta'),
  waveformPlot: $('waveformPlot'),
  rasterMeta: $('rasterMeta'),
  pipelineEncodingLabel: $('pipelineEncodingLabel'),
  inputRasterPlot: $('inputRasterPlot'),
  encodedRasterPlot: $('encodedRasterPlot'),
  hiddenRasterPlot: $('hiddenRasterPlot'),
  trainingStatus: $('trainingStatus'),
  lossPlot: $('lossPlot'),
  snnAccuracy: $('snnAccuracy'),
  annAccuracy: $('annAccuracy'),
  snnLesionAccuracy: $('snnLesionAccuracy'),
  annLesionAccuracy: $('annLesionAccuracy'),
  snnOps: $('snnOps'),
  annOps: $('annOps'),
  energyRatio: $('energyRatio'),
  noiseSweepPlot: $('noiseSweepPlot'),
  lesionCurvePlot: $('lesionCurvePlot'),
  snnConfusion: $('snnConfusion'),
  annConfusion: $('annConfusion'),
  featureMeta: $('featureMeta'),
  featureAttributionPlot: $('featureAttributionPlot'),
  reportSummary: $('reportSummary'),
  recomputeReport: $('recomputeReport')
};

const appState = {
  neuronModel: DEFAULT_SETTINGS.neuronModel,
  hh: { ...DEFAULT_SETTINGS.hh },
  izh: { ...DEFAULT_SETTINGS.izh },
  stdp: { ...DEFAULT_SETTINGS.stdp },
  decoder: { ...DEFAULT_SETTINGS.decoder },
  dataset: null,
  mlp: null,
  snn: null,
  training: false,
  demoRunning: false,
  lastHH: null,
  lastHHParams: null,
  lastIzh: null,
  lastDoseResponse: null,
  doseChannel: 'na',
  results: null,
  theme: DEFAULT_SETTINGS.theme
};

let announcementTimer = 0;
let settingsNotice = '';

function announce(message) {
  dom.liveStatus.textContent = '';
  clearTimeout(announcementTimer);
  announcementTimer = setTimeout(() => {
    dom.liveStatus.textContent = message;
  }, 75);
}

const confirmSaveAction = createActionConfirmation(dom.saveButton);
const confirmBookmarkAction = createActionConfirmation(dom.bookmarkButton);
const confirmCopyLinkAction = createActionConfirmation(dom.copyLinkButton);

function formatNumber(value, digits = 2) {
  if (!Number.isFinite(value)) return 'none';
  return Number(value).toFixed(digits);
}

function formatPercent(value, digits = 1) {
  if (!Number.isFinite(value)) return 'none';
  return `${(value * 100).toFixed(digits)}%`;
}

function encodingLabel(mode) {
  return mode === 'latency' ? 'Latency-Encoded' : 'Rate-Encoded';
}

function themeVar(name) {
  return getComputedStyle(document.documentElement).getPropertyValue(name).trim();
}

const SVG_NAMESPACE = 'http' + '://www.w3.org/2000/svg';

function svgElement(name, attrs = {}) {
  const node = document.createElementNS(SVG_NAMESPACE, name);
  for (const [key, value] of Object.entries(attrs)) node.setAttribute(key, String(value));
  return node;
}

let svgTitleSequence = 0;

function appendSvgTitle(svg, label) {
  const titleNode = svgElement('title');
  titleNode.textContent = label;
  svgTitleSequence += 1;
  const titleId = `svg-plot-title-${svgTitleSequence}`;
  titleNode.setAttribute('id', titleId);
  svg.setAttribute('aria-labelledby', titleId);
  svg.appendChild(titleNode);
}

function clearNode(node) {
  while (node.firstChild) node.removeChild(node.firstChild);
}

function niceTicks(min, max, count = 5) {
  if (!Number.isFinite(min) || !Number.isFinite(max)) return [0, 1];
  if (min === max) {
    const pad = Math.abs(min) || 1;
    min -= pad;
    max += pad;
  }
  const span = max - min;
  const rawStep = span / Math.max(1, count - 1);
  const power = 10 ** Math.floor(Math.log10(rawStep));
  const normalized = rawStep / power;
  let step = power;
  if (normalized <= 1) step = power;
  else if (normalized <= 2) step = 2 * power;
  else if (normalized <= 2.5) step = 2.5 * power;
  else if (normalized <= 5) step = 5 * power;
  else step = 10 * power;
  const first = Math.ceil(min / step) * step;
  const ticks = [];
  for (let v = first; v <= max + step * 0.5; v += step) ticks.push(Number(v.toFixed(10)));
  return ticks.length ? ticks : [min, max];
}

function measuredPlotWidth(container, fallback) {
  const rect = container.getBoundingClientRect();
  const style = getComputedStyle(container);
  const horizontalPadding = parseFloat(style.paddingLeft || '0') + parseFloat(style.paddingRight || '0');
  const available = Math.floor(rect.width - horizontalPadding);
  return available > 0 ? available : fallback;
}

function renderLinePlot(container, seriesInput, options = {}) {
  const series = normalizePlotSeries(seriesInput).filter((item) => item.points.length > 1);
  clearNode(container);
  const width = options.width || measuredPlotWidth(container, 640);
  const height = options.height || 260;
  const margin = { top: 20, right: 18, bottom: 38, left: 58 };
  const accessibilityLabel = options.ariaLabel || summarizeLinePlot(series, options);
  const svg = svgElement('svg', {
    viewBox: `0 0 ${width} ${height}`,
    role: 'img',
    focusable: 'false'
  });
  appendSvgTitle(svg, accessibilityLabel);
  if (!series.length) {
    const text = svgElement('text', { x: width / 2, y: height / 2, 'text-anchor': 'middle', class: 'axis-text' });
    text.textContent = options.emptyText || 'No data yet';
    svg.appendChild(text);
    container.appendChild(svg);
    return;
  }
  let xMin = Infinity;
  let xMax = -Infinity;
  let yMin = Infinity;
  let yMax = -Infinity;
  for (const item of series) {
    for (const point of item.points) {
      xMin = Math.min(xMin, point.x);
      xMax = Math.max(xMax, point.x);
      yMin = Math.min(yMin, point.y);
      yMax = Math.max(yMax, point.y);
    }
  }
  if (options.includeZero) {
    yMin = Math.min(0, yMin);
    yMax = Math.max(0, yMax);
  }
  const yPad = (yMax - yMin || 1) * 0.08;
  yMin -= yPad;
  yMax += yPad;
  const xTicks = niceTicks(xMin, xMax, 5);
  const yTicks = niceTicks(yMin, yMax, 5);
  xMin = Math.min(xMin, xTicks[0]);
  xMax = Math.max(xMax, xTicks[xTicks.length - 1]);
  yMin = Math.min(yMin, yTicks[0]);
  yMax = Math.max(yMax, yTicks[yTicks.length - 1]);
  const innerW = width - margin.left - margin.right;
  const innerH = height - margin.top - margin.bottom;
  const sx = (x) => margin.left + ((x - xMin) / (xMax - xMin || 1)) * innerW;
  const sy = (y) => margin.top + (1 - (y - yMin) / (yMax - yMin || 1)) * innerH;
  for (const tick of xTicks) {
    const x = sx(tick);
    svg.appendChild(svgElement('line', { x1: x, y1: margin.top, x2: x, y2: height - margin.bottom, class: 'grid-line' }));
    const label = svgElement('text', { x, y: height - 15, 'text-anchor': 'middle', class: 'axis-text' });
    label.textContent = Math.abs(tick) < 1e-9 ? '0' : String(Number(tick.toFixed(3)));
    svg.appendChild(label);
  }
  for (const tick of yTicks) {
    const y = sy(tick);
    svg.appendChild(svgElement('line', { x1: margin.left, y1: y, x2: width - margin.right, y2: y, class: 'grid-line' }));
    const label = svgElement('text', xattrObject(margin.left - 8, y + 4));
    label.textContent = Math.abs(tick) < 1e-9 ? '0' : String(Number(tick.toFixed(3)));
    svg.appendChild(label);
  }
  svg.appendChild(svgElement('line', { x1: margin.left, y1: height - margin.bottom, x2: width - margin.right, y2: height - margin.bottom, class: 'axis-line' }));
  svg.appendChild(svgElement('line', { x1: margin.left, y1: margin.top, x2: margin.left, y2: height - margin.bottom, class: 'axis-line' }));
  if (options.referenceX !== undefined) {
    const x = sx(options.referenceX);
    svg.appendChild(svgElement('line', {
      x1: x,
      y1: margin.top,
      x2: x,
      y2: height - margin.bottom,
      stroke: themeVar('--warning'),
      'stroke-width': 1.5,
      'stroke-dasharray': '5 4'
    }));
  }
  const palette = [themeVar('--accent'), themeVar('--ann'), themeVar('--warning'), themeVar('--success'), themeVar('--danger')];
  for (const [index, item] of series.entries()) {
    const color = item.color || palette[index % palette.length];
    const d = item.points.map((point, pointIndex) => `${pointIndex === 0 ? 'M' : 'L'}${sx(point.x).toFixed(2)},${sy(point.y).toFixed(2)}`).join(' ');
    svg.appendChild(svgElement('path', {
      d,
      fill: 'none',
      stroke: color,
      'stroke-width': item.strokeWidth || 2.1,
      'stroke-linejoin': 'round',
      'stroke-linecap': 'round',
      'stroke-dasharray': item.dash || 'none'
    }));
  }
  if (options.markers) {
    for (const marker of options.markers) {
      svg.appendChild(svgElement('circle', {
        cx: sx(marker.x),
        cy: sy(marker.y),
        r: 3.2,
        fill: themeVar('--warning'),
        stroke: themeVar('--surface'),
        'stroke-width': 1
      }));
    }
  }
  if (series.some((item) => item.name)) {
    let legendX = margin.left + 8;
    for (const [index, item] of series.entries()) {
      const color = item.color || palette[index % palette.length];
      svg.appendChild(svgElement('line', { x1: legendX, y1: 10, x2: legendX + 18, y2: 10, stroke: color, 'stroke-width': 3 }));
      const label = svgElement('text', { x: legendX + 23, y: 14, class: 'legend-text' });
      label.textContent = item.name || '';
      svg.appendChild(label);
      legendX += 32 + String(item.name || '').length * 6.5;
    }
  }
  const xLabel = svgElement('text', { x: margin.left + innerW / 2, y: height - 2, 'text-anchor': 'middle', class: 'axis-text' });
  xLabel.textContent = options.xLabel || '';
  svg.appendChild(xLabel);
  const yLabel = svgElement('text', {
    x: 14,
    y: margin.top + innerH / 2,
    'text-anchor': 'middle',
    class: 'axis-text',
    transform: `rotate(-90 14 ${margin.top + innerH / 2})`
  });
  yLabel.textContent = options.yLabel || '';
  svg.appendChild(yLabel);
  container.appendChild(svg);
}

function xattrObject(x, y) {
  return { x, y, 'text-anchor': 'end', class: 'axis-text' };
}

function renderBarChart(container, rows, options = {}) {
  clearNode(container);
  const width = options.width || measuredPlotWidth(container, 640);
  const height = options.height || 230;
  const margin = { top: 20, right: 16, bottom: 55, left: 54 };
  const accessibilityLabel = options.ariaLabel || summarizeBarChart(rows, options);
  const svg = svgElement('svg', {
    viewBox: `0 0 ${width} ${height}`,
    role: 'img',
    focusable: 'false'
  });
  appendSvgTitle(svg, accessibilityLabel);
  const maxValue = Math.max(1e-9, ...rows.map((row) => row.value));
  const innerW = width - margin.left - margin.right;
  const innerH = height - margin.top - margin.bottom;
  const barGap = 10;
  const barW = Math.max(12, (innerW - barGap * (rows.length - 1)) / Math.max(1, rows.length));
  for (const tick of niceTicks(0, maxValue, 4)) {
    const y = margin.top + (1 - tick / maxValue) * innerH;
    svg.appendChild(svgElement('line', { x1: margin.left, y1: y, x2: width - margin.right, y2: y, class: 'grid-line' }));
    const label = svgElement('text', xattrObject(margin.left - 7, y + 4));
    label.textContent = String(Number(tick.toFixed(1)));
    svg.appendChild(label);
  }
  rows.forEach((row, index) => {
    const x = margin.left + index * (barW + barGap);
    const h = (row.value / maxValue) * innerH;
    const y = margin.top + innerH - h;
    svg.appendChild(svgElement('rect', {
      x,
      y,
      width: barW,
      height: h,
      rx: 5,
      fill: row.color || themeVar('--accent')
    }));
    const value = svgElement('text', { x: x + barW / 2, y: y - 5, 'text-anchor': 'middle', class: 'axis-text' });
    value.textContent = row.display || String(Number(row.value.toFixed(1)));
    svg.appendChild(value);
    const label = svgElement('text', {
      x: x + barW / 2,
      y: height - 30,
      'text-anchor': 'middle',
      class: 'axis-text',
      transform: `rotate(-24 ${x + barW / 2} ${height - 30})`
    });
    label.textContent = row.label;
    svg.appendChild(label);
  });
  const yLabel = svgElement('text', {
    x: 14,
    y: margin.top + innerH / 2,
    'text-anchor': 'middle',
    class: 'axis-text',
    transform: `rotate(-90 14 ${margin.top + innerH / 2})`
  });
  yLabel.textContent = options.yLabel || '';
  svg.appendChild(yLabel);
  container.appendChild(svg);
}

function renderRaster(container, matrix, options = {}) {
  clearNode(container);
  const rows = matrix.length;
  const cols = rows ? matrix[0].length : 1;
  const width = options.width || measuredPlotWidth(container, 430);
  const height = options.height || 178;
  const padX = 35;
  const padY = 12;
  const accessibilityLabel = options.ariaLabel || summarizeRaster(matrix, options);
  const svg = svgElement('svg', {
    viewBox: `0 0 ${width} ${height}`,
    role: 'img',
    focusable: 'false'
  });
  appendSvgTitle(svg, accessibilityLabel);
  const cellW = (width - padX - 12) / Math.max(1, cols);
  const cellH = (height - padY - 18) / Math.max(1, rows);
  // Let narrow columns wrap the visible title. The SVG already names the plot for readers.
  const title = document.createElement('div');
  title.className = 'raster-title';
  title.setAttribute('aria-hidden', 'true');
  title.textContent = options.title || '';
  container.appendChild(title);
  for (let r = 0; r < rows; r += 1) {
    for (let c = 0; c < cols; c += 1) {
      if (!matrix[r][c]) continue;
      svg.appendChild(svgElement('rect', {
        x: padX + c * cellW,
        y: padY + r * cellH,
        width: Math.max(1, cellW * 0.72),
        height: Math.max(1.5, cellH * 0.72),
        rx: 0.8,
        fill: options.color || themeVar('--accent')
      }));
    }
  }
  let spikeTotal = 0;
  for (const row of matrix) for (const value of row) spikeTotal += value ? 1 : 0;
  if (spikeTotal === 0) {
    const empty = svgElement('text', { x: padX + (width - padX - 12) / 2, y: padY + (height - padY - 18) / 2, 'text-anchor': 'middle', class: 'axis-text' });
    empty.textContent = options.emptyText || 'No spikes';
    svg.appendChild(empty);
  }
  for (let r = 0; r < rows; r += Math.max(1, Math.ceil(rows / 5))) {
    const label = svgElement('text', xattrObject(padX - 6, padY + r * cellH + cellH * 0.7));
    label.textContent = String(r);
    svg.appendChild(label);
  }
  const xLabel = svgElement('text', { x: padX + (width - padX - 12) / 2, y: height - 4, 'text-anchor': 'middle', class: 'axis-text' });
  xLabel.textContent = options.xLabel || 'time bin';
  svg.appendChild(xLabel);
  container.appendChild(svg);
}

function transpose(matrix) {
  if (!matrix.length) return [];
  return matrix[0].map((_, col) => matrix.map((row) => row[col]));
}

function debounce(fn, wait = 80) {
  let handle = 0;
  return (...args) => {
    clearTimeout(handle);
    handle = setTimeout(() => fn(...args), wait);
  };
}

function currentHHParams() {
  const preset = HH_PRESETS[appState.hh.preset] || HH_PRESETS.healthy;
  const naBlockRemaining = 1 - Math.min(100, Math.max(0, Number(appState.hh.naBlockPct) || 0)) / 100;
  const kBlockRemaining = 1 - Math.min(100, Math.max(0, Number(appState.hh.kBlockPct) || 0)) / 100;
  return {
    iExt: appState.hh.iExt,
    gNa: appState.hh.gNa,
    gK: appState.hh.gK,
    gL: appState.hh.gL,
    q10: appState.hh.q10,
    naFactor: preset.naFactor * naBlockRemaining,
    kFactor: preset.kFactor * kBlockRemaining,
    leakFactor: preset.leakFactor
  };
}

function updateControlReadouts() {
  const preset = HH_PRESETS[appState.hh.preset] || HH_PRESETS.healthy;
  const effectiveGNa = Number(appState.hh.gNa) * preset.naFactor;
  const effectiveGK = Number(appState.hh.gK) * preset.kFactor;
  const effectiveGL = Number(appState.hh.gL) * preset.leakFactor;
  const naBlockPct = Math.round((1 - preset.naFactor) * 100);
  const kBlockPct = Math.round((1 - preset.kFactor) * 100);
  const naChangePct = Math.round((preset.naFactor - 1) * 100);
  const kChangePct = Math.round((preset.kFactor - 1) * 100);

  dom.iExtValue.textContent = `${Number(appState.hh.iExt).toFixed(1)} µA/cm²`;

  if (preset.naFactor !== 1) {
    const direction = preset.naFactor < 1 ? 'block' : 'increase';
    const pct = Math.abs(preset.naFactor < 1 ? naBlockPct : naChangePct);
    dom.gNaValue.textContent = `${Number(appState.hh.gNa).toFixed(0)} set -> ${effectiveGNa.toFixed(1)} mS/cm² effective (${pct}% Na+ ${direction})`;
  } else {
    dom.gNaValue.textContent = `${Number(appState.hh.gNa).toFixed(0)} mS/cm²`;
  }

  if (preset.kFactor !== 1) {
    const direction = preset.kFactor < 1 ? 'block' : 'increase';
    const pct = Math.abs(preset.kFactor < 1 ? kBlockPct : kChangePct);
    dom.gKValue.textContent = `${Number(appState.hh.gK).toFixed(1)} set -> ${effectiveGK.toFixed(1)} mS/cm² effective (${pct}% K+ ${direction})`;
  } else {
    dom.gKValue.textContent = `${Number(appState.hh.gK).toFixed(1)} mS/cm²`;
  }

  if (preset.leakFactor !== 1) {
    const pct = Math.round((1 - preset.leakFactor) * 100);
    dom.gLValue.textContent = `${Number(appState.hh.gL).toFixed(2)} set -> ${effectiveGL.toFixed(2)} mS/cm² effective (${pct}% leak reduction)`;
  } else {
    dom.gLValue.textContent = `${Number(appState.hh.gL).toFixed(2)} mS/cm²`;
  }

  dom.q10Value.textContent = `${Number(appState.hh.q10).toFixed(2)}x rate`;
  dom.naBlockPctValue.textContent = `${Math.round(Number(appState.hh.naBlockPct) || 0)}%`;
  dom.kBlockPctValue.textContent = `${Math.round(Number(appState.hh.kBlockPct) || 0)}%`;
  dom.izhCurrentValue.textContent = `${Number(appState.izh.current).toFixed(1)} arbitrary units`;
  dom.stdpValue.textContent = summarizeStdpPairing(appState.stdp.deltaT, appState.stdp.repetitions);
  dom.sampleIndexValue.textContent = String(appState.decoder.sampleIndex);
  dom.snrValue.textContent = `${appState.decoder.snrDb} dB SNR`;
  dom.lesionValue.textContent = `${Math.round(appState.decoder.lesionFraction * 100)}%`;
}

function renderBiophysics() {
  updateControlReadouts();
  if (appState.neuronModel === 'hh') renderHHBench();
  else renderIzhBench();
  renderSTDPBench();
  renderDoseResponse();
  renderPrintLabSheet();
}

function renderHHBench() {
  const params = currentHHParams();
  const sim = simulateHH(params, { duration: 90, dt: 0.01 });
  appState.lastHH = sim;
  // Snapshot the exact normalized parameters that produced this simulation so reports and exports can
  // never mix measurements from one parameter set with readouts computed from another.
  appState.lastHHParams = sim.params;
  dom.restingLabel.textContent = 'Resting potential';
  dom.peakLabel.textContent = 'Peak voltage';
  dom.undershootLabel.textContent = 'Undershoot (post-peak minimum)';
  dom.izhPlotNote.hidden = true;
  dom.voltagePlotTitle.textContent = 'Hodgkin-Huxley membrane voltage';
  dom.voltageMeta.textContent = `RK4, ${sim.dt.toFixed(3)} ms step`;
  dom.statePlotTitle.textContent = 'Gating variables';
  dom.stateMeta.textContent = 'm sodium activation, h sodium inactivation, n potassium activation';
  renderLinePlot(dom.voltagePlot, [{
    name: 'V',
    color: themeVar('--accent'),
    points: sim.time.map((t, i) => ({ x: t, y: sim.voltage[i] }))
  }], {
    xLabel: 'time (ms)',
    yLabel: 'membrane voltage (mV)',
    markers: sim.spikes.map((t) => ({ x: t, y: sim.maxV + 3 })),
    ariaTitle: 'Hodgkin-Huxley membrane voltage',
    height: 300
  });
  renderLinePlot(dom.statePlot, [
    { name: 'm', color: themeVar('--accent'), points: sim.time.map((t, i) => ({ x: t, y: sim.gates.m[i] })) },
    { name: 'h', color: themeVar('--ann'), points: sim.time.map((t, i) => ({ x: t, y: sim.gates.h[i] })) },
    { name: 'n', color: themeVar('--warning'), points: sim.time.map((t, i) => ({ x: t, y: sim.gates.n[i] })) }
  ], {
    xLabel: 'time (ms)',
    yLabel: 'gate value',
    includeZero: true,
    ariaTitle: 'Hodgkin-Huxley gating variables',
    height: 235
  });
  const resting = measureHHRestingPotential(params, { duration: 50, dt: 0.02 });
  dom.restingReadout.textContent = `${formatNumber(resting, 2)} mV`;
  dom.peakReadout.textContent = `${formatNumber(sim.maxV, 2)} mV`;
  dom.undershootReadout.textContent = `${formatNumber(sim.postPeakMin, 2)} mV`;
  dom.spikeReadout.textContent = String(sim.spikeCount);
  dom.firstSpikeReadout.textContent = sim.firstSpikeTime === null ? 'none' : `${formatNumber(sim.firstSpikeTime, 2)} ms`;
  const curve = hhFICurve(params, null, { duration: 150, dt: 0.025 });
  renderLinePlot(dom.fiPlot, [{
    name: 'HH firing rate',
    color: themeVar('--accent'),
    points: curve.map((row) => ({ x: row.current, y: row.rateHz }))
  }], {
    xLabel: 'injected current (µA/cm²)',
    yLabel: 'rate (Hz)',
    includeZero: true,
    ariaTitle: 'Hodgkin-Huxley firing rate curve',
    height: 205
  });
  dom.fiMeta.textContent = 'Hodgkin-Huxley F-I curve';
  renderRegimeComparison();
}

function renderIzhBench() {
  const sim = simulateIzhikevich(appState.izh.regime, {
    duration: 350,
    dt: 0.025,
    current: appState.izh.current
  });
  appState.lastIzh = sim;
  dom.izhPlotNote.hidden = false;
  dom.voltagePlotTitle.textContent = `${IZHIKEVICH_REGIMES[appState.izh.regime].label} membrane voltage`;
  dom.voltageMeta.textContent = `2-ODE cortical model, ${sim.dt.toFixed(3)} ms step`;
  dom.statePlotTitle.textContent = 'Recovery variable';
  dom.stateMeta.textContent = 'u(t), with spike reset visible as discontinuities';
  renderLinePlot(dom.voltagePlot, [{
    name: 'v',
    color: themeVar('--accent'),
    points: sim.time.map((t, i) => ({ x: t, y: sim.displayVoltage[i] }))
  }], {
    xLabel: 'time (ms)',
    yLabel: 'membrane variable (mV scale)',
    markers: sim.spikes.map((t) => ({ x: t, y: 30 })),
    ariaTitle: `${IZHIKEVICH_REGIMES[appState.izh.regime].label} membrane voltage`,
    height: 300
  });
  renderLinePlot(dom.statePlot, [{
    name: 'u',
    color: themeVar('--ann'),
    points: sim.time.map((t, i) => ({ x: t, y: sim.recovery[i] }))
  }], {
    xLabel: 'time (ms)',
    yLabel: 'recovery variable',
    ariaTitle: `${IZHIKEVICH_REGIMES[appState.izh.regime].label} recovery variable`,
    height: 235
  });
  dom.restingLabel.textContent = 'Initial voltage';
  dom.restingReadout.textContent = `${formatNumber(sim.voltage[0], 2)} mV initial`;
  dom.peakLabel.textContent = 'Spike threshold';
  dom.peakReadout.textContent = '30.00 mV threshold';
  dom.undershootLabel.textContent = 'Min V after first spike';
  dom.undershootReadout.textContent = sim.postFirstSpikeMinV === null
    ? 'no spikes'
    : `${formatNumber(sim.postFirstSpikeMinV, 2)} mV`;
  dom.spikeReadout.textContent = String(sim.spikeCount);
  dom.firstSpikeReadout.textContent = sim.spikes.length ? `${formatNumber(sim.spikes[0], 2)} ms` : 'none';
  const currents = [0, 2, 4, 6, 8, 10, 12, 15, 18, 20];
  const curve = currents.map((current) => {
    const run = simulateIzhikevich(appState.izh.regime, { duration: 300, dt: 0.05, current });
    return { x: current, y: run.spikeRateHz };
  });
  renderLinePlot(dom.fiPlot, [{
    name: `${IZHIKEVICH_REGIMES[appState.izh.regime].label} firing rate`,
    color: themeVar('--accent'),
    points: curve
  }], {
    xLabel: 'injected current',
    yLabel: 'rate (Hz)',
    includeZero: true,
    ariaTitle: `${IZHIKEVICH_REGIMES[appState.izh.regime].label} firing rate curve`,
    height: 205
  });
  dom.fiMeta.textContent = 'Izhikevich F-I curve';
  renderRegimeComparison();
}

function renderRegimeComparison() {
  const regimes = compareIzhikevichRegimes({ duration: 350, dt: 0.05, current: appState.izh.current });
  const rows = Object.entries(regimes).map(([key, sim]) => ({
    label: key,
    ariaLabel: `${IZHIKEVICH_REGIMES[key].label} (${key})`,
    value: sim.spikeRateHz,
    display: `${sim.spikeRateHz.toFixed(0)}`,
    color: key === appState.izh.regime ? themeVar('--warning') : themeVar('--accent')
  }));
  renderBarChart(dom.regimePlot, rows, {
    yLabel: 'rate (Hz)',
    ariaTitle: 'Izhikevich firing-rate regime comparison',
    valueUnit: 'Hz',
    height: 205
  });
}

function renderSTDPBench() {
  const curve = stdpCurve({}, { min: -60, max: 60, step: 0.5 });
  renderLinePlot(dom.stdpPlot, [{
    name: 'Delta w',
    color: themeVar('--accent'),
    points: curve.map((point) => ({ x: point.deltaT, y: point.deltaW }))
  }], {
    xLabel: 'tpost - tpre (ms)',
    yLabel: 'weight change',
    referenceX: appState.stdp.deltaT,
    includeZero: true,
    ariaTitle: 'STDP weight change curve',
    height: 190
  });
  const evolution = simulateSTDPWeightEvolution({
    deltaT: appState.stdp.deltaT,
    repetitions: appState.stdp.repetitions
  });
  renderLinePlot(dom.stdpWeightPlot, [{
    name: 'synaptic weight',
    color: themeVar('--ann'),
    points: evolution.weights.map((weight, index) => ({ x: index, y: weight }))
  }], {
    xLabel: 'pairing number',
    yLabel: 'weight',
    includeZero: true,
    ariaTitle: 'Synaptic weight evolution',
    height: 190
  });
}

function currentDoseChannel() {
  return appState.doseChannel === 'k' ? 'k' : 'na';
}

function currentDoseBlockPct() {
  return currentDoseChannel() === 'na'
    ? Math.round(Number(appState.hh.naBlockPct) || 0)
    : Math.round(Number(appState.hh.kBlockPct) || 0);
}

function snapToDoseBlock(blockPct) {
  const clamped = Math.min(100, Math.max(0, Math.round(Number(blockPct) || 0)));
  if (currentDoseChannel() === 'na') {
    appState.hh.naBlockPct = clamped;
    dom.naBlockPct.value = clamped;
  } else {
    appState.hh.kBlockPct = clamped;
    dom.kBlockPct.value = clamped;
  }
  renderBiophysics();
  renderReport();
  persistSettings();
  announce(`${DOSE_CHANNELS[currentDoseChannel()].label} snapped to ${clamped}% block.`);
}

function renderDoseResponse() {
  const channel = currentDoseChannel();
  const meta = DOSE_CHANNELS[channel];
  const preset = HH_PRESETS[appState.hh.preset] || HH_PRESETS.healthy;
  const presetKey = appState.hh.preset;
  const baseParams = currentHHParams();
  // The sweep starts from the preset factors with the live block sliders zeroed, so the curve
  // always spans the full 0% to 100% range for the selected channel regardless of slider position.
  const sweepBase = {
    ...baseParams,
    naFactor: preset.naFactor,
    kFactor: preset.kFactor
  };
  const points = computeDoseResponse(sweepBase, { channel, duration: 90, dt: 0.01 });
  appState.lastDoseResponse = { channel, points };
  const threshold = findExtinctionThreshold(points);
  const currentBlock = currentDoseBlockPct();

  dom.doseMeta.textContent = `${meta.label} sweep, 0 to 100%`;
  dom.doseThreshold.textContent = describeExtinctionThreshold(points, channel, presetKey, preset.label);

  clearNode(dom.dosePlot);
  const width = measuredPlotWidth(dom.dosePlot, 640);
  const height = 250;
  const margin = { top: 24, right: 52, bottom: 42, left: 56 };
  const innerW = width - margin.left - margin.right;
  const innerH = height - margin.top - margin.bottom;

  // The SVG plot itself is the interactive slider (WCAG 2.5.5: the rendered box is far larger
  // than 44x44 CSS px at every viewport). The 21 data dots are purely visual markers with
  // pointer-events: none, so there are zero sub-44px interactive elements on mobile.
  const svg = svgElement('svg', {
    viewBox: `0 0 ${width} ${height}`,
    role: 'slider',
    tabindex: '0',
    'aria-valuemin': '0',
    'aria-valuemax': '100',
    'aria-valuenow': String(currentBlock),
    'aria-label': `${meta.label} dose selector. Use arrow keys or click and drag across the plot to set the block percentage.`,
    class: 'dose-slider-svg',
    focusable: 'true'
  });
  appendSvgTitle(svg, summarizeDoseResponse(points, channel));

  const xMin = 0;
  const xMax = 100;
  const maxSpikes = Math.max(1, ...points.map((p) => p.spikeCount));
  const maxV = Math.max(...points.map((p) => p.maxV));
  const minV = Math.min(...points.map((p) => p.maxV));
  const vPad = (maxV - minV || 1) * 0.1;
  const yVMin = minV - vPad;
  const yVMax = maxV + vPad;

  const sx = (x) => margin.left + ((x - xMin) / (xMax - xMin)) * innerW;
  const sySpikes = (y) => margin.top + (1 - y / maxSpikes) * innerH;
  const syV = (y) => margin.top + (1 - (y - yVMin) / (yVMax - yVMin || 1)) * innerH;

  // Maps a pointer event's clientX to the nearest 5% block step in 0..100.
  const blockFromPointer = (event) => {
    const rect = svg.getBoundingClientRect();
    const scaleX = width / rect.width;
    const svgX = (event.clientX - rect.left) * scaleX;
    const pct = ((svgX - margin.left) / innerW) * (xMax - xMin) + xMin;
    return Math.min(100, Math.max(0, Math.round(pct / 5) * 5));
  };

  let dragging = false;
  svg.addEventListener('pointerdown', (event) => {
    dragging = true;
    svg.setPointerCapture(event.pointerId);
    snapToDoseBlock(blockFromPointer(event));
    event.preventDefault();
  });
  svg.addEventListener('pointermove', (event) => {
    if (!dragging) return;
    snapToDoseBlock(blockFromPointer(event));
  });
  svg.addEventListener('pointerup', (event) => {
    dragging = false;
    if (svg.hasPointerCapture(event.pointerId)) svg.releasePointerCapture(event.pointerId);
  });
  svg.addEventListener('pointercancel', () => { dragging = false; });
  svg.addEventListener('keydown', (event) => {
    const step = event.shiftKey ? 25 : 5;
    if (event.key === 'ArrowLeft' || event.key === 'ArrowDown') {
      event.preventDefault();
      snapToDoseBlock(currentDoseBlockPct() - step);
    } else if (event.key === 'ArrowRight' || event.key === 'ArrowUp') {
      event.preventDefault();
      snapToDoseBlock(currentDoseBlockPct() + step);
    } else if (event.key === 'Home') {
      event.preventDefault();
      snapToDoseBlock(0);
    } else if (event.key === 'End') {
      event.preventDefault();
      snapToDoseBlock(100);
    }
  });

  for (const tick of niceTicks(0, 100, 6)) {
    const x = sx(tick);
    svg.appendChild(svgElement('line', { x1: x, y1: margin.top, x2: x, y2: height - margin.bottom, class: 'grid-line' }));
    const label = svgElement('text', { x, y: height - 26, 'text-anchor': 'middle', class: 'axis-text' });
    label.textContent = `${tick}%`;
    svg.appendChild(label);
  }
  for (const tick of niceTicks(0, maxSpikes, 5)) {
    const y = sySpikes(tick);
    svg.appendChild(svgElement('line', { x1: margin.left, y1: y, x2: width - margin.right, y2: y, class: 'grid-line' }));
    const label = svgElement('text', xattrObject(margin.left - 8, y + 4));
    label.textContent = String(tick);
    svg.appendChild(label);
  }
  for (const tick of niceTicks(yVMin, yVMax, 5)) {
    const y = syV(tick);
    const label = svgElement('text', { x: width - margin.right + 8, y: y + 4, 'text-anchor': 'start', class: 'axis-text' });
    label.textContent = String(Number(tick.toFixed(0)));
    svg.appendChild(label);
  }

  svg.appendChild(svgElement('line', { x1: margin.left, y1: height - margin.bottom, x2: width - margin.right, y2: height - margin.bottom, class: 'axis-line' }));
  svg.appendChild(svgElement('line', { x1: margin.left, y1: margin.top, x2: margin.left, y2: height - margin.bottom, class: 'axis-line' }));
  svg.appendChild(svgElement('line', { x1: width - margin.right, y1: margin.top, x2: width - margin.right, y2: height - margin.bottom, class: 'axis-line' }));

  // Extinction threshold marker. When the baseline preset already silences the neuron at 0%
  // additional block there is no extinction event to mark, so no line is drawn.
  const alreadySilenced = points[0].spikeCount === 0 && presetKey !== 'healthy';
  if (threshold !== null && !alreadySilenced) {
    const tx = sx(threshold);
    svg.appendChild(svgElement('line', {
      x1: tx, y1: margin.top, x2: tx, y2: height - margin.bottom,
      stroke: themeVar('--danger'), 'stroke-width': 1.5, 'stroke-dasharray': '5 4'
    }));
    const tLabel = svgElement('text', { x: tx + 4, y: margin.top + 12, class: 'axis-text dose-threshold-label' });
    tLabel.textContent = `extinction ${threshold}%`;
    svg.appendChild(tLabel);
  }

  // Spike count curve (left axis).
  const spikePath = points.map((p, i) => `${i === 0 ? 'M' : 'L'}${sx(p.blockPct).toFixed(2)},${sySpikes(p.spikeCount).toFixed(2)}`).join(' ');
  svg.appendChild(svgElement('path', {
    d: spikePath, fill: 'none', stroke: themeVar('--accent'), 'stroke-width': 2.2,
    'stroke-linejoin': 'round', 'stroke-linecap': 'round'
  }));

  // Peak voltage curve (right axis).
  const vPath = points.map((p, i) => `${i === 0 ? 'M' : 'L'}${sx(p.blockPct).toFixed(2)},${syV(p.maxV).toFixed(2)}`).join(' ');
  svg.appendChild(svgElement('path', {
    d: vPath, fill: 'none', stroke: themeVar('--ann'), 'stroke-width': 2.2,
    'stroke-linejoin': 'round', 'stroke-linecap': 'round', 'stroke-dasharray': '6 3'
  }));

  // Current slider position marker.
  const cx = sx(currentBlock);
  svg.appendChild(svgElement('line', {
    x1: cx, y1: margin.top, x2: cx, y2: height - margin.bottom,
    stroke: themeVar('--warning'), 'stroke-width': 2
  }));

  // Dose points are decorative visual markers only. They carry no role, no tabindex, and
  // pointer-events: none so they never count as sub-44px interactive targets on mobile.
  const dotGroup = svgElement('g', { 'aria-hidden': 'true' });
  for (const point of points) {
    const visible = svgElement('circle', {
      cx: sx(point.blockPct),
      cy: sySpikes(point.spikeCount),
      r: 3.5,
      fill: themeVar('--accent'),
      stroke: themeVar('--surface'),
      'stroke-width': 1,
      'pointer-events': 'none',
      class: 'dose-point'
    });
    dotGroup.appendChild(visible);
  }
  svg.appendChild(dotGroup);

  // Legend.
  let legendX = margin.left + 8;
  for (const [color, name, dash] of [
    [themeVar('--accent'), 'spike count', 'none'],
    [themeVar('--ann'), 'peak mV', '6 3']
  ]) {
    svg.appendChild(svgElement('line', { x1: legendX, y1: 12, x2: legendX + 18, y2: 12, stroke: color, 'stroke-width': 3, 'stroke-dasharray': dash }));
    const label = svgElement('text', { x: legendX + 23, y: 16, class: 'legend-text' });
    label.textContent = name;
    svg.appendChild(label);
    legendX += 36 + name.length * 6.5;
  }

  const xLabel = svgElement('text', { x: margin.left + innerW / 2, y: height - 4, 'text-anchor': 'middle', class: 'axis-text' });
  xLabel.textContent = doseAxisLabel(channel, presetKey, preset.label);
  svg.appendChild(xLabel);
  const yLabelLeft = svgElement('text', { x: 14, y: margin.top + innerH / 2, 'text-anchor': 'middle', class: 'axis-text', transform: `rotate(-90 14 ${margin.top + innerH / 2})` });
  yLabelLeft.textContent = 'spike count';
  svg.appendChild(yLabelLeft);
  const yLabelRight = svgElement('text', { x: width - 8, y: margin.top + innerH / 2, 'text-anchor': 'middle', class: 'axis-text', transform: `rotate(90 ${width - 8} ${margin.top + innerH / 2})` });
  yLabelRight.textContent = 'peak (mV)';
  svg.appendChild(yLabelRight);

  dom.dosePlot.appendChild(svg);

  // Keyboard-accessible row of 44x44px quick-dose preset buttons under the plot.
  renderDoseQuickPresets(currentBlock);
}

const DOSE_QUICK_PRESET_STEPS = [0, 25, 50, 75, 100];

function renderDoseQuickPresets(currentBlock) {
  clearNode(dom.doseQuickPresets);
  const channel = currentDoseChannel();
  const meta = DOSE_CHANNELS[channel];
  // Highlight the preset button nearest to the live slider value.
  const nearest = DOSE_QUICK_PRESET_STEPS.reduce((best, step) =>
    Math.abs(step - currentBlock) < Math.abs(best - currentBlock) ? step : best, DOSE_QUICK_PRESET_STEPS[0]);
  for (const step of DOSE_QUICK_PRESET_STEPS) {
    const button = document.createElement('button');
    button.type = 'button';
    button.className = 'button secondary dose-quick-preset';
    button.textContent = `${step}%`;
    button.setAttribute('aria-label', `Set ${meta.label} to ${step}% block`);
    if (step === nearest) {
      button.classList.add('dose-quick-preset-active');
      button.setAttribute('aria-pressed', 'true');
    } else {
      button.setAttribute('aria-pressed', 'false');
    }
    button.addEventListener('click', () => snapToDoseBlock(step));
    dom.doseQuickPresets.appendChild(button);
  }
}

function renderPrintLabSheet() {
  clearNode(dom.printSheetBody);
  const blocks = [];
  const hh = appState.lastHH;
  const hhParams = appState.lastHHParams;
  const preset = HH_PRESETS[appState.hh.preset] || HH_PRESETS.healthy;

  const hhRows = [
    ['Neuron model', appState.neuronModel === 'hh' ? 'Hodgkin-Huxley' : 'Izhikevich'],
    ['HH preset', preset.label],
    ['Injected current', `${Number(appState.hh.iExt).toFixed(1)} µA/cm²`],
    ['Sodium conductance (set)', `${Number(appState.hh.gNa).toFixed(0)} mS/cm²`],
    ['Potassium conductance (set)', `${Number(appState.hh.gK).toFixed(1)} mS/cm²`],
    ['Leak conductance (set)', `${Number(appState.hh.gL).toFixed(2)} mS/cm²`],
    ['TTX Na+ block (live)', `${Math.round(Number(appState.hh.naBlockPct) || 0)}%`],
    ['TEA K+ block (live)', `${Math.round(Number(appState.hh.kBlockPct) || 0)}%`]
  ];
  if (hh && hhParams) {
    hhRows.push(
      ['HH peak voltage', `${formatNumber(hh.maxV, 2)} mV`],
      ['HH spike count (90 ms)', String(hh.spikeCount)],
      ['HH effective gNa', `${hhParams.gNa.toFixed(1)} mS/cm²`],
      ['HH effective gK', `${hhParams.gK.toFixed(1)} mS/cm²`]
    );
  }
  if (appState.lastIzh) {
    hhRows.push(['Izhikevich regime', `${appState.lastIzh.regime} (${appState.lastIzh.spikeRateHz.toFixed(1)} Hz)`]);
  }
  blocks.push({ title: 'Neuron parameters', rows: hhRows });

  if (appState.lastDoseResponse) {
    const { channel, points } = appState.lastDoseResponse;
    const threshold = findExtinctionThreshold(points);
    const doseRows = [
      ['Sweep channel', DOSE_CHANNELS[channel].label],
      ['Dose points', `${points.length} (0% to 100% block)`],
      ['Spikes at 0% block', String(points[0].spikeCount)],
      ['Peak at 0% block', `${points[0].maxV.toFixed(1)} mV`],
      ['Spikes at 100% block', String(points[points.length - 1].spikeCount)],
      ['Extinction threshold', threshold === null ? 'none (spikes persist at 100%)' : `${threshold}% block`]
    ];
    blocks.push({ title: 'Dose-response result', rows: doseRows });
  }

  if (appState.results) {
    const r = appState.results;
    blocks.push({
      title: 'SNN versus ANN energy proof',
      rows: [
        ['SNN near-clean accuracy (30 dB)', formatPercent(r.cleanSnn.accuracy, 2)],
        ['ANN near-clean accuracy (30 dB)', formatPercent(r.cleanAnn.accuracy, 2)],
        ['SNN operations per sample', `${r.energy.snn.meanSops.toFixed(1)} SOPs`],
        ['ANN operations per sample', `${r.energy.ann.meanMacs.toFixed(0)} MACs`],
        ['SNN idealized energy', `${r.energy.snn.meanEnergyPicojoules.toFixed(1)} pJ`],
        ['ANN idealized energy', `${r.energy.ann.meanEnergyPicojoules.toFixed(1)} pJ`],
        ['ANN / SNN energy ratio', `${r.energy.efficiencyRatio.toFixed(2)}x`],
        ['Energy model', 'FP32 event-driven estimate (Horowitz ISSCC 2014): 4.6 pJ per MAC, 0.9 pJ per SOP']
      ]
    });
  } else {
    blocks.push({ title: 'SNN versus ANN energy proof', rows: [['Status', 'Train both models to measure energy.']] });
  }

  for (const block of blocks) {
    const section = document.createElement('section');
    section.className = 'print-sheet-block';
    const heading = document.createElement('h3');
    heading.textContent = block.title;
    section.appendChild(heading);
    const list = document.createElement('dl');
    for (const [key, value] of block.rows) {
      const dt = document.createElement('dt');
      dt.textContent = key;
      const dd = document.createElement('dd');
      dd.textContent = value;
      list.appendChild(dt);
      list.appendChild(dd);
    }
    section.appendChild(list);
    dom.printSheetBody.appendChild(section);
  }
}

async function copyExperimentLink() {
  const url = buildSimUrl(location.href, collectSettings());
  try {
    history.replaceState(null, '', `#sim=${encodeSimHash(collectSettings())}`);
  } catch (error) {
    // The address bar may reject the change; the clipboard copy below still carries the link.
  }
  try {
    await navigator.clipboard.writeText(url);
    confirmCopyLinkAction('Copied');
    announce('Experiment link copied to the clipboard.');
  } catch (error) {
    confirmCopyLinkAction('Copy failed');
    announce('Could not copy the link. It is in the address bar.');
  }
}

function applySimHash(hash) {
  const payload = readSimHash(hash);
  if (payload === null) return false;
  const settings = decodeSimHash(payload);
  if (settings === null) {
    showSettingsNotice('The experiment link could not be read, so the current settings were kept.');
    return false;
  }
  appState.neuronModel = settings.neuronModel;
  appState.hh = settings.hh;
  appState.izh = settings.izh;
  appState.stdp = settings.stdp;
  appState.decoder = settings.decoder;
  appState.theme = settings.theme;
  appState.lastHH = null;
  appState.lastHHParams = null;
  appState.lastIzh = null;
  syncControlsFromState();
  renderBiophysics();
  renderDecoderPreview();
  renderLossPlot();
  renderReport();
  announce('Experiment link applied.');
  return true;
}

function ensureDataset() {
  if (!appState.dataset) {
    appState.dataset = generateDataset({ samplesPerClass: 24 });
  }
  return appState.dataset;
}

function currentPreviewSample() {
  return generateNoisySample(appState.decoder.sampleClass, appState.decoder.sampleIndex, {
    snrDb: appState.decoder.snrDb
  });
}

function lesionIndices(kind) {
  if (!appState.snn || !appState.mlp) return [];
  const model = kind === 'snn' ? appState.snn : appState.mlp;
  return selectLesionIndices(
    model,
    ensureDataset().train,
    appState.decoder.lesionFraction,
    appState.decoder.lesionMode,
    NEUROAI_CONSTANTS.lesionSeed + (kind === 'snn' ? 101 : 202),
    kind
  );
}

function renderDecoderPreview() {
  updateControlReadouts();
  const sample = currentPreviewSample();
  dom.waveformMeta.textContent = `${sample.label}, sample ${sample.sampleIndex}, ${sample.snrDb} dB SNR`;
  const colors = [themeVar('--accent'), themeVar('--ann'), themeVar('--warning'), themeVar('--success')];
  renderLinePlot(dom.waveformPlot, sample.waveform.map((channel, index) => ({
    name: `ch ${index + 1}`,
    color: colors[index],
    points: channel.map((y, sampleIndex) => ({ x: (sampleIndex / sample.fs) * 1000, y }))
  })), {
    xLabel: 'time (ms)',
    yLabel: 'synthetic amplitude (uV)',
    ariaTitle: `${sample.label} synthetic waveform`,
    height: 245
  });
  dom.rasterMeta.textContent = `${sample.label}: recorded signal -> 10 features -> encoded SNN input -> hidden raster`;
  dom.pipelineEncodingLabel.textContent = `${encodingLabel(appState.decoder.encoding)} Input Spikes`;
  renderRaster(dom.inputRasterPlot, sample.spikeTrain, {
    title: 'Recorded Synthetic Signal (24-neuron population)',
    color: themeVar('--ann'),
    xLabel: 'time bin over 2 s'
  });
  if (appState.snn) {
    const output = predictSNN(appState.snn, sample.features, {
      lesionIndices: lesionIndices('snn'),
      encoding: appState.decoder.encoding
    });
    const encodedRaster = transpose(output.encoded.signal);
    renderRaster(dom.encodedRasterPlot, encodedRaster, {
      title: `${encodingLabel(output.encoded.mode)} Input Spikes (${NEUROAI_CONSTANTS.inputSize} features)`,
      color: themeVar('--warning'),
      xLabel: 'simulation step (1 ms)'
    });
    renderRaster(dom.hiddenRasterPlot, transpose(output.raster), {
      title: 'SNN Hidden Raster (16 LIF neurons)',
      color: themeVar('--accent'),
      xLabel: 'simulation step (1 ms)'
    });
  } else {
    renderRaster(dom.encodedRasterPlot, Array.from({ length: NEUROAI_CONSTANTS.inputSize }, () => new Array(NEUROAI_CONSTANTS.snnTimeSteps).fill(0)), {
      title: `${encodingLabel(appState.decoder.encoding)} Input Spikes (waits for training)`,
      color: themeVar('--warning'),
      emptyText: 'Train both models',
      xLabel: 'simulation step (1 ms)'
    });
    renderRaster(dom.hiddenRasterPlot, Array.from({ length: NEUROAI_CONSTANTS.hiddenSize }, () => new Array(NEUROAI_CONSTANTS.snnTimeSteps).fill(0)), {
      title: 'SNN Hidden Raster (waits for training)',
      color: themeVar('--accent'),
      emptyText: 'Train both models',
      xLabel: 'simulation step (1 ms)'
    });
  }
}

function renderLossPlot() {
  const series = [];
  if (appState.snn && appState.snn.history.length) {
    series.push({
      name: 'LIF-SNN',
      color: themeVar('--accent'),
      points: appState.snn.history.map((row) => ({ x: row.epoch, y: row.loss }))
    });
  }
  if (appState.mlp && appState.mlp.history.length) {
    series.push({
      name: 'MLP-ANN',
      color: themeVar('--ann'),
      points: appState.mlp.history.map((row) => ({ x: row.epoch, y: row.loss }))
    });
  }
  renderLinePlot(dom.lossPlot, series, {
    xLabel: 'epoch',
    yLabel: 'cross-entropy loss',
    includeZero: true,
    height: 185,
    ariaTitle: 'SNN and ANN training loss',
    emptyText: 'Train both models to draw the loss curves'
  });
}

function nextFrame() {
  return new Promise((resolve) => requestAnimationFrame(() => resolve()));
}

function setTrainingProgress(snnFraction, annFraction) {
  const snnPercent = Math.round(snnFraction * 100);
  const annPercent = Math.round(annFraction * 100);
  dom.snnProgress.style.width = `${snnPercent}%`;
  dom.annProgress.style.width = `${annPercent}%`;
  dom.snnProgress.setAttribute('aria-valuenow', String(snnPercent));
  dom.annProgress.setAttribute('aria-valuenow', String(annPercent));
  dom.snnProgressText.textContent = `${snnPercent}%`;
  dom.annProgressText.textContent = `${annPercent}%`;
}

function updateBusyControls() {
  dom.trainBoth.disabled = appState.training;
  dom.resetDecoder.disabled = appState.training;
  dom.encodingSelect.disabled = appState.training;
  dom.runDemo.disabled = appState.training || appState.demoRunning;
  for (const button of [dom.saveButton, dom.bookmarkButton, dom.copyLinkButton, dom.exportButton]) button.disabled = appState.demoRunning;
}

async function trainBothModels() {
  if (appState.training) return;
  if (!appState.demoRunning) setDemoBarOpen(false);
  appState.training = true;
  updateBusyControls();
  try {
    dom.trainingStatus.textContent = 'Generating deterministic synthetic dataset';
    announce('Training started. Generating synthetic dataset.');
    await nextFrame();
    appState.dataset = generateDataset({ samplesPerClass: 24 });
    appState.mlp = null;
    appState.snn = null;
    setTrainingProgress(0, 0);
    const chunks = 10;
    for (let chunk = 0; chunk < chunks; chunk += 1) {
      appState.mlp = trainMLP(appState.dataset.train, {
        epochs: 42,
        learningRate: 0.55
      }, appState.mlp);
      appState.snn = trainSNN(appState.dataset.train, {
        epochs: 16,
        learningRate: 0.75,
        hiddenLearningRate: 0.018,
        encoding: appState.decoder.encoding
      }, appState.snn);
      setTrainingProgress((chunk + 1) / chunks, (chunk + 1) / chunks);
      dom.trainingStatus.textContent = `Training chunk ${chunk + 1} of ${chunks}`;
      renderLossPlot();
      await nextFrame();
    }
    dom.trainingStatus.textContent = 'Evaluating held-out test set, noise sweep, and lesions';
    await nextFrame();
    const noiseCurve = [];
    for (const snrDb of NOISE_SWEEP_SNR_DB) {
      noiseCurve.push(...evaluateNoiseSweep(appState.snn, appState.mlp, appState.dataset.test, [snrDb]));
      dom.trainingStatus.textContent = `Noise test ${noiseCurve.length} of ${NOISE_SWEEP_SNR_DB.length}`;
      await nextFrame();
    }
    evaluateDecoder(noiseCurve);
    dom.trainingStatus.textContent = `Training complete with ${appState.decoder.encoding} encoding`;
    announce('Training complete. Held-out accuracy and lesion measurements are updated.');
    persistSettings();
  } catch (error) {
    dom.trainingStatus.textContent = 'Training failed';
    announce('Training failed. Reset the experiment and try again.');
    throw error;
  } finally {
    appState.training = false;
    updateBusyControls();
  }
}

function pause(ms) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

function setDemoBarOpen(open) {
  dom.demoBar.hidden = !open;
}

function showDemoStep(message, target) {
  dom.demoText.textContent = message;
  if (target) {
    // Render the bar in flow inside the narrated panel so it never covers controls or plots.
    if (target === dom.noiseTest) dom.noiseTest.insertBefore(dom.demoBar, dom.noiseSweepPlot);
    else target.appendChild(dom.demoBar);
  }
  setDemoBarOpen(true);
  dom.demoClose.hidden = true;
  announce(message);
  if (target) target.scrollIntoView({ block: 'start' });
}

async function runGuidedDemo() {
  if (appState.demoRunning || appState.training) return;
  appState.demoRunning = true;
  updateBusyControls();
  // Both benches are inert so a slider moved mid-demo cannot be mixed into the demo state.
  dom.biophysics.inert = true;
  dom.decoder.inert = true;
  let held = null;
  const restoreNeuron = () => {
    if (!held) return;
    appState.neuronModel = held.neuronModel;
    appState.hh = held.hh;
    held = null;
    syncControlsFromState();
    renderBiophysics();
    renderReport();
  };
  try {
    await pause(120); // lets any pending slider update finish before the settings are held
    held = { neuronModel: appState.neuronModel, hh: appState.hh };
    appState.neuronModel = 'hh';
    appState.hh = { ...DEFAULT_SETTINGS.hh };
    syncControlsFromState();
    renderBiophysics();
    const healthySpikes = appState.lastHH.spikeCount;
    const voltagePanel = dom.voltagePlot.closest('.panel');
    showDemoStep(`Step 1 of 3. This healthy neuron fires ${healthySpikes} spikes in 90 ms.`, voltagePanel);
    await pause(2200);
    appState.hh.preset = 'ttx';
    syncControlsFromState();
    renderBiophysics();
    showDemoStep(`Step 1 of 3. TTX blocks 88% of Na+ channels (120 -> 14.4 mS/cm² effective). Spikes went from ${healthySpikes} to ${appState.lastHH.spikeCount}.`, voltagePanel);
    await pause(2800);
    restoreNeuron();

    showDemoStep('Step 2 of 3. Training a spiking network and an ordinary network on the same signals.', dom.lossPlot.closest('.panel'));
    await trainBothModels();
    const results = appState.results;
    showDemoStep(`Step 2 of 3. On near-clean (30 dB) held-out signals the SNN scores ${formatPercent(results.cleanSnn.accuracy)} and the ANN scores ${formatPercent(results.cleanAnn.accuracy)}.`);
    await pause(2400);

    const zeroDb = results.noiseCurve.find((row) => row.snrDb === 0);
    showDemoStep(`Step 3 of 3. ${describeDemoResult(zeroDb, results.energy)}`, dom.noiseTest);
  } catch (error) {
    showDemoStep('The guided demo stopped because of an error. Reset the experiment and try again.');
    throw error;
  } finally {
    restoreNeuron();
    dom.biophysics.inert = false;
    dom.decoder.inert = false;
    appState.demoRunning = false;
    updateBusyControls();
    dom.demoClose.hidden = false;
    if (document.activeElement === document.body) dom.demoClose.focus({ preventScroll: true });
  }
}

function renderNoiseResult(rows) {
  clearNode(dom.noiseResult);
  const table = document.createElement('table');
  table.className = 'metric-table noise-table';
  table.setAttribute('aria-describedby', 'noiseMethod');
  const caption = document.createElement('caption');
  caption.textContent = `Mean and range over ${rows[0].runs.length} noise seeds.`;
  table.appendChild(caption);
  const addRow = (parent, cells, headerRow) => {
    const tr = document.createElement('tr');
    cells.forEach(([text, range], index) => {
      const cell = document.createElement(headerRow || index === 0 ? 'th' : 'td');
      if (cell.tagName === 'TH') cell.scope = headerRow ? 'col' : 'row';
      cell.textContent = text;
      if (range && range[0] !== range[1]) {
        const small = document.createElement('small');
        small.textContent = `${formatPercent(range[0])} to ${formatPercent(range[1])}`;
        cell.appendChild(small);
      }
      tr.appendChild(cell);
    });
    parent.appendChild(tr);
  };
  const thead = document.createElement('thead');
  addRow(thead, [['SNR (dB)'], ['Matched corruption fraction'], ['LIF-SNN'], ['MLP-ANN']], true);
  table.appendChild(thead);
  const tbody = document.createElement('tbody');
  // Harshest noise first, because that is where the networks differ.
  for (const row of [...rows].sort((a, b) => a.snrDb - b.snrDb)) {
    addRow(tbody, [
      [`${row.snrDb} dB`],
      [`${(noiseShare(row.snrDb) * 100).toFixed(1)}%`],
      [formatPercent(row.snnAccuracy), row.snnRange],
      [formatPercent(row.annAccuracy), row.annRange]
    ], false);
  }
  table.appendChild(tbody);
  dom.noiseResult.appendChild(table);
  for (const snrDb of [0, -5]) {
    const row = rows.find((item) => item.snrDb === snrDb);
    if (!row) continue;
    const note = document.createElement('p');
    note.className = 'formula-note';
    note.textContent = describeNoiseRow(row);
    dom.noiseResult.appendChild(note);
  }
}

function evaluateDecoder(freshNoiseCurve = null) {
  if (!appState.snn || !appState.mlp) return;
  const dataset = ensureDataset();
  const cleanSnn = evaluateClassifier(appState.snn, dataset.test, { kind: 'snn', encoding: appState.decoder.encoding });
  const cleanAnn = evaluateClassifier(appState.mlp, dataset.test, { kind: 'mlp' });
  const snnIndices = lesionIndices('snn');
  const annIndices = lesionIndices('mlp');
  const lesionSnn = evaluateClassifier(appState.snn, dataset.test, {
    kind: 'snn',
    lesionIndices: snnIndices,
    encoding: appState.decoder.encoding
  });
  const lesionAnn = evaluateClassifier(appState.mlp, dataset.test, { kind: 'mlp', lesionIndices: annIndices });
  const energy = compareEnergy(appState.snn, appState.mlp, dataset.test, { encoding: appState.decoder.encoding });
  const noiseCurve = freshNoiseCurve
    || (appState.results ? appState.results.noiseCurve : evaluateNoiseSweep(appState.snn, appState.mlp, dataset.test, NOISE_SWEEP_SNR_DB));
  const lesionCurve = evaluateLesionCurve(appState.snn, appState.mlp, dataset.train, dataset.test, [0, 0.1, 0.2, 0.3, 0.4, 0.5, 0.6], {
    mode: appState.decoder.lesionMode,
    seed: NEUROAI_CONSTANTS.lesionSeed
  });
  const snnAttribution = zeroAblationFeatureSensitivity(appState.snn, dataset.test, 'snn', {
    lesionIndices: snnIndices,
    encoding: appState.decoder.encoding
  });
  const annAttribution = zeroAblationFeatureSensitivity(appState.mlp, dataset.test, 'mlp', { lesionIndices: annIndices });
  appState.results = {
    cleanSnn,
    cleanAnn,
    lesionSnn,
    lesionAnn,
    energy,
    noiseCurve,
    lesionCurve,
    snnIndices,
    annIndices,
    snnAttribution,
    annAttribution
  };
  updateDecoderReadouts();
  renderDecoderPreview();
  renderReport();
}

function updateDecoderReadouts() {
  const r = appState.results;
  if (!r) return;
  dom.snnAccuracy.textContent = formatPercent(r.cleanSnn.accuracy, 1);
  dom.annAccuracy.textContent = formatPercent(r.cleanAnn.accuracy, 1);
  dom.snnLesionAccuracy.textContent = formatPercent(r.lesionSnn.accuracy, 1);
  dom.annLesionAccuracy.textContent = formatPercent(r.lesionAnn.accuracy, 1);
  dom.snnOps.textContent = `${r.energy.snn.meanSops.toFixed(1)} SOPs`;
  dom.annOps.textContent = `${r.energy.ann.meanMacs.toFixed(0)} MACs`;
  dom.energyRatio.textContent = `ANN / SNN = ${r.energy.efficiencyRatio.toFixed(2)}x (idealized estimate)`;
  dom.energyFormula.textContent = describeEnergy(r.energy);
  renderNoiseResult(r.noiseCurve);
  renderLinePlot(dom.noiseSweepPlot, [
    { name: 'LIF-SNN', color: themeVar('--accent'), points: r.noiseCurve.map((row) => ({ x: row.snrDb, y: row.snnAccuracy * 100 })) },
    { name: 'MLP-ANN', color: themeVar('--ann'), points: r.noiseCurve.map((row) => ({ x: row.snrDb, y: row.annAccuracy * 100 })) }
  ], {
    xLabel: 'SNR (dB)',
    yLabel: 'accuracy (%)',
    includeZero: true,
    ariaTitle: 'Noise sweep accuracy',
    height: 165
  });
  const lesionActive = appState.decoder.lesionFraction > 0;
  const lesionMarkers = lesionActive ? [
    { x: appState.decoder.lesionFraction * 100, y: r.lesionSnn.accuracy * 100 },
    { x: appState.decoder.lesionFraction * 100, y: r.lesionAnn.accuracy * 100 }
  ] : [];
  renderLinePlot(dom.lesionCurvePlot, [
    { name: 'LIF-SNN', color: themeVar('--accent'), points: r.lesionCurve.map((row) => ({ x: row.fraction * 100, y: row.snnAccuracy * 100 })) },
    { name: 'MLP-ANN', color: themeVar('--ann'), points: r.lesionCurve.map((row) => ({ x: row.fraction * 100, y: row.annAccuracy * 100 })) }
  ], {
    xLabel: 'hidden neurons silenced (%)',
    yLabel: 'accuracy (%)',
    includeZero: true,
    markers: lesionMarkers,
    ariaTitle: 'Lesion accuracy curve',
    height: 165
  });
  // Energy, noise, and near-clean (30 dB) accuracy are baseline (unlesioned) measurements; say so while a lesion is active.
  dom.lesionBaselineNote.hidden = !lesionActive;
  renderConfusionMatrix(dom.snnConfusion, r.cleanSnn.confusion, 'LIF-SNN');
  renderConfusionMatrix(dom.annConfusion, r.cleanAnn.confusion, 'MLP-ANN');
  renderZeroAblationSensitivity(r.snnAttribution, r.annAttribution);
}

function renderConfusionMatrix(container, matrix, title) {
  clearNode(container);
  const heading = document.createElement('h4');
  heading.textContent = title;
  container.appendChild(heading);
  const table = document.createElement('table');
  table.className = 'confusion-table';
  const caption = document.createElement('caption');
  caption.textContent = `${title} predictions on the held-out test set. Rows are the actual class, columns are the predicted class.`;
  table.appendChild(caption);
  const thead = document.createElement('thead');
  const headRow = document.createElement('tr');
  const corner = document.createElement('th');
  corner.textContent = 'actual \\ predicted';
  headRow.appendChild(corner);
  for (const klass of SIGNAL_CLASSES) {
    const th = document.createElement('th');
    th.scope = 'col';
    th.textContent = klass.label.replace('Rhythmic ', '');
    headRow.appendChild(th);
  }
  thead.appendChild(headRow);
  table.appendChild(thead);
  const tbody = document.createElement('tbody');
  matrix.forEach((row, actual) => {
    const tr = document.createElement('tr');
    const th = document.createElement('th');
    th.scope = 'row';
    th.textContent = SIGNAL_CLASSES[actual].label.replace('Rhythmic ', '');
    tr.appendChild(th);
    row.forEach((count, predicted) => {
      const td = document.createElement('td');
      td.textContent = String(count);
      td.className = actual === predicted ? 'hit' : (count ? 'miss' : '');
      tr.appendChild(td);
    });
    tbody.appendChild(tr);
  });
  table.appendChild(tbody);
  container.appendChild(table);
}

function renderZeroAblationSensitivity(snnRows, annRows) {
  clearNode(dom.featureAttributionPlot);
  const maxValue = Math.max(1e-9, ...snnRows.map((row) => row.importance), ...annRows.map((row) => row.importance));
  FEATURE_NAMES.forEach((name, index) => {
    const row = document.createElement('div');
    row.className = 'feature-row';
    const label = document.createElement('span');
    label.textContent = name;
    row.appendChild(label);
    const tracks = document.createElement('div');
    tracks.style.display = 'grid';
    tracks.style.gap = '3px';
    for (const [rows, model] of [[snnRows, 'snn'], [annRows, 'ann']]) {
      const track = document.createElement('div');
      track.className = 'feature-track';
      const fill = document.createElement('div');
      fill.className = `feature-fill ${model}`;
      // No artificial minimum width: a feature with zero sensitivity renders at 0%.
      fill.style.width = `${(rows[index].importance / maxValue) * 100}%`;
      track.appendChild(fill);
      tracks.appendChild(track);
    }
    row.appendChild(tracks);
    const value = document.createElement('span');
    value.className = 'feature-value';
    value.textContent = `${snnRows[index].importance.toFixed(3)} / ${annRows[index].importance.toFixed(3)}`;
    row.appendChild(value);
    dom.featureAttributionPlot.appendChild(row);
  });
  const sampleCount = ensureDataset().test.length;
  const summary = FEATURE_NAMES.map((name, index) => (
    `${name}: SNN ${snnRows[index].importance.toFixed(3)}, ANN ${annRows[index].importance.toFixed(3)}`
  )).join('; ');
  dom.featureAttributionPlot.setAttribute('aria-label',
    `Zero-Ablation Feature Sensitivity, absolute change in probability of the true class when each feature is zeroed, across all ${sampleCount} test samples. ${summary}.`);
  dom.featureMeta.textContent = `Zero-ablation sensitivity: |delta P(true class)| when each feature is zeroed. Across all ${sampleCount} test samples (4 classes). Top bar SNN, lower bar ANN, values shown as SNN / ANN`;
}

function renderEmptyState(container, message) {
  clearNode(container);
  const note = document.createElement('p');
  note.className = 'empty-note';
  note.textContent = message;
  container.appendChild(note);
}

function renderReport() {
  clearNode(dom.reportSummary);
  const blocks = [];
  const hh = appState.lastHH;
  const hhParams = appState.lastHHParams;
  const izh = appState.lastIzh;
  const bioRows = [];
  if (hh && hhParams) {
    bioRows.push(
      ['HH resting potential', `${formatNumber(measureHHRestingPotential(hhParams, { duration: 40, dt: 0.02 }), 2)} mV`],
      ['HH peak voltage', `${formatNumber(hh.maxV, 2)} mV`],
      ['HH undershoot (post-peak minimum)', `${formatNumber(hh.postPeakMin, 2)} mV`],
      ['HH spikes in 90 ms', String(hh.spikeCount)]
    );
  }
  if (izh) {
    bioRows.push(['Izhikevich regime', `${izh.regime}, ${izh.spikeRateHz.toFixed(1)} Hz`]);
  }
  bioRows.push(['STDP delta at current offset', stdpDeltaW(appState.stdp.deltaT).toExponential(4)]);
  blocks.push({
    title: 'Biophysics checkpoint',
    rows: bioRows.length ? bioRows : [['Status', 'No neuron simulation has run']]
  });
  if (appState.results) {
    const r = appState.results;
    blocks.push({
      title: 'Decoder checkpoint',
      rows: [
        ['SNN near-clean (30 dB) accuracy', formatPercent(r.cleanSnn.accuracy, 2)],
        ['ANN near-clean (30 dB) accuracy', formatPercent(r.cleanAnn.accuracy, 2)],
        ['SNN lesion accuracy', formatPercent(r.lesionSnn.accuracy, 2)],
        ['ANN lesion accuracy', formatPercent(r.lesionAnn.accuracy, 2)],
        ['SNN operations per sample', `${r.energy.snn.meanSops.toFixed(1)} sparse SOPs`],
        ['ANN operations per sample', `${r.energy.ann.meanMacs.toFixed(0)} dense MACs`],
        ['Idealized SNN energy estimate (FP32 event-driven model)', `${r.energy.snn.meanEnergyPicojoules.toFixed(1)} pJ`],
        ['Idealized ANN energy estimate (FP32 dense model)', `${r.energy.ann.meanEnergyPicojoules.toFixed(1)} pJ`],
        ['ANN / SNN energy ratio under assumed costs', `${r.energy.efficiencyRatio.toFixed(2)}x`],
        ...r.noiseCurve.filter((row) => row.snrDb <= 0).map((row) => [
          `Mean accuracy at ${row.snrDb} dB`,
          `SNN ${formatPercent(row.snnAccuracy)}, ANN ${formatPercent(row.annAccuracy)}`
        ]),
        ['Dataset seed', String(NEUROAI_CONSTANTS.seed)]
      ]
    });
  } else {
    blocks.push({ title: 'Decoder checkpoint', rows: [['Status', 'Not trained']] });
  }
  for (const block of blocks) {
    const section = document.createElement('section');
    section.className = 'report-block';
    const heading = document.createElement('h4');
    heading.textContent = block.title;
    section.appendChild(heading);
    const list = document.createElement('dl');
    for (const [key, value] of block.rows) {
      const dt = document.createElement('dt');
      dt.textContent = key;
      const dd = document.createElement('dd');
      dd.textContent = value;
      list.appendChild(dt);
      list.appendChild(dd);
    }
    section.appendChild(list);
    dom.reportSummary.appendChild(section);
  }
  renderPrintLabSheet();
}

function collectSettings() {
  return {
    neuronModel: appState.neuronModel,
    hh: { ...appState.hh },
    izh: { ...appState.izh },
    stdp: { ...appState.stdp },
    decoder: { ...appState.decoder },
    theme: appState.theme
  };
}

function announceStorageUnavailable() {
  const message = 'Local storage is unavailable in this browser. Changes are not saved.';
  showSettingsNotice(message);
  announce(message);
}

function showSettingsNotice(message) {
  settingsNotice = message;
  dom.settingsNotice.textContent = message;
  dom.settingsNotice.hidden = false;
}

function hideSettingsNotice() {
  dom.settingsNotice.hidden = true;
}

// A bookmark in the address bar is a snapshot. Retire it once a newer state has been saved locally.
function releaseStateHash() {
  if (!isStaleStateHash(location.hash, encodeStateHash(collectSettings()))) return;
  try {
    history.replaceState(null, '', `${location.pathname}${location.search}`);
  } catch (error) {
    // A page that cannot change its address keeps the bookmark. The local save still holds the newer state.
  }
}

function writeSettingsLocally() {
  try {
    return writeSettingsSnapshot(localStorage, STORAGE_KEY, collectSettings(), announceStorageUnavailable);
  } catch (error) {
    announceStorageUnavailable();
    return false;
  }
}

function persistSettings() {
  const saved = writeSettingsLocally();
  if (saved) {
    hideSettingsNotice();
    releaseStateHash();
  }
  return saved;
}

function syncControlsFromState() {
  document.querySelectorAll('input[name="neuronModel"]').forEach((input) => {
    input.checked = input.value === appState.neuronModel;
  });
  dom.hhControls.hidden = appState.neuronModel !== 'hh';
  dom.izhControls.hidden = appState.neuronModel !== 'izh';
  dom.hhPreset.value = appState.hh.preset;
  dom.iExt.value = appState.hh.iExt;
  dom.gNa.value = appState.hh.gNa;
  dom.gK.value = appState.hh.gK;
  dom.gL.value = appState.hh.gL;
  dom.q10.value = appState.hh.q10;
  dom.naBlockPct.value = appState.hh.naBlockPct;
  dom.kBlockPct.value = appState.hh.kBlockPct;
  document.querySelectorAll('input[name="doseChannel"]').forEach((input) => {
    input.checked = input.value === appState.doseChannel;
  });
  dom.izhRegime.value = appState.izh.regime;
  dom.izhCurrent.value = appState.izh.current;
  dom.stdpDt.value = appState.stdp.deltaT;
  dom.stdpReps.value = appState.stdp.repetitions;
  dom.classSelect.value = appState.decoder.sampleClass;
  dom.sampleIndex.value = appState.decoder.sampleIndex;
  dom.snrControl.value = appState.decoder.snrDb;
  dom.encodingSelect.value = appState.decoder.encoding;
  dom.lesionFraction.value = appState.decoder.lesionFraction;
  document.querySelectorAll('input[name="lesionMode"]').forEach((input) => {
    input.checked = input.value === appState.decoder.lesionMode;
  });
  updateThemeControl();
  updateControlReadouts();
}

// The bookmark in the address bar wins over the local save. Either one is used only after every value has been
// checked against what the controls accept, so a damaged state cannot blank the lab or mislabel a sample.
// A #sim= experiment link takes priority over both, since it is an explicit share action.
function loadSettings() {
  if (applySimHash(location.hash)) return;
  const bookmark = readStateHash(location.hash);
  const source = bookmark === null ? 'saved lab state' : 'bookmark';
  try {
    const serialized = bookmark !== null ? atob(bookmark) : localStorage.getItem(STORAGE_KEY);
    if (!serialized) return;
    const stored = JSON.parse(serialized);
    if (!isSettingsObject(stored)) {
      showSettingsNotice(describeUnreadableSettings(source));
      return;
    }
    const { settings, invalidFields, movedFields } = sanitizeSettings(stored);
    appState.neuronModel = settings.neuronModel;
    appState.hh = settings.hh;
    appState.izh = settings.izh;
    appState.stdp = settings.stdp;
    appState.decoder = settings.decoder;
    appState.theme = settings.theme;
    if (invalidFields.length) showSettingsNotice(describeInvalidSettings(source, invalidFields, movedFields));
  } catch (error) {
    showSettingsNotice(describeUnreadableSettings(source));
  }
}

function updateThemeControl() {
  document.documentElement.dataset.theme = appState.theme;
  dom.themeToggle.setAttribute('aria-pressed', String(appState.theme === 'dark'));
}

function exportReport() {
  const r = appState.results;
  const report = {
    schemaVersion: REPORT_VERSION,
    application: 'NeuroGate Studio',
    deterministicSeed: NEUROAI_CONSTANTS.seed,
    educationalBoundary: 'Synthetic educational signals only. Not a medical device or clinical diagnostic tool.',
    aiDisclosure: 'Implementation, tests, documentation, and submission text generated by an AI coding agent under human direction. Noise test, energy wording, guided demo, tests, and documentation later revised by the same agent. The author reviewed and verified all changes.',
    settings: collectSettings(),
    biophysics: (appState.lastHH && appState.lastHHParams) || appState.lastIzh ? {
      ...(appState.lastHH && appState.lastHHParams ? {
        model: 'hodgkin-huxley',
        params: appState.lastHHParams,
        restingPotentialMv: measureHHRestingPotential(appState.lastHHParams, { duration: 40, dt: 0.02 }),
        peakVoltageMv: appState.lastHH.maxV,
        undershootMv: appState.lastHH.postPeakMin,
        spikeCount: appState.lastHH.spikeCount,
        firstSpikeMs: appState.lastHH.firstSpikeTime
      } : {}),
      ...(appState.lastIzh ? {
        izhikevich: {
          regime: appState.lastIzh.regime,
          params: appState.lastIzh.params,
          spikeCount: appState.lastIzh.spikeCount,
          spikeRateHz: appState.lastIzh.spikeRateHz,
          postFirstSpikeMinV: appState.lastIzh.postFirstSpikeMinV
        }
      } : {})
    } : null,
    decoder: r ? {
      snnCleanAccuracy: r.cleanSnn.accuracy,
      annCleanAccuracy: r.cleanAnn.accuracy,
      snnLesionAccuracy: r.lesionSnn.accuracy,
      annLesionAccuracy: r.lesionAnn.accuracy,
      lesionFraction: appState.decoder.lesionFraction,
      lesionMode: appState.decoder.lesionMode,
      meanSnnSops: r.energy.snn.meanSops,
      meanAnnMacs: r.energy.ann.meanMacs,
      meanSnnEnergyPicojoules: r.energy.snn.meanEnergyPicojoules,
      meanAnnEnergyPicojoules: r.energy.ann.meanEnergyPicojoules,
      efficiencyRatio: r.energy.efficiencyRatio,
      energyEstimateType: ENERGY_ESTIMATE_DISCLOSURE,
      energyFormula: r.energy.formula,
      energyExplanation: describeEnergy(r.energy),
      noiseModel: {
        seeds: NEUROAI_CONSTANTS.noiseSeeds,
        spikeBackgroundHz: NEUROAI_CONSTANTS.spikeBackgroundHz,
        appliedTo: ['waveform', 'spike train']
      },
      noiseCurve: r.noiseCurve,
      lesionCurve: r.lesionCurve.map((row) => ({
        fraction: row.fraction,
        snnAccuracy: row.snnAccuracy,
        annAccuracy: row.annAccuracy
      }))
    } : null
  };
  const blob = new Blob([`${JSON.stringify(report, null, 2)}\n`], { type: 'application/json' });
  const link = document.createElement('a');
  link.href = URL.createObjectURL(blob);
  link.download = 'neurogate-lab-report.json';
  document.body.appendChild(link);
  link.click();
  link.remove();
  setTimeout(() => URL.revokeObjectURL(link.href), 1000);
  announce('Deterministic JSON lab report exported.');
}

async function bookmarkState() {
  persistSettings();
  const encoded = encodeStateHash(collectSettings());
  const url = `${location.href.split("#")[0]}#state=${encoded}`;
  history.replaceState(null, '', `#state=${encoded}`);
  confirmBookmarkAction('Bookmarked');
  try {
    await navigator.clipboard.writeText(url);
    announce('State bookmark copied to the clipboard.');
  } catch (error) {
    announce('State bookmark written to the address bar.');
  }
}

function resetBiophysics() {
  appState.hh = { ...DEFAULT_SETTINGS.hh };
  appState.izh = { ...DEFAULT_SETTINGS.izh };
  appState.stdp = { ...DEFAULT_SETTINGS.stdp };
  appState.lastHH = null;
  appState.lastHHParams = null;
  appState.lastIzh = null;
  appState.lastDoseResponse = null;
  appState.doseChannel = 'na';
  syncControlsFromState();
  renderBiophysics();
  renderReport();
  persistSettings();
  announce('Neuron controls reset.');
}

function resetDecoder() {
  setDemoBarOpen(false);
  appState.mlp = null;
  appState.snn = null;
  appState.results = null;
  appState.training = false;
  setTrainingProgress(0, 0);
  renderLossPlot();
  renderDecoderPreview();
  dom.trainingStatus.textContent = 'Not trained';
  dom.snnAccuracy.textContent = 'not trained';
  dom.annAccuracy.textContent = 'not trained';
  dom.snnLesionAccuracy.textContent = 'not trained';
  dom.annLesionAccuracy.textContent = 'not trained';
  dom.snnOps.textContent = '0';
  dom.annOps.textContent = '0';
  dom.energyRatio.textContent = 'not trained';
  dom.energyFormula.textContent = `An ${ENERGY_ESTIMATE_DISCLOSURE} ANN pJ = MACs x 4.6. SNN pJ = SOPs x 0.9.`;
  dom.lesionBaselineNote.hidden = true;
  clearNode(dom.noiseResult);
  renderEmptyState(dom.snnConfusion, 'Train both models to fill the SNN confusion matrix.');
  renderEmptyState(dom.annConfusion, 'Train both models to fill the ANN confusion matrix.');
  renderEmptyState(dom.featureAttributionPlot, 'Train both models to compare zero-ablation feature sensitivity.');
  renderLinePlot(dom.noiseSweepPlot, [], {
    height: 165,
    ariaTitle: 'Noise sweep accuracy',
    emptyText: 'Train models for the noise sweep'
  });
  renderLinePlot(dom.lesionCurvePlot, [], {
    height: 165,
    ariaTitle: 'Lesion accuracy curve',
    emptyText: 'Train models for the lesion curve'
  });
  renderReport();
  announce('Decoder experiment reset.');
}

function wireEvents() {
  dom.themeToggle.addEventListener('click', () => {
    appState.theme = appState.theme === 'dark' ? 'light' : 'dark';
    updateThemeControl();
    persistSettings();
    renderBiophysics();
    renderDecoderPreview();
    renderLossPlot();
    if (appState.results) updateDecoderReadouts();
  });
  dom.saveButton.addEventListener('click', () => {
    if (persistSettings()) {
      confirmSaveAction('Saved');
      announce('Lab settings saved locally in this browser.');
    } else {
      confirmSaveAction.reset();
    }
  });
  dom.bookmarkButton.addEventListener('click', bookmarkState);
  dom.copyLinkButton.addEventListener('click', copyExperimentLink);
  dom.exportButton.addEventListener('click', exportReport);
  dom.printButton.addEventListener('click', () => window.print());
  dom.printSheetButton.addEventListener('click', () => {
    renderPrintLabSheet();
    document.body.classList.add('printing-lab-sheet');
    window.print();
  });
  // Native Cmd+P / Ctrl+P fires beforeprint without a button click. Populate the lab sheet and
  // scope the print view to it so the one-page summary always renders, never an empty shell.
  window.addEventListener('beforeprint', () => {
    renderPrintLabSheet();
    document.body.classList.add('printing-lab-sheet');
  });
  window.addEventListener('afterprint', () => {
    document.body.classList.remove('printing-lab-sheet');
  });
  window.addEventListener('hashchange', () => {
    applySimHash(location.hash);
  });
  dom.resetBiophysics.addEventListener('click', resetBiophysics);
  dom.trainBoth.addEventListener('click', trainBothModels);
  dom.runDemo.addEventListener('click', runGuidedDemo);
  dom.demoClose.addEventListener('click', () => {
    setDemoBarOpen(false);
    if (appState.results) dom.noiseTestTitle.focus({ preventScroll: true });
    else dom.runDemo.focus();
  });
  dom.resetDecoder.addEventListener('click', resetDecoder);
  dom.recomputeReport.addEventListener('click', () => {
    renderReport();
    announce('Lab report recomputed from current measured state.');
  });

  const renderBioDebounced = debounce(() => {
    renderBiophysics();
    renderReport();
    persistSettings();
  }, 70);
  for (const input of document.querySelectorAll('input[name="neuronModel"]')) {
    input.addEventListener('change', () => {
      appState.neuronModel = input.value;
      // Clear the previous model's simulations so a mode switch can never export mixed-state physics.
      appState.lastHH = null;
      appState.lastHHParams = null;
      appState.lastIzh = null;
      dom.hhControls.hidden = appState.neuronModel !== 'hh';
      dom.izhControls.hidden = appState.neuronModel !== 'izh';
      renderBioDebounced();
    });
  }
  dom.hhPreset.addEventListener('change', () => {
    appState.hh.preset = dom.hhPreset.value;
    renderBioDebounced();
  });
  const bindRange = (element, keyPath, transform = Number) => {
    element.addEventListener('input', () => {
      const [group, key] = keyPath.split('.');
      appState[group][key] = transform(element.value);
      renderBioDebounced();
    });
  };
  bindRange(dom.iExt, 'hh.iExt');
  bindRange(dom.gNa, 'hh.gNa');
  bindRange(dom.gK, 'hh.gK');
  bindRange(dom.gL, 'hh.gL');
  bindRange(dom.q10, 'hh.q10');
  bindRange(dom.naBlockPct, 'hh.naBlockPct');
  bindRange(dom.kBlockPct, 'hh.kBlockPct');
  for (const input of document.querySelectorAll('input[name="doseChannel"]')) {
    input.addEventListener('change', () => {
      appState.doseChannel = input.value === 'k' ? 'k' : 'na';
      renderDoseResponse();
    });
  }
  dom.izhRegime.addEventListener('change', () => {
    appState.izh.regime = dom.izhRegime.value;
    renderBioDebounced();
  });
  bindRange(dom.izhCurrent, 'izh.current');
  bindRange(dom.stdpDt, 'stdp.deltaT');
  bindRange(dom.stdpReps, 'stdp.repetitions');

  const renderDecoderDebounced = debounce(() => {
    renderDecoderPreview();
    persistSettings();
  }, 70);
  dom.classSelect.addEventListener('change', () => {
    appState.decoder.sampleClass = Number(dom.classSelect.value);
    renderDecoderDebounced();
  });
  dom.sampleIndex.addEventListener('input', () => {
    appState.decoder.sampleIndex = Number(dom.sampleIndex.value);
    renderDecoderDebounced();
  });
  dom.snrControl.addEventListener('input', () => {
    appState.decoder.snrDb = Number(dom.snrControl.value);
    renderDecoderDebounced();
  });
  dom.encodingSelect.addEventListener('change', () => {
    appState.decoder.encoding = dom.encodingSelect.value;
    if (appState.snn || appState.mlp || appState.results) resetDecoder();
    announce('Encoding changed. Train both models again for a clean comparison.');
    renderDecoderDebounced();
  });
  const lesionChanged = debounce(() => {
    updateControlReadouts();
    if (appState.snn && appState.mlp) evaluateDecoder();
    else renderDecoderPreview();
    persistSettings();
  }, 100);
  dom.lesionFraction.addEventListener('input', () => {
    appState.decoder.lesionFraction = Number(dom.lesionFraction.value);
    lesionChanged();
  });
  for (const input of document.querySelectorAll('input[name="lesionMode"]')) {
    input.addEventListener('change', () => {
      appState.decoder.lesionMode = input.value;
      lesionChanged();
    });
  }

  window.addEventListener('resize', debounce(() => {
    renderBiophysics();
    renderDecoderPreview();
    renderLossPlot();
    if (appState.results) updateDecoderReadouts();
  }, 160));
}

function initialize() {
  if ('serviceWorker' in navigator) {
    navigator.serviceWorker.register('sw.js').catch(() => {});
  }
  loadSettings();
  syncControlsFromState();
  wireEvents();
  renderBiophysics();
  renderDecoderPreview();
  renderLossPlot();
  renderLinePlot(dom.noiseSweepPlot, [], {
    height: 165,
    ariaTitle: 'Noise sweep accuracy',
    emptyText: 'Train models for the noise sweep'
  });
  renderLinePlot(dom.lesionCurvePlot, [], {
    height: 165,
    ariaTitle: 'Lesion accuracy curve',
    emptyText: 'Train models for the lesion curve'
  });
  renderEmptyState(dom.snnConfusion, 'Train both models to fill the SNN confusion matrix.');
  renderEmptyState(dom.annConfusion, 'Train both models to fill the ANN confusion matrix.');
  renderEmptyState(dom.featureAttributionPlot, 'Train both models to compare zero-ablation feature sensitivity.');
  renderReport();
  ensureDataset();
  announce(settingsNotice ? `${READY_MESSAGE} ${settingsNotice}` : READY_MESSAGE);
}

initialize();
