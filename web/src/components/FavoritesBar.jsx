import React from 'react';
import { Star, Plus, Utensils, Dumbbell, Sparkles } from 'lucide-react';

const INDIAN_STARTERS = [
  {
    id: 'starter-banana',
    entry_type: 'food',
    title: '1 Banana',
    portion: '1 medium',
    calories: 105,
    protein_g: 1.3,
    carbs_g: 27,
    fat_g: 0.4,
  },
  {
    id: 'starter-eggs',
    entry_type: 'food',
    title: '2 Boiled Eggs',
    portion: '2 large',
    calories: 155,
    protein_g: 13,
    carbs_g: 1.1,
    fat_g: 11,
  },
  {
    id: 'starter-roti',
    entry_type: 'food',
    title: '1 Medium Roti',
    portion: '1 chapati (plain)',
    calories: 90,
    protein_g: 3,
    carbs_g: 18,
    fat_g: 0.6,
  },
  {
    id: 'starter-dal',
    entry_type: 'food',
    title: '1 Katori Dal',
    portion: '1 katori (~150ml)',
    calories: 145,
    protein_g: 7.5,
    carbs_g: 19,
    fat_g: 4,
  },
  {
    id: 'starter-chai',
    entry_type: 'food',
    title: '1 Cup Chai',
    portion: '1 cup (milk, 1 tsp sugar)',
    calories: 70,
    protein_g: 2,
    carbs_g: 9,
    fat_g: 2.5,
  },
  {
    id: 'starter-whey',
    entry_type: 'food',
    title: '1 Scoop Whey',
    portion: '1 scoop (30g in water)',
    calories: 120,
    protein_g: 24,
    carbs_g: 3,
    fat_g: 1.5,
  },
];

export default function FavoritesBar({ favorites, onSelectFavorite }) {
  const hasSaved = favorites && favorites.length > 0;
  const items = hasSaved ? favorites : INDIAN_STARTERS;

  return (
    <div className="shrink-0 px-3 sm:px-5 pt-2 pb-1 bg-obsidian-950/80 backdrop-blur-md border-t border-white/[0.06]">
      <div className="max-w-2xl mx-auto flex items-center gap-2 overflow-x-auto no-scrollbar">
        <span
          className={`shrink-0 inline-flex items-center gap-1 text-[10px] font-semibold uppercase tracking-wider pr-1 ${
            hasSaved ? 'text-amber-300' : 'text-emerald-300'
          }`}
        >
          {hasSaved ? (
            <>
              <Star className="h-3 w-3 fill-amber-400 text-amber-400" />
              Favs
            </>
          ) : (
            <>
              <Sparkles className="h-3 w-3 text-emerald-400" />
              Quick
            </>
          )}
        </span>
        {items.map((fav) => {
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
