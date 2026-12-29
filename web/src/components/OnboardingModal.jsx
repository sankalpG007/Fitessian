import React, { useState, useMemo, useEffect, useRef } from 'react';
import { Flame, ArrowLeft, ArrowRight, Check, X, Sparkles, Upload, CloudDownload } from 'lucide-react';
import { importDatabase } from '../lib/storage.js';
import {
  getAppsScriptUrl,
  saveAppsScriptUrl,
  getSyncId,
  saveSyncId,
  loadCloudBackup,
} from '../lib/cloudSync.js';

const AVATAR_OPTIONS = ['🏃', '💪', '🥗', '🧘', '⚡', '🔥'];

const ACTIVITY_LEVELS = [
  { value: 1.2, label: 'Sedentary', desc: 'Desk job, little or no exercise' },
  { value: 1.375, label: 'Lightly Active', desc: 'Light exercise 1–3 days/week' },
  { value: 1.55, label: 'Moderately Active', desc: 'Moderate exercise 3–5 days/week' },
  { value: 1.725, label: 'Very Active', desc: 'Hard exercise 6–7 days/week' },
  { value: 1.9, label: 'Extremely Active', desc: 'Physical job or 2× daily training' },
];

const GOALS = [
  { id: 'weight_loss', label: 'Weight Loss', desc: '-20% (~500 kcal deficit)' },
  { id: 'weight_gain', label: 'Weight Gain', desc: '+15% (~350–400 kcal surplus)' },
  { id: 'muscle_gain', label: 'Muscle Gain', desc: '+12% surplus, high protein' },
  { id: 'maintain', label: 'Maintain Weight', desc: 'Eat at maintenance (TDEE)' },
  { id: 'keto', label: 'Keto Diet', desc: 'Low-carb, fat-dominant plan' },
];

const DIET_STYLES = [
  { id: 'balanced', label: 'Balanced', p: 0.3, c: 0.4, f: 0.3, tag: '30P / 40C / 30F' },
  { id: 'high_protein', label: 'High-Protein', p: 0.4, c: 0.3, f: 0.3, tag: '40P / 30C / 30F' },
  { id: 'keto', label: 'Keto', p: 0.25, c: 0.05, f: 0.7, tag: '25P / 5C / 70F' },
  { id: 'low_fat', label: 'Low-Fat', p: 0.25, c: 0.6, f: 0.15, tag: '25P / 60C / 15F' },
];

function computePlan({ gender, age, heightCm, weightKg, targetWeightKg, activityLevel, goal, dietStyle }) {
  const bmr =
    gender === 'female'
      ? 10 * weightKg + 6.25 * heightCm - 5 * age - 161
      : 10 * weightKg + 6.25 * heightCm - 5 * age + 5;

  const maintenance = Math.round(bmr * activityLevel);
  const minSafe = gender === 'female' ? 1200 : 1500;

  let rawTarget = maintenance;
  if (goal === 'weight_loss') rawTarget = maintenance * 0.8;
  else if (goal === 'weight_gain') rawTarget = maintenance * 1.15;
  else if (goal === 'muscle_gain') rawTarget = maintenance * 1.12;
  else if (goal === 'keto') rawTarget = maintenance * 0.9;

  const targetCalories = Math.max(minSafe, Math.round(rawTarget));
  const dailyDiff = targetCalories - maintenance;
  const weeklyKgChange = (dailyDiff * 7) / 7700;

  const weightDelta = targetWeightKg - weightKg;
  let timelineText = 'Maintaining current weight';
  if (Math.abs(weightDelta) >= 0.2 && Math.abs(weeklyKgChange) >= 0.05) {
    const movingRightWay = (weightDelta < 0 && weeklyKgChange < 0) || (weightDelta > 0 && weeklyKgChange > 0);
    if (movingRightWay) {
      const weeks = Math.max(1, Math.round(Math.abs(weightDelta / weeklyKgChange)));
      timelineText = `~${weeks} ${weeks === 1 ? 'week' : 'weeks'} to reach ${targetWeightKg} kg`;
    } else {
      timelineText = 'Adjust goal direction to match target weight';
    }
  } else if (Math.abs(weightDelta) < 0.2) {
    timelineText = 'At your target weight';
  }

  let protein_g;
  let carbs_g;
  let fat_g;

  if (goal === 'keto' || dietStyle === 'keto') {
    protein_g = Math.round((targetCalories * 0.25) / 4);
    carbs_g = Math.round((targetCalories * 0.05) / 4);
    fat_g = Math.round((targetCalories * 0.7) / 9);
  } else {
    // Realistic body-weight-based protein (avoids excessive 300g+ targets on bulk calories)
    let perKg = goal === 'weight_loss' || goal === 'muscle_gain' ? 1.8 : 1.5;
    if (dietStyle === 'high_protein') perKg = Math.min(2.2, perKg + 0.2);
    if (dietStyle === 'low_fat') perKg = Math.min(2.0, perKg);
    protein_g = Math.round(Math.min(2.2 * weightKg, perKg * weightKg));

    // Fat: 25% of calories (or 15% for low-fat), floored at 0.8g/kg for hormone health
    const fatRatio = dietStyle === 'low_fat' ? 0.18 : 0.25;
    fat_g = Math.round(Math.max(0.8 * weightKg, (targetCalories * fatRatio) / 9));

    // Carbs: remaining calories / 4 to fuel workouts cleanly
    const remainingCal = Math.max(0, targetCalories - protein_g * 4 - fat_g * 9);
    carbs_g = Math.round(remainingCal / 4);
  }

  return {
    bmr: Math.round(bmr),
    maintenance,
    targetCalories,
    dailyDiff,
    weeklyKgChange,
    timelineText,
    protein_g,
    carbs_g,
    fat_g,
  };
}

export default function OnboardingModal({
  open,
  initialProfile,
  allowClose = false,
  onClose,
  onComplete,
  onDataRestored,
}) {
  const [step, setStep] = useState(0);
  const [name, setName] = useState('');
  const [avatar, setAvatar] = useState('🏃');
  const [gender, setGender] = useState('male');
  const [age, setAge] = useState('26');
  const [heightUnit, setHeightUnit] = useState('cm');
  const [heightCm, setHeightCm] = useState('175');
  const [heightFt, setHeightFt] = useState('5');
  const [heightIn, setHeightIn] = useState('9');
  const [weightKg, setWeightKg] = useState('72');
  const [activityLevel, setActivityLevel] = useState(1.55);
  const [goal, setGoal] = useState('weight_loss');
  const [targetWeightKg, setTargetWeightKg] = useState('68');
  const [dietStyle, setDietStyle] = useState('high_protein');
  const [showCloudSync, setShowCloudSync] = useState(false);
  const [syncIdInput, setSyncIdInput] = useState(() => getSyncId());
  const [scriptUrlInput, setScriptUrlInput] = useState(() => getAppsScriptUrl());
  const [restoreStatus, setRestoreStatus] = useState('');
  const [restoring, setRestoring] = useState(false);
  const fileInputRef = useRef(null);

  useEffect(() => {
    if (!open) return;
    setStep(0);
    if (initialProfile) {
      setName(initialProfile.name || '');
      setAvatar(initialProfile.avatar || '🏃');
      setGender(initialProfile.gender || 'male');
      setAge(String(initialProfile.age || 26));
      const h = Number(initialProfile.height_cm) || 175;
      setHeightCm(String(h));
      const totalInches = Math.round(h / 2.54);
      setHeightFt(String(Math.floor(totalInches / 12)));
      setHeightIn(String(totalInches % 12));
      setWeightKg(String(initialProfile.current_weight_kg || 72));
      setTargetWeightKg(String(initialProfile.target_weight_kg || 68));
      setActivityLevel(Number(initialProfile.activity_level) || 1.55);
      setGoal(initialProfile.goal || 'weight_loss');
      setDietStyle(initialProfile.diet_style || 'balanced');
    } else {
      setName('');
      setAvatar('🏃');
    }
  }, [open, initialProfile]);

  const effectiveHeightCm = useMemo(() => {
    if (heightUnit === 'ft') {
      const ft = Math.max(0, Number(heightFt) || 0);
      const inch = Math.max(0, Number(heightIn) || 0);
      return Math.round((ft * 30.48 + inch * 2.54) * 10) / 10;
    }
    return Math.max(100, Number(heightCm) || 170);
  }, [heightUnit, heightCm, heightFt, heightIn]);

  const plan = useMemo(
    () =>
      computePlan({
        gender,
        age: Math.max(10, Number(age) || 25),
        heightCm: effectiveHeightCm,
        weightKg: Math.max(25, Number(weightKg) || 70),
        targetWeightKg: Math.max(25, Number(targetWeightKg) || 70),
        activityLevel: Number(activityLevel) || 1.55,
        goal,
        dietStyle,
      }),
    [gender, age, effectiveHeightCm, weightKg, targetWeightKg, activityLevel, goal, dietStyle],
  );

  if (!open) return null;

  const displayName = name.trim() || 'Friend';

  function handleSelectGoal(g) {
    setGoal(g.id);
    if (g.id === 'keto') setDietStyle('keto');
    else if (g.id === 'muscle_gain' || g.id === 'weight_loss') setDietStyle('high_protein');
    else setDietStyle('balanced');
  }

  async function handleImportJsonFile(e) {
    const file = e.target.files?.[0];
    if (!file) return;
    setRestoring(true);
    setRestoreStatus('');
    try {
      const text = await file.text();
      const parsed = JSON.parse(text);
      await importDatabase(parsed);
      setRestoreStatus('Backup restored!');
      await onDataRestored?.();
    } catch (err) {
      setRestoreStatus(err?.message || 'Invalid JSON backup file.');
    } finally {
      setRestoring(false);
      e.target.value = '';
    }
  }

  async function handleCloudRestore(e) {
    e.preventDefault();
    const id = syncIdInput.trim();
    const url = (scriptUrlInput || getAppsScriptUrl()).trim();
    if (!url) {
      setRestoreStatus('Please enter your Google Apps Script URL.');
      return;
    }
    if (!id) {
      setRestoreStatus('Please enter your Sync ID.');
      return;
    }
    setRestoring(true);
    setRestoreStatus('');
    try {
      saveAppsScriptUrl(url);
      saveSyncId(id);
      const res = await loadCloudBackup(id, url);
      if (!res.ok || !res.data) {
        setRestoreStatus(res.error || 'No backup found for that Sync ID.');
        return;
      }
      await importDatabase(res.data);
      setRestoreStatus('Synced from Google Sheet!');
      await onDataRestored?.();
    } catch (err) {
      setRestoreStatus(err?.message || 'Cloud sync failed.');
    } finally {
      setRestoring(false);
    }
  }

  function handleFinish() {
    onComplete({
      profile: {
        name: displayName,
        avatar,
        gender,
        age: Math.max(10, Math.round(Number(age) || 25)),
        height_cm: effectiveHeightCm,
        current_weight_kg: Math.max(25, Number(weightKg) || 70),
        target_weight_kg: Math.max(25, Number(targetWeightKg) || 70),
        activity_level: Number(activityLevel) || 1.55,
        goal,
        diet_style: dietStyle,
        maintenance_calories: plan.maintenance,
        target_calories: plan.targetCalories,
      },
      goals: {
        calories: plan.targetCalories,
        protein_g: plan.protein_g,
        carbs_g: plan.carbs_g,
        fat_g: plan.fat_g,
      },
      startingWeightKg: Math.max(25, Number(weightKg) || 70),
    });
  }

  const stepLabels = ['Welcome', 'Your Body', 'Your Goal', 'Your Plan'];

  return (
    <div className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-black/80 backdrop-blur-md p-0 sm:p-4">
      <div className="w-full max-w-md max-h-[92dvh] flex flex-col rounded-t-3xl sm:rounded-3xl bg-obsidian-900 border border-white/10 shadow-2xl shadow-emerald-950/40 overflow-hidden animate-fade-in-up">
        {/* Header */}
        <div className="shrink-0 px-5 pt-4 pb-3 border-b border-white/[0.07]">
          <div className="flex items-center justify-between mb-3">
            <div className="flex items-center gap-2.5">
              <div className="h-8 w-8 rounded-xl bg-gradient-to-br from-emerald-500/25 to-teal-500/15 border border-emerald-500/35 flex items-center justify-center">
                <Flame className="h-4 w-4 text-emerald-400" />
              </div>
              <div>
                <h2 className="text-sm font-bold text-zinc-50 tracking-tight">Fitessian Wellness</h2>
                <p className="text-[11px] text-emerald-300/80">
                  Step {step + 1} of 4 — {stepLabels[step]}
                </p>
              </div>
            </div>
            {allowClose && (
              <button
                type="button"
                onClick={onClose}
                className="p-1.5 rounded-lg text-zinc-400 hover:text-white hover:bg-obsidian-800 transition"
                aria-label="Close"
              >
                <X className="h-4 w-4" />
              </button>
            )}
          </div>
          <div className="grid grid-cols-4 gap-1.5">
            {[0, 1, 2, 3].map((s) => (
              <div
                key={s}
                className={`h-1.5 rounded-full transition-all duration-300 ${
                  s <= step
                    ? 'bg-gradient-to-r from-emerald-400 to-lime-400'
                    : 'bg-obsidian-700'
                }`}
              />
            ))}
          </div>
        </div>

        {/* Scrollable Body */}
        <div className="flex-1 overflow-y-auto p-5 space-y-4">
          {step === 0 && (
            <div className="space-y-5 py-2">
              <div className="text-center space-y-2">
                <div className="inline-flex h-16 w-16 rounded-2xl bg-gradient-to-br from-emerald-500/20 to-lime-500/15 border border-emerald-400/30 items-center justify-center text-3xl shadow-lg shadow-emerald-950/50">
                  {avatar}
                </div>
                <h3 className="text-xl font-bold text-zinc-50 tracking-tight">
                  Your healthier life starts today
                </h3>
                <p className="text-xs text-zinc-400 max-w-xs mx-auto leading-relaxed">
                  Track meals, workouts, hydration, and weight effortlessly with your personal AI wellness coach.
                </p>
              </div>

              <label className="block">
                <span className="text-xs font-medium text-emerald-300 mb-1.5 block">
                  What should we call you?
                </span>
                <input
                  type="text"
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  placeholder="Enter your first name..."
                  autoFocus
                  className="w-full bg-obsidian-800 border border-white/10 focus:border-emerald-400/60 rounded-xl px-3.5 py-3 text-base sm:text-sm text-zinc-100 placeholder:text-zinc-500 focus:outline-none transition"
                />
              </label>

              <div>
                <span className="text-xs text-zinc-400 mb-2 block">Pick your fitness persona</span>
                <div className="grid grid-cols-6 gap-2">
                  {AVATAR_OPTIONS.map((emoji) => (
                    <button
                      key={emoji}
                      type="button"
                      onClick={() => setAvatar(emoji)}
                      className={`h-11 rounded-xl text-xl flex items-center justify-center border transition ${
                        avatar === emoji
                          ? 'bg-emerald-500/20 border-emerald-400/60 scale-105 shadow-md shadow-emerald-950/50'
                          : 'bg-obsidian-800 border-white/[0.08] hover:border-white/20'
                      }`}
                    >
                      {emoji}
                    </button>
                  ))}
                </div>
              </div>

              <div className="pt-3 border-t border-white/[0.08] space-y-2.5">
                <p className="text-[11px] text-zinc-400 text-center">
                  Already have Fitessian data?
                </p>
                <div className="grid grid-cols-2 gap-2">
                  <button
                    type="button"
                    disabled={restoring}
                    onClick={() => fileInputRef.current?.click()}
                    className="inline-flex items-center justify-center gap-1.5 py-2 px-2.5 rounded-xl bg-obsidian-800 hover:bg-obsidian-700 border border-white/10 text-[11px] font-medium text-zinc-200 transition"
                  >
                    <Upload className="h-3.5 w-3.5 text-sky-400" /> Import JSON Backup
                  </button>
                  <button
                    type="button"
                    disabled={restoring}
                    onClick={() => setShowCloudSync((v) => !v)}
                    className="inline-flex items-center justify-center gap-1.5 py-2 px-2.5 rounded-xl bg-obsidian-800 hover:bg-obsidian-700 border border-white/10 text-[11px] font-medium text-emerald-300 transition"
                  >
                    <CloudDownload className="h-3.5 w-3.5 text-emerald-400" /> Sync from Google Sheet
                  </button>
                  <input
                    ref={fileInputRef}
                    type="file"
                    accept="application/json,.json"
                    onChange={handleImportJsonFile}
                    className="hidden"
                  />
                </div>

                {showCloudSync && (
                  <form
                    onSubmit={handleCloudRestore}
                    className="rounded-xl bg-obsidian-800/80 border border-white/10 p-3 space-y-2"
                  >
                    {!import.meta.env.VITE_APPS_SCRIPT_URL && (
                      <input
                        type="url"
                        value={scriptUrlInput}
                        onChange={(e) => setScriptUrlInput(e.target.value)}
                        placeholder="Apps Script Web App URL"
                        className="w-full bg-obsidian-900 border border-white/10 rounded-lg px-2.5 py-2 text-base sm:text-xs text-zinc-100 focus:outline-none focus:border-emerald-400/60"
                      />
                    )}
                    <input
                      type="text"
                      value={syncIdInput}
                      onChange={(e) => setSyncIdInput(e.target.value)}
                      placeholder="Sync ID (e.g. sankalp-fit)"
                      className="w-full bg-obsidian-900 border border-white/10 rounded-lg px-2.5 py-2 text-base sm:text-xs text-zinc-100 focus:outline-none focus:border-emerald-400/60"
                    />
                    <button
                      type="submit"
                      disabled={restoring}
                      className="w-full py-2 rounded-lg bg-emerald-500 hover:bg-emerald-400 disabled:opacity-50 text-obsidian-950 text-xs font-semibold transition"
                    >
                      {restoring ? 'Syncing...' : 'Restore My Data'}
                    </button>
                  </form>
                )}

                {restoreStatus && (
                  <p className="text-[11px] text-center text-emerald-300">{restoreStatus}</p>
                )}
              </div>
            </div>
          )}

          {step === 1 && (
            <>
              <div>
                <span className="text-xs text-zinc-400 mb-1.5 block">Gender</span>
                <div className="grid grid-cols-2 gap-2">
                  {[
                    { id: 'male', label: 'Male' },
                    { id: 'female', label: 'Female' },
                  ].map((opt) => (
                    <button
                      key={opt.id}
                      type="button"
                      onClick={() => setGender(opt.id)}
                      className={`py-2.5 rounded-xl text-sm font-medium border transition ${
                        gender === opt.id
                          ? 'bg-emerald-500/15 border-emerald-400/60 text-emerald-300'
                          : 'bg-obsidian-800 border-white/10 text-zinc-300 hover:border-white/20'
                      }`}
                    >
                      {opt.label}
                    </button>
                  ))}
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <label className="block">
                  <span className="text-xs text-zinc-400 mb-1 block">Age (years)</span>
                  <input
                    type="number"
                    min="12"
                    max="100"
                    value={age}
                    onChange={(e) => setAge(e.target.value)}
                    className="w-full bg-obsidian-800 border border-white/10 rounded-xl px-3 py-2.5 text-base sm:text-sm text-zinc-100 tabular-nums focus:outline-none focus:border-emerald-400/60"
                  />
                </label>
                <label className="block">
                  <span className="text-xs text-zinc-400 mb-1 block">Current Weight (kg)</span>
                  <input
                    type="number"
                    step="0.1"
                    value={weightKg}
                    onChange={(e) => setWeightKg(e.target.value)}
                    className="w-full bg-obsidian-800 border border-white/10 rounded-xl px-3 py-2.5 text-base sm:text-sm text-zinc-100 tabular-nums focus:outline-none focus:border-emerald-400/60"
                  />
                </label>
              </div>

              <div>
                <div className="flex items-center justify-between mb-1">
                  <span className="text-xs text-zinc-400">Height</span>
                  <div className="flex items-center bg-obsidian-800 border border-white/10 rounded-lg p-0.5 text-[11px]">
                    <button
                      type="button"
                      onClick={() => setHeightUnit('cm')}
                      className={`px-2 py-0.5 rounded-md transition ${
                        heightUnit === 'cm' ? 'bg-obsidian-600 text-white' : 'text-zinc-400'
                      }`}
                    >
                      cm
                    </button>
                    <button
                      type="button"
                      onClick={() => setHeightUnit('ft')}
                      className={`px-2 py-0.5 rounded-md transition ${
                        heightUnit === 'ft' ? 'bg-obsidian-600 text-white' : 'text-zinc-400'
                      }`}
                    >
                      ft/in
                    </button>
                  </div>
                </div>
                {heightUnit === 'cm' ? (
                  <input
                    type="number"
                    value={heightCm}
                    onChange={(e) => setHeightCm(e.target.value)}
                    placeholder="cm"
                    className="w-full bg-obsidian-800 border border-white/10 rounded-xl px-3 py-2.5 text-base sm:text-sm text-zinc-100 tabular-nums focus:outline-none focus:border-emerald-400/60"
                  />
                ) : (
                  <div className="grid grid-cols-2 gap-3">
                    <input
                      type="number"
                      value={heightFt}
                      onChange={(e) => setHeightFt(e.target.value)}
                      placeholder="ft"
                      className="w-full bg-obsidian-800 border border-white/10 rounded-xl px-3 py-2.5 text-base sm:text-sm text-zinc-100 tabular-nums focus:outline-none focus:border-emerald-400/60"
                    />
                    <input
                      type="number"
                      value={heightIn}
                      onChange={(e) => setHeightIn(e.target.value)}
                      placeholder="in"
                      className="w-full bg-obsidian-800 border border-white/10 rounded-xl px-3 py-2.5 text-base sm:text-sm text-zinc-100 tabular-nums focus:outline-none focus:border-emerald-400/60"
                    />
                  </div>
                )}
              </div>

              <div>
                <span className="text-xs text-zinc-400 mb-1.5 block">Activity Level</span>
                <div className="space-y-1.5">
                  {ACTIVITY_LEVELS.map((lvl) => (
                    <button
                      key={lvl.value}
                      type="button"
                      onClick={() => setActivityLevel(lvl.value)}
                      className={`w-full text-left px-3 py-2 rounded-xl border transition ${
                        activityLevel === lvl.value
                          ? 'bg-emerald-500/15 border-emerald-400/60'
                          : 'bg-obsidian-800 border-white/[0.07] hover:border-white/20'
                      }`}
                    >
                      <div className="flex items-center justify-between">
                        <span
                          className={`text-xs font-semibold ${
                            activityLevel === lvl.value ? 'text-emerald-300' : 'text-zinc-200'
                          }`}
                        >
                          {lvl.label}
                        </span>
                        <span className="text-[10px] text-zinc-500 tabular-nums">×{lvl.value}</span>
                      </div>
                      <div className="text-[11px] text-zinc-400">{lvl.desc}</div>
                    </button>
                  ))}
                </div>
              </div>
            </>
          )}

          {step === 2 && (
            <>
              <div>
                <span className="text-xs text-zinc-400 mb-1.5 block">Select Your Goal</span>
                <div className="space-y-1.5">
                  {GOALS.map((g) => (
                    <button
                      key={g.id}
                      type="button"
                      onClick={() => handleSelectGoal(g)}
                      className={`w-full text-left px-3 py-2.5 rounded-xl border transition ${
                        goal === g.id
                          ? 'bg-emerald-500/15 border-emerald-400/60'
                          : 'bg-obsidian-800 border-white/[0.07] hover:border-white/20'
                      }`}
                    >
                      <div
                        className={`text-xs font-semibold ${
                          goal === g.id ? 'text-emerald-300' : 'text-zinc-200'
                        }`}
                      >
                        {g.label}
                      </div>
                      <div className="text-[11px] text-zinc-400">{g.desc}</div>
                    </button>
                  ))}
                </div>
              </div>

              <label className="block">
                <span className="text-xs text-zinc-400 mb-1 block">Target Weight (kg)</span>
                <input
                  type="number"
                  step="0.1"
                  value={targetWeightKg}
                  onChange={(e) => setTargetWeightKg(e.target.value)}
                  className="w-full bg-obsidian-800 border border-white/10 rounded-xl px-3 py-2.5 text-base sm:text-sm text-zinc-100 tabular-nums focus:outline-none focus:border-emerald-400/60"
                />
              </label>

              <div>
                <span className="text-xs text-zinc-400 mb-1.5 block">Diet Preference (optional)</span>
                <div className="grid grid-cols-2 gap-2">
                  {DIET_STYLES.map((d) => (
                    <button
                      key={d.id}
                      type="button"
                      onClick={() => setDietStyle(d.id)}
                      className={`text-left px-3 py-2 rounded-xl border transition ${
                        dietStyle === d.id
                          ? 'bg-emerald-500/15 border-emerald-400/60'
                          : 'bg-obsidian-800 border-white/[0.07] hover:border-white/20'
                      }`}
                    >
                      <div
                        className={`text-xs font-semibold ${
                          dietStyle === d.id ? 'text-emerald-300' : 'text-zinc-200'
                        }`}
                      >
                        {d.label}
                      </div>
                      <div className="text-[10px] text-zinc-400 tabular-nums">{d.tag}</div>
                    </button>
                  ))}
                </div>
              </div>
            </>
          )}

          {step === 3 && (
            <div className="space-y-4">
              <div className="text-center space-y-1">
                <div className="inline-flex items-center gap-1.5 text-xs font-semibold text-emerald-300 bg-emerald-500/10 border border-emerald-500/25 px-3 py-1 rounded-full">
                  <Sparkles className="h-3.5 w-3.5" />
                  <span>{avatar} {displayName}&apos;s Daily Plan</span>
                </div>
              </div>

              <div className="grid grid-cols-2 gap-2.5">
                <div className="rounded-2xl bg-obsidian-800 border border-white/[0.07] p-3 text-center">
                  <div className="text-[10px] uppercase tracking-wider text-zinc-400 mb-1">
                    Current Maintenance
                  </div>
                  <div className="text-xl font-bold text-zinc-200 tabular-nums">
                    {plan.maintenance.toLocaleString()}
                  </div>
                  <div className="text-[11px] text-zinc-500">kcal / day</div>
                </div>
                <div className="rounded-2xl bg-emerald-500/10 border border-emerald-400/40 p-3 text-center shadow-lg shadow-emerald-950/30">
                  <div className="text-[10px] uppercase tracking-wider text-emerald-300 mb-1">
                    Target For Your Goal
                  </div>
                  <div className="text-xl font-bold text-emerald-400 tabular-nums">
                    {plan.targetCalories.toLocaleString()}
                  </div>
                  <div className="text-[11px] text-emerald-300/70">kcal / day</div>
                </div>
              </div>

              <div className="rounded-2xl bg-obsidian-800/70 border border-white/[0.06] px-3 py-2.5 text-center space-y-0.5">
                <div className="text-xs font-medium text-zinc-200 tabular-nums">
                  {plan.dailyDiff === 0
                    ? '0 kcal difference (Maintenance)'
                    : `${plan.dailyDiff > 0 ? '+' : ''}${plan.dailyDiff} kcal/day (${
                        plan.weeklyKgChange > 0 ? '+' : ''
                      }${plan.weeklyKgChange.toFixed(2)} kg/week)`}
                </div>
                <div className="text-[11px] text-zinc-400">{plan.timelineText}</div>
              </div>

              <div>
                <div className="text-xs text-zinc-400 mb-2">Daily Macro Targets</div>
                <div className="grid grid-cols-3 gap-2">
                  <div className="rounded-2xl bg-obsidian-800 border border-sky-400/20 p-2.5 text-center">
                    <div className="text-[11px] font-semibold text-sky-400">Protein</div>
                    <div className="text-base font-bold text-zinc-100 tabular-nums mt-0.5">
                      {plan.protein_g}g
                    </div>
                  </div>
                  <div className="rounded-2xl bg-obsidian-800 border border-amber-400/20 p-2.5 text-center">
                    <div className="text-[11px] font-semibold text-amber-400">Carbs</div>
                    <div className="text-base font-bold text-zinc-100 tabular-nums mt-0.5">
                      {plan.carbs_g}g
                    </div>
                  </div>
                  <div className="rounded-2xl bg-obsidian-800 border border-rose-400/20 p-2.5 text-center">
                    <div className="text-[11px] font-semibold text-rose-400">Fat</div>
                    <div className="text-base font-bold text-zinc-100 tabular-nums mt-0.5">
                      {plan.fat_g}g
                    </div>
                  </div>
                </div>
              </div>
            </div>
          )}
        </div>

        {/* Footer Buttons */}
        <div className="shrink-0 px-5 py-3.5 pb-[max(0.875rem,env(safe-area-inset-bottom))] border-t border-white/[0.07] bg-obsidian-900 flex items-center justify-between gap-2">
          {step > 0 ? (
            <button
              type="button"
              onClick={() => setStep(step - 1)}
              className="inline-flex items-center gap-1 px-3.5 py-2.5 rounded-xl bg-obsidian-800 hover:bg-obsidian-700 text-xs font-medium text-zinc-200 transition"
            >
              <ArrowLeft className="h-3.5 w-3.5" /> Back
            </button>
          ) : (
            <div />
          )}

          {step < 3 ? (
            <button
              type="button"
              onClick={() => setStep(step + 1)}
              className="inline-flex items-center gap-1 px-5 py-2.5 rounded-xl bg-gradient-to-r from-emerald-500 to-teal-400 hover:from-emerald-400 hover:to-teal-300 text-obsidian-950 text-xs font-bold transition shadow-lg shadow-emerald-950/50"
            >
              {step === 0 ? "Let's Go" : 'Next'} <ArrowRight className="h-3.5 w-3.5" />
            </button>
          ) : (
            <button
              type="button"
              onClick={handleFinish}
              className="inline-flex items-center gap-1.5 px-5 py-2.5 rounded-xl bg-gradient-to-r from-emerald-500 to-lime-400 hover:from-emerald-400 hover:to-lime-300 text-obsidian-950 text-xs font-bold transition shadow-lg shadow-emerald-950/50"
            >
              <Check className="h-3.5 w-3.5" /> Start My Journey
            </button>
          )}
        </div>
      </div>
    </div>
  );
}
