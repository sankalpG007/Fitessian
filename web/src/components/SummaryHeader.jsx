import React from 'react';
import {
  ChevronLeft,
  ChevronRight,
  SlidersHorizontal,
  Utensils,
  Dumbbell,
  Droplets,
  Flame,
  Plus,
} from 'lucide-react';
import InstallAppButton from './InstallAppButton.jsx';

const GOAL_LABELS = {
  weight_loss: 'Weight Loss',
  weight_gain: 'Weight Gain',
  muscle_gain: 'Muscle Gain',
  maintain: 'Maintain',
  keto: 'Keto',
};

function shiftDate(dateStr, deltaDays) {
  const [y, m, d] = dateStr.split('-').map(Number);
  const dt = new Date(y, m - 1, d);
  dt.setDate(dt.getDate() + deltaDays);
  return `${dt.getFullYear()}-${String(dt.getMonth() + 1).padStart(2, '0')}-${String(
    dt.getDate(),
  ).padStart(2, '0')}`;
}

function MacroBar({ label, current, goal, dotClass, barClass, textClass }) {
  const pct = goal > 0 ? Math.min(100, Math.round((current / goal) * 100)) : 0;
  return (
    <div className="flex-1 min-w-0">
      <div className="flex items-center justify-between text-[11px] mb-1 gap-1">
        <span className="inline-flex items-center gap-1 min-w-0">
          <span className={`h-1.5 w-1.5 rounded-full shrink-0 ${dotClass}`} />
          <span className={`font-semibold truncate ${textClass}`}>{label}</span>
        </span>
        <span className="text-zinc-400 tabular-nums shrink-0">
          <span className="text-zinc-100 font-medium">{Math.round(current)}</span>/{goal}g
        </span>
      </div>
      <div className="h-1.5 w-full rounded-full bg-white/[0.07] overflow-hidden">
        <div
          className={`h-full rounded-full transition-all duration-500 ${barClass}`}
          style={{ width: `${pct}%` }}
        />
      </div>
    </div>
  );
}

export default function SummaryHeader({
  dateStr,
  todayStr,
  onDateChange,
  goals,
  summary,
  userProfile,
  streak = 0,
  hydration = { amount_ml: 0, goal_ml: 2500 },
  onAddWater,
  onOpenSettings,
  syncStatus = null,
}) {
  const isToday = dateStr === todayStr;
  const effectiveGoal = goals.calories + summary.exerciseCalories;
  const rawPct = effectiveGoal > 0 ? summary.foodCalories / effectiveGoal : 0;
  const ringPct = Math.min(1, Math.max(0, rawPct));
  const overBudget = summary.remaining < 0;

  // SVG Circular Progress Ring
  const size = 76;
  const strokeWidth = 7;
  const radius = (size - strokeWidth) / 2;
  const circumference = 2 * Math.PI * radius;
  const dashOffset = circumference * (1 - ringPct);

  // Status pill
  let statusText = 'Fresh Start Today';
  let statusClass = 'bg-emerald-500/10 text-emerald-300 border-emerald-500/25';
  if (overBudget) {
    statusText = 'Over Target';
    statusClass = 'bg-rose-500/10 text-rose-300 border-rose-500/25';
  } else if (summary.protein >= goals.protein_g && goals.protein_g > 0) {
    statusText = 'Protein Goal Hit!';
    statusClass = 'bg-sky-500/15 text-sky-300 border-sky-400/30';
  } else if (summary.foodCalories > 0) {
    statusText = 'On Track';
    statusClass = 'bg-emerald-500/15 text-emerald-300 border-emerald-400/30';
  }

  const userName = userProfile?.name || 'Friend';
  const userAvatar = userProfile?.avatar || '🏃';
  const goalLabel = GOAL_LABELS[userProfile?.goal] || 'Daily Goal';

  const waterPct =
    hydration.goal_ml > 0 ? Math.min(100, Math.round((hydration.amount_ml / hydration.goal_ml) * 100)) : 0;
  const waterLiters = (hydration.amount_ml / 1000).toFixed(2).replace(/\.00$/, '');
  const goalLiters = (hydration.goal_ml / 1000).toFixed(1);

  return (
    <header className="shrink-0 bg-obsidian-950/85 backdrop-blur-xl border-b border-white/[0.08] px-3 sm:px-5 pt-2.5 pb-2.5 z-20">
      <div className="max-w-2xl mx-auto space-y-2">
        {/* Top Row: User Greeting + Date Picker + Settings */}
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-2 min-w-0">
            <div className="h-8 w-8 rounded-xl bg-gradient-to-br from-emerald-500/20 to-teal-500/15 border border-emerald-400/30 flex items-center justify-center text-base shrink-0">
              {userAvatar}
            </div>
            <div className="min-w-0">
              <div className="flex items-center gap-1.5">
                <h1 className="text-xs sm:text-sm font-bold text-zinc-50 truncate">
                  Hey {userName}
                </h1>
                {streak > 0 && (
                  <span
                    className="inline-flex items-center gap-0.5 text-[10px] font-semibold px-1.5 py-0.5 rounded-full bg-amber-500/15 text-amber-300 border border-amber-400/25 shrink-0"
                    title={`${streak}-day logging streak`}
                  >
                    <Flame className="h-2.5 w-2.5 fill-amber-400 text-amber-400" />
                    {streak}d
                  </span>
                )}
              </div>
              <div className="flex items-center gap-1.5 text-[10px] text-zinc-400 truncate">
                <span className="truncate">
                  {goalLabel} • {goals.calories.toLocaleString()} kcal
                </span>
                {syncStatus && (
                  <span
                    className={`inline-flex items-center gap-1 shrink-0 ${
                      syncStatus === 'syncing'
                        ? 'text-sky-300'
                        : syncStatus === 'offline'
                          ? 'text-amber-300'
                          : 'text-emerald-300/90'
                    }`}
                  >
                    <span
                      className={`h-1.5 w-1.5 rounded-full ${
                        syncStatus === 'syncing'
                          ? 'bg-sky-400 animate-pulse'
                          : syncStatus === 'offline'
                            ? 'bg-amber-400'
                            : 'bg-emerald-400'
                      }`}
                    />
                    <span className="hidden sm:inline">
                      {syncStatus === 'syncing'
                        ? 'Syncing...'
                        : syncStatus === 'offline'
                          ? 'Offline'
                          : 'Synced'}
                    </span>
                  </span>
                )}
              </div>
            </div>
          </div>

          <div className="flex items-center gap-1.5 shrink-0">
            <div className="flex items-center bg-obsidian-800/90 border border-white/[0.08] rounded-xl px-0.5 py-0.5">
              <button
                type="button"
                onClick={() => onDateChange(shiftDate(dateStr, -1))}
                className="p-1 text-zinc-400 hover:text-zinc-100 rounded-lg transition"
                aria-label="Previous day"
              >
                <ChevronLeft className="h-3.5 w-3.5" />
              </button>
              <input
                type="date"
                value={dateStr}
                max={todayStr}
                onChange={(e) => e.target.value && onDateChange(e.target.value)}
                className="bg-transparent text-[11px] font-medium text-zinc-200 focus:outline-none [color-scheme:dark] cursor-pointer w-[92px] sm:w-auto px-0.5"
              />
              <button
                type="button"
                disabled={isToday}
                onClick={() => onDateChange(shiftDate(dateStr, 1))}
                className="p-1 text-zinc-400 hover:text-zinc-100 disabled:opacity-30 rounded-lg transition"
                aria-label="Next day"
              >
                <ChevronRight className="h-3.5 w-3.5" />
              </button>
            </div>

            <InstallAppButton variant="header" />

            <button
              type="button"
              onClick={onOpenSettings}
              className="p-1.5 rounded-xl bg-obsidian-800/90 border border-white/[0.08] text-zinc-300 hover:text-white hover:border-emerald-400/40 transition"
              aria-label="Goals, Weight & Settings"
              title="Goals, Weight & Settings"
            >
              <SlidersHorizontal className="h-4 w-4" />
            </button>
          </div>
        </div>

        {/* Wellness Dashboard Card */}
        <div className="rounded-2xl bg-white/[0.04] backdrop-blur-md border border-white/10 p-3 space-y-2.5 shadow-lg shadow-black/20">
          <div className="flex items-center gap-3">
            {/* Circular Progress Ring */}
            <div className="relative shrink-0" style={{ width: size, height: size }}>
              <svg width={size} height={size} className="-rotate-90">
                <circle
                  cx={size / 2}
                  cy={size / 2}
                  r={radius}
                  fill="none"
                  stroke="rgba(255,255,255,0.08)"
                  strokeWidth={strokeWidth}
                />
                <circle
                  cx={size / 2}
                  cy={size / 2}
                  r={radius}
                  fill="none"
                  stroke={overBudget ? '#FB7185' : '#10B981'}
                  strokeWidth={strokeWidth}
                  strokeLinecap="round"
                  strokeDasharray={circumference}
                  strokeDashoffset={dashOffset}
                  className="transition-all duration-700 ease-out"
                />
              </svg>
              <div className="absolute inset-0 flex flex-col items-center justify-center leading-none">
                <span
                  className={`text-sm font-bold tabular-nums ${
                    overBudget ? 'text-rose-400' : 'text-zinc-50'
                  }`}
                >
                  {Math.abs(Math.round(summary.remaining))}
                </span>
                <span className="text-[9px] text-zinc-400 mt-0.5">
                  {overBudget ? 'over' : 'left'}
                </span>
              </div>
            </div>

            {/* Right Side: Status + Eaten/Burned + Hydration */}
            <div className="flex-1 min-w-0 space-y-2">
              <div className="flex items-center justify-between gap-2">
                <span
                  className={`inline-flex items-center text-[10px] font-semibold px-2 py-0.5 rounded-full border ${statusClass}`}
                >
                  {statusText}
                </span>
                <div className="flex items-center gap-1.5 text-[11px] tabular-nums">
                  <span
                    className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded-lg bg-emerald-500/10 text-emerald-300 border border-emerald-500/20"
                    title="Food eaten"
                  >
                    <Utensils className="h-2.5 w-2.5" />
                    {Math.round(summary.foodCalories)}
                  </span>
                  <span
                    className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded-lg bg-lime-500/10 text-lime-300 border border-lime-500/20"
                    title="Exercise burned"
                  >
                    <Dumbbell className="h-2.5 w-2.5" />+{Math.round(summary.exerciseCalories)}
                  </span>
                </div>
              </div>

              {/* Compact Macro Bars */}
              <div className="flex items-center gap-2.5">
                <MacroBar
                  label="P"
                  current={summary.protein}
                  goal={goals.protein_g}
                  dotClass="bg-sky-400"
                  barClass="bg-sky-400"
                  textClass="text-sky-300"
                />
                <MacroBar
                  label="C"
                  current={summary.carbs}
                  goal={goals.carbs_g}
                  dotClass="bg-amber-400"
                  barClass="bg-amber-400"
                  textClass="text-amber-300"
                />
                <MacroBar
                  label="F"
                  current={summary.fat}
                  goal={goals.fat_g}
                  dotClass="bg-rose-400"
                  barClass="bg-rose-400"
                  textClass="text-rose-300"
                />
              </div>
            </div>
          </div>

          {/* Quick Hydration Tracker Bar */}
          <div className="flex items-center gap-2 pt-2 border-t border-white/[0.06]">
            <Droplets className="h-3.5 w-3.5 text-sky-400 shrink-0" />
            <div className="flex-1 min-w-0 flex items-center gap-2">
              <div className="flex-1 h-1.5 rounded-full bg-white/[0.07] overflow-hidden">
                <div
                  className="h-full rounded-full bg-gradient-to-r from-sky-500 to-cyan-300 transition-all duration-500"
                  style={{ width: `${waterPct}%` }}
                />
              </div>
              <span className="text-[10px] text-sky-300 tabular-nums shrink-0 font-medium">
                {waterLiters}L / {goalLiters}L
              </span>
            </div>
            <button
              type="button"
              onClick={() => onAddWater(250)}
              className="shrink-0 inline-flex items-center gap-0.5 text-[10px] font-semibold px-2 py-1 rounded-full bg-sky-500/15 hover:bg-sky-500/25 active:scale-95 text-sky-300 border border-sky-400/25 transition"
              title="Add 250ml glass of water"
            >
              <Plus className="h-2.5 w-2.5" /> 250ml
            </button>
          </div>
        </div>
      </div>
    </header>
  );
}
