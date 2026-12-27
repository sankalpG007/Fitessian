import React, { useState } from 'react';
import { Star, Pencil, Trash2, Check, X, Utensils, Dumbbell } from 'lucide-react';

export default function EntryCard({ entry, onUpdate, onDelete, onToggleFavorite }) {
  const [editing, setEditing] = useState(false);
  const [draft, setDraft] = useState({
    title: entry.title,
    portion: entry.portion || '',
    calories: entry.calories,
    protein_g: entry.protein_g,
    carbs_g: entry.carbs_g,
    fat_g: entry.fat_g,
  });

  const isExercise = entry.entry_type === 'exercise';

  function handleSave() {
    onUpdate(entry.id, {
      title: draft.title.trim() || entry.title,
      portion: draft.portion.trim(),
      calories: Math.max(0, Math.round(Number(draft.calories) || 0)),
      protein_g: Math.max(0, Math.round((Number(draft.protein_g) || 0) * 10) / 10),
      carbs_g: Math.max(0, Math.round((Number(draft.carbs_g) || 0) * 10) / 10),
      fat_g: Math.max(0, Math.round((Number(draft.fat_g) || 0) * 10) / 10),
    });
    setEditing(false);
  }

  function handleCancel() {
    setDraft({
      title: entry.title,
      portion: entry.portion || '',
      calories: entry.calories,
      protein_g: entry.protein_g,
      carbs_g: entry.carbs_g,
      fat_g: entry.fat_g,
    });
    setEditing(false);
  }

  return (
    <div
      className={`rounded-2xl border px-3 py-2.5 text-xs backdrop-blur-md transition animate-fade-in-up ${
        isExercise
          ? 'bg-lime-500/[0.08] border-lime-400/25'
          : 'bg-emerald-500/[0.06] border-white/10'
      }`}
    >
      {editing ? (
        <div className="space-y-2">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-1.5">
            <input
              value={draft.title}
              onChange={(e) => setDraft({ ...draft, title: e.target.value })}
              placeholder="Item name"
              className="bg-obsidian-900 border border-white/10 rounded-lg px-2 py-1.5 text-base sm:text-xs text-zinc-100 focus:outline-none focus:border-emerald-400/60"
            />
            <input
              value={draft.portion}
              onChange={(e) => setDraft({ ...draft, portion: e.target.value })}
              placeholder="Portion"
              className="bg-obsidian-900 border border-white/10 rounded-lg px-2 py-1.5 text-base sm:text-xs text-zinc-100 focus:outline-none focus:border-emerald-400/60"
            />
          </div>
          <div className="grid grid-cols-4 gap-1.5">
            <label className="block">
              <span className="text-[10px] text-zinc-400">kcal</span>
              <input
                type="number"
                value={draft.calories}
                onChange={(e) => setDraft({ ...draft, calories: e.target.value })}
                className="w-full bg-obsidian-900 border border-white/10 rounded-lg px-2 py-1 text-base sm:text-xs text-zinc-100 tabular-nums focus:outline-none focus:border-emerald-400/60"
              />
            </label>
            <label className="block">
              <span className="text-[10px] text-sky-400">P (g)</span>
              <input
                type="number"
                step="0.1"
                value={draft.protein_g}
                onChange={(e) => setDraft({ ...draft, protein_g: e.target.value })}
                className="w-full bg-obsidian-900 border border-white/10 rounded-lg px-2 py-1 text-base sm:text-xs text-zinc-100 tabular-nums focus:outline-none focus:border-emerald-400/60"
              />
            </label>
            <label className="block">
              <span className="text-[10px] text-amber-400">C (g)</span>
              <input
                type="number"
                step="0.1"
                value={draft.carbs_g}
                onChange={(e) => setDraft({ ...draft, carbs_g: e.target.value })}
                className="w-full bg-obsidian-900 border border-white/10 rounded-lg px-2 py-1 text-base sm:text-xs text-zinc-100 tabular-nums focus:outline-none focus:border-emerald-400/60"
              />
            </label>
            <label className="block">
              <span className="text-[10px] text-rose-400">F (g)</span>
              <input
                type="number"
                step="0.1"
                value={draft.fat_g}
                onChange={(e) => setDraft({ ...draft, fat_g: e.target.value })}
                className="w-full bg-obsidian-900 border border-white/10 rounded-lg px-2 py-1 text-base sm:text-xs text-zinc-100 tabular-nums focus:outline-none focus:border-emerald-400/60"
              />
            </label>
          </div>
          <div className="flex justify-end gap-1.5">
            <button
              type="button"
              onClick={handleCancel}
              className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-obsidian-700 text-zinc-300 hover:text-white transition"
            >
              <X className="h-3 w-3" /> Cancel
            </button>
            <button
              type="button"
              onClick={handleSave}
              className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-emerald-500 text-obsidian-950 font-semibold hover:bg-emerald-400 transition"
            >
              <Check className="h-3 w-3" /> Save
            </button>
          </div>
        </div>
      ) : (
        <div className="flex items-start justify-between gap-2">
          <div className="flex items-start gap-2.5 min-w-0">
            <div
              className={`mt-0.5 p-1.5 rounded-xl shrink-0 border ${
                isExercise
                  ? 'bg-lime-500/15 text-lime-300 border-lime-400/25'
                  : 'bg-emerald-500/15 text-emerald-300 border-emerald-400/25'
              }`}
            >
              {isExercise ? <Dumbbell className="h-3.5 w-3.5" /> : <Utensils className="h-3.5 w-3.5" />}
            </div>
            <div className="min-w-0">
              <div className="flex items-center gap-1.5">
                <span className="font-semibold text-zinc-100 truncate">{entry.title}</span>
                <span
                  className={`text-[9px] uppercase tracking-wider font-semibold px-1.5 py-0.5 rounded-full shrink-0 ${
                    isExercise
                      ? 'bg-lime-500/15 text-lime-300'
                      : 'bg-emerald-500/15 text-emerald-300'
                  }`}
                >
                  {isExercise ? 'Workout' : 'Food'}
                </span>
              </div>
              {entry.portion && <div className="text-[11px] text-zinc-400">{entry.portion}</div>}
              <div className="flex flex-wrap items-center gap-x-2.5 gap-y-0.5 mt-1 tabular-nums">
                <span className={`font-semibold ${isExercise ? 'text-lime-300' : 'text-zinc-100'}`}>
                  {isExercise ? `-${Math.round(entry.calories)}` : Math.round(entry.calories)} kcal
                </span>
                {!isExercise && (
                  <>
                    <span className="text-sky-300">P {entry.protein_g}g</span>
                    <span className="text-amber-300">C {entry.carbs_g}g</span>
                    <span className="text-rose-300">F {entry.fat_g}g</span>
                  </>
                )}
              </div>
            </div>
          </div>

          <div className="flex items-center gap-0.5 shrink-0">
            <button
              type="button"
              onClick={() => onToggleFavorite(entry)}
              className={`p-1 rounded-lg transition ${
                entry.is_favorite
                  ? 'text-amber-400 hover:text-amber-300'
                  : 'text-zinc-500 hover:text-amber-400'
              }`}
              title={entry.is_favorite ? 'Remove from favorites' : 'Save to favorites'}
            >
              <Star className={`h-3.5 w-3.5 ${entry.is_favorite ? 'fill-amber-400' : ''}`} />
            </button>
            <button
              type="button"
              onClick={() => setEditing(true)}
              className="p-1 rounded-lg text-zinc-500 hover:text-zinc-200 transition"
              title="Edit entry"
            >
              <Pencil className="h-3.5 w-3.5" />
            </button>
            <button
              type="button"
              onClick={() => onDelete(entry.id)}
              className="p-1 rounded-lg text-zinc-500 hover:text-rose-400 transition"
              title="Delete entry"
            >
              <Trash2 className="h-3.5 w-3.5" />
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
