import React from 'react';
import { Star, Plus, Utensils, Dumbbell } from 'lucide-react';

export default function FavoritesBar({ favorites, onSelectFavorite }) {
  if (!favorites || favorites.length === 0) return null;

  return (
    <div className="shrink-0 px-3 sm:px-5 pt-2 pb-1 bg-obsidian-950/80 backdrop-blur-md border-t border-white/[0.06]">
      <div className="max-w-2xl mx-auto flex items-center gap-2 overflow-x-auto no-scrollbar">
        <span className="shrink-0 inline-flex items-center gap-1 text-[10px] font-semibold uppercase tracking-wider text-amber-300 pr-1">
          <Star className="h-3 w-3 fill-amber-400 text-amber-400" />
          Favs
        </span>
        {favorites.map((fav) => {
          const isExercise = fav.entry_type === 'exercise';
          return (
            <button
              key={fav.id}
              type="button"
              onClick={() => onSelectFavorite(fav)}
              className={`shrink-0 min-h-[38px] inline-flex items-center gap-1.5 text-xs px-3 py-1.5 rounded-full border active:scale-95 transition ${
                isExercise
                  ? 'bg-lime-500/10 hover:bg-lime-500/20 border-lime-400/25 text-lime-200 hover:shadow-md hover:shadow-lime-950/40'
                  : 'bg-emerald-500/10 hover:bg-emerald-500/20 border-emerald-400/25 text-emerald-100 hover:shadow-md hover:shadow-emerald-950/40'
              }`}
              title={`Quick-log ${fav.title} (${fav.calories} kcal)`}
            >
              {isExercise ? (
                <Dumbbell className="h-3 w-3 text-lime-400" />
              ) : (
                <Utensils className="h-3 w-3 text-emerald-400" />
              )}
              <span className="max-w-[140px] truncate font-medium">{fav.title}</span>
              <span className="text-[10px] opacity-75 tabular-nums">{Math.round(fav.calories)}</span>
              <Plus className="h-3 w-3 opacity-70" />
            </button>
          );
        })}
      </div>
    </div>
  );
}
