<script lang="ts">
  import { onMount } from 'svelte';
  import ChessBoard from '#lib/components/ChessBoard.svelte';
  import TimeControlDropdown from '#lib/components/TimeControlDropdown.svelte';
  import { supabase } from '#lib/supabase';
  import { auth } from '#lib/stores/auth.svelte';
  import { Swords, Users, Bot, Puzzle, Microscope, Flame, Zap, Clock, ArrowRight } from 'lucide-svelte';

  interface RecentGame {
    id: string;
    white_name: string;
    black_name: string;
    white_rating: number;
    black_rating: number;
    time_control: string;
    result: string;
    moves_count: number;
    pgn: string;
  }

  interface DailyPuzzle {
    id: string;
    title: string;
    fen: string;
    rating: number;
  }

  let selectedTc = $state('5+0');
  let recentGames = $state<RecentGame[]>([]);
  let dailyPuzzle = $state<DailyPuzzle | null>(null);

  const fallbackPuzzleFen = 'r5rk/6pp/7N/8/8/1Q6/8/6K1 w - - 0 1';

  onMount(async () => {
    try {
      const res = await fetch('/puzzles.json');
      if (res.ok) {
        const list: DailyPuzzle[] = await res.json();
        if (list.length > 0) {
          const dayIdx = (new Date().getFullYear() * 366 + new Date().getMonth() * 31 + new Date().getDate()) % list.length;
          dailyPuzzle = list[dayIdx];
        }
      }
    } catch {}

    if (!supabase) return;

    const gamesRes = await supabase
      .from('games')
      .select('id, white_name, black_name, white_rating, black_rating, time_control, result, moves_count, pgn')
      .order('created_at', { ascending: false })
      .limit(8);

    if (gamesRes.data) recentGames = gamesRes.data;
  });
</script>

<div class="mx-auto max-w-[1220px] space-y-6">
  <!-- Top Player Bar -->
  <div class="flex items-center justify-between">
    <div class="flex items-center gap-3">
      <img
        src={auth.avatarSrc}
        alt={auth.displayName}
        class="h-8 w-8 rounded-full object-cover bg-[#181818] shrink-0"
      />
      <span class="text-sm font-semibold text-white">{auth.displayName}</span>
      <span class="inline-flex items-center rounded-md bg-[#181818] px-2.5 py-1 text-xs font-mono text-neutral-300">
        {auth.user?.blitzRating ?? 1200}
      </span>
    </div>

    <div class="inline-flex items-center rounded-md bg-[#181818] px-2.5 py-1 text-xs font-semibold text-neutral-300">
      <span>Puzzle {auth.user?.puzzleRating ?? 1200}</span>
    </div>
  </div>

  <!-- Clean 2-Column Hero -->
  <div class="grid grid-cols-1 lg:grid-cols-[1fr_340px] gap-5 items-stretch">
    <!-- Left: Play Card -->
    <div class="flex flex-col justify-between rounded-xl bg-[#121213] shadow-[inset_0_1px_0_rgba(255,255,255,0.04)] p-6 space-y-5">
      <div class="space-y-2">
        <h1 class="text-2xl md:text-3xl font-extrabold text-white tracking-tight">
          Play Chess Online
        </h1>
        <p class="text-sm text-neutral-400 max-w-md">
          Pick a time control to jump into a live match, invite a friend, or practice against Stockfish.
        </p>
      </div>

      <!-- Rating & Quick Time-Control Trio (eliminates empty middle void) -->
      <div class="grid grid-cols-3 gap-3">
        {#each [
          { label: 'Bullet', tc: '1+0', rating: auth.user?.bulletRating ?? 1200, color: 'text-amber-400', icon: Flame },
          { label: 'Blitz', tc: '5+0', rating: auth.user?.blitzRating ?? 1200, color: 'text-[#ebbbff]', icon: Zap },
          { label: 'Rapid', tc: '10+0', rating: auth.user?.rapidRating ?? 1200, color: 'text-[#81b64c]', icon: Clock }
        ] as mode}
          {@const ModeIcon = mode.icon}
          <button
            type="button"
            onclick={() => (selectedTc = mode.tc)}
            class="rounded-lg p-3.5 text-left transition cursor-pointer {selectedTc === mode.tc
              ? 'bg-[#1c1c20] ring-1 ring-[#ebbbff]/40'
              : 'bg-[#171719] hover:bg-[#1b1b1e]'}"
          >
            <div class="flex items-center justify-between">
              <span class="text-xs font-medium text-neutral-400">{mode.label}</span>
              <ModeIcon class="w-4 h-4 {mode.color}" />
            </div>
            <div class="text-lg font-extrabold font-mono text-white mt-1">{mode.rating}</div>
            <div class="text-[11px] font-mono text-neutral-500">{mode.tc}</div>
          </button>
        {/each}
      </div>

      <div class="space-y-3">
        <TimeControlDropdown bind:value={selectedTc} />

        <a
          href={`/play/online?tc=${encodeURIComponent(selectedTc)}`}
          class="btn-primary flex items-center justify-center gap-2 w-full rounded-lg py-3 text-sm font-extrabold"
        >
          <Swords class="w-4 h-4" />
          <span>Find Match ({selectedTc})</span>
        </a>

        <div class="grid grid-cols-2 gap-2">
          <a
            href="/play/online"
            class="flex items-center justify-center gap-2 rounded-lg bg-[#181818] hover:bg-[#222222] py-2.5 text-xs font-semibold text-neutral-200 transition"
          >
            <Users class="w-4 h-4 text-white" />
            <span>Play a Friend</span>
          </a>
          <a
            href="/play/bot"
            class="flex items-center justify-center gap-2 rounded-lg bg-[#181818] hover:bg-[#222222] py-2.5 text-xs font-semibold text-neutral-200 transition"
          >
            <Bot class="w-4 h-4 text-white" />
            <span>Play vs. Bots</span>
          </a>
        </div>
      </div>
    </div>

    <!-- Right: Single Daily Puzzle Card -->
    <div class="flex flex-col justify-between rounded-xl bg-[#121213] shadow-[inset_0_1px_0_rgba(255,255,255,0.04)] p-4 space-y-3">
      <div class="flex items-center justify-between">
        <span class="text-xs font-bold uppercase tracking-wider text-neutral-400">Daily Puzzle</span>
        <span class="text-xs font-mono text-neutral-400">Rating {dailyPuzzle?.rating ?? 1350}</span>
      </div>

      <div class="overflow-hidden rounded-md">
        <ChessBoard fen={dailyPuzzle?.fen ?? fallbackPuzzleFen} interactive={false} />
      </div>

      <div class="flex items-center justify-between gap-2 pt-0.5">
        <div class="min-w-0">
          <div class="text-sm font-bold text-white truncate">
            {dailyPuzzle?.title ?? 'Classic Smothered Mate'}
          </div>
          <div class="text-[11px] text-neutral-400">White to move</div>
        </div>
        <a
          href="/puzzles"
          class="shrink-0 rounded-lg bg-[#181818] hover:bg-[#222222] px-3.5 py-2 text-xs font-bold text-white transition"
        >
          Solve
        </a>
      </div>
    </div>
  </div>

  <!-- 3 Clean Feature Cards -->
  <div class="grid grid-cols-1 md:grid-cols-3 gap-4">
    <a
      href="/play/bot"
      class="group flex items-center justify-between rounded-xl bg-[#121213] hover:bg-[#171719] shadow-[inset_0_1px_0_rgba(255,255,255,0.04)] p-4 transition"
    >
      <div class="flex items-center gap-3.5 min-w-0">
        <div class="h-10 w-10 rounded-lg bg-[#19191c] flex items-center justify-center shrink-0">
          <Bot class="w-5 h-5 text-[#ebbbff]" />
        </div>
        <div class="min-w-0">
          <div class="text-sm font-bold text-white">Play Bots</div>
          <div class="text-xs text-neutral-400 truncate">6 Stockfish personalities (400–2800)</div>
        </div>
      </div>
      <ArrowRight class="w-4 h-4 text-neutral-600 group-hover:text-white group-hover:translate-x-0.5 transition shrink-0" />
    </a>

    <a
      href="/puzzles"
      class="group flex items-center justify-between rounded-xl bg-[#121213] hover:bg-[#171719] shadow-[inset_0_1px_0_rgba(255,255,255,0.04)] p-4 transition"
    >
      <div class="flex items-center gap-3.5 min-w-0">
        <div class="h-10 w-10 rounded-lg bg-[#19191c] flex items-center justify-center shrink-0">
          <Puzzle class="w-5 h-5 text-[#ebbbff]" />
        </div>
        <div class="min-w-0">
          <div class="text-sm font-bold text-white">Tactics Puzzles</div>
          <div class="text-xs text-neutral-400 truncate">1,200+ curated Lichess puzzles</div>
        </div>
      </div>
      <ArrowRight class="w-4 h-4 text-neutral-600 group-hover:text-white group-hover:translate-x-0.5 transition shrink-0" />
    </a>

    <a
      href="/analysis"
      class="group flex items-center justify-between rounded-xl bg-[#121213] hover:bg-[#171719] shadow-[inset_0_1px_0_rgba(255,255,255,0.04)] p-4 transition"
    >
      <div class="flex items-center gap-3.5 min-w-0">
        <div class="h-10 w-10 rounded-lg bg-[#19191c] flex items-center justify-center shrink-0">
          <Microscope class="w-5 h-5 text-[#ebbbff]" />
        </div>
        <div class="min-w-0">
          <div class="text-sm font-bold text-white">Analysis Board</div>
          <div class="text-xs text-neutral-400 truncate">Stockfish 19 eval bar &amp; PGN import</div>
        </div>
      </div>
      <ArrowRight class="w-4 h-4 text-neutral-600 group-hover:text-white group-hover:translate-x-0.5 transition shrink-0" />
    </a>
  </div>

  <!-- Recent Games Table -->
  <div class="rounded-xl bg-[#121213] shadow-[inset_0_1px_0_rgba(255,255,255,0.04)] p-5 space-y-3">
    <div class="flex items-center justify-between">
      <h2 class="text-sm font-bold text-white">Recent Games</h2>
      <a href="/leaderboard" class="text-xs text-[#ebbbff] hover:underline">Leaderboard →</a>
    </div>

    {#if recentGames.length === 0}
      <p class="text-xs text-neutral-500 py-2">
        No online games recorded yet. Start a match above to see it here.
      </p>
    {:else}
      <div class="overflow-x-auto">
        <table class="w-full text-left text-xs">
          <thead>
            <tr class="border-b border-[#ffffff14] text-neutral-400">
              <th class="pb-2 font-medium">Players</th>
              <th class="pb-2 font-medium">Result</th>
              <th class="pb-2 font-medium">Time</th>
              <th class="pb-2 font-medium">Moves</th>
              <th class="pb-2 font-medium text-right">Review</th>
            </tr>
          </thead>
          <tbody class="divide-y divide-white/[0.05]">
            {#each recentGames as g}
              <tr class="hover:bg-white/[0.02]">
                <td class="py-2.5 text-neutral-200 font-medium">
                  {g.white_name} ({g.white_rating}) vs {g.black_name} ({g.black_rating})
                </td>
                <td class="py-2.5 font-mono">
                  <span class="rounded bg-[#181818] px-2 py-0.5 text-[11px] font-semibold {g.result === '1/2-1/2'
                    ? 'text-neutral-300'
                    : 'text-[#ebbbff]'}">
                    {g.result}
                  </span>
                </td>
                <td class="py-2.5 font-mono text-neutral-400">{g.time_control}</td>
                <td class="py-2.5 font-mono text-neutral-400">{g.moves_count}</td>
                <td class="py-2.5 text-right">
                  <a
                    href={`/analysis?pgn=${encodeURIComponent(g.pgn)}`}
                    class="text-[#ebbbff] hover:underline font-semibold"
                  >
                    Analyze
                  </a>
                </td>
              </tr>
            {/each}
          </tbody>
        </table>
      </div>
    {/if}
  </div>
</div>
