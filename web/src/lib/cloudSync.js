const APPS_SCRIPT_URL_KEY = 'fitessian_apps_script_url';
const SYNC_ID_KEY = 'fitessian_sync_id';
const LAST_SYNCED_AT_KEY = 'fitessian_last_synced_at';
const AUTO_SYNC_KEY = 'fitessian_auto_sync_enabled';

export function getLastSyncedAt() {
  try {
    return localStorage.getItem(LAST_SYNCED_AT_KEY) || '';
  } catch {
    return '';
  }
}

export function setLastSyncedAt(iso) {
  try {
    if (iso) localStorage.setItem(LAST_SYNCED_AT_KEY, iso);
    else localStorage.removeItem(LAST_SYNCED_AT_KEY);
  } catch {
    // ignore storage errors
  }
}

export function getAutoSyncEnabled() {
  try {
    const raw = localStorage.getItem(AUTO_SYNC_KEY);
    if (raw === null) {
      return Boolean(getAppsScriptUrl() && getSyncId());
    }
    return raw === 'true';
  } catch {
    return false;
  }
}

export function setAutoSyncEnabled(enabled) {
  try {
    localStorage.setItem(AUTO_SYNC_KEY, enabled ? 'true' : 'false');
    return Boolean(enabled);
  } catch {
    return Boolean(enabled);
  }
}

export function getAppsScriptUrl() {
  try {
    const saved = localStorage.getItem(APPS_SCRIPT_URL_KEY)?.trim() || '';
    return saved || import.meta.env.VITE_APPS_SCRIPT_URL?.trim() || '';
  } catch {
    return import.meta.env.VITE_APPS_SCRIPT_URL?.trim() || '';
  }
}

export function saveAppsScriptUrl(url) {
  try {
    const clean = (url || '').trim();
    if (clean) localStorage.setItem(APPS_SCRIPT_URL_KEY, clean);
    else localStorage.removeItem(APPS_SCRIPT_URL_KEY);
    return clean;
  } catch {
    return '';
  }
}

export function getSyncId() {
  try {
    return localStorage.getItem(SYNC_ID_KEY)?.trim() || '';
  } catch {
    return '';
  }
}

export function saveSyncId(id) {
  try {
    const clean = (id || '').trim();
    if (clean) localStorage.setItem(SYNC_ID_KEY, clean);
    else localStorage.removeItem(SYNC_ID_KEY);
    return clean;
  } catch {
    return '';
  }
}

export async function saveCloudBackup(syncId, data, scriptUrl) {
  const url = (scriptUrl || getAppsScriptUrl()).trim();
  const id = (syncId || getSyncId()).trim();

  if (!url) throw new Error('Missing Google Apps Script Web App URL.');
  if (!id) throw new Error('Please enter a Sync ID (e.g., yourname-fit).');

  // Use text/plain;charset=utf-8 to avoid CORS preflight with Google Apps Script
  const res = await fetch(url, {
    method: 'POST',
    headers: { 'Content-Type': 'text/plain;charset=utf-8' },
    body: JSON.stringify({ sync_id: id, data }),
  });

  if (!res.ok) {
    throw new Error(`Cloud backup failed (${res.status}).`);
  }

  let json = {};
  try {
    json = await res.json();
  } catch {
    json = { ok: true };
  }

  if (json.ok === false) {
    throw new Error(json.error || 'Failed to save cloud backup.');
  }

  const updatedAt = json.updated_at || new Date().toISOString();
  setLastSyncedAt(updatedAt);
  return {
    ok: true,
    updated_at: updatedAt,
  };
}

export async function loadCloudBackup(syncId, scriptUrl) {
  const url = (scriptUrl || getAppsScriptUrl()).trim();
  const id = (syncId || getSyncId()).trim();

  if (!url) return { ok: false, error: 'Missing Google Apps Script Web App URL.' };
  if (!id) return { ok: false, error: 'Please enter a Sync ID.' };

  const sep = url.includes('?') ? '&' : '?';
  const res = await fetch(`${url}${sep}action=load&sync_id=${encodeURIComponent(id)}`);

  if (!res.ok) {
    return { ok: false, error: `Cloud load failed (${res.status}).` };
  }

  const json = await res.json();
  return {
    ok: Boolean(json.ok),
    data: json.data || null,
    updated_at: json.updated_at || null,
    error: json.error || null,
  };
}
