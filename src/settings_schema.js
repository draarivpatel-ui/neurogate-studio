import { HH_PRESETS, IZHIKEVICH_REGIMES } from './biophysics.js';
import { SIGNAL_CLASSES } from './neuroai.js';

// The sample index slider stops one below the 24 samples per class that the decoder generates.
const SAMPLE_INDEX_MAX = 23;

function choice(fallback, allowed) {
  return Object.freeze({ kind: 'choice', fallback, allowed: Object.freeze([...allowed]) });
}

function slider(fallback, min, max, step) {
  return Object.freeze({ kind: 'slider', fallback, min, max, step });
}

function deepFreeze(value) {
  for (const item of Object.values(value)) {
    if (item && typeof item === 'object') deepFreeze(item);
  }
  return Object.freeze(value);
}

// Every persisted setting, with the values its control accepts. The key order is the saved and bookmarked order.
export const SETTINGS_SCHEMA = deepFreeze({
  neuronModel: choice('hh', ['hh', 'izh']),
  hh: {
    preset: choice('healthy', Object.keys(HH_PRESETS)),
    iExt: slider(10, 0, 30, 0.5),
    gNa: slider(120, 40, 160, 1),
    gK: slider(36, 10, 60, 0.5),
    gL: slider(0.3, 0.1, 1, 0.01),
    q10: slider(1, 0.5, 3, 0.05),
    naBlockPct: slider(0, 0, 100, 1),
    kBlockPct: slider(0, 0, 100, 1)
  },
  izh: {
    regime: choice('RS', Object.keys(IZHIKEVICH_REGIMES)),
    current: slider(10, 0, 20, 0.5)
  },
  stdp: {
    deltaT: slider(10, -60, 60, 1),
    repetitions: slider(60, 10, 120, 5)
  },
  decoder: {
    sampleClass: choice(0, SIGNAL_CLASSES.map((klass, index) => index)),
    sampleIndex: slider(0, 0, SAMPLE_INDEX_MAX, 1),
    snrDb: slider(30, -5, 30, 1),
    encoding: choice('rate', ['rate', 'latency']),
    lesionFraction: slider(0, 0, 0.6, 0.05),
    lesionMode: choice('random', ['random', 'top-active'])
  },
  theme: choice('dark', ['dark', 'light'])
});

function defaultsFrom(schema) {
  const defaults = {};
  for (const [key, spec] of Object.entries(schema)) {
    defaults[key] = spec.kind ? spec.fallback : defaultsFrom(spec);
  }
  return defaults;
}

export const DEFAULT_SETTINGS = deepFreeze(defaultsFrom(SETTINGS_SCHEMA));

export function isSettingsObject(value) {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

function decimalPlaces(...numbers) {
  return numbers.reduce((most, number) => Math.max(most, (String(number).split('.')[1] || '').length), 0);
}

// Clamps to the control's range, then moves to the nearest step the control can hold.
function nearestOnSlider(spec, value) {
  const bounded = Math.min(spec.max, Math.max(spec.min, value));
  const steps = Math.round((bounded - spec.min) / spec.step);
  const places = decimalPlaces(spec.min, spec.max, spec.step);
  return Number(Math.min(spec.max, Math.max(spec.min, spec.min + steps * spec.step)).toFixed(places));
}

// Returns settings that hold only schema fields with values the controls accept. It also names the fields that
// held a value the controls cannot accept and, among those, the numbers that were moved to the nearest value
// their slider holds instead of being reset. A field that is simply absent takes its default without being
// reported. It never throws, whatever it is given.
export function sanitizeSettings(input) {
  const source = isSettingsObject(input) ? input : {};
  const settings = {};
  const invalidFields = [];
  const movedFields = [];
  const has = (object, key) => Object.prototype.hasOwnProperty.call(object, key);
  const apply = (spec, present, value, label, target, key) => {
    if (!present) {
      target[key] = spec.fallback;
      return;
    }
    if (spec.kind === 'choice') {
      if (spec.allowed.includes(value)) {
        target[key] = value;
      } else {
        target[key] = spec.fallback;
        invalidFields.push(label);
      }
      return;
    }
    if (typeof value !== 'number' || !Number.isFinite(value)) {
      target[key] = spec.fallback;
      invalidFields.push(label);
      return;
    }
    const accepted = nearestOnSlider(spec, value);
    target[key] = accepted;
    if (accepted !== value) {
      invalidFields.push(label);
      movedFields.push(label);
    }
  };
  for (const [key, spec] of Object.entries(SETTINGS_SCHEMA)) {
    if (spec.kind) {
      apply(spec, has(source, key), source[key], key, settings, key);
    } else {
      const group = isSettingsObject(source[key]) ? source[key] : null;
      if (has(source, key) && !group) invalidFields.push(key);
      settings[key] = {};
      for (const [name, field] of Object.entries(spec)) {
        const present = group !== null && has(group, name);
        apply(field, present, present ? group[name] : undefined, `${key}.${name}`, settings[key], name);
      }
    }
  }
  return { settings, invalidFields, movedFields };
}

export function describeUnreadableSettings(source) {
  return `The ${source} could not be read, so the default settings were restored.`;
}

// Says what happened to each setting a bookmark or saved state got wrong: a value its control cannot offer was
// reset to the default, and a number was moved to the nearest value its slider holds.
export function describeInvalidSettings(source, invalidFields, movedFields = []) {
  const total = invalidFields.length;
  const moved = movedFields.length;
  const reset = total - moved;
  const lead = `The ${source} held ${total} invalid ${total === 1 ? 'setting' : 'settings'}`;
  if (moved === 0) {
    return `${lead}, which ${reset === 1 ? 'was reset to its default' : 'were reset to their defaults'}.`;
  }
  if (reset === 0) {
    return `${lead}, which ${moved === 1 ? 'was moved to the nearest allowed value' : 'were moved to the nearest allowed values'}.`;
  }
  return `${lead}: ${reset === 1 ? '1 was reset to its default' : `${reset} were reset to their defaults`} and ${moved === 1 ? '1 was moved to the nearest allowed value' : `${moved} were moved to the nearest allowed values`}.`;
}
