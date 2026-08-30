'use client'
import { useEffect, useMemo, useState, useCallback } from 'react'
import { useParams } from 'next/navigation'
import Link from 'next/link'
import { supabase, SessionRow, SessionPlayerRow, PickRow, MovieRow } from '@/lib/supabase'
import { pickerForIndex, totalSlotsPerPlayer } from '@/lib/draft'
import MovieBoard from '@/components/MovieBoard'
import MovieModal from '@/components/MovieModal'

export default function SessionPage() {
  const params = useParams()
  const code = (params.code as string).toUpperCase()

  const [session, setSession] = useState<SessionRow | null>(null)
  const [players, setPlayers] = useState<SessionPlayerRow[]>([])
  const [picks, setPicks] = useState<PickRow[]>([])
  const [allMoviesById, setAllMoviesById] = useState<Record<string, MovieRow>>({})
  const [myPlayerId, setMyPlayerId] = useState<string | null>(null)
  const [viewingPlayerId, setViewingPlayerId] = useState<string | null>(null)
  const [modalCategory, setModalCategory] = useState<string | null>(null)
  const [orderLocal, setOrderLocal] = useState<string[]>([])
  const [joinName, setJoinName] = useState('')
  const [joinError, setJoinError] = useState('')
  const [loading, setLoading] = useState(true)

  const loadAll = useCallback(async () => {
    const { data: sessionData } = await supabase.from('sessions').select('*').eq('code', code).single()
    if (!sessionData) { setLoading(false); return }
    setSession(sessionData)

    const { data: playersData } = await supabase
      .from('session_players')
      .select('*')
      .eq('session_id', sessionData.id)
      .order('joined_at', { ascending: true })
    setPlayers(playersData || [])

    const { data: picksData } = await supabase
      .from('picks')
      .select('*')
      .eq('session_id', sessionData.id)
      .order('pick_number', { ascending: true })
    setPicks(picksData || [])

    setLoading(false)
  }, [code])

  // load full movie pool once (150 rows, cache by id)
  useEffect(() => {
    async function loadPool() {
      const { data } = await supabase.from('movies').select('*')
      if (data) {
        const map: Record<string, MovieRow> = {}
        for (const m of data as MovieRow[]) map[m.id] = m
        setAllMoviesById(map)
      }
    }
    loadPool()
  }, [])

  useEffect(() => {
    const stored = localStorage.getItem(`player_${code}`)
    setMyPlayerId(stored)
    setViewingPlayerId(stored)
  }, [code])

  useEffect(() => {
    loadAll()
  }, [loadAll])

  // Keep the draft-order list in sync with whoever's actually in the lobby,
  // so a host who started before someone finished joining doesn't lock them out.
  useEffect(() => {
    if (!session || session.status !== 'lobby') return
    setOrderLocal((prev) => {
      const stillHere = prev.filter((id) => players.some((p) => p.id === id))
      const newcomers = players.filter((p) => !stillHere.includes(p.id)).map((p) => p.id)
      const next = [...stillHere, ...newcomers]
      const same = next.length === prev.length && next.every((id, i) => id === prev[i])
      return same ? prev : next
    })
  }, [players, session])

  // realtime subscriptions (fast path)
  useEffect(() => {
    if (!session?.id) return
    const channel = supabase
      .channel(`session-${session.id}`)
      .on('postgres_changes', { event: '*', schema: 'public', table: 'sessions', filter: `id=eq.${session.id}` }, loadAll)
      .on('postgres_changes', { event: '*', schema: 'public', table: 'session_players', filter: `session_id=eq.${session.id}` }, loadAll)
      .on('postgres_changes', { event: '*', schema: 'public', table: 'picks', filter: `session_id=eq.${session.id}` }, loadAll)
      .subscribe()
    return () => { supabase.removeChannel(channel) }
  }, [session?.id, loadAll])

  // polling fallback — guarantees everyone converges even if a realtime
  // event is missed (e.g. brief disconnect, tab backgrounded)
  useEffect(() => {
    if (!session?.id || session.status === 'complete') return
    const interval = setInterval(loadAll, 3000)
    return () => clearInterval(interval)
  }, [session?.id, session?.status, loadAll])

  const me = players.find((p) => p.id === myPlayerId) || null
  const viewing = players.find((p) => p.id === viewingPlayerId) || players[0] || null

  const currentPickerId = useMemo(() => {
    if (!session?.draft_order || session.status !== 'drafting') return null
    return pickerForIndex(session.draft_order, session.current_pick_index)
  }, [session])

  const currentPickerName = players.find((p) => p.id === currentPickerId)?.display_name

  const pickedMovieIds = picks.map((p) => p.movie_id)
  const totalPicks = totalSlotsPerPlayer() * players.length
  const isComplete = session?.status === 'complete'

  async function joinInline() {
    if (!session) return
    if (!joinName.trim()) return setJoinError('Enter your name')
    if (session.status !== 'lobby') return setJoinError('Draft already started')
    if (players.length >= 5) return setJoinError('Session full')
    const { data: player, error } = await supabase
      .from('session_players')
      .insert({ session_id: session.id, display_name: joinName.trim(), is_host: false })
      .select()
      .single()
    if (error || !player) return setJoinError('Could not join')
    localStorage.setItem(`player_${code}`, player.id)
    setMyPlayerId(player.id)
    setViewingPlayerId(player.id)
  }

  function moveOrder(id: string, dir: -1 | 1) {
    const idx = orderLocal.indexOf(id)
    const newIdx = idx + dir
    if (newIdx < 0 || newIdx >= orderLocal.length) return
    const copy = [...orderLocal]
    ;[copy[idx], copy[newIdx]] = [copy[newIdx], copy[idx]]
    setOrderLocal(copy)
  }

  async function startDraft() {
    if (!session) return
    await supabase
      .from('sessions')
      .update({ status: 'drafting', draft_order: orderLocal, current_pick_index: 0 })
      .eq('id', session.id)
  }

  async function makePick(movie: MovieRow) {
    if (!session || !currentPickerId) return
    const nextPickNumber = picks.length + 1
    await supabase.from('picks').insert({
      session_id: session.id,
      session_player_id: currentPickerId,
      movie_id: movie.id,
      slot_label: movie.category,
      pick_number: nextPickNumber,
    })
    const newIndex = session.current_pick_index + 1
    const done = newIndex >= totalPicks
    await supabase
      .from('sessions')
      .update({ current_pick_index: newIndex, status: done ? 'complete' : 'drafting' })
      .eq('id', session.id)
    setModalCategory(null)
  }

  async function restartDraft() {
    if (!session) return
    if (!confirm('Restart this draft? All picks will be cleared, same players stay in the lobby.')) return
    await supabase.from('picks').delete().eq('session_id', session.id)
    await supabase
      .from('sessions')
      .update({ status: 'lobby', current_pick_index: 0 })
      .eq('id', session.id)
  }

  if (loading) return <Centered>Loading...</Centered>
  if (!session) return <Centered>Session not found. Check the code.</Centered>

  const isMyTurn = session.status === 'drafting' && currentPickerId === myPlayerId
  const viewingIsMe = viewing?.id === myPlayerId

  return (
    <main className="min-h-screen bg-gradient-to-b from-indigo-950 to-zinc-950 text-white p-4 pb-10">
      <div className="max-w-md mx-auto space-y-4">
        <header className="text-center pt-2">
          <h1 className="text-xl font-bold">🎬 Top 5</h1>
          <p className="text-amber-300 text-xs mt-1">
            Code <span className="font-mono tracking-widest">{code}</span> · Top 5 Movie Draft
          </p>
        </header>

        {!me && session.status === 'lobby' && (
          <div className="bg-white/10 rounded-xl p-4 space-y-2">
            <p className="text-sm">Join this draft</p>
            <input
              value={joinName}
              onChange={(e) => setJoinName(e.target.value)}
              placeholder="Your name"
              className="w-full bg-white/10 rounded-lg px-3 py-2 placeholder-white/40 outline-none"
            />
            {joinError && <p className="text-red-400 text-xs">{joinError}</p>}
            <button onClick={joinInline} className="w-full bg-amber-500 text-indigo-950 font-semibold py-2 rounded-lg">
              Join
            </button>
          </div>
        )}

        {session.status === 'lobby' && (
          <div className="bg-white/10 rounded-xl p-4 space-y-3">
            <p className="text-sm text-white/70">Players in lobby ({players.length}/5)</p>
            <div className="space-y-2">
              {orderLocal.map((id, i) => {
                const p = players.find((pl) => pl.id === id)
                if (!p) return null
                return (
                  <div key={id} className="flex items-center justify-between bg-white/10 rounded-lg px-3 py-2">
                    <span className="text-sm">{i + 1}. {p.display_name} {p.is_host && '👑'}</span>
                    {me?.is_host && (
                      <span className="flex gap-1">
                        <button onClick={() => moveOrder(id, -1)} className="text-white/60 px-2">↑</button>
                        <button onClick={() => moveOrder(id, 1)} className="text-white/60 px-2">↓</button>
                      </span>
                    )}
                  </div>
                )
              })}
            </div>
            {me?.is_host ? (
              <button
                onClick={startDraft}
                disabled={players.length < 2}
                className="w-full bg-amber-500 disabled:opacity-40 text-indigo-950 font-semibold py-3 rounded-xl"
              >
                {players.length < 2 ? 'Need at least 2 players' : 'Start Draft'}
              </button>
            ) : (
              <p className="text-center text-white/50 text-sm">Waiting for host to start the draft...</p>
            )}
          </div>
        )}

        {session.status !== 'lobby' && (
          <>
            <div className={`rounded-xl p-3 text-center ${isComplete ? 'bg-amber-600' : isMyTurn ? 'bg-amber-500 text-indigo-950' : 'bg-white/10'}`}>
              {isComplete ? (
                <div className="space-y-3">
                  <p className="font-semibold">Draft complete 🏆</p>
                  <div className="flex gap-2 justify-center flex-wrap">
                    {me?.is_host && (
                      <button
                        onClick={restartDraft}
                        className="bg-indigo-950/20 hover:bg-indigo-950/30 text-sm font-medium px-4 py-2 rounded-lg"
                      >
                        Restart Draft
                      </button>
                    )}
                    <Link
                      href="/"
                      className="bg-indigo-950/20 hover:bg-indigo-950/30 text-sm font-medium px-4 py-2 rounded-lg inline-block"
                    >
                      Back to Home
                    </Link>
                  </div>
                </div>
              ) : isMyTurn ? (
                <p className="font-semibold">Your pick!</p>
              ) : (
                <p className="text-sm">Waiting on <span className="font-semibold">{currentPickerName}</span></p>
              )}
            </div>

            <div className="flex gap-2 overflow-x-auto pb-1">
              {players.map((p) => (
                <button
                  key={p.id}
                  onClick={() => setViewingPlayerId(p.id)}
                  className={`whitespace-nowrap px-3 py-1.5 rounded-full text-xs font-medium border ${
                    viewing?.id === p.id ? 'bg-amber-500 text-indigo-950 border-amber-500' : 'border-white/20 text-white/70'
                  }`}
                >
                  {p.display_name}{p.id === myPlayerId ? ' (you)' : ''}
                </button>
              ))}
            </div>

            {viewing && (
              <MovieBoard
                picksForPlayer={picks.filter((p) => p.session_player_id === viewing.id)}
                moviesById={allMoviesById}
                canEdit={viewingIsMe && isMyTurn}
                onSlotClick={(cat) => setModalCategory(cat)}
              />
            )}

            {viewingIsMe && isMyTurn && (
              <p className="text-center text-amber-300 text-xs">Tap an open slot above to make your pick</p>
            )}
          </>
        )}
      </div>

      {modalCategory && (
        <MovieModal
          category={modalCategory}
          excludedMovieIds={pickedMovieIds}
          onPick={makePick}
          onClose={() => setModalCategory(null)}
        />
      )}
    </main>
  )
}

function Centered({ children }: { children: React.ReactNode }) {
  return (
    <main className="min-h-screen bg-indigo-950 text-white flex items-center justify-center p-6 text-center">
      {children}
    </main>
  )
}
