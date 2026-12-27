import { isSettingsObject, sanitizeSettings } from './settings_schema.js';

// Matches a #sim=<payload> fragment. The payload is URL-safe base64 (no padding) so it survives
// being pasted into an address bar without escaping.
const SIM_HASH_PATTERN = /sim=([A-Za-z0-9_-]+)/;

// Reject absurdly large payloads before attempting to decode them.
const MAX_PAYLOAD_LENGTH = 8192;

function toUrlSafeBase64(text) {
  return btoa(text).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
}

function fromUrlSafeBase64(payload) {
  const standard = payload.replace(/-/g, '+').replace(/_/g, '/');
  const padded = standard + '='.repeat((4 - (standard.length % 4)) % 4);
  return atob(padded);
}

// Serializes a settings object into a compact URL-safe payload for the #sim= fragment.
export function encodeSimHash(settings) {
  return toUrlSafeBase64(JSON.stringify(settings));
}

// Extracts the #sim= payload from a location hash, or null when the hash holds no experiment link.
export function readSimHash(hash) {
  const match = SIM_HASH_PATTERN.exec(typeof hash === 'string' ? hash : '');
  return match ? match[1] : null;
}

// Decodes and validates a #sim= payload. Returns sanitized settings that satisfy the schema, or
// null when the payload is malformed, oversized, not an object, or fails to parse. Never throws.
export function decodeSimHash(payload) {
  if (typeof payload !== 'string' || payload.length === 0 || payload.length > MAX_PAYLOAD_LENGTH) {
    return null;
  }
  try {
    const json = fromUrlSafeBase64(payload);
    const parsed = JSON.parse(json);
    if (!isSettingsObject(parsed)) return null;
    const { settings } = sanitizeSettings(parsed);
    return settings;
  } catch (error) {
    return null;
  }
}

// Builds a full shareable URL for the current settings against a base URL (no hash).
export function buildSimUrl(baseUrl, settings) {
  const base = typeof baseUrl === 'string' ? baseUrl.split('#')[0] : '';
  return `${base}#sim=${encodeSimHash(settings)}`;
}
