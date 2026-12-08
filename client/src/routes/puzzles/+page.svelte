<script lang="ts">
  import { onMount } from 'svelte';
  import { Chess } from 'chess.js';
  import ChessBoard from '#lib/components/ChessBoard.svelte';
  import { supabase, calculateElo } from '#lib/supabase';
  import { auth } from '#lib/stores/auth.svelte';
  import { prefs } from '#lib/stores/preferences.svelte';
  import { playChessSound } from '#lib/utils/sound';
  import {
    Puzzle,
    Lightbulb,
    ArrowRight,
    CheckCircle2,
    XCircle,
    Flame,
    RotateCcw
  } from 'lucide-svelte';

  interface PuzzleData {
    id: string;
    title: string;
    fen: string;
    moves: string;
    rating: number;
    themes: string;
  }

  let allPuzzles = $state<PuzzleData[]>([]);
  let puzzle = $state<PuzzleData | null>(null);
  let chess = new Chess();
  let fen = $state(chess.fen());
  let orientation = $state<'w' | 'b'>('w');
  let solutionMoves = $state<string[]>([]);
  let stepIndex = $state(0);
  let status = $state<'playing' | 'wrong' | 'solved'>('playing');
  let hadMistake = $state(false);
  let hintArrow = $state<{ from: string; to: string } | null>(null);
  let lastMove = $state<{ from: string; to: string } | null>(null);
  let streak = $state(0);
  let ratingDelta = $state<number | null>(null);

  function loadPuzzleState(chosen: PuzzleData) {
    puzzle = chosen;
    chess = new Chess(chosen.fen);
    fen = chess.fen();
    orientation = chess.turn();
    solutionMoves = chosen.moves.split(' ');
    stepIndex = 0;
    status = 'playing';
    hadMistake = false;
    hintArrow = null;
    lastMove = null;
    ratingDelta = null;
  }

  function pickNextPuzzle() {
    if (allPuzzles.length === 0) return;

    const targetRating = auth.user?.puzzleRating ?? 1200;
    const candidates = allPuzzles.filter((p) => p.id !== puzzle?.id);
    const pool = (candidates.length > 0 ? candidates : allPuzzles)
      .slice()
      .sort((a, b) => Math.abs(a.rating - targetRating) - Math.abs(b.rating - targetRating))
      .slice(0, 25);

    const chosen = pool[Math.floor(Math.random() * pool.length)];
    loadPuzzleState(chosen);
  }

  function retryPuzzle() {
    if (!puzzle) return;
    loadPuzzleState(puzzle);
  }

  onMount(async () => {
    try {
      const res = await fetch('/puzzles.json');
      if (res.ok) {
        const localPuzzles: PuzzleData[] = await res.json();
        if (localPuzzles.length > 0) {
          allPuzzles = localPuzzles;
          pickNextPuzzle();
          return;
        }
      }
    } catch {}

    if (supabase) {
      const { data } = await supabase.from('puzzles').select('*');
      if (data && data.length > 0) {
        allPuzzles = data;
        pickNextPuzzle();
      }
    }
  });

  async function recordAttempt(solved: boolean) {
    if (!puzzle || !supabase || !auth.user) return;
    const { newRatingA, deltaA } = calculateElo(
      auth.user.puzzleRating,
      puzzle.rating,
      solved ? 1 : 0,
      24
    );
    ratingDelta = deltaA;
    auth.user = { ...auth.user, puzzleRating: newRatingA };
    await supabase.from('profiles').update({ puzzle_rating: newRatingA }).eq('id', auth.user.id);
    await auth.refreshMe();
  }

  function handleMove(from: string, to: string, promotion?: string) {
    if (!puzzle || status === 'solved') return;

    const expectedUci = solutionMoves[stepIndex];
    const playedUci = `${from}${to}${promotion || ''}`;
    const matches =
      playedUci === expectedUci ||
      (expectedUci.length === 4 && `${from}${to}` === expectedUci);

    if (!matches) {
      status = 'wrong';
      if (!hadMistake) {
        hadMistake = true;
        streak = 0;
        void recordAttempt(false);
      }
      playChessSound('illegal', prefs.soundEnabled);
      return;
    }

    const move = chess.move({ from, to, promotion: promotion || 'q' });
    if (!move) return;
    fen = chess.fen();
    lastMove = { from: move.from, to: move.to };
    hintArrow = null;
    status = 'playing';
    stepIndex++;

    if (stepIndex >= solutionMoves.length) {
      status = 'solved';
      if (!hadMistake) {
        streak++;
        void recordAttempt(true);
      }
      playChessSound('gameover', prefs.soundEnabled);
      return;
    }

    playChessSound(move.captured ? 'capture' : 'move', prefs.soundEnabled);

    setTimeout(() => {
      const replyUci = solutionMoves[stepIndex];
      if (!replyUci) return;
      const rFrom = replyUci.slice(0, 2);
      const rTo = replyUci.slice(2, 4);
      const rPromo = replyUci.slice(4) || undefined;
      const reply = chess.move({ from: rFrom, to: rTo, promotion: rPromo });
      if (reply) {
        fen = chess.fen();
        lastMove = { from: reply.from, to: reply.to };
        stepIndex++;
        playChessSound(reply.captured ? 'capture' : 'move', prefs.soundEnabled);
      }
    }, 350);
  }

  function showHint() {
    const expected = solutionMoves[stepIndex];
    if (!expected || expected.length < 4) return;
    hintArrow = { from: expected.slice(0, 2), to: expected.slice(2, 4) };
  }
</script>

<div class="mx-auto max-w-6xl grid grid-cols-1 lg:grid-cols-[1fr_360px] gap-6 items-start">
  <!-- Left Column: Board -->
  <div class="w-full max-w-[600px] mx-auto space-y-2.5">
    <!-- Top Info Bar -->
    <div class="flex items-center justify-between rounded-lg bg-[#111111] px-3.5 py-2.5">
      <div class="flex items-center gap-2.5">
        <span
          class="h-4 w-4 rounded-sm shrink-0 {orientation === 'w'
            ? 'bg-white'
            : 'bg-[#262626]'}"
        ></span>
        <span class="text-sm font-bold text-white">
          {orientation === 'w' ? 'White to Move' : 'Black to Move'}
        </span>
      </div>
      {#if puzzle}
        <span class="rounded bg-[#181818] px-2.5 py-1 text-xs font-mono text-neutral-300">
          Rating {puzzle.rating}
        </span>
      {/if}
    </div>

    <ChessBoard
      {fen}
      {orientation}
      playerColor={orientation}
      interactive={status !== 'solved'}
      {lastMove}
      bestMoveArrow={hintArrow}
      onMove={handleMove}
    />

    <!-- Bottom Player Bar -->
    <div class="flex items-center justify-between rounded-lg bg-[#111111] px-3.5 py-2.5">
      <div class="flex items-center gap-2.5">
        <div
          class="h-7 w-7 rounded-md flex items-center justify-center text-xs font-bold text-[#0a0a0a] shrink-0"
          style="background-color: {auth.user?.avatarColor ?? '#ebbbff'}"
        >
          {auth.displayName[0].toUpperCase()}
        </div>
        <span class="text-sm font-bold text-white">{auth.displayName}</span>
      </div>
      <span class="text-xs font-mono text-neutral-400">
        Puzzle {auth.user?.puzzleRating ?? 1200}
      </span>
    </div>
  </div>

  <!-- Right Column: Puzzle Panel -->
  <div class="flex flex-col rounded-xl bg-[#111111] overflow-hidden h-[660px]">
    <!-- Header -->
    <div class="flex items-center justify-between bg-[#161616] px-4 py-3 shrink-0">
      <div class="flex items-center gap-2 text-sm font-bold text-white">
        <Puzzle class="w-4 h-4 text-[#ebbbff]" />
        <span>Tactics Puzzles</span>
      </div>
      <div class="flex items-center gap-1 text-xs font-bold text-amber-400">
        <Flame class="w-3.5 h-3.5" />
        <span>{streak}</span>
      </div>
    </div>

    <div class="flex-1 flex flex-col justify-between p-5">
      {#if puzzle}
        <div class="space-y-4">
          <!-- Puzzle Details -->
          <div class="rounded-xl bg-[#181818] p-4 space-y-2.5">
            <div class="text-base font-extrabold text-white">{puzzle.title}</div>
            <div class="flex flex-wrap gap-1.5">
              {#each puzzle.themes.split(',') as theme}
                <span class="rounded-md bg-[#222222] px-2 py-0.5 text-[11px] text-neutral-300">
                  {theme}
                </span>
              {/each}
            </div>
          </div>

          <!-- Status Feedback -->
          {#if status === 'solved'}
            <div class="rounded-xl bg-[#ebbbff]/15 p-4 flex items-center gap-3 text-sm font-bold text-[#ebbbff]">
              <CheckCircle2 class="w-5 h-5 shrink-0" />
              <div>
                <div>Puzzle Solved!</div>
                {#if ratingDelta !== null}
                  <div class="text-xs font-normal text-neutral-300 mt-0.5">
                    Puzzle rating {ratingDelta >= 0 ? `+${ratingDelta}` : ratingDelta}
                  </div>
                {/if}
              </div>
            </div>
          {:else if status === 'wrong'}
            <div class="rounded-xl bg-rose-500/15 p-4 flex items-center gap-2.5 text-xs font-semibold text-rose-300">
              <XCircle class="w-4 h-4 shrink-0" />
              <span>Not quite! Try another move or use a hint.</span>
            </div>
          {:else}
            <div class="rounded-xl bg-[#161616] p-4 text-xs text-neutral-400">
              Find the best tactical sequence for {orientation === 'w' ? 'White' : 'Black'}.
            </div>
          {/if}
        </div>

        <!-- Bottom Controls -->
        <div class="space-y-2.5">
          <div class="grid grid-cols-2 gap-2">
            <button
              type="button"
              onclick={showHint}
              disabled={status === 'solved'}
              class="flex items-center justify-center gap-1.5 rounded-lg bg-[#181818] hover:bg-[#222222] disabled:opacity-40 py-2.5 text-xs font-semibold text-neutral-200 transition cursor-pointer"
            >
              <Lightbulb class="w-4 h-4 text-amber-400" />
              <span>Hint</span>
            </button>
            <button
              type="button"
              onclick={retryPuzzle}
              class="flex items-center justify-center gap-1.5 rounded-lg bg-[#181818] hover:bg-[#222222] py-2.5 text-xs font-semibold text-neutral-200 transition cursor-pointer"
            >
              <RotateCcw class="w-4 h-4 text-neutral-300" />
              <span>Retry</span>
            </button>
          </div>

          <button
            type="button"
            onclick={pickNextPuzzle}
            class="btn-primary w-full flex items-center justify-center gap-1.5 rounded-xl py-3 text-sm font-extrabold cursor-pointer"
          >
            <span>Next Puzzle</span>
            <ArrowRight class="w-4 h-4" />
          </button>
        </div>
      {:else}
        <div class="text-sm text-neutral-400 py-10 text-center">
          {supabase ? 'Loading puzzles...' : 'Connect Supabase env vars to load puzzles.'}
        </div>
      {/if}
    </div>
  </div>
</div>
