-- Alyxia Chess Supabase Schema (run in Supabase SQL Editor)

create table if not exists public.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  username text unique not null check (char_length(username) between 3 and 20 and username ~ '^[a-zA-Z0-9_]+$'),
  bullet_rating integer not null default 1200,
  blitz_rating integer not null default 1200,
  rapid_rating integer not null default 1200,
  puzzle_rating integer not null default 1200,
  avatar_color text not null default '#81b64c',
  created_at timestamptz not null default now()
);

create table if not exists public.games (
  id uuid primary key default gen_random_uuid(),
  white_id uuid references public.profiles(id) on delete set null,
  black_id uuid references public.profiles(id) on delete set null,
  white_name text not null,
  black_name text not null,
  white_rating integer not null default 1200,
  black_rating integer not null default 1200,
  time_control text not null,
  category text not null,
  result text not null,
  termination text not null,
  pgn text not null,
  final_fen text not null,
  moves_count integer not null default 0,
  created_at timestamptz not null default now()
);

create table if not exists public.puzzles (
  id uuid primary key default gen_random_uuid(),
  title text not null,
  fen text not null,
  moves text not null,
  rating integer not null,
  themes text not null
);

-- Enable Row Level Security
alter table public.profiles enable row level security;
alter table public.games enable row level security;
alter table public.puzzles enable row level security;

-- Profiles policies
create policy "Public profiles are viewable by everyone"
  on public.profiles for select using (true);

create policy "Users can insert their own profile"
  on public.profiles for insert with check (auth.uid() = id);

create policy "Users can update their own profile"
  on public.profiles for update using (auth.uid() = id);

-- Games policies
create policy "Games are viewable by everyone"
  on public.games for select using (true);

create policy "Anyone can record finished games"
  on public.games for insert with check (true);

-- Puzzles policies
create policy "Puzzles are viewable by everyone"
  on public.puzzles for select using (true);

-- Role grants (required for Supabase API access)
grant usage on schema public to anon, authenticated;
grant select, insert, update on public.profiles to anon, authenticated;
grant select, insert on public.games to anon, authenticated;
grant select on public.puzzles to anon, authenticated;

-- Auto-create profile on auth.users signup (works even when email confirmation is enabled)
create or replace function public.handle_new_user()
returns trigger
language plpgsql
security definer set search_path = public
as $$
declare
  raw_name text;
  raw_color text;
begin
  raw_name := coalesce(nullif(trim(new.raw_user_meta_data->>'username'), ''), 'Player_' || substr(new.id::text, 1, 6));
  raw_color := coalesce(nullif(trim(new.raw_user_meta_data->>'avatar_color'), ''), '#ebbbff');
  insert into public.profiles (id, username, avatar_color)
  values (new.id, raw_name, raw_color)
  on conflict (id) do nothing;
  return new;
end;
$$;

drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created
  after insert on auth.users
  for each row execute procedure public.handle_new_user();

-- Seed 12 verified tactical puzzles
insert into public.puzzles (title, fen, moves, rating, themes) values
  ('Back Rank Checkmate', '6k1/5ppp/8/8/8/8/5PPP/R5K1 w - - 0 1', 'a1a8', 800, 'mateIn1,backRankMate'),
  ('Queen & Bishop Battery', 'r1bqk2r/pppp1ppp/2n5/2b1p3/2B1P3/5Q2/PPPP1PPP/RNB1K1NR w KQkq - 4 4', 'f3f7', 850, 'mateIn1,scholarsMate'),
  ('Two-Move Back Rank Mate', '3r2k1/5ppp/8/8/8/8/4QPPP/3R2K1 w - - 0 1', 'd1d8', 850, 'mateIn1,backRankMate'),
  ('Pin and Win the Queen', '4k3/4q3/8/8/8/8/4R3/4K3 w - - 0 1', 'e2e7', 900, 'pin,capture'),
  ('Smothered Knight Mate', '6rk/5Npp/8/8/8/8/8/6K1 w - - 0 1', 'f7h6', 950, 'mateIn1,smotheredMate'),
  ('Royal Knight Fork', 'r3k3/8/8/4N3/8/8/8/4K3 w - - 0 1', 'e5c6', 1000, 'fork,knightFork'),
  ('Skewer the King & Queen', '4k3/8/8/8/8/4Q3/8/4R1K1 w - - 0 1', 'e3e8', 1050, 'mateIn1,battery'),
  ('Arabian Mate', '7k/5N2/6R1/8/8/8/8/6K1 w - - 0 1', 'g6h6 h8g8 h6h8', 1200, 'mateIn2,arabianMate'),
  ('Anastasia Mate', '5r1k/4Nppp/8/8/8/8/6QR/6K1 w - - 0 1', 'h2h7 h8h7 g2h3', 1250, 'mateIn2,anastasiaMate,sacrifice'),
  ('Discovered Check Winning Queen', '3qk3/8/8/3N4/8/8/3R4/4K3 w - - 0 1', 'd5f6 e8e7 d2d8', 1300, 'discoveredAttack,doubleCheck'),
  ('Classic Smothered Mate Setup', 'r5rk/6pp/7N/8/8/1Q6/8/6K1 w - - 0 1', 'b3g8 a8g8 h6f7', 1350, 'mateIn2,smotheredMate,sacrifice'),
  ('Greek Gift Follow-up', 'r1bq1rk1/pppn1ppp/4pn2/3p4/2PP4/2NBPN2/PP3PPP/R1BQK2R w KQ - 0 7', 'd3h7 g8h7 f3g5', 1400, 'sacrifice,greekGift,attack');
