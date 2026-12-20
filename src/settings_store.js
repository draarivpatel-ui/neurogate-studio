export function writeSettingsSnapshot(storage, key, settings, onFailure) {
  try {
    storage.setItem(key, JSON.stringify(settings));
    return true;
  } catch (error) {
    if (typeof onFailure === 'function') onFailure(error);
    return false;
  }
}
