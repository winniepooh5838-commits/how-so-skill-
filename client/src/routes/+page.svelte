<script lang="ts">
  import { onMount } from 'svelte';
  import ChessBoard from '#lib/components/ChessBoard.svelte';
  import { supabase } from '#lib/supabase';
  import { auth } from '#lib/stores/auth.svelte';
  import Icons8 from '#lib/components/Icons8.svelte';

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
    if (!supabase) return;

    const [gamesRes, puzzlesRes] = await Promise.all([
      supabase
        .from('games')
        .select('id, white_name, black_name, white_rating, black_rating, time_control, result, moves_count, pgn')
        .order('created_at', { ascending: false })
        .limit(8),
      supabase.from('puzzles').select('id, title, fen, rating').limit(12)
    ]);

    if (gamesRes.data) recentGames = gamesRes.data;
    if (puzzlesRes.data && puzzlesRes.data.length > 0) {
      const dayIdx = new Date().getDate() % puzzlesRes.data.length;
      dailyPuzzle = puzzlesRes.data[dayIdx];
    }
  });
</script>

<div class="mx-auto max-w-[1040px] space-y-6">
  <!-- Top Player Bar -->
  <div class="flex items-center justify-between">
    <div class="flex items-center gap-3">
      <div
        class="h-8 w-8 rounded-full flex items-center justify-center text-xs font-bold text-[#0a0a0a]"
        style="background-color: {auth.user?.avatarColor ?? '#81b64c'}"
      >
        {auth.displayName[0].toUpperCase()}
      </div>
      <span class="text-sm font-semibold text-white">{auth.displayName}</span>
      <span class="inline-flex items-center gap-1 rounded bg-[#181818] px-2 py-0.5 text-xs font-mono text-neutral-300">
        <Icons8 name="lightning-bolt" color="81b64c" size={12} />
        {auth.user?.blitzRating ?? 1200}
      </span>
    </div>

    <div class="flex items-center gap-1.5 text-xs font-semibold text-neutral-300">
      <Icons8 name="fire-element" color="f59e0b" size={15} />
      <span>Puzzle {auth.user?.puzzleRating ?? 1200}</span>
    </div>
  </div>

  <!-- Clean 2-Column Hero -->
  <div class="grid grid-cols-1 lg:grid-cols-[1fr_340px] gap-5 items-stretch">
    <!-- Left: Play Card -->
    <div class="flex flex-col justify-between rounded-xl bg-[#111111] border border-[#ffffff14] p-6 space-y-6">
      <div class="space-y-2">
        <h1 class="text-2xl md:text-3xl font-extrabold text-white tracking-tight">
          Play Chess Online
        </h1>
        <p class="text-sm text-neutral-400 max-w-md">
          Pick a time control to jump into a live match, invite a friend, or practice against Stockfish.
        </p>
      </div>

      <div class="space-y-3">
        <div class="grid grid-cols-4 gap-2">
          {#each [
            { label: '1 min', sub: 'Bullet', tc: '1+0' },
            { label: '3 min', sub: 'Blitz', tc: '3+0' },
            { label: '5 min', sub: 'Blitz', tc: '5+0' },
            { label: '10 min', sub: 'Rapid', tc: '10+0' }
          ] as opt}
            <button
              type="button"
              onclick={() => (selectedTc = opt.tc)}
              class="rounded-lg py-2.5 px-2 text-center border transition cursor-pointer {selectedTc === opt.tc
                ? 'bg-[#181818] border-[#81b64c] text-white'
                : 'bg-[#181818] border-[#ffffff14] text-neutral-300 hover:bg-[#222222]'}"
            >
              <div class="text-sm font-bold">{opt.label}</div>
              <div class="text-[10px] text-neutral-400">{opt.sub}</div>
            </button>
          {/each}
        </div>

        <a
          href={`/play/online?tc=${encodeURIComponent(selectedTc)}`}
          class="flex items-center justify-center gap-2 w-full rounded-lg bg-[#81b64c] hover:bg-[#93c85c] py-3.5 text-sm font-extrabold text-[#0a0a0a] transition"
        >
          <Icons8 name="sword" filled={true} color="0a0a0a" size={16} />
          <span>Find Match ({selectedTc})</span>
        </a>

        <div class="grid grid-cols-2 gap-2">
          <a
            href="/play/online"
            class="flex items-center justify-center gap-2 rounded-lg bg-[#181818] hover:bg-[#222222] border border-[#ffffff14] py-2.5 text-xs font-semibold text-neutral-200 transition"
          >
            <Icons8 name="conference-call" color="34d399" size={15} />
            <span>Play a Friend</span>
          </a>
          <a
            href="/play/bot"
            class="flex items-center justify-center gap-2 rounded-lg bg-[#181818] hover:bg-[#222222] border border-[#ffffff14] py-2.5 text-xs font-semibold text-neutral-200 transition"
          >
            <Icons8 name="bot" color="81b64c" size={15} />
            <span>Play vs. Bots</span>
          </a>
        </div>
      </div>
    </div>

    <!-- Right: Single Daily Puzzle Card -->
    <div class="flex flex-col justify-between rounded-xl bg-[#111111] border border-[#ffffff14] p-4 space-y-3">
      <div class="flex items-center justify-between">
        <span class="text-xs font-bold uppercase tracking-wider text-neutral-400">Daily Puzzle</span>
        <span class="text-xs font-mono text-neutral-400">Rating {dailyPuzzle?.rating ?? 1350}</span>
      </div>

      <div class="overflow-hidden rounded-md border border-white/10">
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
          class="shrink-0 rounded-lg bg-[#181818] hover:bg-[#222222] border border-[#ffffff14] px-3.5 py-2 text-xs font-bold text-white transition"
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
      class="flex items-center gap-3.5 rounded-xl bg-[#111111] hover:bg-[#161616] border border-[#ffffff14] p-4 transition"
    >
      <div class="h-10 w-10 rounded-lg bg-[#181818] flex items-center justify-center shrink-0">
        <Icons8 name="bot" color="81b64c" size={20} />
      </div>
      <div>
        <div class="text-sm font-bold text-white">Play Bots</div>
        <div class="text-xs text-neutral-400">6 Stockfish personalities (400–2800)</div>
      </div>
    </a>

    <a
      href="/puzzles"
      class="flex items-center gap-3.5 rounded-xl bg-[#111111] hover:bg-[#161616] border border-[#ffffff14] p-4 transition"
    >
      <div class="h-10 w-10 rounded-lg bg-[#181818] flex items-center justify-center shrink-0">
        <Icons8 name="puzzle" color="f59e0b" size={20} />
      </div>
      <div>
        <div class="text-sm font-bold text-white">Tactics Puzzles</div>
        <div class="text-xs text-neutral-400">Train calculation &amp; pattern speed</div>
      </div>
    </a>

    <a
      href="/analysis"
      class="flex items-center gap-3.5 rounded-xl bg-[#111111] hover:bg-[#161616] border border-[#ffffff14] p-4 transition"
    >
      <div class="h-10 w-10 rounded-lg bg-[#181818] flex items-center justify-center shrink-0">
        <Icons8 name="microscope" color="38bdf8" size={20} />
      </div>
      <div>
        <div class="text-sm font-bold text-white">Analysis Board</div>
        <div class="text-xs text-neutral-400">Stockfish 19 eval bar &amp; PGN import</div>
      </div>
    </a>
  </div>

  <!-- Recent Games Table -->
  <div class="rounded-xl bg-[#111111] border border-[#ffffff14] p-5 space-y-3">
    <div class="flex items-center justify-between">
      <h2 class="text-sm font-bold text-white">Recent Games</h2>
      <a href="/leaderboard" class="text-xs text-[#81b64c] hover:underline">Leaderboard →</a>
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
                <td class="py-2.5 font-mono text-[#81b64c]">{g.result}</td>
                <td class="py-2.5 font-mono text-neutral-400">{g.time_control}</td>
                <td class="py-2.5 font-mono text-neutral-400">{g.moves_count}</td>
                <td class="py-2.5 text-right">
                  <a
                    href={`/analysis?pgn=${encodeURIComponent(g.pgn)}`}
                    class="text-[#81b64c] hover:underline font-semibold"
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
