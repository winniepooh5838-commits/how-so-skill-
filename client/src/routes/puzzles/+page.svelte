<script lang="ts">
  import { onMount } from 'svelte';
  import { Chess } from 'chess.js';
  import ChessBoard from '#lib/components/ChessBoard.svelte';
  import { API_URL } from '#lib/config';
  import { auth } from '#lib/stores/auth.svelte';
  import { prefs } from '#lib/stores/preferences.svelte';
  import { playChessSound } from '#lib/utils/sound';
  import { Puzzle, Lightbulb, ArrowRight, CheckCircle2, XCircle, Flame } from 'lucide-svelte';

  interface PuzzleData {
    id: string;
    title: string;
    fen: string;
    moves: string;
    rating: number;
    themes: string;
  }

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

  async function loadNextPuzzle() {
    status = 'playing';
    hadMistake = false;
    hintArrow = null;
    lastMove = null;
    ratingDelta = null;

    const exclude = puzzle?.id ? `?exclude=${puzzle.id}` : '';
    const headers: Record<string, string> = {};
    if (auth.token) headers.Authorization = `Bearer ${auth.token}`;

    try {
      const res = await fetch(`${API_URL}/api/puzzles/next${exclude}`, { headers });
      if (!res.ok) return;
      const data = await res.json();
      const p: PuzzleData = data.puzzle;

      puzzle = p;
      chess = new Chess(p.fen);
      fen = chess.fen();
      orientation = chess.turn();
      solutionMoves = p.moves.split(' ');
      stepIndex = 0;
    } catch {
      // server offline
    }
  }

  onMount(() => {
    void loadNextPuzzle();
  });

  async function recordAttempt(solved: boolean) {
    if (!puzzle) return;
    const headers: Record<string, string> = { 'Content-Type': 'application/json' };
    if (auth.token) headers.Authorization = `Bearer ${auth.token}`;

    try {
      const res = await fetch(`${API_URL}/api/puzzles/${puzzle.id}/attempt`, {
        method: 'POST',
        headers,
        body: JSON.stringify({ solved })
      });
      if (res.ok) {
        const data = await res.json();
        if (typeof data.ratingDelta === 'number' && data.ratingDelta !== 0) {
          ratingDelta = data.ratingDelta;
          void auth.refreshMe();
        }
      }
    } catch {
      // ignore
    }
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

    // Play user's correct move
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

    // Auto-play opponent's reply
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

<div class="mx-auto max-w-5xl grid grid-cols-1 lg:grid-cols-[1fr_340px] gap-6 items-start">
  <div class="w-full max-w-[580px] mx-auto">
    <ChessBoard
      {fen}
      {orientation}
      playerColor={orientation}
      interactive={status !== 'solved'}
      {lastMove}
      bestMoveArrow={hintArrow}
      onMove={handleMove}
    />
  </div>

  <div class="rounded-xl bg-[#1f1e1b] border border-white/10 p-5 space-y-5">
    <div class="flex items-center justify-between">
      <div class="flex items-center gap-2 text-lg font-extrabold text-white">
        <Puzzle class="w-5 h-5 text-amber-400" />
        <span>Tactics Puzzle</span>
      </div>
      <div class="flex items-center gap-1 text-xs font-bold text-amber-400 bg-amber-400/10 px-2.5 py-1 rounded-full">
        <Flame class="w-3.5 h-3.5" />
        <span>{streak} streak</span>
      </div>
    </div>

    {#if puzzle}
      <div class="rounded-lg bg-[#262421] p-3.5 border border-white/5 space-y-2">
        <div class="text-sm font-bold text-white">{puzzle.title}</div>
        <div class="flex items-center justify-between text-xs text-stone-400">
          <span>{orientation === 'w' ? 'White to move' : 'Black to move'}</span>
          <span class="font-mono text-stone-300">Rating {puzzle.rating}</span>
        </div>
        <div class="flex flex-wrap gap-1 pt-1">
          {#each puzzle.themes.split(',') as theme}
            <span class="rounded bg-white/5 px-2 py-0.5 text-[10px] text-stone-300">{theme}</span>
          {/each}
        </div>
      </div>

      {#if status === 'solved'}
        <div class="rounded-lg bg-[#81b64c]/15 border border-[#81b64c]/40 p-3.5 flex items-center gap-2.5 text-sm font-bold text-[#93c85c]">
          <CheckCircle2 class="w-5 h-5 shrink-0" />
          <div>
            <div>Puzzle Solved!</div>
            {#if ratingDelta !== null}
              <div class="text-xs font-normal text-stone-300">
                Puzzle rating {ratingDelta >= 0 ? `+${ratingDelta}` : ratingDelta}
              </div>
            {/if}
          </div>
        </div>
      {:else if status === 'wrong'}
        <div class="rounded-lg bg-rose-500/15 border border-rose-500/30 p-3 flex items-center gap-2 text-xs font-semibold text-rose-300">
          <XCircle class="w-4 h-4 shrink-0" />
          <span>Not quite! Try another move.</span>
        </div>
      {/if}

      <div class="flex gap-2">
        <button
          type="button"
          onclick={showHint}
          disabled={status === 'solved'}
          class="flex-1 flex items-center justify-center gap-1.5 rounded-lg bg-[#262421] hover:bg-[#312e2b] disabled:opacity-40 py-2.5 text-xs font-semibold text-stone-200 cursor-pointer"
        >
          <Lightbulb class="w-4 h-4 text-amber-400" />
          Hint
        </button>
        <button
          type="button"
          onclick={loadNextPuzzle}
          class="flex-1 flex items-center justify-center gap-1.5 rounded-lg bg-[#81b64c] hover:bg-[#93c85c] py-2.5 text-xs font-bold text-[#161512] cursor-pointer"
        >
          <span>Next Puzzle</span>
          <ArrowRight class="w-4 h-4" />
        </button>
      </div>
    {:else}
      <div class="text-sm text-stone-400 py-6 text-center">Loading puzzle...</div>
    {/if}
  </div>
</div>
