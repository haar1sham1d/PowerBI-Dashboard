'use client'
import { CATEGORY_EMOJI, CATEGORY_LABELS, CATEGORY_ORDER, DRAFT_SLOTS } from '@/lib/draft'
import { PickRow, MovieRow } from '@/lib/supabase'

type FilledSlot = { pick: PickRow; movie: MovieRow }

export default function MovieBoard({
  picksForPlayer,
  moviesById,
  canEdit,
  onSlotClick,
}: {
  picksForPlayer: PickRow[]
  moviesById: Record<string, MovieRow>
  canEdit: boolean
  onSlotClick: (category: string) => void
}) {
  const byCategory: Record<string, FilledSlot[]> = { DRAMA: [], ACTION: [], CRIME: [], SCIFI: [], COMEDY: [] }
  for (const pick of picksForPlayer) {
    const movie = moviesById[pick.movie_id]
    if (movie) byCategory[movie.category]?.push({ pick, movie })
  }

  return (
    <div className="bg-gradient-to-b from-indigo-900 to-indigo-950 rounded-2xl p-2.5 sm:p-4 border border-amber-500/20 space-y-2.5 sm:space-y-4 overflow-hidden">
      {CATEGORY_ORDER.map((cat) => {
        const slots = DRAFT_SLOTS[cat]
        const filled = byCategory[cat]
        return (
          <div key={cat} className="space-y-1">
            <p className="text-[10px] sm:text-xs text-amber-300/70 font-medium pl-0.5">
              {CATEGORY_EMOJI[cat]} {CATEGORY_LABELS[cat]}
            </p>
            <div className="flex justify-center gap-1.5 sm:gap-2">
              {Array.from({ length: slots }).map((_, i) => {
                const slot = filled[i]
                if (slot) {
                  return (
                    <div
                      key={i}
                      className="w-full sm:w-56 bg-white/95 rounded-lg p-2 sm:p-3 text-center shadow"
                    >
                      <div className="text-xs">{CATEGORY_EMOJI[slot.movie.category]} {slot.movie.year}</div>
                      <div className="text-[11px] sm:text-sm font-semibold text-indigo-950 leading-tight mt-1">
                        {slot.movie.title}
                      </div>
                      <div className="text-[9.5px] sm:text-[11px] text-indigo-700 mt-0.5 sm:mt-1">
                        {slot.movie.director}
                      </div>
                      <div className="text-[8.5px] sm:text-[10px] bg-amber-100 text-amber-800 rounded-full px-1 sm:px-1.5 py-0.5 mt-0.5 sm:mt-1 inline-block truncate max-w-full">
                        ⭐ {slot.movie.imdb_rating.toFixed(1)}
                      </div>
                    </div>
                  )
                }
                return (
                  <button
                    key={i}
                    disabled={!canEdit}
                    onClick={() => onSlotClick(cat)}
                    className={`w-full sm:w-56 h-16 sm:h-20 rounded-lg border-2 border-dashed flex items-center justify-center text-xl sm:text-2xl transition ${
                      canEdit
                        ? 'border-amber-400 text-amber-300 hover:bg-indigo-800/50 cursor-pointer'
                        : 'border-indigo-800 text-indigo-800 cursor-default'
                    }`}
                  >
                    +
                  </button>
                )
              })}
            </div>
          </div>
        )
      })}
    </div>
  )
}
