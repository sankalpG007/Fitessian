import Dexie from 'dexie';

const OPENROUTER_KEY_STORAGE = 'fitessian_openrouter_api_key_v1';

export const DEFAULT_GOALS = {
  calories: 2000,
  protein_g: 140,
  carbs_g: 200,
  fat_g: 65,
};

export const db = new Dexie('FitessianDB');

db.version(1).stores({
  user_goals: 'id, daily_calories, protein_g, carbs_g, fat_g, updated_at',
  journal_messages: 'id, role, content, image_data, created_at',
  entries: 'id, message_id, entry_type, title, portion, calories, protein_g, carbs_g, fat_g, is_favorite, logged_at',
  weight_logs: 'id, weight_kg, logged_at',
});

db.version(2).stores({
  user_goals: 'id, daily_calories, protein_g, carbs_g, fat_g, updated_at',
  user_profile:
    'id, gender, age, height_cm, current_weight_kg, target_weight_kg, activity_level, goal, diet_style, maintenance_calories, target_calories, updated_at',
  journal_messages: 'id, role, content, image_data, created_at',
  entries: 'id, message_id, entry_type, title, portion, calories, protein_g, carbs_g, fat_g, is_favorite, logged_at',
  weight_logs: 'id, weight_kg, logged_at',
});

db.version(3).stores({
  user_goals: 'id, daily_calories, protein_g, carbs_g, fat_g, updated_at',
  user_profile:
    'id, name, avatar, gender, age, height_cm, current_weight_kg, target_weight_kg, activity_level, goal, diet_style, maintenance_calories, target_calories, updated_at',
  journal_messages: 'id, role, content, image_data, created_at',
  entries: 'id, message_id, entry_type, title, portion, calories, protein_g, carbs_g, fat_g, is_favorite, logged_at',
  weight_logs: 'id, weight_kg, logged_at',
  hydration_logs: 'id, log_date, amount_ml, goal_ml, updated_at',
});

function uid() {
  if (typeof crypto !== 'undefined' && crypto.randomUUID) return crypto.randomUUID();
  return `${Date.now()}-${Math.random().toString(36).slice(2, 9)}`;
}

export function getTodayStr() {
  const now = new Date();
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, '0');
  const d = String(now.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

// Kept for signature compatibility with existing components
export async function getActiveUser() {
  return null;
}

// --- OpenRouter API Key (saved browser key or env fallback) ---
export function getOpenRouterApiKey() {
  const saved = (() => {
    try {
      return localStorage.getItem(OPENROUTER_KEY_STORAGE)?.trim() || '';
    } catch {
      return '';
    }
  })();
  return saved || import.meta.env.VITE_OPENROUTER_API_KEY?.trim() || '';
}

export function saveOpenRouterApiKey(key) {
  try {
    const clean = (key || '').trim();
    if (clean) {
      localStorage.setItem(OPENROUTER_KEY_STORAGE, clean);
    } else {
      localStorage.removeItem(OPENROUTER_KEY_STORAGE);
    }
    return clean;
  } catch {
    return '';
  }
}

// --- User Profile (Onboarding) ---
export async function getUserProfile() {
  const row = await db.user_profile.get('default');
  return row || null;
}

export async function saveUserProfile(profile) {
  const row = {
    id: 'default',
    name: (profile.name || '').trim() || 'Friend',
    avatar: profile.avatar || '🏃',
    gender: profile.gender === 'female' ? 'female' : 'male',
    age: Math.max(10, Math.round(Number(profile.age) || 25)),
    height_cm: Math.round((Number(profile.height_cm) || 170) * 10) / 10,
    current_weight_kg: Math.round((Number(profile.current_weight_kg) || 70) * 100) / 100,
    target_weight_kg: Math.round((Number(profile.target_weight_kg) || 70) * 100) / 100,
    activity_level: Number(profile.activity_level) || 1.55,
    goal: profile.goal || 'maintain',
    diet_style: profile.diet_style || 'balanced',
    maintenance_calories: Math.round(Number(profile.maintenance_calories) || DEFAULT_GOALS.calories),
    target_calories: Math.round(Number(profile.target_calories) || DEFAULT_GOALS.calories),
    updated_at: new Date().toISOString(),
  };
  await db.user_profile.put(row);
  return row;
}

// --- Hydration Tracker ---
export const DEFAULT_HYDRATION_GOAL_ML = 2500;

export async function getHydration(dateStr) {
  const row = await db.hydration_logs.get(dateStr);
  return {
    log_date: dateStr,
    amount_ml: Number(row?.amount_ml) || 0,
    goal_ml: Number(row?.goal_ml) || DEFAULT_HYDRATION_GOAL_ML,
  };
}

export async function addHydration(dateStr, deltaMl) {
  const current = await getHydration(dateStr);
  const next = Math.max(0, current.amount_ml + Number(deltaMl || 0));
  const row = {
    id: dateStr,
    log_date: dateStr,
    amount_ml: next,
    goal_ml: current.goal_ml,
    updated_at: new Date().toISOString(),
  };
  await db.hydration_logs.put(row);
  return row;
}

// --- Daily Streak ---
export async function getDailyStreak() {
  const entries = await db.entries.toArray();
  const loggedDates = new Set(
    entries.map((e) => e.log_date || (e.logged_at || '').slice(0, 10)).filter(Boolean),
  );
  if (loggedDates.size === 0) return 0;

  let streak = 0;
  const dt = new Date();
  const format = (d) =>
    `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;

  // If today isn't logged yet, allow checking from yesterday so streak stays alive during the day
  if (!loggedDates.has(format(dt))) {
    dt.setDate(dt.getDate() - 1);
  }
  while (loggedDates.has(format(dt))) {
    streak += 1;
    dt.setDate(dt.getDate() - 1);
  }
  return streak;
}

// --- Reset All Data (Switch User / Start Fresh) ---
export async function resetAllData() {
  await db.transaction(
    'rw',
    db.user_goals,
    db.user_profile,
    db.journal_messages,
    db.entries,
    db.weight_logs,
    db.hydration_logs,
    async () => {
      await Promise.all([
        db.user_goals.clear(),
        db.user_profile.clear(),
        db.journal_messages.clear(),
        db.entries.clear(),
        db.weight_logs.clear(),
        db.hydration_logs.clear(),
      ]);
    },
  );
}

// --- Goals ---
export async function loadGoals() {
  const row = await db.user_goals.get('default');
  if (!row) return { ...DEFAULT_GOALS };
  return {
    calories: Number(row.daily_calories) || DEFAULT_GOALS.calories,
    protein_g: Number(row.protein_g) || 0,
    carbs_g: Number(row.carbs_g) || 0,
    fat_g: Number(row.fat_g) || 0,
  };
}

export async function saveGoals(goals) {
  const clean = {
    calories: Math.max(500, Math.round(Number(goals.calories) || DEFAULT_GOALS.calories)),
    protein_g: Math.max(0, Math.round(Number(goals.protein_g) || 0)),
    carbs_g: Math.max(0, Math.round(Number(goals.carbs_g) || 0)),
    fat_g: Math.max(0, Math.round(Number(goals.fat_g) || 0)),
  };
  await db.user_goals.put({
    id: 'default',
    daily_calories: clean.calories,
    protein_g: clean.protein_g,
    carbs_g: clean.carbs_g,
    fat_g: clean.fat_g,
    updated_at: new Date().toISOString(),
  });
  return clean;
}

// --- Day Data (Messages + Entries) ---
export async function loadDayData(dateStr) {
  const [allMsgs, allEntries] = await Promise.all([
    db.journal_messages.orderBy('created_at').toArray(),
    db.entries.orderBy('logged_at').toArray(),
  ]);

  const messages = allMsgs
    .filter((m) => (m.log_date || (m.created_at || '').slice(0, 10)) === dateStr)
    .map((m) => ({
      ...m,
      log_date: m.log_date || (m.created_at || '').slice(0, 10),
    }));

  const entries = allEntries
    .filter((e) => (e.log_date || (e.logged_at || '').slice(0, 10)) === dateStr)
    .map((e) => ({
      ...e,
      log_date: e.log_date || (e.logged_at || '').slice(0, 10),
    }));

  return { messages, entries };
}

export async function addMessage(msg) {
  const row = {
    id: msg.id || uid(),
    log_date: msg.log_date || getTodayStr(),
    role: msg.role,
    content: msg.content,
    image_data: msg.image_data || null,
    intent: msg.intent || null,
    created_at: msg.created_at || new Date().toISOString(),
  };
  await db.journal_messages.put(row);
  return row;
}

export async function addEntry(entry) {
  const now = new Date().toISOString();
  const row = {
    id: entry.id || uid(),
    message_id: entry.message_id || null,
    log_date: entry.log_date || getTodayStr(),
    entry_type: entry.entry_type === 'exercise' ? 'exercise' : 'food',
    title: entry.title,
    portion: entry.portion || '',
    calories: Number(entry.calories) || 0,
    protein_g: Number(entry.protein_g) || 0,
    carbs_g: Number(entry.carbs_g) || 0,
    fat_g: Number(entry.fat_g) || 0,
    is_favorite: Boolean(entry.is_favorite),
    logged_at: entry.logged_at || entry.created_at || now,
    updated_at: now,
  };
  await db.entries.put(row);
  return row;
}

export async function updateEntry(id, patch) {
  const existing = await db.entries.get(id);
  if (!existing) return null;
  const updated = {
    ...existing,
    ...patch,
    updated_at: new Date().toISOString(),
  };
  await db.entries.put(updated);
  return updated;
}

export async function deleteEntry(id) {
  await db.entries.delete(id);
}

export async function updateMessageContent(messageId, newContent) {
  const existing = await db.journal_messages.get(messageId);
  if (!existing) return null;
  const updated = {
    ...existing,
    content: newContent,
  };
  await db.journal_messages.put(updated);
  return updated;
}

export async function updateAssistantMessage(messageId, newContent, intent) {
  const existing = await db.journal_messages.get(messageId);
  if (!existing) return null;
  const updated = {
    ...existing,
    content: newContent,
    ...(intent ? { intent } : {}),
  };
  await db.journal_messages.put(updated);
  return updated;
}

export async function deleteEntriesByMessageId(messageId) {
  if (!messageId) return;
  const linked = await db.entries.where('message_id').equals(messageId).toArray();
  if (linked.length > 0) {
    await db.entries.bulkDelete(linked.map((e) => e.id));
  }
}

// --- Favorites ---
export async function loadFavorites() {
  const all = await db.entries.toArray();
  const favRows = all
    .filter((e) => Boolean(e.is_favorite))
    .sort((a, b) => (b.updated_at || b.logged_at || '').localeCompare(a.updated_at || a.logged_at || ''));

  const seen = new Set();
  const unique = [];
  for (const r of favRows) {
    const key = r.title.trim().toLowerCase();
    if (!seen.has(key)) {
      seen.add(key);
      unique.push(r);
    }
  }
  return unique;
}

// --- Weight Logs ---
export async function loadWeightLogs() {
  const logs = await db.weight_logs.toArray();
  return logs
    .map((w) => ({
      ...w,
      weight_kg: Number(w.weight_kg),
      log_date: w.log_date || (w.logged_at || '').slice(0, 10),
    }))
    .sort((a, b) => a.log_date.localeCompare(b.log_date));
}

export async function upsertWeightLog(dateStr, weightKg, note = '') {
  const value = Math.round(Number(weightKg) * 100) / 100;
  const all = await db.weight_logs.toArray();
  const existing = all.find((w) => (w.log_date || (w.logged_at || '').slice(0, 10)) === dateStr);
  const row = {
    id: existing ? existing.id : uid(),
    log_date: dateStr,
    weight_kg: value,
    note,
    logged_at: `${dateStr}T12:00:00.000Z`,
  };
  await db.weight_logs.put(row);
  return row;
}

// --- Export / Import JSON Backup ---
export async function exportDatabase() {
  const [user_goals, user_profile, journal_messages, entries, weight_logs, hydration_logs] = await Promise.all([
    db.user_goals.toArray(),
    db.user_profile.toArray(),
    db.journal_messages.toArray(),
    db.entries.toArray(),
    db.weight_logs.toArray(),
    db.hydration_logs.toArray(),
  ]);

  return {
    app: 'Fitessian',
    version: 3,
    exported_at: new Date().toISOString(),
    data: {
      user_goals,
      user_profile,
      journal_messages,
      entries,
      weight_logs,
      hydration_logs,
    },
  };
}

export async function importDatabase(payload) {
  const data = payload?.data || payload;
  if (!data || typeof data !== 'object') {
    throw new Error('Invalid backup file format.');
  }

  await db.transaction(
    'rw',
    db.user_goals,
    db.user_profile,
    db.journal_messages,
    db.entries,
    db.weight_logs,
    db.hydration_logs,
    async () => {
      if (Array.isArray(data.user_goals)) {
        await db.user_goals.clear();
        if (data.user_goals.length) await db.user_goals.bulkPut(data.user_goals);
      }
      if (Array.isArray(data.user_profile)) {
        await db.user_profile.clear();
        if (data.user_profile.length) await db.user_profile.bulkPut(data.user_profile);
      }
      if (Array.isArray(data.journal_messages)) {
        await db.journal_messages.clear();
        if (data.journal_messages.length) await db.journal_messages.bulkPut(data.journal_messages);
      }
      if (Array.isArray(data.entries)) {
        await db.entries.clear();
        if (data.entries.length) await db.entries.bulkPut(data.entries);
      }
      if (Array.isArray(data.weight_logs)) {
        await db.weight_logs.clear();
        if (data.weight_logs.length) await db.weight_logs.bulkPut(data.weight_logs);
      }
      if (Array.isArray(data.hydration_logs)) {
        await db.hydration_logs.clear();
        if (data.hydration_logs.length) await db.hydration_logs.bulkPut(data.hydration_logs);
      }
    },
  );
}
