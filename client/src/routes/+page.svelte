<script lang="ts">
  import { onMount } from 'svelte';
  import { Chess } from 'chess.js';
  import ChessBoard from '#lib/components/ChessBoard.svelte';
  import { supabase } from '#lib/supabase';
  import { Swords, Bot, Puzzle, Microscope, ArrowRight, Trophy } from 'lucide-svelte';

  interface RecentGame {
    id: string;
    white_name: string;
    black_name: string;
    white_rating: number;
    black_rating: number;
    time_control: string;
    result: string;
    termination: string;
  }

  let previewChess = new Chess();
  let previewFen = $state(previewChess.fen());
  let lastMove = $state<{ from: string; to: string } | null>(null);
  let recentGames = $state<RecentGame[]>([]);

  function handlePreviewMove(from: string, to: string, promotion?: string) {
    try {
      const m = previewChess.move({ from, to, promotion: promotion || 'q' });
      if (m) {
        previewFen = previewChess.fen();
        lastMove = { from: m.from, to: m.to };
      }
    } catch {
      // ignore
    }
  }

  onMount(async () => {
    if (!supabase) return;
    const { data } = await supabase
      .from('games')
      .select('id, white_name, black_name, white_rating, black_rating, time_control, result, termination')
      .order('created_at', { ascending: false })
      .limit(6);
    if (data) recentGames = data;
  });
</script>

<div class="mx-auto max-w-6xl space-y-8">
  <!-- Hero Section -->
  <div class="grid grid-cols-1 lg:grid-cols-[420px_1fr] gap-8 items-center rounded-2xl bg-[#1f1e1b] border border-white/10 p-6 md:p-8 shadow-xl">
    <div class="w-full max-w-[420px] mx-auto">
      <ChessBoard fen={previewFen} {lastMove} onMove={handlePreviewMove} />
      <div class="mt-2 flex items-center justify-between text-xs text-stone-400">
        <span>Try a move on the interactive board</span>
        <button
          type="button"
          onclick={() => {
            previewChess = new Chess();
            previewFen = previewChess.fen();
            lastMove = null;
          }}
          class="text-[#81b64c] hover:underline cursor-pointer"
        >
          Reset board
        </button>
      </div>
    </div>

    <div class="space-y-6">
      <div>
        <span class="inline-block rounded-full bg-[#81b64c]/15 px-3 py-1 text-xs font-semibold text-[#81b64c] mb-3">
          Real-Time Chess Platform
        </span>
        <h1 class="text-3xl md:text-5xl font-extrabold tracking-tight text-white leading-tight">
          Play Chess Online.<br />
          <span class="text-[#81b64c]">Sharpen Your Mind.</span>
        </h1>
        <p class="mt-3 text-stone-400 text-sm md:text-base max-w-xl">
          Challenge players worldwide with live clocks, battle Stockfish AI bots from 400 to 2800 Elo,
          solve tactical puzzles, and analyze every move with a built-in engine.
        </p>
      </div>

      <div class="grid grid-cols-1 sm:grid-cols-2 gap-3">
        <a
          href="/play/online"
          class="flex items-center justify-between rounded-xl bg-[#81b64c] hover:bg-[#93c85c] p-4 text-[#161512] transition shadow-lg"
        >
          <div class="flex items-center gap-3">
            <Swords class="w-6 h-6" />
            <div>
              <div class="font-extrabold text-base">Play Online</div>
              <div class="text-xs font-medium opacity-80">Bullet, Blitz & Rapid</div>
            </div>
          </div>
          <ArrowRight class="w-5 h-5" />
        </a>

        <a
          href="/play/bot"
          class="flex items-center justify-between rounded-xl bg-[#262421] hover:bg-[#312e2b] border border-white/10 p-4 text-white transition"
        >
          <div class="flex items-center gap-3">
            <Bot class="w-6 h-6 text-[#81b64c]" />
            <div>
              <div class="font-bold text-base">Play Bots</div>
              <div class="text-xs text-stone-400">6 Stockfish personalities</div>
            </div>
          </div>
          <ArrowRight class="w-5 h-5 text-stone-400" />
        </a>

        <a
          href="/puzzles"
          class="flex items-center justify-between rounded-xl bg-[#262421] hover:bg-[#312e2b] border border-white/10 p-4 text-white transition"
        >
          <div class="flex items-center gap-3">
            <Puzzle class="w-6 h-6 text-amber-400" />
            <div>
              <div class="font-bold text-base">Tactics Puzzles</div>
              <div class="text-xs text-stone-400">Train your calculation</div>
            </div>
          </div>
          <ArrowRight class="w-5 h-5 text-stone-400" />
        </a>

        <a
          href="/analysis"
          class="flex items-center justify-between rounded-xl bg-[#262421] hover:bg-[#312e2b] border border-white/10 p-4 text-white transition"
        >
          <div class="flex items-center gap-3">
            <Microscope class="w-6 h-6 text-sky-400" />
            <div>
              <div class="font-bold text-base">Analysis Board</div>
              <div class="text-xs text-stone-400">Stockfish 19 eval bar</div>
            </div>
          </div>
          <ArrowRight class="w-5 h-5 text-stone-400" />
        </a>
      </div>
    </div>
  </div>

  <!-- Recent Games -->
  <div class="rounded-2xl bg-[#1f1e1b] border border-white/10 p-6">
    <div class="flex items-center justify-between mb-4">
      <div class="flex items-center gap-2">
        <Trophy class="w-5 h-5 text-[#81b64c]" />
        <h2 class="text-lg font-bold text-white">Recent Online Games</h2>
      </div>
      <a href="/leaderboard" class="text-xs text-[#81b64c] hover:underline">View Leaderboard →</a>
    </div>

    {#if recentGames.length === 0}
      <p class="text-sm text-stone-500 py-4">
        No online games recorded yet. Start a match in <a href="/play/online" class="text-[#81b64c] underline">Play Online</a>!
      </p>
    {:else}
      <div class="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3">
        {#each recentGames as g}
          <a
            href={`/analysis?gameId=${g.id}`}
            class="rounded-xl bg-[#262421] hover:bg-[#312e2b] border border-white/5 p-3.5 transition block"
          >
            <div class="flex items-center justify-between text-xs text-stone-400 mb-2">
              <span class="font-mono bg-white/5 px-2 py-0.5 rounded">{g.time_control}</span>
              <span class="capitalize">{g.termination}</span>
            </div>
            <div class="text-sm font-semibold text-white flex justify-between">
              <span>⬜ {g.white_name} ({g.white_rating})</span>
              <span class="font-mono text-[#81b64c]">{g.result}</span>
            </div>
            <div class="text-sm font-semibold text-stone-300 mt-1">
              ⬛ {g.black_name} ({g.black_rating})
            </div>
          </a>
        {/each}
      </div>
    {/if}
  </div>
</div>
