import React, { useState, useEffect, useRef } from 'react';
import {
  X,
  Target,
  Scale,
  Plus,
  KeyRound,
  Download,
  Upload,
  Check,
  Sparkles,
  RotateCcw,
  CloudUpload,
  CloudDownload,
} from 'lucide-react';
import WeightChart from './WeightChart.jsx';
import InstallAppButton from './InstallAppButton.jsx';
import { getOpenRouterApiKey, saveOpenRouterApiKey } from '../lib/storage.js';
import {
  getAppsScriptUrl,
  saveAppsScriptUrl,
  getSyncId,
  saveSyncId,
  getLastSyncedAt,
  getAutoSyncEnabled,
  setAutoSyncEnabled,
} from '../lib/cloudSync.js';

export default function SettingsModal({
  open,
  onClose,
  goals,
  onSaveGoals,
  weightLogs,
  onAddWeight,
  currentDate,
  onExportData,
  onImportData,
  onCloudPush,
  onCloudPull,
  onApiKeySaved,
  onRecalculatePlan,
  onSwitchUser,
}) {
  const [tab, setTab] = useState('goals');
  const [draftGoals, setDraftGoals] = useState(goals);
  const [weightInput, setWeightInput] = useState('');
  const [weightDate, setWeightDate] = useState(currentDate);
  const [apiKeyInput, setApiKeyInput] = useState('');
  const [keySavedToast, setKeySavedToast] = useState(false);
  const [dataStatus, setDataStatus] = useState('');
  const [scriptUrlInput, setScriptUrlInput] = useState('');
  const [syncIdInput, setSyncIdInput] = useState('');
  const [cloudStatus, setCloudStatus] = useState('');
  const [cloudBusy, setCloudBusy] = useState(false);
  const [lastSyncedAt, setLastSyncedAt] = useState('');
  const [autoSync, setAutoSync] = useState(() => getAutoSyncEnabled());
  const [confirmReset, setConfirmReset] = useState(false);
  const fileInputRef = useRef(null);

  useEffect(() => {
    setDraftGoals(goals);
    setWeightDate(currentDate);
    if (open) {
      setApiKeyInput(getOpenRouterApiKey());
      setScriptUrlInput(getAppsScriptUrl());
      setSyncIdInput(getSyncId());
      setAutoSync(getAutoSyncEnabled());
      const storedSync = getLastSyncedAt();
      setLastSyncedAt(storedSync ? new Date(storedSync).toLocaleString() : '');
      setDataStatus('');
      setCloudStatus('');
      setKeySavedToast(false);
      setConfirmReset(false);
    }
  }, [goals, currentDate, open]);

  if (!open) return null;

  function handleSaveGoals(e) {
    e.preventDefault();
    onSaveGoals(draftGoals);
    onClose();
  }

  function handleLogWeight(e) {
    e.preventDefault();
    const val = parseFloat(weightInput);
    if (!val || val <= 0) return;
    onAddWeight(weightDate, val);
    setWeightInput('');
  }

  function handleSaveApiKey(e) {
    e.preventDefault();
    saveOpenRouterApiKey(apiKeyInput);
    onApiKeySaved?.();
    setKeySavedToast(true);
    setTimeout(() => setKeySavedToast(false), 2000);
  }

  async function handleExport() {
    try {
      await onExportData();
      setDataStatus('Backup downloaded as JSON.');
    } catch (err) {
      setDataStatus(err?.message || 'Export failed.');
    }
  }

  async function handleImportFile(e) {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      const text = await file.text();
      const parsed = JSON.parse(text);
      await onImportData(parsed);
      setDataStatus('Backup restored successfully!');
    } catch (err) {
      setDataStatus(err?.message || 'Invalid backup JSON file.');
    }
    e.target.value = '';
  }

  async function handleCloudPushClick() {
    setCloudBusy(true);
    setCloudStatus('');
    try {
      saveAppsScriptUrl(scriptUrlInput);
      saveSyncId(syncIdInput);
      const res = await onCloudPush?.(syncIdInput.trim(), scriptUrlInput.trim());
      if (res?.updated_at) setLastSyncedAt(new Date(res.updated_at).toLocaleString());
      setCloudStatus('Pushed backup to Google Sheet.');
    } catch (err) {
      setCloudStatus(err?.message || 'Push failed.');
    } finally {
      setCloudBusy(false);
    }
  }

  async function handleCloudPullClick() {
    setCloudBusy(true);
    setCloudStatus('');
    try {
      saveAppsScriptUrl(scriptUrlInput);
      saveSyncId(syncIdInput);
      const res = await onCloudPull?.(syncIdInput.trim(), scriptUrlInput.trim());
      if (res?.updated_at) setLastSyncedAt(new Date(res.updated_at).toLocaleString());
      setCloudStatus('Restored data from Google Sheet!');
    } catch (err) {
      setCloudStatus(err?.message || 'Pull failed.');
    } finally {
      setCloudBusy(false);
    }
  }

  const latestWeight = weightLogs.length > 0 ? weightLogs[weightLogs.length - 1] : null;

  return (
    <div className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-black/70 backdrop-blur-sm p-0 sm:p-4">
      <div className="w-full max-w-md max-h-[90dvh] flex flex-col rounded-t-2xl sm:rounded-2xl bg-obsidian-900 border border-white/[0.1] shadow-2xl overflow-hidden">
        {/* Header */}
        <div className="flex items-center justify-between px-4 py-3 border-b border-white/[0.07]">
          <div className="flex items-center gap-1 bg-obsidian-800 p-0.5 rounded-xl border border-white/[0.06]">
            <button
              type="button"
              onClick={() => setTab('goals')}
              className={`inline-flex items-center gap-1.5 text-xs font-medium px-2.5 py-1.5 rounded-lg transition ${
                tab === 'goals' ? 'bg-obsidian-700 text-white' : 'text-zinc-400 hover:text-zinc-200'
              }`}
            >
              <Target className="h-3.5 w-3.5" /> Goals
            </button>
            <button
              type="button"
              onClick={() => setTab('weight')}
              className={`inline-flex items-center gap-1.5 text-xs font-medium px-2.5 py-1.5 rounded-lg transition ${
                tab === 'weight' ? 'bg-obsidian-700 text-white' : 'text-zinc-400 hover:text-zinc-200'
              }`}
            >
              <Scale className="h-3.5 w-3.5" /> Weight
            </button>
            <button
              type="button"
              onClick={() => setTab('data')}
              className={`inline-flex items-center gap-1.5 text-xs font-medium px-2.5 py-1.5 rounded-lg transition ${
                tab === 'data' ? 'bg-obsidian-700 text-white' : 'text-zinc-400 hover:text-zinc-200'
              }`}
            >
              <KeyRound className="h-3.5 w-3.5" /> AI & Data
            </button>
          </div>

          <button
            type="button"
            onClick={onClose}
            className="p-1.5 rounded-lg text-zinc-400 hover:text-white hover:bg-obsidian-800 transition"
            aria-label="Close modal"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {/* Body */}
        <div className="flex-1 overflow-y-auto p-4">
          {tab === 'goals' && (
            <form onSubmit={handleSaveGoals} className="space-y-3">
              <label className="block">
                <span className="text-xs text-zinc-400 mb-1 block">Daily Calorie Target (kcal)</span>
                <input
                  type="number"
                  value={draftGoals.calories}
                  onChange={(e) => setDraftGoals({ ...draftGoals, calories: e.target.value })}
                  className="w-full bg-obsidian-800 border border-white/10 rounded-xl px-3 py-2 text-sm text-zinc-100 tabular-nums focus:outline-none focus:border-emerald-500/50"
                />
              </label>

              <div className="grid grid-cols-3 gap-2.5">
                <label className="block">
                  <span className="text-xs text-emerald-400 mb-1 block">Protein (g)</span>
                  <input
                    type="number"
                    value={draftGoals.protein_g}
                    onChange={(e) => setDraftGoals({ ...draftGoals, protein_g: e.target.value })}
                    className="w-full bg-obsidian-800 border border-white/10 rounded-xl px-3 py-2 text-sm text-zinc-100 tabular-nums focus:outline-none focus:border-emerald-500/50"
                  />
                </label>
                <label className="block">
                  <span className="text-xs text-amber-400 mb-1 block">Carbs (g)</span>
                  <input
                    type="number"
                    value={draftGoals.carbs_g}
                    onChange={(e) => setDraftGoals({ ...draftGoals, carbs_g: e.target.value })}
                    className="w-full bg-obsidian-800 border border-white/10 rounded-xl px-3 py-2 text-sm text-zinc-100 tabular-nums focus:outline-none focus:border-emerald-500/50"
                  />
                </label>
                <label className="block">
                  <span className="text-xs text-sky-400 mb-1 block">Fat (g)</span>
                  <input
                    type="number"
                    value={draftGoals.fat_g}
                    onChange={(e) => setDraftGoals({ ...draftGoals, fat_g: e.target.value })}
                    className="w-full bg-obsidian-800 border border-white/10 rounded-xl px-3 py-2 text-sm text-zinc-100 tabular-nums focus:outline-none focus:border-emerald-500/50"
                  />
                </label>
              </div>

              <button
                type="submit"
                className="w-full py-2.5 rounded-xl bg-emerald-500 hover:bg-emerald-400 text-obsidian-950 text-sm font-semibold transition"
              >
                Save Targets
              </button>

              {onRecalculatePlan && (
                <button
                  type="button"
                  onClick={onRecalculatePlan}
                  className="inline-flex items-center justify-center gap-1.5 w-full py-2.5 rounded-xl bg-obsidian-800 hover:bg-obsidian-700 border border-white/10 text-xs font-medium text-emerald-300 transition"
                >
                  <Sparkles className="h-3.5 w-3.5" /> Recalculate Plan
                </button>
              )}
            </form>
          )}

          {tab === 'weight' && (
            <div className="space-y-3">
              <div className="flex items-baseline justify-between">
                <span className="text-xs text-zinc-400">Latest weight</span>
                <span className="text-lg font-bold text-zinc-100 tabular-nums">
                  {latestWeight ? `${latestWeight.weight_kg} kg` : '—'}
                </span>
              </div>

              <form onSubmit={handleLogWeight} className="flex items-center gap-2">
                <input
                  type="date"
                  value={weightDate}
                  onChange={(e) => setWeightDate(e.target.value)}
                  className="bg-obsidian-800 border border-white/10 rounded-xl px-2.5 py-2 text-xs text-zinc-200 [color-scheme:dark] focus:outline-none focus:border-emerald-500/50"
                />
                <input
                  type="number"
                  step="0.1"
                  placeholder="kg"
                  value={weightInput}
                  onChange={(e) => setWeightInput(e.target.value)}
                  className="flex-1 bg-obsidian-800 border border-white/10 rounded-xl px-3 py-2 text-sm text-zinc-100 tabular-nums focus:outline-none focus:border-emerald-500/50"
                />
                <button
                  type="submit"
                  className="inline-flex items-center gap-1 px-3 py-2 rounded-xl bg-emerald-500 hover:bg-emerald-400 text-obsidian-950 text-xs font-semibold transition shrink-0"
                >
                  <Plus className="h-3.5 w-3.5" /> Log
                </button>
              </form>

              <WeightChart data={weightLogs} />

              {weightLogs.length > 0 && (
                <div className="max-h-32 overflow-y-auto divide-y divide-white/[0.05] text-xs">
                  {[...weightLogs].reverse().map((w) => (
                    <div key={w.id || w.log_date} className="flex justify-between py-1.5 px-1 tabular-nums">
                      <span className="text-zinc-400">{w.log_date}</span>
                      <span className="font-medium text-zinc-200">{w.weight_kg} kg</span>
                    </div>
                  ))}
                </div>
              )}
            </div>
          )}

          {tab === 'data' && (
            <div className="space-y-4">
              <form onSubmit={handleSaveApiKey} className="space-y-2">
                <label className="block">
                  <span className="text-xs font-medium text-zinc-300 mb-1 block">OpenRouter API Key</span>
                  <input
                    type="password"
                    value={apiKeyInput}
                    onChange={(e) => setApiKeyInput(e.target.value)}
                    placeholder="sk-or-..."
                    className="w-full bg-obsidian-800 border border-white/10 rounded-xl px-3 py-2 text-sm text-zinc-100 font-mono focus:outline-none focus:border-emerald-500/50"
                  />
                </label>
                <p className="text-[11px] text-zinc-500">
                  Stored locally in your browser so it works on Vercel/Netlify without rebuilding. Uses{' '}
                  <code className="text-zinc-400">openrouter/free</code> with automatic fallback to{' '}
                  <code className="text-zinc-400">google/gemma-4-26b-a4b-it:free</code>.
                </p>
                <button
                  type="submit"
                  className="inline-flex items-center justify-center gap-1.5 w-full py-2 rounded-xl bg-emerald-500 hover:bg-emerald-400 text-obsidian-950 text-xs font-semibold transition"
                >
                  {keySavedToast ? (
                    <>
                      <Check className="h-3.5 w-3.5" /> Key Saved
                    </>
                  ) : (
                    'Save OpenRouter API Key'
                  )}
                </button>
              </form>

              <div className="border-t border-white/[0.07] pt-3 space-y-2.5">
                <div className="flex items-center justify-between gap-2">
                  <div className="text-xs font-medium text-zinc-300">Cloud Sync (Google Sheets)</div>
                  <label className="inline-flex items-center gap-1.5 text-[11px] text-zinc-300 cursor-pointer select-none">
                    <input
                      type="checkbox"
                      checked={autoSync}
                      onChange={(e) => {
                        const next = setAutoSyncEnabled(e.target.checked);
                        setAutoSync(next);
                      }}
                      className="accent-emerald-500 h-3.5 w-3.5 rounded"
                    />
                    Auto-Sync
                  </label>
                </div>
                <input
                  type="url"
                  value={scriptUrlInput}
                  onChange={(e) => setScriptUrlInput(e.target.value)}
                  placeholder="Apps Script Web App URL"
                  className="w-full bg-obsidian-800 border border-white/10 rounded-xl px-3 py-2 text-base sm:text-xs text-zinc-100 focus:outline-none focus:border-emerald-500/50"
                />
                <input
                  type="text"
                  value={syncIdInput}
                  onChange={(e) => setSyncIdInput(e.target.value)}
                  placeholder="Sync ID (e.g. sankalp-fit)"
                  className="w-full bg-obsidian-800 border border-white/10 rounded-xl px-3 py-2 text-base sm:text-xs text-zinc-100 focus:outline-none focus:border-emerald-500/50"
                />
                <div className="grid grid-cols-2 gap-2">
                  <button
                    type="button"
                    disabled={cloudBusy}
                    onClick={handleCloudPushClick}
                    className="inline-flex items-center justify-center gap-1.5 py-2 px-2.5 rounded-xl bg-emerald-500/15 hover:bg-emerald-500/25 border border-emerald-400/30 text-[11px] font-medium text-emerald-300 disabled:opacity-50 transition"
                  >
                    <CloudUpload className="h-3.5 w-3.5" /> Push to Cloud
                  </button>
                  <button
                    type="button"
                    disabled={cloudBusy}
                    onClick={handleCloudPullClick}
                    className="inline-flex items-center justify-center gap-1.5 py-2 px-2.5 rounded-xl bg-sky-500/15 hover:bg-sky-500/25 border border-sky-400/30 text-[11px] font-medium text-sky-300 disabled:opacity-50 transition"
                  >
                    <CloudDownload className="h-3.5 w-3.5" /> Pull from Cloud
                  </button>
                </div>
                {lastSyncedAt && (
                  <p className="text-[10px] text-zinc-500">Last synced: {lastSyncedAt}</p>
                )}
                {cloudStatus && <p className="text-[11px] text-emerald-400">{cloudStatus}</p>}
              </div>

              <div className="border-t border-white/[0.07] pt-3 space-y-2">
                <div className="text-xs font-medium text-zinc-300">IndexedDB Backup (FitessianDB)</div>
                <div className="grid grid-cols-2 gap-2">
                  <button
                    type="button"
                    onClick={handleExport}
                    className="inline-flex items-center justify-center gap-1.5 py-2 px-3 rounded-xl bg-obsidian-800 hover:bg-obsidian-700 border border-white/10 text-xs text-zinc-200 transition"
                  >
                    <Download className="h-3.5 w-3.5 text-emerald-400" /> Export Data
                  </button>
                  <button
                    type="button"
                    onClick={() => fileInputRef.current?.click()}
                    className="inline-flex items-center justify-center gap-1.5 py-2 px-3 rounded-xl bg-obsidian-800 hover:bg-obsidian-700 border border-white/10 text-xs text-zinc-200 transition"
                  >
                    <Upload className="h-3.5 w-3.5 text-sky-400" /> Import Data
                  </button>
                  <input
                    ref={fileInputRef}
                    type="file"
                    accept="application/json,.json"
                    onChange={handleImportFile}
                    className="hidden"
                  />
                </div>
                {dataStatus && <p className="text-[11px] text-emerald-400">{dataStatus}</p>}
              </div>

              <div className="border-t border-white/[0.07] pt-3 space-y-2">
                <div className="text-xs font-medium text-zinc-300">Install App</div>
                <InstallAppButton variant="modal" />
              </div>

              {onSwitchUser && (
                <div className="border-t border-white/[0.07] pt-3 space-y-2">
                  <div className="text-xs font-medium text-zinc-300">Start Fresh / Switch User</div>
                  {!confirmReset ? (
                    <button
                      type="button"
                      onClick={() => setConfirmReset(true)}
                      className="inline-flex items-center justify-center gap-1.5 w-full py-2 px-3 rounded-xl bg-rose-500/10 hover:bg-rose-500/20 border border-rose-400/25 text-xs font-medium text-rose-300 transition"
                    >
                      <RotateCcw className="h-3.5 w-3.5" /> Reset &amp; Onboard New User
                    </button>
                  ) : (
                    <div className="rounded-xl bg-rose-500/10 border border-rose-400/30 p-3 space-y-2.5">
                      <p className="text-[11px] text-rose-200 leading-relaxed">
                        This will clear all local logs, goals, and profile data on this browser so a new user can onboard fresh.
                      </p>
                      <div className="flex flex-wrap gap-2">
                        <button
                          type="button"
                          onClick={handleExport}
                          className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-obsidian-800 border border-white/10 text-[11px] text-zinc-200 hover:text-white transition"
                        >
                          <Download className="h-3 w-3 text-emerald-400" /> Backup First
                        </button>
                        <button
                          type="button"
                          onClick={() => setConfirmReset(false)}
                          className="px-2.5 py-1.5 rounded-lg bg-obsidian-800 text-[11px] text-zinc-300 hover:text-white transition"
                        >
                          Cancel
                        </button>
                        <button
                          type="button"
                          onClick={async () => {
                            setConfirmReset(false);
                            await onSwitchUser();
                          }}
                          className="px-2.5 py-1.5 rounded-lg bg-rose-500 hover:bg-rose-400 text-[11px] font-semibold text-white transition"
                        >
                          Confirm Reset
                        </button>
                      </div>
                    </div>
                  )}
                </div>
              )}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
