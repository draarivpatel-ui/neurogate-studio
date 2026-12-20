import { stdpDeltaW } from './biophysics.js';

export function normalizePlotSeries(seriesInput = []) {
  if (!Array.isArray(seriesInput)) return [];
  return seriesInput.map((item) => {
    const points = Array.isArray(item.points)
      ? item.points
      : Array.isArray(item.values)
        ? item.values.map((y, x) => ({ x, y }))
        : [];
    return { ...item, points };
  });
}

export function summaryNumber(value) {
  if (!Number.isFinite(value)) return 'unknown';
  if (Object.is(value, -0)) value = 0;
  const abs = Math.abs(value);
  if (abs !== 0 && abs < 0.01) return value.toExponential(1);
  const digits = abs >= 100 ? 0 : abs >= 10 ? 1 : 2;
  return Number(value.toFixed(digits)).toString();
}

function compactNames(names) {
  if (names.length <= 4) return names.join(', ');
  return `${names.slice(0, 3).join(', ')}, and ${names.length - 3} more`;
}

function finitePoints(series) {
  const points = [];
  for (const item of series) {
    for (const point of item.points) {
      if (Number.isFinite(point.x) && Number.isFinite(point.y)) points.push(point);
    }
  }
  return points;
}

function axisSummary(label, fallback, min, max) {
  return `${label || fallback} runs from ${summaryNumber(min)} to ${summaryNumber(max)}`;
}

export function summarizeLinePlot(seriesInput, options = {}) {
  const series = normalizePlotSeries(seriesInput).filter((item) => item.points.length > 1);
  const title = options.ariaTitle || options.title || 'Line plot';
  if (!series.length) return `${title}. ${options.emptyText || 'No data yet'}`;
  const points = finitePoints(series);
  if (!points.length) return `${title}. The plotted data has no finite numeric values.`;

  let xMin = Infinity;
  let xMax = -Infinity;
  let yMin = Infinity;
  let yMax = -Infinity;
  for (const point of points) {
    xMin = Math.min(xMin, point.x);
    xMax = Math.max(xMax, point.x);
    yMin = Math.min(yMin, point.y);
    yMax = Math.max(yMax, point.y);
  }
  const names = series.map((item) => String(item.name || '').trim()).filter(Boolean);
  const seriesText = names.length
    ? `Series ${compactNames(names)}`
    : series.length === 1
      ? 'One data series'
      : `${series.length} data series`;
  return `${title}. ${seriesText}. ${axisSummary(options.xLabel, 'Horizontal axis', xMin, xMax)}. ${axisSummary(options.yLabel, 'Vertical axis', yMin, yMax)}.`;
}

export function summarizeBarChart(rowsInput, options = {}) {
  const rows = Array.isArray(rowsInput) ? rowsInput.filter((row) => Number.isFinite(row.value)) : [];
  const title = options.ariaTitle || options.title || 'Bar chart';
  if (!rows.length) return `${title}. ${options.emptyText || 'No data yet'}`;
  const unit = options.valueUnit ? ` ${options.valueUnit}` : '';
  const labelFor = (row, index) => row.ariaLabel || row.label || `bar ${index + 1}`;
  let highest = rows[0];
  let lowest = rows[0];
  let highestIndex = 0;
  let lowestIndex = 0;
  rows.forEach((row, index) => {
    if (row.value > highest.value) {
      highest = row;
      highestIndex = index;
    }
    if (row.value < lowest.value) {
      lowest = row;
      lowestIndex = index;
    }
  });
  if (rows.length === 1) {
    return `${title}. One bar, ${labelFor(rows[0], 0)}, is at ${summaryNumber(rows[0].value)}${unit}.`;
  }
  return `${title}. ${rows.length} bars. Highest is ${labelFor(highest, highestIndex)} at ${summaryNumber(highest.value)}${unit}. Lowest is ${labelFor(lowest, lowestIndex)} at ${summaryNumber(lowest.value)}${unit}.`;
}

export function summarizeRaster(matrix, options = {}) {
  const rows = Array.isArray(matrix) ? matrix : [];
  const rowCount = rows.length;
  const colCount = rowCount && Array.isArray(rows[0]) ? rows[0].length : 0;
  const title = options.ariaTitle || options.title || 'Spike raster';
  if (!rowCount || !colCount) return `${title}. No raster data yet.`;

  let spikeTotal = 0;
  let activeRows = 0;
  for (const row of rows) {
    let rowTotal = 0;
    if (Array.isArray(row)) {
      for (const value of row) rowTotal += value ? 1 : 0;
    }
    spikeTotal += rowTotal;
    if (rowTotal) activeRows += 1;
  }
  if (!spikeTotal) {
    const emptyText = options.emptyText ? `${options.emptyText}. ` : '';
    return `${title}. ${emptyText}No spikes in ${rowCount} rows across ${colCount} time bins.`;
  }
  return `${title}. ${spikeTotal} spikes across ${activeRows} of ${rowCount} rows in ${colCount} time bins.`;
}

export function summarizeStdpPairing(deltaT, repetitions) {
  return `Delta t = ${deltaT} ms, ${repetitions} pairings, Delta w = ${stdpDeltaW(deltaT).toExponential(3)}`;
}
