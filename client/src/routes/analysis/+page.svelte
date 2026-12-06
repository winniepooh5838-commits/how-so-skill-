<script lang="ts">
  import { onMount, onDestroy } from 'svelte';
  import { page } from '$app/state';
  import { Chess } from 'chess.js';
  import ChessBoard from '#lib/components/ChessBoard.svelte';
  import MoveList from '#lib/components/MoveList.svelte';
  import EvalBar from '#lib/components/EvalBar.svelte';
  import { API_URL } from '#lib/config';
  import { StockfishEngine, type EngineEval } from '#lib/engine/stockfish';
  import { prefs } from '#lib/stores/preferences.svelte';
  import { playChessSound } from '#lib/utils/sound';
  import {
    RotateCw,
    ChevronFirst,
    ChevronLeft,
    ChevronRight,
    ChevronLast,
    Cpu,
    Upload
  } from 'lucide-svelte';

  let chess = new Chess();
  let fens = $state<string[]>([chess.fen()]);
  let moves = $state<string[]>([]);
  let lastMoves = $state<Array<{ from: string; to: string } | null>>([null]);
  let viewIndex = $state(-1); // -1 means starting position, 0 means after move 0
  let orientation = $state<'w' | 'b'>('w');

  let engineEnabled = $state(true);
  let evalData = $state<EngineEval>({ depth: 0, cp: 0 });
  let pgnInput = $state('');
  let importError = $state('');

  const engine = new StockfishEngine();

  const currentFen = $derived(fens[viewIndex + 1] ?? fens[0]);
  const currentLastMove = $derived(lastMoves[viewIndex + 1] ?? null);
  const bestMoveArrow = $derived.by(() => {
    if (!engineEnabled || !evalData.bestMove || evalData.bestMove.length < 4) return null;
    return {
      from: evalData.bestMove.slice(0, 2),
      to: evalData.bestMove.slice(2, 4)
    };
  });

  $effect(() => {
    const fenToAnalyze = currentFen;
    if (!engineEnabled) {
      engine.stop();
      return;
    }
    void engine.analyze(fenToAnalyze, 16, (ev) => {
      evalData = ev;
    });
  });

  function loadFromPgn(pgn: string) {
    importError = '';
    try {
      const c = new Chess();
      c.loadPgn(pgn);
      const history = c.history({ verbose: true });
      const replay = new Chess();
      const newFens = [replay.fen()];
      const newMoves: string[] = [];
      const newLast: Array<{ from: string; to: string } | null> = [null];

      for (const m of history) {
        replay.move(m);
        newFens.push(replay.fen());
        newMoves.push(m.san);
        newLast.push({ from: m.from, to: m.to });
      }

      fens = newFens;
      moves = newMoves;
      lastMoves = newLast;
      viewIndex = newMoves.length - 1;
    } catch {
      // Try FEN fallback
      try {
        const c = new Chess(pgn.trim());
        fens = [c.fen()];
        moves = [];
        lastMoves = [null];
        viewIndex = -1;
      } catch {
        importError = 'Invalid PGN or FEN string';
      }
    }
  }

  onMount(async () => {
    const gameId = page.url.searchParams.get('gameId');
    const pgnParam = page.url.searchParams.get('pgn');

    if (pgnParam) {
      loadFromPgn(pgnParam);
    } else if (gameId) {
      try {
        const res = await fetch(`${API_URL}/api/games/${gameId}`);
        if (res.ok) {
          const data = await res.json();
          if (data.game?.pgn) loadFromPgn(data.game.pgn);
        }
      } catch {
        // ignore
      }
    }
  });

  onDestroy(() => {
    engine.destroy();
  });

  function handleBoardMove(from: string, to: string, promotion?: string) {
    try {
      const branch = new Chess(currentFen);
      const m = branch.move({ from, to, promotion: promotion || 'q' });
      if (!m) return;

      const nextFens = fens.slice(0, viewIndex + 2);
      const nextMoves = moves.slice(0, viewIndex + 1);
      const nextLast = lastMoves.slice(0, viewIndex + 2);

      nextFens.push(branch.fen());
      nextMoves.push(m.san);
      nextLast.push({ from: m.from, to: m.to });

      fens = nextFens;
      moves = nextMoves;
      lastMoves = nextLast;
      viewIndex = nextMoves.length - 1;

      if (branch.inCheck()) playChessSound('check', prefs.soundEnabled);
      else if (m.captured) playChessSound('capture', prefs.soundEnabled);
      else playChessSound('move', prefs.soundEnabled);
    } catch {
      playChessSound('illegal', prefs.soundEnabled);
    }
  }

  function stepTo(idx: number) {
    viewIndex = Math.max(-1, Math.min(moves.length - 1, idx));
  }

  function handleKeydown(e: KeyboardEvent) {
    if (e.target instanceof HTMLTextAreaElement || e.target instanceof HTMLInputElement) return;
    if (e.key === 'ArrowLeft') stepTo(viewIndex - 1);
    else if (e.key === 'ArrowRight') stepTo(viewIndex + 1);
    else if (e.key === 'Home') stepTo(-1);
    else if (e.key === 'End') stepTo(moves.length - 1);
  }
</script>

<svelte:window onkeydown={handleKeydown} />

<div class="mx-auto max-w-6xl grid grid-cols-1 lg:grid-cols-[1fr_360px] gap-6 items-start">
  <!-- Board + Eval Bar -->
  <div class="w-full max-w-[640px] mx-auto flex gap-3 items-stretch">
    <div class="py-1">
      <EvalBar cp={evalData.cp} mate={evalData.mate} {orientation} />
    </div>
    <div class="flex-1">
      <ChessBoard
        fen={currentFen}
        {orientation}
        lastMove={currentLastMove}
        {bestMoveArrow}
        onMove={handleBoardMove}
      />
    </div>
  </div>

  <!-- Right Panel -->
  <div class="flex flex-col gap-3 rounded-xl bg-[#1f1e1b] border border-white/10 p-4 h-[620px]">
    <!-- Engine Header -->
    <div class="rounded-lg bg-[#262421] border border-white/5 p-3 space-y-1.5">
      <div class="flex items-center justify-between">
        <div class="flex items-center gap-2 text-xs font-bold text-white">
          <Cpu class="w-4 h-4 text-[#81b64c]" />
          <span>Stockfish 19</span>
          {#if engineEnabled && evalData.depth > 0}
            <span class="text-[10px] font-normal text-stone-400">depth {evalData.depth}</span>
          {/if}
        </div>
        <button
          type="button"
          onclick={() => (engineEnabled = !engineEnabled)}
          class="rounded px-2 py-0.5 text-[11px] font-semibold cursor-pointer {engineEnabled
            ? 'bg-[#81b64c] text-[#161512]'
            : 'bg-white/10 text-stone-300'}"
        >
          {engineEnabled ? 'ON' : 'OFF'}
        </button>
      </div>

      {#if engineEnabled && evalData.pv && evalData.pv.length > 0}
        <div class="text-[11px] font-mono text-stone-300 truncate">
          Best: {evalData.pv.slice(0, 6).join(' ')}
        </div>
      {/if}
    </div>

    <!-- Move List -->
    <MoveList {moves} currentIndex={viewIndex} onSelect={(idx) => stepTo(idx)} />

    <!-- Navigation Controls -->
    <div class="grid grid-cols-5 gap-1.5">
      <button
        type="button"
        onclick={() => stepTo(-1)}
        class="flex items-center justify-center rounded-lg bg-[#262421] hover:bg-[#312e2b] py-2 text-stone-300 cursor-pointer"
        title="Start"
      >
        <ChevronFirst class="w-4 h-4" />
      </button>
      <button
        type="button"
        onclick={() => stepTo(viewIndex - 1)}
        class="flex items-center justify-center rounded-lg bg-[#262421] hover:bg-[#312e2b] py-2 text-stone-300 cursor-pointer"
        title="Previous"
      >
        <ChevronLeft class="w-4 h-4" />
      </button>
      <button
        type="button"
        onclick={() => stepTo(viewIndex + 1)}
        class="flex items-center justify-center rounded-lg bg-[#262421] hover:bg-[#312e2b] py-2 text-stone-300 cursor-pointer"
        title="Next"
      >
        <ChevronRight class="w-4 h-4" />
      </button>
      <button
        type="button"
        onclick={() => stepTo(moves.length - 1)}
        class="flex items-center justify-center rounded-lg bg-[#262421] hover:bg-[#312e2b] py-2 text-stone-300 cursor-pointer"
        title="End"
      >
        <ChevronLast class="w-4 h-4" />
      </button>
      <button
        type="button"
        onclick={() => (orientation = orientation === 'w' ? 'b' : 'w')}
        class="flex items-center justify-center rounded-lg bg-[#262421] hover:bg-[#312e2b] py-2 text-stone-300 cursor-pointer"
        title="Flip board"
      >
        <RotateCw class="w-4 h-4" />
      </button>
    </div>

    <!-- PGN/FEN Import -->
    <div class="space-y-1.5 pt-1 border-t border-white/10">
      <div class="flex gap-1.5">
        <input
          type="text"
          bind:value={pgnInput}
          placeholder="Paste PGN or FEN..."
          class="flex-1 rounded-lg bg-[#161512] border border-white/10 px-2.5 py-1.5 text-xs text-white focus:border-[#81b64c] focus:outline-none"
        />
        <button
          type="button"
          onclick={() => loadFromPgn(pgnInput)}
          class="flex items-center gap-1 rounded-lg bg-[#81b64c] px-3 py-1.5 text-xs font-bold text-[#161512] cursor-pointer"
        >
          <Upload class="w-3.5 h-3.5" />
          Load
        </button>
      </div>
      {#if importError}
        <div class="text-[11px] text-rose-400">{importError}</div>
      {/if}
    </div>
  </div>
</div>
