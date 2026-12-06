<script lang="ts">
  import { onMount } from 'svelte';
  import { page } from '$app/state';
  import { supabase } from '#lib/supabase';
  import Icons8 from '#lib/components/Icons8.svelte';

  interface ProfileData {
    id: string;
    username: string;
    bullet_rating: number;
    blitz_rating: number;
    rapid_rating: number;
    puzzle_rating: number;
    avatar_color: string;
  }

  interface GameRow {
    id: string;
    white_id: string | null;
    black_id: string | null;
    white_name: string;
    black_name: string;
    white_rating: number;
    black_rating: number;
    time_control: string;
    result: string;
    termination: string;
    pgn: string;
  }

  let user = $state<ProfileData | null>(null);
  let games = $state<GameRow[]>([]);
  let stats = $state({ total: 0, wins: 0, losses: 0, draws: 0 });
  let error = $state('');
  let loading = $state(true);

  onMount(async () => {
    const username = page.params.username;
    if (!supabase) {
      error = 'Supabase is not configured';
      loading = false;
      return;
    }

    const { data: u } = await supabase
      .from('profiles')
      .select('*')
      .eq('username', username)
      .maybeSingle();

    if (!u) {
      error = 'Player not found';
      loading = false;
      return;
    }

    user = u;

    const { data: gRows } = await supabase
      .from('games')
      .select('*')
      .or(`white_id.eq.${u.id},black_id.eq.${u.id}`)
      .order('created_at', { ascending: false })
      .limit(30);

    games = gRows || [];
    let wins = 0;
    let losses = 0;
    let draws = 0;
    for (const g of games) {
      if (g.result === '1/2-1/2') draws++;
      else if ((g.white_id === u.id && g.result === '1-0') || (g.black_id === u.id && g.result === '0-1')) wins++;
      else if (g.result === '1-0' || g.result === '0-1') losses++;
    }
    stats = { total: games.length, wins, losses, draws };
    loading = false;
  });
</script>

<div class="mx-auto max-w-4xl space-y-6">
  {#if error}
    <div class="rounded-xl bg-[#111111] border border-white/10 p-8 text-center text-stone-400">
      {error}
    </div>
  {:else if loading || !user}
    <div class="rounded-xl bg-[#111111] border border-white/10 p-8 text-center text-stone-400">
      Loading profile...
    </div>
  {:else}
    <!-- Header -->
    <div class="rounded-2xl bg-[#111111] border border-white/10 p-6 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
      <div class="flex items-center gap-4">
        <div
          class="h-14 w-14 rounded-full flex items-center justify-center text-2xl font-extrabold text-[#0a0a0a]"
          style="background-color: {user.avatar_color}"
        >
          {user.username[0].toUpperCase()}
        </div>
        <div>
          <h1 class="text-2xl font-extrabold text-white">{user.username}</h1>
          <p class="text-xs text-stone-400">
            {stats.total} games · {stats.wins}W / {stats.draws}D / {stats.losses}L
          </p>
        </div>
      </div>

      <div class="grid grid-cols-4 gap-2 text-center">
        <div class="rounded-lg bg-[#181818] px-3 py-2">
          <div class="text-[10px] text-stone-400 uppercase">Bullet</div>
          <div class="font-mono text-sm font-bold text-white">{user.bullet_rating}</div>
        </div>
        <div class="rounded-lg bg-[#181818] px-3 py-2">
          <div class="text-[10px] text-stone-400 uppercase">Blitz</div>
          <div class="font-mono text-sm font-bold text-[#b794f4]">{user.blitz_rating}</div>
        </div>
        <div class="rounded-lg bg-[#181818] px-3 py-2">
          <div class="text-[10px] text-stone-400 uppercase">Rapid</div>
          <div class="font-mono text-sm font-bold text-white">{user.rapid_rating}</div>
        </div>
        <div class="rounded-lg bg-[#181818] px-3 py-2">
          <div class="text-[10px] text-stone-400 uppercase">Puzzle</div>
          <div class="font-mono text-sm font-bold text-amber-400">{user.puzzle_rating}</div>
        </div>
      </div>
    </div>

    <!-- Game History -->
    <div class="rounded-2xl bg-[#111111] border border-white/10 p-6 space-y-3">
      <h2 class="text-lg font-bold text-white">Recent Games</h2>
      {#if games.length === 0}
        <p class="text-sm text-stone-500">No games played yet.</p>
      {:else}
        <div class="divide-y divide-white/5 rounded-xl bg-[#181818] border border-white/5 overflow-hidden">
          {#each games as g}
            <div class="flex flex-col sm:flex-row sm:items-center justify-between gap-2 px-4 py-3">
              <div>
                <div class="text-sm font-semibold text-white">
                  {g.white_name} ({g.white_rating}) vs {g.black_name} ({g.black_rating})
                </div>
                <div class="text-xs text-stone-400">
                  {g.time_control} · {g.result} ({g.termination})
                </div>
              </div>
              <div class="flex items-center gap-2">
                <button
                  type="button"
                  onclick={() => navigator.clipboard.writeText(g.pgn)}
                  class="inline-flex items-center gap-1 rounded bg-white/5 hover:bg-white/10 px-2.5 py-1 text-xs text-stone-300 cursor-pointer"
                >
                  <Icons8 name="copy" color="d4d4d4" size={12} />
                  PGN
                </button>
                <a
                  href={`/analysis?pgn=${encodeURIComponent(g.pgn)}`}
                  class="inline-flex items-center gap-1 rounded bg-[#b794f4]/20 hover:bg-[#b794f4]/30 px-2.5 py-1 text-xs font-semibold text-[#b794f4]"
                >
                  <Icons8 name="microscope" color="b794f4" size={12} />
                  Analyze
                </a>
              </div>
            </div>
          {/each}
        </div>
      {/if}
    </div>
  {/if}
</div>
