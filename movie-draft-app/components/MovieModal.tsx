'use client'
import { useEffect, useState } from 'react'
import { supabase, MovieRow } from '@/lib/supabase'
import { CATEGORY_EMOJI, CATEGORY_LABELS, Category } from '@/lib/draft'

export default function MovieModal({
  category,
  excludedMovieIds,
  onPick,
  onClose,
}: {
  category: string
  excludedMovieIds: string[]
  onPick: (movie: MovieRow) => void
  onClose: () => void
}) {
  const [movies, setMovies] = useState<MovieRow[]>([])
  const [loading, setLoading] = useState(true)
  const [expandedId, setExpandedId] = useState<string | null>(null)
  const [search, setSearch] = useState('')

  const label = CATEGORY_LABELS[category as Category] || category

  useEffect(() => {
    async function load() {
      setLoading(true)
      const { data } = await supabase
        .from('movies')
        .select('*')
        .eq('category', category)
        .order('rank_in_category', { ascending: true })
      setMovies((data as MovieRow[]) || [])
      setLoading(false)
    }
    load()
  }, [category])

  const q = search.trim().toLowerCase()
  const available = movies
    .filter((m) => !excludedMovieIds.includes(m.id))
    .filter((m) =>
      q === '' ||
      m.title.toLowerCase().includes(q) ||
      m.director.toLowerCase().includes(q) ||
      m.genres.some((g) => g.toLowerCase().includes(q)) ||
      String(m.year).includes(q)
    )

  return (
    <div className="fixed inset-0 bg-black/70 z-50 flex items-end sm:items-center justify-center">
      <div className="bg-indigo-950 border border-amber-500/20 w-full sm:max-w-md sm:rounded-2xl rounded-t-2xl max-h-[85vh] flex flex-col">
        <div className="flex items-center justify-between px-4 py-3 border-b border-indigo-900">
          <h2 className="text-white font-semibold text-lg">Pick a {CATEGORY_EMOJI[category as Category]} {label}</h2>
          <button onClick={onClose} className="text-white/60 hover:text-white text-xl px-2">✕</button>
        </div>
        <div className="px-4 py-3 border-b border-indigo-900">
          <input
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search by title, director, or year..."
            className="w-full bg-white/10 rounded-lg px-3 py-2 text-sm placeholder-white/40 outline-none focus:ring-2 focus:ring-amber-400"
            autoFocus
          />
        </div>
        <div className="overflow-y-auto flex-1 divide-y divide-indigo-900">
          {loading && <p className="text-white/50 p-4 text-sm">Loading movies...</p>}
          {!loading && available.length === 0 && (
            <p className="text-white/50 p-4 text-sm">
              {q ? `No ${label} movies match "${search}".` : `All ${label} movies have been drafted.`}
            </p>
          )}
          {available.map((m) => (
            <div key={m.id} className="px-4 py-3">
              <button
                onClick={() => onPick(m)}
                className="w-full text-left flex items-center gap-3"
              >
                <span className="text-lg">⭐{m.imdb_rating.toFixed(1)}</span>
                <span className="flex-1">
                  <span className="block text-white font-medium">{m.title}</span>
                  <span className="block text-amber-300 text-xs">{m.year} · {m.director}</span>
                </span>
                <span
                  onClick={(e) => {
                    e.stopPropagation()
                    setExpandedId(expandedId === m.id ? null : m.id)
                  }}
                  className="text-xs bg-white/10 hover:bg-white/20 rounded-full px-3 py-1.5 text-white/90 whitespace-nowrap"
                >
                  {m.runtime_minutes}m
                </span>
              </button>
              {expandedId === m.id && (
                <p className="text-white/50 text-xs mt-2 pl-8">
                  Genres: {m.genres.join(', ')} · ~{m.votes_k >= 1000 ? `${(m.votes_k / 1000).toFixed(1)}M` : `${m.votes_k}K`} IMDb votes
                </p>
              )}
            </div>
          ))}
        </div>
      </div>
    </div>
  )
}
