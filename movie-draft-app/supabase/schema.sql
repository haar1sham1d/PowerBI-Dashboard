-- Movie pool (30 per genre category, 150 total — curated from IMDb's top-rated films)
create table movies (
  id uuid primary key default gen_random_uuid(),
  title text not null,
  year int not null,
  category text not null check (category in ('DRAMA','ACTION','CRIME','SCIFI','COMEDY')),
  genres text[] not null, -- full genre list, e.g. '{Crime,Drama}'
  imdb_rating numeric(2,1) not null,
  director text not null,
  runtime_minutes int not null,
  votes_k int not null, -- approx IMDb vote count, in thousands
  rank_in_category int not null -- 1 = highest-rated in that category
);

-- A draft session/lobby
create table sessions (
  id uuid primary key default gen_random_uuid(),
  code text not null unique, -- 6-char join code
  format text not null default 'Top 5',
  status text not null default 'lobby' check (status in ('lobby','drafting','complete')),
  host_id uuid not null,
  draft_order uuid[], -- array of session_player ids in pick order
  current_pick_index int default 0,
  created_at timestamptz default now()
);

-- Users in a session, and their squad progress
create table session_players (
  id uuid primary key default gen_random_uuid(),
  session_id uuid references sessions(id) on delete cascade,
  display_name text not null,
  joined_at timestamptz default now(),
  is_host boolean default false
);

-- Individual picks (also drives the movie board + realtime feed)
create table picks (
  id uuid primary key default gen_random_uuid(),
  session_id uuid references sessions(id) on delete cascade,
  session_player_id uuid references session_players(id) on delete cascade,
  movie_id uuid references movies(id),
  slot_label text not null, -- e.g. 'DRAMA', 'ACTION'
  pick_number int not null,
  picked_at timestamptz default now()
);

-- Enable realtime
alter publication supabase_realtime add table sessions, session_players, picks;

-- RLS: open access for now (anon key), since sessions are code-gated at the app level
alter table movies enable row level security;
alter table sessions enable row level security;
alter table session_players enable row level security;
alter table picks enable row level security;

create policy "public read movies" on movies for select using (true);
create policy "public read sessions" on sessions for select using (true);
create policy "public write sessions" on sessions for insert with check (true);
create policy "public update sessions" on sessions for update using (true);
create policy "public read session_players" on session_players for select using (true);
create policy "public write session_players" on session_players for insert with check (true);
create policy "public delete session_players" on session_players for delete using (true);
create policy "public read picks" on picks for select using (true);
create policy "public write picks" on picks for insert with check (true);
