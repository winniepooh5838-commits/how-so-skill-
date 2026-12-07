<script lang="ts">
  import { onMount } from 'svelte';
  import ChessBoard from '#lib/components/ChessBoard.svelte';
  import { supabase } from '#lib/supabase';
  import { auth } from '#lib/stores/auth.svelte';
  import PixelIcon from '#lib/components/PixelIcon.svelte';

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

<div class="w-full">
  <!-- Top Player Titlebar (flush to frame) -->
  <div class="px-titlebar flex items-center justify-between px-4 py-2">
    <div class="flex items-center gap-2.5">
      <div
        class="h-7 w-7 rounded-full border-[1.5px] border-[#d6b26f] flex items-center justify-center text-xs font-bold text-[#fff5e6]"
        style="background: linear-gradient(135deg, #9e2a63, #591538)"
      >
        {auth.displayName[0].toUpperCase()}
      </div>
      <span class="text-sm font-bold text-[#f5ead4]">{auth.displayName}</span>
      <span class="text-xs font-mono text-[#b8aec8]">| {auth.user?.blitzRating ?? 1200}</span>
    </div>

    <div class="text-xs font-bold text-[#f5ead4] flex items-center gap-1.5">
      <span>Puzzle {auth.user?.puzzleRating ?? 1200}</span>
      <span class="text-[#d9468f]">✦</span>
    </div>
  </div>

  <div class="p-3.5 space-y-3.5">
    <!-- Clean 2-Column Hero -->
    <div class="grid grid-cols-1 lg:grid-cols-[1fr_320px] gap-3.5 items-stretch">
      <!-- Left: Play Chess Online Window -->
      <div class="px-panel relative flex flex-col justify-between overflow-visible">
        <!-- Top Ornate Ruby Jewel Crest -->
        <div class="pointer-events-none absolute -top-3.5 left-1/2 -translate-x-1/2 z-10 flex items-center gap-1">
          <span class="text-[#d6b26f] text-xs drop-shadow">✦</span>
          <div class="w-4 h-4 rotate-45 border-2 border-[#d6b26f] bg-gradient-to-br from-[#ff7ab8] via-[#b8286b] to-[#591233] shadow-[0_0_8px_rgba(217,70,143,0.75)]"></div>
          <span class="text-[#d6b26f] text-xs drop-shadow">✦</span>
        </div>

        <div class="px-titlebar px-4 py-2.5 flex items-center justify-between">
          <span class="font-fantasy text-lg font-bold tracking-wide text-[#f5ead4]">Play Chess Online</span>
        </div>

        <div class="p-4 flex-1 flex flex-col justify-center gap-4">
          <p class="text-sm text-[#cfc5dc] max-w-lg">
            Pick a time control to jump into a live match, invite a friend, or practice against Stockfish.
          </p>

          <div class="mx-auto w-full max-w-[500px] space-y-2.5">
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
                  class="py-2 px-2 text-center cursor-pointer {selectedTc === opt.tc
                    ? 'px-btn-active'
                    : 'px-btn'}"
                >
                  <div class="text-sm font-bold">{opt.label}</div>
                  <div class="text-[10px] opacity-85">{opt.sub}</div>
                </button>
              {/each}
            </div>

            <a
              href={`/play/online?tc=${encodeURIComponent(selectedTc)}`}
              class="btn-primary flex items-center justify-center gap-2 w-full py-2.5 text-sm font-extrabold"
            >
              <PixelIcon name="swords" dark={false} class="w-4 h-4" />
              <span>Find Match ({selectedTc})</span>
            </a>

            <div class="grid grid-cols-2 gap-2">
              <a
                href="/play/online"
                class="px-btn flex items-center justify-center gap-2 py-2 text-xs font-bold"
              >
                <PixelIcon name="users" class="w-4 h-4" />
                <span>Play a Friend</span>
              </a>
              <a
                href="/play/bot"
                class="px-btn flex items-center justify-center gap-2 py-2 text-xs font-bold"
              >
                <PixelIcon name="bot" class="w-4 h-4" />
                <span>Play vs. Bots</span>
              </a>
            </div>
          </div>
        </div>
      </div>

    <!-- Right: Daily Puzzle Window -->
    <div class="px-panel relative flex flex-col justify-between overflow-visible">
      <div class="pointer-events-none absolute -top-3.5 left-1/2 -translate-x-1/2 z-10 flex items-center gap-1">
        <span class="text-[#d6b26f] text-xs drop-shadow">✦</span>
        <div class="w-3.5 h-3.5 rotate-45 border-2 border-[#d6b26f] bg-gradient-to-br from-[#ff7ab8] via-[#b8286b] to-[#591233] shadow-[0_0_8px_rgba(217,70,143,0.75)]"></div>
        <span class="text-[#d6b26f] text-xs drop-shadow">✦</span>
      </div>

      <div class="px-titlebar px-3.5 py-2 flex items-center justify-between">
        <span class="font-fantasy text-xs font-bold uppercase tracking-wider text-[#f5ead4]">Daily Puzzle</span>
        <span class="text-xs font-mono text-[#d6b26f]">Rating: {dailyPuzzle?.rating ?? 1350}</span>
      </div>

      <div class="p-3.5 space-y-3">
        <div class="overflow-hidden border-2 border-[#7c5c2d]">
          <ChessBoard fen={dailyPuzzle?.fen ?? fallbackPuzzleFen} interactive={false} />
        </div>

        <div class="flex items-center justify-between gap-2">
          <div class="min-w-0">
            <div class="text-sm font-bold text-[#f5ead4] truncate">
              {dailyPuzzle?.title ?? 'Classic Smothered Mate'}
            </div>
            <div class="text-[11px] text-[#b8aec8]">White to move</div>
          </div>
          <a
            href="/puzzles"
            class="btn-primary shrink-0 px-3.5 py-1 text-xs font-bold"
          >
            Solve
          </a>
        </div>
      </div>
    </div>
  </div>

  <!-- 3 Clean Feature Cards -->
  <div class="grid grid-cols-1 md:grid-cols-3 gap-3.5">
    <a
      href="/play/bot"
      class="px-panel flex items-center gap-3.5 p-3.5 hover:brightness-105 transition"
    >
      <PixelIcon name="bot" class="w-9 h-9 shrink-0" />
      <div>
        <div class="text-sm font-bold text-white">Play Bots</div>
        <div class="text-xs text-[#d2cedc]">Challenge Stockfish (400–2800)</div>
      </div>
    </a>

    <a
      href="/puzzles"
      class="px-panel flex items-center gap-3.5 p-3.5 hover:brightness-105 transition"
    >
      <PixelIcon name="puzzle" class="w-9 h-9 shrink-0" />
      <div>
        <div class="text-sm font-bold text-white">Tactics Puzzles</div>
        <div class="text-xs text-[#d2cedc]">Train tactics with puzzles</div>
      </div>
    </a>

    <a
      href="/analysis"
      class="px-panel flex items-center gap-3.5 p-3.5 hover:brightness-105 transition"
    >
      <PixelIcon name="microscope" class="w-9 h-9 shrink-0" />
      <div>
        <div class="text-sm font-bold text-white">Analysis Board</div>
        <div class="text-xs text-[#d2cedc]">Study any position</div>
      </div>
    </a>
  </div>

  <!-- Recent Games Table -->
  <div class="px-panel overflow-hidden">
    <div class="px-titlebar px-4 py-2 flex items-center justify-between">
      <h2 class="font-fantasy text-sm font-bold text-[#f5ead4]">Recent Games</h2>
      <a href="/leaderboard" class="px-btn px-2.5 py-1 text-[11px] font-bold">View all →</a>
    </div>

    <div class="p-4">
      {#if recentGames.length === 0}
        <p class="text-xs text-neutral-200 py-1">
          No online games recorded yet. Start a match above to see it here.
        </p>
      {:else}
        <div class="overflow-x-auto">
          <table class="w-full text-left text-xs">
            <thead>
              <tr class="border-b border-white/15 text-neutral-200">
                <th class="pb-2 font-semibold">Players</th>
                <th class="pb-2 font-semibold">Result</th>
                <th class="pb-2 font-semibold">Time</th>
                <th class="pb-2 font-semibold">Moves</th>
                <th class="pb-2 font-semibold text-right">Review</th>
              </tr>
            </thead>
            <tbody class="divide-y divide-white/10">
              {#each recentGames as g}
                <tr class="hover:bg-white/5">
                  <td class="py-2.5 text-white font-medium">
                    {g.white_name} ({g.white_rating}) vs {g.black_name} ({g.black_rating})
                  </td>
                  <td class="py-2.5 font-mono text-[#ebbbff] font-bold">{g.result}</td>
                  <td class="py-2.5 font-mono text-neutral-200">{g.time_control}</td>
                  <td class="py-2.5 font-mono text-neutral-200">{g.moves_count}</td>
                  <td class="py-2.5 text-right">
                    <a
                      href={`/analysis?pgn=${encodeURIComponent(g.pgn)}`}
                      class="px-btn px-2.5 py-1 text-[11px] font-bold"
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
  </div>
</div>
