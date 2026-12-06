<script lang="ts">
  import { onMount } from 'svelte';
  import { Chess } from 'chess.js';
  import ChessBoard from '#lib/components/ChessBoard.svelte';
  import { supabase } from '#lib/supabase';
  import { auth } from '#lib/stores/auth.svelte';
  import { BOT_PROFILES } from '#lib/config';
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

  interface SuggestedPlayer {
    username: string;
    blitz_rating: number;
    avatar_color: string;
  }

  let selectedTc = $state('10+0');
  let recentGames = $state<RecentGame[]>([]);
  let dailyPuzzle = $state<DailyPuzzle | null>(null);
  let suggestedPlayer = $state<SuggestedPlayer | null>(null);

  const startingFen = new Chess().fen();
  const tacticPreviewFen = 'r5rk/6pp/7N/8/8/1Q6/8/6K1 w - - 0 1';
  const featuredBot = BOT_PROFILES[2]; // Sven 1200

  onMount(async () => {
    if (!supabase) return;

    const [gamesRes, puzzlesRes, playersRes] = await Promise.all([
      supabase
        .from('games')
        .select('id, white_name, black_name, white_rating, black_rating, time_control, result, moves_count, pgn')
        .order('created_at', { ascending: false })
        .limit(8),
      supabase.from('puzzles').select('id, title, fen, rating').limit(12),
      supabase
        .from('profiles')
        .select('username, blitz_rating, avatar_color')
        .order('blitz_rating', { ascending: false })
        .limit(5)
    ]);

    if (gamesRes.data) recentGames = gamesRes.data;
    if (puzzlesRes.data && puzzlesRes.data.length > 0) {
      const dayIdx = new Date().getDate() % puzzlesRes.data.length;
      dailyPuzzle = puzzlesRes.data[dayIdx];
    }
    if (playersRes.data && playersRes.data.length > 0) {
      const other = playersRes.data.find((p) => p.username !== auth.user?.username);
      suggestedPlayer = other ?? playersRes.data[0];
    }
  });
</script>

<div class="mx-auto max-w-[1140px] space-y-5">
  <!-- Top Profile / Streak Bar -->
  <div class="flex items-center justify-between px-1">
    <div class="flex items-center gap-3">
      <div
        class="h-8 w-8 rounded-md flex items-center justify-center text-xs font-bold text-[#0a0a0a]"
        style="background-color: {auth.user?.avatarColor ?? '#81b64c'}"
      >
        {auth.displayName[0].toUpperCase()}
      </div>
      <span class="text-sm font-bold text-white">{auth.displayName}</span>
      <span class="inline-flex items-center gap-1 rounded bg-[#181818] border border-[#ffffff14] px-2 py-0.5 text-xs font-mono text-neutral-300">
        <Icons8 name="lightning-bolt" color="81b64c" size={12} />
        {auth.user?.blitzRating ?? 1200}
      </span>
    </div>

    <div class="flex items-center gap-1.5 text-sm font-bold text-white">
      <Icons8 name="fire-element" color="f59e0b" size={16} />
      <span>Puzzle {auth.user?.puzzleRating ?? 1200}</span>
    </div>
  </div>

  <!-- Main 4-Column Chess.com-style Top Panel -->
  <div class="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-4 gap-4 rounded-xl bg-[#111111] border border-[#ffffff14] p-4">
    <!-- Col 1: Quick Play Controls -->
    <div class="flex flex-col justify-between gap-2.5">
      <div class="space-y-2.5">
        <div class="text-sm font-bold text-white">Play Online</div>

        <div class="grid grid-cols-3 gap-1.5">
          {#each [
            { label: '10 min', tc: '10+0' },
            { label: '5 min', tc: '5+0' },
            { label: '3 min', tc: '3+0' }
          ] as opt}
            <button
              type="button"
              onclick={() => (selectedTc = opt.tc)}
              class="rounded-md py-1.5 text-xs font-semibold border transition cursor-pointer {selectedTc === opt.tc
                ? 'bg-[#1e1e1e] border-[#81b64c] text-white'
                : 'bg-[#1b1b1b] border-[#ffffff14] text-neutral-300 hover:bg-[#242424]'}"
            >
              {opt.label}
            </button>
          {/each}
        </div>

        <a
          href={`/play/online?tc=${encodeURIComponent(selectedTc)}`}
          class="block w-full rounded-lg bg-[#81b64c] hover:bg-[#93c85c] py-3 text-center text-sm font-extrabold text-[#111111] shadow-md transition"
        >
          Start Game
        </a>
      </div>

      <div class="space-y-1.5 pt-1">
        <a
          href="/play/online"
          class="flex items-center justify-center gap-2 rounded-lg bg-[#1e1e1e] hover:bg-[#262626] py-2.5 text-xs font-semibold text-neutral-200 transition"
        >
          <Icons8 name="sword" color="81b64c" size={14} />
          <span>Play Online</span>
        </a>
        <a
          href="/leaderboard"
          class="flex items-center justify-center gap-2 rounded-lg bg-[#1e1e1e] hover:bg-[#262626] py-2.5 text-xs font-semibold text-neutral-200 transition"
        >
          <Icons8 name="trophy" color="f59e0b" size={14} />
          <span>Leaderboard</span>
        </a>
        <a
          href="/analysis"
          class="flex items-center justify-center gap-2 rounded-lg bg-[#1e1e1e] hover:bg-[#262626] py-2.5 text-xs font-semibold text-neutral-200 transition"
        >
          <Icons8 name="microscope" color="38bdf8" size={14} />
          <span>Analysis Board</span>
        </a>
        <a
          href="/play/online"
          class="flex items-center justify-center gap-2 rounded-lg bg-[#1e1e1e] hover:bg-[#262626] py-2.5 text-xs font-semibold text-neutral-200 transition"
        >
          <Icons8 name="conference-call" color="34d399" size={14} />
          <span>Play a Friend</span>
        </a>
      </div>
    </div>

    <!-- Col 2: Tactics Puzzles Card -->
    <div class="flex flex-col justify-between gap-3">
      <div class="overflow-hidden rounded-md border border-white/10">
        <ChessBoard fen={tacticPreviewFen} interactive={false} />
      </div>
      <div class="space-y-2">
        <div class="flex items-center gap-2 text-xs font-semibold text-neutral-200">
          <Icons8 name="puzzle" color="f59e0b" size={16} />
          <span>Rating {auth.user?.puzzleRating ?? 1200}</span>
        </div>
        <div class="h-1.5 w-full rounded-full bg-[#242424] overflow-hidden">
          <div class="h-full w-3/5 rounded-full bg-amber-500"></div>
        </div>
        <a
          href="/puzzles"
          class="block w-full rounded-lg bg-[#242424] hover:bg-[#2e2e2e] py-2.5 text-center text-xs font-bold text-white transition"
        >
          Solve Puzzles
        </a>
      </div>
    </div>

    <!-- Col 3: Analysis Card -->
    <div class="flex flex-col justify-between gap-3">
      <div class="overflow-hidden rounded-md border border-white/10">
        <ChessBoard fen={startingFen} interactive={false} />
      </div>
      <div class="space-y-2">
        <div class="flex items-center gap-2 text-xs font-semibold text-neutral-200">
          <Icons8 name="microscope" color="38bdf8" size={16} />
          <span>Stockfish 19 Engine</span>
        </div>
        <div class="text-[11px] text-neutral-400">Live evaluation bar &amp; lines</div>
        <a
          href="/analysis"
          class="block w-full rounded-lg bg-[#242424] hover:bg-[#2e2e2e] py-2.5 text-center text-xs font-bold text-white transition"
        >
          Analyze Position
        </a>
      </div>
    </div>

    <!-- Col 4: Play Bots Card -->
    <div class="flex flex-col justify-between gap-3">
      <div class="overflow-hidden rounded-md border border-white/10">
        <ChessBoard fen={startingFen} orientation="b" interactive={false} />
      </div>
      <div class="space-y-2">
        <div class="flex items-center gap-2 text-xs font-semibold text-neutral-200">
          <Icons8 name="bot" color="81b64c" size={16} />
          <span>{featuredBot.name} ({featuredBot.rating})</span>
        </div>
        <div class="text-[11px] text-neutral-400 truncate">{featuredBot.tagline}</div>
        <a
          href="/play/bot"
          class="block w-full rounded-lg bg-[#242424] hover:bg-[#2e2e2e] py-2.5 text-center text-xs font-bold text-white transition"
        >
          Play vs. Bots
        </a>
      </div>
    </div>
  </div>

  <!-- Lower 2-Column Section -->
  <div class="grid grid-cols-1 lg:grid-cols-[1fr_320px] gap-4 items-start">
    <!-- Left Column: Recommended Opponent + Game History -->
    <div class="space-y-4">
      <!-- Recommended Opponent -->
      <div class="rounded-xl bg-[#111111] border border-[#ffffff14] p-4 space-y-3">
        <div class="text-sm font-bold text-white">Recommended Opponent</div>
        <div class="flex items-center gap-4">
          <div class="w-24 h-24 shrink-0 overflow-hidden rounded-md border border-white/10">
            <ChessBoard fen={startingFen} interactive={false} />
          </div>
          <div class="space-y-1.5">
            {#if suggestedPlayer}
              <div class="text-sm font-bold text-white">{suggestedPlayer.username}</div>
              <div class="text-xs text-neutral-400">Blitz · Rated {suggestedPlayer.blitz_rating}</div>
              <div class="inline-block rounded bg-[#81b64c]/15 px-2 py-0.5 text-[10px] font-bold text-[#81b64c] uppercase">
                Similar Level
              </div>
            {:else}
              <div class="text-sm font-bold text-white">{featuredBot.name} ({featuredBot.rating})</div>
              <div class="text-xs text-neutral-400">{featuredBot.tagline}</div>
            {/if}
            <div>
              <a
                href={suggestedPlayer ? '/play/online' : '/play/bot'}
                class="inline-block rounded-lg bg-[#81b64c] hover:bg-[#93c85c] px-4 py-1.5 text-xs font-extrabold text-[#111111] transition"
              >
                Challenge
              </a>
            </div>
          </div>
        </div>
      </div>

      <!-- Game History Table -->
      <div class="rounded-xl bg-[#111111] border border-[#ffffff14] p-4 space-y-3">
        <div class="flex items-center justify-between">
          <h2 class="text-sm font-bold text-white">Game History</h2>
          <a href="/leaderboard" class="text-xs text-[#81b64c] hover:underline">Leaderboard →</a>
        </div>

        {#if recentGames.length === 0}
          <p class="text-xs text-neutral-500 py-4">
            No online games recorded yet. Start a match in
            <a href="/play/online" class="text-[#81b64c] underline">Play Online</a>!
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

    <!-- Right Column: Daily Puzzle -->
    <div class="rounded-xl bg-[#111111] border border-[#ffffff14] p-4 space-y-3">
      <div class="text-sm font-bold text-white">Daily Puzzle</div>
      <div class="overflow-hidden rounded-md border border-white/10">
        <ChessBoard fen={dailyPuzzle?.fen ?? tacticPreviewFen} interactive={false} />
      </div>
      <div>
        <div class="text-sm font-bold text-white">
          {dailyPuzzle?.title ?? 'Classic Smothered Mate'}
        </div>
        <div class="text-xs text-neutral-400">
          Rating {dailyPuzzle?.rating ?? 1350} · White to move
        </div>
      </div>
      <a
        href="/puzzles"
        class="block w-full rounded-lg bg-[#81b64c] hover:bg-[#93c85c] py-2.5 text-center text-xs font-extrabold text-[#111111] transition"
      >
        Solve Daily Puzzle
      </a>
    </div>
  </div>
</div>
