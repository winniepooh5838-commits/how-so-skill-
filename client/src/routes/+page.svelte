<script lang="ts">
  import { onMount } from 'svelte';
  import ChessBoard from '#lib/components/ChessBoard.svelte';
  import { supabase } from '#lib/supabase';
  import { auth } from '#lib/stores/auth.svelte';
  import { BOT_PROFILES } from '#lib/config';
  import {
    Swords,
    Zap,
    Flame,
    Clock,
    Plus,
    Puzzle,
    Microscope,
    Trophy,
    ChevronRight,
    Crown
  } from 'lucide-svelte';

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

  let recentGames = $state<RecentGame[]>([]);
  let dailyPuzzle = $state<DailyPuzzle | null>(null);

  const fallbackPuzzleFen = 'r5rk/6pp/7N/8/8/1Q6/8/6K1 w - - 0 1';

  const greeting = $derived.by(() => {
    const h = new Date().getHours();
    if (h < 12) return 'Good morning';
    if (h < 18) return 'Good afternoon';
    return 'Good evening';
  });

  const playTiles = [
    {
      href: '/play/online?tc=1%2B0',
      title: '1 min Bullet',
      sub: '1+0 · Fast',
      tag: '1+0',
      accent: 'from-[#1a1625] to-[#121216]',
      icon: Zap,
      featured: false
    },
    {
      href: '/play/online?tc=3%2B0',
      title: '3 min Blitz',
      sub: '3+0 · Ranked',
      tag: '3+0',
      accent: 'from-[#181722] to-[#121216]',
      icon: Flame,
      featured: false
    },
    {
      href: '/play/online?tc=5%2B0',
      title: '5 min Blitz',
      sub: '5+0 · Popular',
      tag: '5+0',
      accent: 'from-[#2e1f38] via-[#1c1524] to-[#121216]',
      icon: Swords,
      featured: true
    },
    {
      href: '/play/online?tc=10%2B0',
      title: '10 min Rapid',
      sub: '10+0 · Classic',
      tag: '10+0',
      accent: 'from-[#161b24] to-[#121216]',
      icon: Clock,
      featured: false
    },
    {
      href: '/analysis',
      title: 'Analysis Board',
      sub: 'Stockfish 19',
      tag: 'EVAL',
      accent: 'from-[#17171c] to-[#101014]',
      icon: Microscope,
      featured: false
    },
    {
      href: '/leaderboard',
      title: 'Leaderboard',
      sub: 'Top Players',
      tag: 'TOP',
      accent: 'from-[#1e1a16] to-[#121216]',
      icon: Trophy,
      featured: false
    }
  ];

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

<div class="mx-auto max-w-[1200px] space-y-8 pb-8">
  <!-- Atmospheric Night-Sky Header (open, no box) -->
  <div class="relative -mx-4 md:-mx-6 -mt-4 md:-mt-6 px-4 md:px-6 pt-7 pb-4 overflow-hidden">
    <!-- Subtle dotted starfield + crescent moon fading into #0a0a0a -->
    <div
      class="pointer-events-none absolute inset-0 opacity-45"
      style="background-image: radial-gradient(rgba(235, 187, 255, 0.28) 1px, transparent 1px); background-size: 22px 22px; mask-image: linear-gradient(to left, rgba(0,0,0,0.85), transparent 70%), linear-gradient(to bottom, rgba(0,0,0,1), transparent 95%); mask-composite: intersect; -webkit-mask-composite: source-in;"
    ></div>
    <div
      class="pointer-events-none absolute -top-12 right-16 w-72 h-40 rounded-full blur-3xl opacity-20"
      style="background: radial-gradient(circle, #ebbbff 0%, transparent 70%);"
    ></div>
    <svg
      class="pointer-events-none absolute top-6 right-10 md:right-20 w-10 h-10 text-white/15"
      viewBox="0 0 24 24"
      fill="currentColor"
      aria-hidden="true"
    >
      <path d="M21 12.79A9 9 0 1 1 11.21 3 7 7 0 0 0 21 12.79z" />
    </svg>

    <div class="relative flex items-center gap-4">
      <div
        class="h-14 w-14 rounded-full flex items-center justify-center text-xl font-extrabold text-[#0a0a0a] shrink-0 ring-2 ring-white/10"
        style="background-color: {auth.user?.avatarColor ?? '#ebbbff'}"
      >
        {auth.displayName[0].toUpperCase()}
      </div>
      <div>
        <h1 class="text-2xl md:text-[26px] font-bold text-white tracking-tight">
          {greeting}, {auth.displayName}
        </h1>
        <div class="flex items-center gap-3 text-xs text-neutral-400 mt-0.5 font-mono">
          <span>Blitz {auth.user?.blitzRating ?? 1200}</span>
          <span class="text-neutral-600">•</span>
          <span>Puzzle {auth.user?.puzzleRating ?? 1200}</span>
        </div>
      </div>
    </div>
  </div>

  <!-- Row 1: Play Bots & Friends (Luduvo circular strip) -->
  <section class="space-y-3">
    <div class="flex items-center justify-between">
      <h2 class="text-sm font-semibold text-white">Play Bots &amp; Friends</h2>
      <a
        href="/play/bot"
        class="inline-flex items-center gap-0.5 text-xs text-neutral-400 hover:text-white transition"
      >
        <span>View all</span>
        <ChevronRight class="w-3.5 h-3.5" />
      </a>
    </div>

    <div class="flex items-start gap-5 overflow-x-auto pb-1 scrollbar-hidden">
      {#each BOT_PROFILES as bot}
        <a
          href="/play/bot"
          class="group flex flex-col items-center gap-1.5 shrink-0 w-[68px] text-center"
        >
          <div class="h-16 w-16 rounded-full bg-[#17171a] group-hover:ring-2 group-hover:ring-[#ebbbff]/60 overflow-hidden flex items-center justify-center text-2xl transition">
            {#if bot.avatar.startsWith('/')}
              <img src={bot.avatar} alt={bot.name} class="h-full w-full object-cover" />
            {:else}
              <span>{bot.avatar}</span>
            {/if}
          </div>
          <div class="w-full truncate text-xs font-medium text-neutral-200 group-hover:text-white">
            {bot.name}
          </div>
          <div class="text-[10px] font-mono text-neutral-500 -mt-1">{bot.rating}</div>
        </a>
      {/each}

      <a
        href="/play/online"
        class="group flex flex-col items-center gap-1.5 shrink-0 w-[68px] text-center"
      >
        <div class="h-16 w-16 rounded-full bg-[#17171a] group-hover:bg-[#202026] flex items-center justify-center text-neutral-300 group-hover:text-[#ebbbff] transition">
          <Plus class="w-6 h-6" />
        </div>
        <div class="w-full truncate text-xs font-medium text-neutral-300 group-hover:text-white">
          Play Friend
        </div>
      </a>
    </div>
  </section>

  <!-- Row 2: Play Chess (Square Visual Tiles) -->
  <section class="space-y-3">
    <div class="flex items-center justify-between">
      <h2 class="text-sm font-semibold text-white">Play Chess</h2>
      <a
        href="/play/online"
        class="inline-flex items-center gap-0.5 text-xs text-neutral-400 hover:text-white transition"
      >
        <span>Custom match</span>
        <ChevronRight class="w-3.5 h-3.5" />
      </a>
    </div>

    <div class="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-6 gap-4">
      {#each playTiles as tile}
        {@const Icon = tile.icon}
        <a href={tile.href} class="group block space-y-2">
          <div
            class="relative aspect-square w-full rounded-xl overflow-hidden bg-gradient-to-br {tile.accent} flex flex-col items-center justify-center p-3 transition duration-200 group-hover:-translate-y-0.5 {tile.featured
              ? 'ring-1 ring-[#ebbbff]/35'
              : 'ring-1 ring-white/[0.06] group-hover:ring-white/15'}"
          >
            <span
              class="absolute top-2.5 left-2.5 text-[10px] font-mono font-semibold px-1.5 py-0.5 rounded bg-black/40 {tile.featured
                ? 'text-[#ebbbff]'
                : 'text-neutral-400'}"
            >
              {tile.tag}
            </span>
            <Icon
              class="w-10 h-10 transition duration-200 group-hover:scale-110 {tile.featured
                ? 'text-[#ebbbff]'
                : 'text-white/90'}"
            />
          </div>
          <div class="px-0.5">
            <div class="text-[13px] font-semibold text-neutral-100 group-hover:text-white truncate">
              {tile.title}
            </div>
            <div class="text-[11px] text-neutral-500 truncate">{tile.sub}</div>
          </div>
        </a>
      {/each}
    </div>
  </section>

  <!-- Row 3: Puzzles & Training (Square Tiles with live Daily Puzzle board) -->
  <section class="space-y-3">
    <div class="flex items-center justify-between">
      <h2 class="text-sm font-semibold text-white">Puzzles &amp; Training</h2>
      <a
        href="/puzzles"
        class="inline-flex items-center gap-0.5 text-xs text-neutral-400 hover:text-white transition"
      >
        <span>All puzzles</span>
        <ChevronRight class="w-3.5 h-3.5" />
      </a>
    </div>

    <div class="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-6 gap-4">
      <!-- Live Daily Puzzle Square Tile -->
      <a href="/puzzles" class="group block space-y-2">
        <div class="relative aspect-square w-full rounded-xl overflow-hidden ring-1 ring-[#ebbbff]/30 group-hover:ring-[#ebbbff]/60 transition duration-200 group-hover:-translate-y-0.5">
          <ChessBoard fen={dailyPuzzle?.fen ?? fallbackPuzzleFen} interactive={false} />
        </div>
        <div class="px-0.5">
          <div class="text-[13px] font-semibold text-neutral-100 group-hover:text-white truncate">
            {dailyPuzzle?.title ?? 'Daily Puzzle'}
          </div>
          <div class="text-[11px] text-neutral-500 truncate">
            Rating {dailyPuzzle?.rating ?? 1350} · White
          </div>
        </div>
      </a>

      <!-- Tactics Rush -->
      <a href="/puzzles" class="group block space-y-2">
        <div class="relative aspect-square w-full rounded-xl overflow-hidden bg-gradient-to-br from-[#23192c] to-[#111116] ring-1 ring-white/[0.06] group-hover:ring-white/15 flex items-center justify-center transition duration-200 group-hover:-translate-y-0.5">
          <Puzzle class="w-10 h-10 text-[#ebbbff] group-hover:scale-110 transition duration-200" />
        </div>
        <div class="px-0.5">
          <div class="text-[13px] font-semibold text-neutral-100 group-hover:text-white truncate">
            Tactics Trainer
          </div>
          <div class="text-[11px] text-neutral-500 truncate">Pattern recognition</div>
        </div>
      </a>

      <!-- Boss Challenge: Stockfish 19 -->
      <a href="/play/bot" class="group block space-y-2">
        <div class="relative aspect-square w-full rounded-xl overflow-hidden bg-gradient-to-br from-[#1b1b26] to-[#101014] ring-1 ring-white/[0.06] group-hover:ring-white/15 flex items-center justify-center transition duration-200 group-hover:-translate-y-0.5">
          <Crown class="w-10 h-10 text-amber-300/90 group-hover:scale-110 transition duration-200" />
        </div>
        <div class="px-0.5">
          <div class="text-[13px] font-semibold text-neutral-100 group-hover:text-white truncate">
            Grandmaster Bot
          </div>
          <div class="text-[11px] text-neutral-500 truncate">2800 Elo · Engine</div>
        </div>
      </a>
    </div>
  </section>

  <!-- Row 4: Open Recent Games List (no box) -->
  <section class="space-y-3 pt-2">
    <div class="flex items-center justify-between">
      <h2 class="text-sm font-semibold text-white">Recent Games</h2>
      <a href="/leaderboard" class="text-xs text-[#ebbbff] hover:underline">Leaderboard →</a>
    </div>

    {#if recentGames.length === 0}
      <p class="text-xs text-neutral-500 py-1">
        No online games recorded yet. Pick a time control above to start a match.
      </p>
    {:else}
      <div class="overflow-x-auto">
        <table class="w-full text-left text-xs">
          <thead>
            <tr class="border-b border-white/[0.08] text-neutral-500">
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
                <td class="py-2.5 font-mono text-[#ebbbff]">{g.result}</td>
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
  </section>
</div>
