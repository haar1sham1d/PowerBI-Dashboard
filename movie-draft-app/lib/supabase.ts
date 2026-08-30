import { createClient } from '@supabase/supabase-js'
import { Category } from './draft'

// Fall back to a syntactically-valid placeholder so the client can be
// constructed (and the app can render) even before real Supabase
// credentials are wired up in the deployment's env vars. Any actual
// request will fail and surface through the existing error-handling UI
// rather than crashing the page outright.
const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL || 'https://placeholder.supabase.co'
const supabaseAnonKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY || 'placeholder-anon-key'

export const supabase = createClient(supabaseUrl, supabaseAnonKey)

export type SessionRow = {
  id: string
  code: string
  format: string
  status: 'lobby' | 'drafting' | 'complete'
  host_id: string
  draft_order: string[] | null
  current_pick_index: number
}

export type SessionPlayerRow = {
  id: string
  session_id: string
  display_name: string
  is_host: boolean
  joined_at: string
}

export type PickRow = {
  id: string
  session_id: string
  session_player_id: string
  movie_id: string
  slot_label: string
  pick_number: number
}

export type MovieRow = {
  id: string
  title: string
  year: number
  category: Category
  genres: string[]
  imdb_rating: number
  director: string
  runtime_minutes: number
  votes_k: number // approx IMDb vote count, in thousands
  rank_in_category: number
}
