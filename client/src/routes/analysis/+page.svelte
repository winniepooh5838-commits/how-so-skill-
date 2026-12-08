<script lang="ts">
  import { onMount, onDestroy } from 'svelte';
  import { page } from '$app/state';
  import { Chess } from 'chess.js';
  import ChessBoard from '#lib/components/ChessBoard.svelte';
  import MoveList from '#lib/components/MoveList.svelte';
  import EvalBar from '#lib/components/EvalBar.svelte';
  import { supabase } from '#lib/supabase';
  import { StockfishEngine, type EngineEval } from '#lib/engine/stockfish';
  import { prefs } from '#lib/stores/preferences.svelte';
  import { playChessSound } from '#lib/utils/sound';
  import {
    RotateCw,
    RotateCcw,
    ChevronFirst,
    ChevronLeft,
    ChevronRight,
    ChevronLast,
    Cpu,
    Microscope,
    Upload
  } from 'lucide-svelte';

  let chess = new Chess();
  let fens = $state<string[]>([chess.fen()]);
  let moves = $state<string[]>([]);
  let lastMoves = $state<Array<{ from: string; to: string } | null>>([null]);
  let viewIndex = $state(-1);
  let orientation = $state<'w' | 'b'>('w');

  let engineEnabled = $state(true);
  let evalData = $state<EngineEval>({ depth: 0, cp: 0 });
  let pgnInput = $state('');
  let importError = $state('');

  const engine = new StockfishEngine();

  const currentFen = $derived(fens[viewIndex + 1] ?? fens[0]);
  const currentLastMove = $derived(lastMoves[viewIndex + 1] ?? null);
  const sideToMove = $derived(currentFen.split(' ')[1] === 'b' ? 'Black' : 'White');
  const evalBadge = $derived.by(() => {
    if (!engineEnabled) return 'Engine Off';
    if (evalData.mate !== undefined) {
      return `${evalData.mate > 0 ? '+' : '-'}M${Math.abs(evalData.mate)}`;
    }
    const val = (evalData.cp ?? 0) / 100;
    return `${val >= 0 ? '+' : ''}${val.toFixed(1)}`;
  });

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

  function resetBoard() {
    const fresh = new Chess();
    fens = [fresh.fen()];
    moves = [];
    lastMoves = [null];
    viewIndex = -1;
    importError = '';
  }

  onMount(async () => {
    const gameId = page.url.searchParams.get('gameId');
    const pgnParam = page.url.searchParams.get('pgn');

    if (pgnParam) {
      loadFromPgn(pgnParam);
    } else if (gameId && supabase) {
      const { data } = await supabase.from('games').select('pgn').eq('id', gameId).maybeSingle();
      if (data?.pgn) loadFromPgn(data.pgn);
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
  <!-- Left Column: EvalBar + Board -->
  <div class="w-full max-w-[640px] mx-auto space-y-2.5">
    <!-- Top Info Bar -->
    <div class="flex items-center justify-between rounded-lg bg-[#111111]/55 backdrop-blur-md px-3.5 py-2.5">
      <div class="flex items-center gap-2.5">
        <span
          class="h-4 w-4 rounded-sm shrink-0 {sideToMove === 'White'
            ? 'bg-white'
            : 'bg-[#262626]'}"
        ></span>
        <span class="text-sm font-bold text-white">{sideToMove} to Move</span>
      </div>
      <span class="rounded bg-[#181818]/55 px-2.5 py-1 text-xs font-mono font-bold text-[#ebbbff]">
        {evalBadge}
      </span>
    </div>

    <div class="flex gap-3 items-stretch">
      <div class="py-0.5">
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

    <!-- Bottom Info Bar -->
    <div class="flex items-center justify-between rounded-lg bg-[#111111]/55 backdrop-blur-md px-3.5 py-2">
      <span class="text-xs font-mono text-neutral-400">
        {moves.length === 0
          ? 'Starting Position'
          : `Ply ${viewIndex + 1} / ${moves.length}`}
      </span>
      <button
        type="button"
        onclick={resetBoard}
        class="inline-flex items-center gap-1.5 rounded-md bg-[#181818]/55 hover:bg-[#222222] px-2.5 py-1 text-xs font-semibold text-neutral-200 transition cursor-pointer"
      >
        <RotateCcw class="w-3.5 h-3.5" />
        <span>Reset</span>
      </button>
    </div>
  </div>

  <!-- Right Column: Analysis Panel -->
  <div class="flex flex-col rounded-xl bg-[#111111]/55 backdrop-blur-md overflow-hidden h-[660px]">
    <!-- Header -->
    <div class="flex items-center justify-between bg-[#161616]/60 backdrop-blur-md px-4 py-3 shrink-0">
      <div class="flex items-center gap-2 text-sm font-bold text-white">
        <Microscope class="w-4 h-4 text-[#ebbbff]" />
        <span>Analysis Board</span>
      </div>
      <button
        type="button"
        onclick={() => (engineEnabled = !engineEnabled)}
        class="rounded-md px-2.5 py-1 text-[11px] font-bold transition cursor-pointer {engineEnabled
          ? 'bg-[#ebbbff] text-[#0a0a0a]'
          : 'bg-[#222222] text-neutral-300'}"
      >
        {engineEnabled ? 'Engine ON' : 'Engine OFF'}
      </button>
    </div>

    <!-- Engine Evaluation Card -->
    <div class="px-4 pt-3 shrink-0">
      <div class="rounded-xl bg-[#181818]/55 p-3 space-y-1">
        <div class="flex items-center justify-between text-xs font-bold text-white">
          <span class="flex items-center gap-1.5">
            <Cpu class="w-3.5 h-3.5 text-[#ebbbff]" />
            <span>Stockfish 19</span>
          </span>
          {#if engineEnabled && evalData.depth > 0}
            <span class="text-[11px] font-mono font-normal text-neutral-400">
              depth {evalData.depth}
            </span>
          {/if}
        </div>
        <div class="text-[11px] font-mono text-neutral-400 truncate">
          {#if engineEnabled && evalData.pv && evalData.pv.length > 0}
            Best: {evalData.pv.slice(0, 6).join(' ')}
          {:else}
            {engineEnabled ? 'Calculating...' : 'Engine paused'}
          {/if}
        </div>
      </div>
    </div>

    <!-- Move List -->
    <div class="flex-1 min-h-0 px-4 py-3 flex flex-col">
      <MoveList {moves} currentIndex={viewIndex} onSelect={(idx) => stepTo(idx)} />
    </div>

    <!-- Bottom Controls Dock -->
    <div class="p-4 bg-[#141414]/55 backdrop-blur-md space-y-2.5 shrink-0">
      <div class="grid grid-cols-5 gap-1.5">
        <button
          type="button"
          onclick={() => stepTo(-1)}
          class="flex items-center justify-center rounded-lg bg-[#181818]/55 hover:bg-[#222222] py-2.5 text-neutral-300 transition cursor-pointer"
          title="Start"
        >
          <ChevronFirst class="w-4 h-4" />
        </button>
        <button
          type="button"
          onclick={() => stepTo(viewIndex - 1)}
          class="flex items-center justify-center rounded-lg bg-[#181818]/55 hover:bg-[#222222] py-2.5 text-neutral-300 transition cursor-pointer"
          title="Previous"
        >
          <ChevronLeft class="w-4 h-4" />
        </button>
        <button
          type="button"
          onclick={() => stepTo(viewIndex + 1)}
          class="flex items-center justify-center rounded-lg bg-[#181818]/55 hover:bg-[#222222] py-2.5 text-neutral-300 transition cursor-pointer"
          title="Next"
        >
          <ChevronRight class="w-4 h-4" />
        </button>
        <button
          type="button"
          onclick={() => stepTo(moves.length - 1)}
          class="flex items-center justify-center rounded-lg bg-[#181818]/55 hover:bg-[#222222] py-2.5 text-neutral-300 transition cursor-pointer"
          title="End"
        >
          <ChevronLast class="w-4 h-4" />
        </button>
        <button
          type="button"
          onclick={() => (orientation = orientation === 'w' ? 'b' : 'w')}
          class="flex items-center justify-center rounded-lg bg-[#181818]/55 hover:bg-[#222222] py-2.5 text-neutral-300 transition cursor-pointer"
          title="Flip board"
        >
          <RotateCw class="w-4 h-4" />
        </button>
      </div>

      <div class="space-y-1.5">
        <div class="flex gap-1.5">
          <input
            type="text"
            bind:value={pgnInput}
            placeholder="Paste PGN or FEN..."
            class="flex-1 rounded-xl bg-[#0a0a0a] px-3 py-2 text-xs text-white placeholder:text-neutral-500 focus:outline-none"
          />
          <button
            type="button"
            onclick={() => loadFromPgn(pgnInput)}
            class="btn-primary flex items-center gap-1 rounded-xl px-3.5 py-2 text-xs font-bold cursor-pointer"
          >
            <Upload class="w-3.5 h-3.5" />
            <span>Load</span>
          </button>
        </div>
        {#if importError}
          <div class="text-[11px] text-rose-400">{importError}</div>
        {/if}
      </div>
    </div>
  </div>
</div>
