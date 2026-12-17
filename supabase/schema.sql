-- ============================================================================
-- CarMatch-Demo — Supabase Cloud Schema (Levels + Player Playtest Telemetry)
-- Chạy toàn bộ file này trong Supabase Dashboard -> SQL Editor -> New Query
-- ============================================================================

create extension if not exists pgcrypto;

-- 1. Bảng lưu các màn chơi đã tạo & trạng thái Ẩn/Hiện + Official với người chơi
create table if not exists public.car_match_levels (
  id text primary key,
  name text not null,
  is_published boolean not null default true,
  is_official boolean not null default false,
  is_sample boolean not null default false,
  definition jsonb not null,
  updated_at timestamptz not null default now()
);

create index if not exists idx_car_match_levels_published
  on public.car_match_levels (is_published, updated_at desc);

create index if not exists idx_car_match_levels_official
  on public.car_match_levels (is_official, is_published, updated_at desc);

-- 2. Bảng ghi nhận từng lượt chơi thử của người chơi (Telemetry)
create table if not exists public.car_match_play_attempts (
  id uuid primary key default gen_random_uuid(),
  player_name text not null,
  level_id text not null,
  level_name text not null,
  attempt_number integer not null default 1 check (attempt_number >= 1),
  outcome text not null check (outcome in ('won', 'lost', 'abandoned')),
  duration_seconds integer not null default 0 check (duration_seconds >= 0),
  moves_count integer not null default 0 check (moves_count >= 0),
  boosters_undo integer not null default 0 check (boosters_undo >= 0),
  boosters_shuffle integer not null default 0 check (boosters_shuffle >= 0),
  boosters_push_out integer not null default 0 check (boosters_push_out >= 0),
  boosters_magnet integer not null default 0 check (boosters_magnet >= 0),
  total_boosters_used integer generated always as (
    boosters_undo + boosters_shuffle + boosters_push_out + boosters_magnet
  ) stored,
  created_at timestamptz not null default now()
);

create index if not exists idx_car_match_attempts_level
  on public.car_match_play_attempts (level_id, created_at desc);

create index if not exists idx_car_match_attempts_player
  on public.car_match_play_attempts (player_name, created_at desc);

create index if not exists idx_car_match_attempts_created
  on public.car_match_play_attempts (created_at desc);

-- 3. Row Level Security (RLS) cho mô hình link playtest công khai
alter table public.car_match_levels enable row level security;
alter table public.car_match_play_attempts enable row level security;

drop policy if exists "Allow public read levels" on public.car_match_levels;
create policy "Allow public read levels"
  on public.car_match_levels for select
  using (true);

drop policy if exists "Allow public upsert levels" on public.car_match_levels;
create policy "Allow public upsert levels"
  on public.car_match_levels for insert
  with check (true);

drop policy if exists "Allow public update levels" on public.car_match_levels;
create policy "Allow public update levels"
  on public.car_match_levels for update
  using (true)
  with check (true);

drop policy if exists "Allow public delete levels" on public.car_match_levels;
create policy "Allow public delete levels"
  on public.car_match_levels for delete
  using (true);

drop policy if exists "Allow public read attempts" on public.car_match_play_attempts;
create policy "Allow public read attempts"
  on public.car_match_play_attempts for select
  using (true);

drop policy if exists "Allow public insert attempts" on public.car_match_play_attempts;
create policy "Allow public insert attempts"
  on public.car_match_play_attempts for insert
  with check (true);

-- 4. Bảng ghi nhận đánh giá độ khó của người chơi cho các màn tự tạo
create table if not exists public.car_match_level_ratings (
  id uuid primary key default gen_random_uuid(),
  attempt_id text not null unique,
  player_name text not null,
  level_id text not null,
  level_name text not null,
  difficulty text not null check (difficulty in ('easy', 'medium', 'hard', 'super_hard')),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists idx_car_match_ratings_level
  on public.car_match_level_ratings (level_id, created_at desc);

create index if not exists idx_car_match_ratings_player
  on public.car_match_level_ratings (player_name, created_at desc);

alter table public.car_match_level_ratings enable row level security;

drop policy if exists "Allow public read ratings" on public.car_match_level_ratings;
create policy "Allow public read ratings"
  on public.car_match_level_ratings for select
  using (true);

drop policy if exists "Allow public insert ratings" on public.car_match_level_ratings;
create policy "Allow public insert ratings"
  on public.car_match_level_ratings for insert
  with check (true);

drop policy if exists "Allow public update ratings" on public.car_match_level_ratings;
create policy "Allow public update ratings"
  on public.car_match_level_ratings for update
  using (true)
  with check (true);
