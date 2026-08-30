'use client'
import { useState } from 'react'
import { useRouter } from 'next/navigation'
import { supabase } from '@/lib/supabase'
import { generateSessionCode } from '@/lib/draft'

export default function Home() {
  const router = useRouter()
  const [mode, setMode] = useState<'menu' | 'create' | 'join'>('menu')
  const [name, setName] = useState('')
  const [code, setCode] = useState('')
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState('')

  async function createSession() {
    if (!name.trim()) return setError('Enter your name')
    setLoading(true)
    setError('')
    const sessionCode = generateSessionCode()
    const hostId = crypto.randomUUID()
    const { data: session, error: sessErr } = await supabase
      .from('sessions')
      .insert({ code: sessionCode, host_id: hostId })
      .select()
      .single()
    if (sessErr || !session) {
      setError('Could not create session, try again')
      setLoading(false)
      return
    }
    const { data: player, error: playerErr } = await supabase
      .from('session_players')
      .insert({ session_id: session.id, display_name: name.trim(), is_host: true })
      .select()
      .single()
    if (playerErr || !player) {
      setError('Could not join session')
      setLoading(false)
      return
    }
    localStorage.setItem(`player_${session.code}`, player.id)
    router.push(`/session/${session.code}`)
  }

  async function joinSession() {
    if (!name.trim()) return setError('Enter your name')
    if (!code.trim()) return setError('Enter a session code')
    setLoading(true)
    setError('')
    const { data: session, error: sessErr } = await supabase
      .from('sessions')
      .select('*, session_players(*)')
      .eq('code', code.trim().toUpperCase())
      .single()
    if (sessErr || !session) {
      setError('Session not found')
      setLoading(false)
      return
    }
    if (session.status !== 'lobby') {
      setError('This draft has already started')
      setLoading(false)
      return
    }
    if (session.session_players.length >= 5) {
      setError('Session is full (max 5 players)')
      setLoading(false)
      return
    }
    const { data: player, error: playerErr } = await supabase
      .from('session_players')
      .insert({ session_id: session.id, display_name: name.trim(), is_host: false })
      .select()
      .single()
    if (playerErr || !player) {
      setError('Could not join session')
      setLoading(false)
      return
    }
    localStorage.setItem(`player_${session.code}`, player.id)
    router.push(`/session/${session.code}`)
  }

  return (
    <main className="min-h-screen bg-gradient-to-b from-indigo-950 to-zinc-950 text-white flex items-center justify-center p-6">
      <div className="w-full max-w-sm">
        <h1 className="text-3xl font-bold text-center mb-1">🎬 Top 5</h1>
        <p className="text-amber-300 text-center mb-8 text-sm">Draft your all-time top 5 movies</p>

        {mode === 'menu' && (
          <div className="space-y-3">
            <button
              onClick={() => setMode('create')}
              className="w-full bg-amber-500 hover:bg-amber-400 text-indigo-950 font-semibold py-3 rounded-xl transition"
            >
              Create Session
            </button>
            <button
              onClick={() => setMode('join')}
              className="w-full bg-white/10 hover:bg-white/20 py-3 rounded-xl transition"
            >
              Join Session
            </button>
          </div>
        )}

        {(mode === 'create' || mode === 'join') && (
          <div className="space-y-3">
            <input
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="Your name"
              className="w-full bg-white/10 rounded-xl px-4 py-3 placeholder-white/40 outline-none focus:ring-2 focus:ring-amber-400"
            />
            {mode === 'join' && (
              <input
                value={code}
                onChange={(e) => setCode(e.target.value.toUpperCase())}
                placeholder="Session code"
                maxLength={6}
                className="w-full bg-white/10 rounded-xl px-4 py-3 placeholder-white/40 outline-none focus:ring-2 focus:ring-amber-400 tracking-widest text-center font-mono text-lg"
              />
            )}
            {error && <p className="text-red-400 text-sm">{error}</p>}
            <button
              onClick={mode === 'create' ? createSession : joinSession}
              disabled={loading}
              className="w-full bg-amber-500 hover:bg-amber-400 disabled:opacity-50 text-indigo-950 font-semibold py-3 rounded-xl transition"
            >
              {loading ? 'Loading...' : mode === 'create' ? 'Create' : 'Join'}
            </button>
            <button
              onClick={() => { setMode('menu'); setError('') }}
              className="w-full text-white/50 text-sm py-2"
            >
              Back
            </button>
          </div>
        )}
      </div>
    </main>
  )
}
