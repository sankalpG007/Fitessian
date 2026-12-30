import React, { useEffect, useMemo, useState, useCallback, useRef } from 'react';
import { AlertCircle } from 'lucide-react';
import SummaryHeader from './components/SummaryHeader.jsx';
import ChatFeed from './components/ChatFeed.jsx';
import FavoritesBar from './components/FavoritesBar.jsx';
import ChatInput from './components/ChatInput.jsx';
import SettingsModal from './components/SettingsModal.jsx';
import OnboardingModal from './components/OnboardingModal.jsx';
import { isOpenRouterConfigured, parseWithOpenRouter } from './lib/openrouter.js';
import {
  saveCloudBackup,
  loadCloudBackup,
  getAppsScriptUrl,
  getSyncId,
  getLastSyncedAt,
  setLastSyncedAt,
  getAutoSyncEnabled,
} from './lib/cloudSync.js';
import {
  DEFAULT_GOALS,
  getTodayStr,
  getUserProfile,
  saveUserProfile,
  loadGoals,
  saveGoals,
  loadDayData,
  addMessage,
  addEntry,
  updateEntry,
  deleteEntry,
  updateMessageContent,
  updateAssistantMessage,
  deleteEntriesByMessageId,
  loadFavorites,
  loadWeightLogs,
  upsertWeightLog,
  getHydration,
  addHydration,
  getDailyStreak,
  resetAllData,
  exportDatabase,
  importDatabase,
} from './lib/storage.js';

export default function App() {
  const todayStr = useMemo(() => getTodayStr(), []);
  const [dateStr, setDateStr] = useState(todayStr);
  const [goals, setGoals] = useState(DEFAULT_GOALS);
  const [messages, setMessages] = useState([]);
  const [entries, setEntries] = useState([]);
  const [favorites, setFavorites] = useState([]);
  const [weightLogs, setWeightLogs] = useState([]);
  const [hydration, setHydration] = useState({ amount_ml: 0, goal_ml: 2500 });
  const [streak, setStreak] = useState(0);
  const [sending, setSending] = useState(false);
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [onboardingOpen, setOnboardingOpen] = useState(false);
  const [userProfile, setUserProfile] = useState(null);
  const [openRouterReady, setOpenRouterReady] = useState(() => isOpenRouterConfigured());
  const [syncStatus, setSyncStatus] = useState(null); // null | 'syncing' | 'synced' | 'offline'
  const autoPushTimerRef = useRef(null);
  const lastAutoPullRef = useRef(0);

  // Load global data from IndexedDB
  const reloadAll = useCallback(async (targetDate) => {
    const [profile, loadedGoals, loadedFavs, loadedWeights, dayData, loadedHydration, currentStreak] =
      await Promise.all([
        getUserProfile(),
        loadGoals(),
        loadFavorites(),
        loadWeightLogs(),
        loadDayData(targetDate),
        getHydration(targetDate),
        getDailyStreak(),
      ]);
    setUserProfile(profile);
    if (!profile) setOnboardingOpen(true);
    setGoals(loadedGoals);
    setFavorites(loadedFavs);
    setWeightLogs(loadedWeights);
    setMessages(dayData.messages);
    setEntries(dayData.entries);
    setHydration(loadedHydration);
    setStreak(currentStreak);
  }, []);

  useEffect(() => {
    reloadAll(dateStr);
  }, [dateStr, reloadAll]);

  // --- Silent Auto-Sync (Pull on load/focus + Debounced Push) ---
  const performAutoPull = useCallback(async () => {
    const url = getAppsScriptUrl();
    const id = getSyncId();
    if (!url || !id || !getAutoSyncEnabled()) {
      setSyncStatus(null);
      return;
    }
    if (typeof navigator !== 'undefined' && !navigator.onLine) {
      setSyncStatus('offline');
      return;
    }
    const now = Date.now();
    if (now - lastAutoPullRef.current < 30000) return;
    lastAutoPullRef.current = now;

    try {
      setSyncStatus('syncing');
      const res = await loadCloudBackup(id, url);
      if (res?.ok && res.data && res.updated_at) {
        const localIso = getLastSyncedAt();
        if (!localIso || new Date(res.updated_at).getTime() > new Date(localIso).getTime()) {
          await importDatabase(res.data);
          setLastSyncedAt(res.updated_at);
          await reloadAll(dateStr);
        }
      }
      setSyncStatus('synced');
    } catch {
      setSyncStatus(navigator.onLine ? null : 'offline');
    }
  }, [dateStr, reloadAll]);

  useEffect(() => {
    performAutoPull();

    const onVisibility = () => {
      if (document.visibilityState === 'visible') performAutoPull();
    };
    const onFocus = () => performAutoPull();
    const onOffline = () => setSyncStatus('offline');
    const onOnline = () => performAutoPull();

    document.addEventListener('visibilitychange', onVisibility);
    window.addEventListener('focus', onFocus);
    window.addEventListener('offline', onOffline);
    window.addEventListener('online', onOnline);
    return () => {
      document.removeEventListener('visibilitychange', onVisibility);
      window.removeEventListener('focus', onFocus);
      window.removeEventListener('offline', onOffline);
      window.removeEventListener('online', onOnline);
    };
  }, [performAutoPull]);

  const scheduleAutoPush = useCallback(() => {
    const url = getAppsScriptUrl();
    const id = getSyncId();
    if (!url || !id || !getAutoSyncEnabled()) return;
    if (autoPushTimerRef.current) clearTimeout(autoPushTimerRef.current);

    autoPushTimerRef.current = setTimeout(async () => {
      if (typeof navigator !== 'undefined' && !navigator.onLine) {
        setSyncStatus('offline');
        return;
      }
      try {
        setSyncStatus('syncing');
        const backup = await exportDatabase();
        const res = await saveCloudBackup(id, backup, url);
        if (res?.updated_at) setLastSyncedAt(res.updated_at);
        setSyncStatus('synced');
      } catch {
        setSyncStatus(navigator.onLine ? null : 'offline');
      }
    }, 2000);
  }, []);

  useEffect(() => {
    return () => {
      if (autoPushTimerRef.current) clearTimeout(autoPushTimerRef.current);
    };
  }, []);

  // Daily summary calculation
  const summary = useMemo(() => {
    let foodCalories = 0;
    let exerciseCalories = 0;
    let protein = 0;
    let carbs = 0;
    let fat = 0;

    for (const e of entries) {
      if (e.entry_type === 'exercise') {
        exerciseCalories += Number(e.calories) || 0;
      } else {
        foodCalories += Number(e.calories) || 0;
        protein += Number(e.protein_g) || 0;
        carbs += Number(e.carbs_g) || 0;
        fat += Number(e.fat_g) || 0;
      }
    }

    const remaining = goals.calories - foodCalories + exerciseCalories;
    return { foodCalories, exerciseCalories, remaining, protein, carbs, fat };
  }, [entries, goals]);

  const refreshFavorites = useCallback(async () => {
    const favs = await loadFavorites();
    setFavorites(favs);
  }, []);

  async function handleSend({ text, imageBase64, imageMimeType }) {
    if (sending) return;
    setSending(true);

    try {
      const userMsg = await addMessage({
        log_date: dateStr,
        role: 'user',
        content: text || (imageBase64 ? 'Logged a meal photo' : ''),
        image_data: imageBase64 || null,
      });
      setMessages((prev) => [...prev, userMsg]);

      const ai = await parseWithOpenRouter({
        text,
        imageBase64,
        imageMimeType,
        goals,
        recentEntries: entries,
        summary,
        dateStr,
        userProfile,
      });

      const assistantMsg = await addMessage({
        log_date: dateStr,
        role: 'assistant',
        content: ai.reply,
        intent: ai.intent,
      });
      setMessages((prev) => [...prev, assistantMsg]);

      if (ai.intent === 'log_entries' && ai.entries.length > 0) {
        const created = [];
        for (const item of ai.entries) {
          const saved = await addEntry({
            ...item,
            message_id: assistantMsg.id,
            log_date: dateStr,
          });
          created.push(saved);
        }
        setEntries((prev) => [...prev, ...created]);
      } else if (ai.intent === 'update_last' && ai.entries.length > 0) {
        const last = entries[entries.length - 1];
        if (last) {
          const first = ai.entries[0];
          const updated = await updateEntry(last.id, {
            entry_type: first.entry_type,
            title: first.title,
            portion: first.portion,
            calories: first.calories,
            protein_g: first.protein_g,
            carbs_g: first.carbs_g,
            fat_g: first.fat_g,
            message_id: assistantMsg.id,
          });
          if (updated) {
            setEntries((prev) => prev.map((e) => (e.id === updated.id ? updated : e)));
          }
          if (ai.entries.length > 1) {
            const extras = [];
            for (const extra of ai.entries.slice(1)) {
              extras.push(
                await addEntry({ ...extra, message_id: assistantMsg.id, log_date: dateStr }),
              );
            }
            setEntries((prev) => [...prev, ...extras]);
          }
          await refreshFavorites();
        }
      } else if (ai.intent === 'delete_last') {
        const last = entries[entries.length - 1];
        if (last) {
          await deleteEntry(last.id);
          setEntries((prev) => prev.filter((e) => e.id !== last.id));
          await refreshFavorites();
        }
      } else if (ai.intent === 'log_weight' && ai.weight_kg != null) {
        await upsertWeightLog(dateStr, ai.weight_kg, 'Logged via chat');
        const updatedWeights = await loadWeightLogs();
        setWeightLogs(updatedWeights);
      }
      scheduleAutoPush();
    } catch (err) {
      const errMsg = await addMessage({
        log_date: dateStr,
        role: 'assistant',
        content: err?.message || 'Something went wrong while calling OpenRouter.',
        intent: 'qa',
      });
      setMessages((prev) => [...prev, errMsg]);
    } finally {
      setSending(false);
    }
  }

  async function handleSelectFavorite(fav) {
    const assistantMsg = await addMessage({
      log_date: dateStr,
      role: 'assistant',
      content: `Quick-logged ${fav.title}.`,
      intent: 'log_entries',
    });
    const saved = await addEntry({
      message_id: assistantMsg.id,
      log_date: dateStr,
      entry_type: fav.entry_type,
      title: fav.title,
      portion: fav.portion,
      calories: fav.calories,
      protein_g: fav.protein_g,
      carbs_g: fav.carbs_g,
      fat_g: fav.fat_g,
      is_favorite: true,
    });
    setMessages((prev) => [...prev, assistantMsg]);
    setEntries((prev) => [...prev, saved]);
    scheduleAutoPush();
  }

  async function handleEditUserMessage(userMessageId, newContent) {
    const trimmed = (newContent || '').trim();
    if (!trimmed) return;

    const msgIdx = messages.findIndex((m) => m.id === userMessageId);
    if (msgIdx === -1) return;
    const userMsg = messages[msgIdx];
    if (trimmed === (userMsg.content || '').trim()) return;

    const nextMsg = messages[msgIdx + 1];
    const assistantMsg = nextMsg && nextMsg.role === 'assistant' ? nextMsg : null;

    // Update user message in IndexedDB
    await updateMessageContent(userMessageId, trimmed);
    setMessages((prev) =>
      prev.map((m) => (m.id === userMessageId ? { ...m, content: trimmed } : m)),
    );

    try {
      const otherEntries = assistantMsg
        ? entries.filter((e) => e.message_id !== assistantMsg.id)
        : entries;

      const ai = await parseWithOpenRouter({
        text: trimmed,
        imageBase64: userMsg.image_data || null,
        imageMimeType: 'image/jpeg',
        goals,
        recentEntries: otherEntries,
        summary,
        dateStr: userMsg.log_date || dateStr,
        userProfile,
      });

      let targetAssistantId = assistantMsg?.id || null;
      if (targetAssistantId) {
        await deleteEntriesByMessageId(targetAssistantId);
        await updateAssistantMessage(targetAssistantId, ai.reply, ai.intent);
        setMessages((prev) =>
          prev.map((m) =>
            m.id === targetAssistantId ? { ...m, content: ai.reply, intent: ai.intent } : m,
          ),
        );
      } else {
        const createdAssistant = await addMessage({
          log_date: userMsg.log_date || dateStr,
          role: 'assistant',
          content: ai.reply,
          intent: ai.intent,
        });
        targetAssistantId = createdAssistant.id;
        setMessages((prev) => {
          const copy = [...prev];
          copy.splice(msgIdx + 1, 0, createdAssistant);
          return copy;
        });
      }

      const newEntries = [];
      if (ai.intent === 'log_entries' && ai.entries.length > 0) {
        for (const item of ai.entries) {
          const saved = await addEntry({
            ...item,
            message_id: targetAssistantId,
            log_date: userMsg.log_date || dateStr,
            logged_at: userMsg.created_at || new Date().toISOString(),
          });
          newEntries.push(saved);
        }
      } else if (ai.intent === 'log_weight' && ai.weight_kg != null) {
        await upsertWeightLog(userMsg.log_date || dateStr, ai.weight_kg, 'Edited via chat');
        const updatedWeights = await loadWeightLogs();
        setWeightLogs(updatedWeights);
      }

      setEntries((prev) => [
        ...prev.filter((e) => e.message_id !== targetAssistantId),
        ...newEntries,
      ]);
      await refreshFavorites();
      scheduleAutoPush();
    } catch (err) {
      if (assistantMsg) {
        const errText = err?.message || 'Failed to re-parse edited message.';
        await updateAssistantMessage(assistantMsg.id, errText, 'qa');
        setMessages((prev) =>
          prev.map((m) => (m.id === assistantMsg.id ? { ...m, content: errText } : m)),
        );
      }
    }
  }

  async function handleUpdateEntry(id, patch) {
    const updated = await updateEntry(id, patch);
    if (updated) {
      setEntries((prev) => prev.map((e) => (e.id === id ? updated : e)));
      await refreshFavorites();
      scheduleAutoPush();
    }
  }

  async function handleDeleteEntry(id) {
    await deleteEntry(id);
    setEntries((prev) => prev.filter((e) => e.id !== id));
    await refreshFavorites();
    scheduleAutoPush();
  }

  async function handleToggleFavorite(entry) {
    const nextVal = !entry.is_favorite;
    const updated = await updateEntry(entry.id, { is_favorite: nextVal });
    if (updated) {
      setEntries((prev) => prev.map((e) => (e.id === entry.id ? updated : e)));
      await refreshFavorites();
      scheduleAutoPush();
    }
  }

  async function handleSaveGoals(newGoals) {
    const saved = await saveGoals(newGoals);
    setGoals(saved);
    scheduleAutoPush();
  }

  async function handleAddWeight(targetDate, weightKg) {
    await upsertWeightLog(targetDate, weightKg, '');
    const updated = await loadWeightLogs();
    setWeightLogs(updated);
    scheduleAutoPush();
  }

  async function handleExportData() {
    const backup = await exportDatabase();
    const blob = new Blob([JSON.stringify(backup, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `fitessian-backup-${getTodayStr()}.json`;
    document.body.appendChild(a);
    a.click();
    a.remove();
    URL.revokeObjectURL(url);
  }

  async function handleImportData(jsonData) {
    await importDatabase(jsonData);
    await reloadAll(dateStr);
  }

  async function handleCloudPush(syncId, scriptUrl) {
    const backup = await exportDatabase();
    return saveCloudBackup(syncId, backup, scriptUrl);
  }

  async function handleCloudPull(syncId, scriptUrl) {
    const res = await loadCloudBackup(syncId, scriptUrl);
    if (!res.ok || !res.data) {
      throw new Error(res.error || 'No backup found for that Sync ID.');
    }
    await importDatabase(res.data);
    if (res.updated_at) setLastSyncedAt(res.updated_at);
    await reloadAll(dateStr);
    setSyncStatus('synced');
    return res;
  }

  async function handleOnboardingComplete({ profile, goals: newGoals, startingWeightKg }) {
    const savedProfile = await saveUserProfile(profile);
    const savedGoals = await saveGoals(newGoals);
    await upsertWeightLog(todayStr, startingWeightKg, 'Starting weight');
    const updatedWeights = await loadWeightLogs();
    setUserProfile(savedProfile);
    setGoals(savedGoals);
    setWeightLogs(updatedWeights);
    setOnboardingOpen(false);
    scheduleAutoPush();
  }

  async function handleAddWater(deltaMl) {
    const updated = await addHydration(dateStr, deltaMl);
    setHydration(updated);
    scheduleAutoPush();
  }

  async function handleSwitchUser() {
    await resetAllData();
    setSettingsOpen(false);
    setUserProfile(null);
    setGoals(DEFAULT_GOALS);
    setMessages([]);
    setEntries([]);
    setFavorites([]);
    setWeightLogs([]);
    setHydration({ amount_ml: 0, goal_ml: 2500 });
    setStreak(0);
    setOnboardingOpen(true);
  }

  return (
    <div className="h-[100dvh] flex flex-col wellness-bg text-zinc-100 overflow-hidden">
      <SummaryHeader
        dateStr={dateStr}
        todayStr={todayStr}
        onDateChange={setDateStr}
        goals={goals}
        summary={summary}
        userProfile={userProfile}
        streak={streak}
        hydration={hydration}
        onAddWater={handleAddWater}
        onOpenSettings={() => setSettingsOpen(true)}
        syncStatus={syncStatus}
      />

      {!openRouterReady && (
        <div className="shrink-0 bg-amber-500/10 border-b border-amber-500/20 px-3 sm:px-5 py-1.5">
          <div className="max-w-2xl mx-auto flex items-center justify-between gap-2 text-[11px] text-amber-300">
            <span className="inline-flex items-start gap-2 leading-relaxed">
              <AlertCircle className="h-3.5 w-3.5 shrink-0 mt-0.5" />
              <span>
                create your OpenRouter key from{' '}
                <a
                  href="https://openrouter.ai/keys"
                  target="_blank"
                  rel="noopener noreferrer"
                  className="underline font-semibold text-amber-200 hover:text-white"
                >
                  OpenRouter website
                </a>{' '}
                and copy the generated key and then come here go to &quot;menu -&gt; AI &amp; Data -&gt; Paste your key -&gt; Save key&quot;
              </span>
            </span>
            <button
              type="button"
              onClick={() => setSettingsOpen(true)}
              className="underline hover:text-amber-100 shrink-0"
            >
              Open
            </button>
          </div>
        </div>
      )}

      <ChatFeed
        messages={messages}
        entries={entries}
        loading={sending}
        userProfile={userProfile}
        onQuickPrompt={(prompt) => handleSend({ text: prompt })}
        onEditMessage={handleEditUserMessage}
        onUpdateEntry={handleUpdateEntry}
        onDeleteEntry={handleDeleteEntry}
        onToggleFavorite={handleToggleFavorite}
      />

      <FavoritesBar favorites={favorites} onSelectFavorite={handleSelectFavorite} />

      <ChatInput onSend={handleSend} disabled={sending} />

      <SettingsModal
        open={settingsOpen}
        onClose={() => setSettingsOpen(false)}
        goals={goals}
        onSaveGoals={handleSaveGoals}
        weightLogs={weightLogs}
        onAddWeight={handleAddWeight}
        currentDate={dateStr}
        onExportData={handleExportData}
        onImportData={handleImportData}
        onCloudPush={handleCloudPush}
        onCloudPull={handleCloudPull}
        onApiKeySaved={() => setOpenRouterReady(isOpenRouterConfigured())}
        onRecalculatePlan={() => {
          setSettingsOpen(false);
          setOnboardingOpen(true);
        }}
        onSwitchUser={handleSwitchUser}
      />

      <OnboardingModal
        open={onboardingOpen}
        initialProfile={userProfile}
        allowClose={Boolean(userProfile)}
        onClose={() => setOnboardingOpen(false)}
        onComplete={handleOnboardingComplete}
        onDataRestored={async () => {
          setOnboardingOpen(false);
          await reloadAll(dateStr);
        }}
      />
    </div>
  );
}
