const STATE_HASH_PATTERN = /state=([A-Za-z0-9+/=]+)/;

export function writeSettingsSnapshot(storage, key, settings, onFailure) {
  try {
    storage.setItem(key, JSON.stringify(settings));
    return true;
  } catch (error) {
    if (typeof onFailure === 'function') onFailure(error);
    return false;
  }
}

export function encodeStateHash(settings) {
  return btoa(JSON.stringify(settings));
}

// The state encoded in a bookmark hash, or null when the hash holds no bookmark (an empty hash or a section anchor).
export function readStateHash(hash) {
  const match = STATE_HASH_PATTERN.exec(typeof hash === 'string' ? hash : '');
  return match ? match[1] : null;
}

// A bookmark is a snapshot of one moment. Once the lab has moved on and been saved again, the address bar must
// stop overriding that save, so a bookmark that no longer matches the current state is stale.
export function isStaleStateHash(hash, encodedState) {
  const bookmarked = readStateHash(hash);
  return bookmarked !== null && bookmarked !== encodedState;
}
