<script lang="ts">
  import { onDestroy } from 'svelte';
  import { Chess } from 'chess.js';
  import ChessBoard from '#lib/components/ChessBoard.svelte';
  import MoveList from '#lib/components/MoveList.svelte';
  import CapturedPieces from '#lib/components/CapturedPieces.svelte';
  import { BOT_PROFILES, type BotProfile } from '#lib/config';
  import { StockfishEngine } from '#lib/engine/stockfish';
  import { prefs } from '#lib/stores/preferences.svelte';
  import { playChessSound } from '#lib/utils/sound';
  import Icons8 from '#lib/components/Icons8.svelte';

  let selectedBot = $state<BotProfile>(BOT_PROFILES[2]); // Sven 1200
  let playerColor = $state<'w' | 'b'>('w');
  let orientation = $state<'w' | 'b'>('w');

  let chess = new Chess();
  let fen = $state(chess.fen());
  let moveHistory = $state<string[]>([]);
  let fenHistory = $state<string[]>([chess.fen()]);
  let viewIndex = $state(-1);
  let lastMove = $state<{ from: string; to: string } | null>(null);
  let botThinking = $state(false);
  let gameOverText = $state<string | null>(null);

  const engine = new StockfishEngine();

  onDestroy(() => {
    engine.destroy();
  });

  const displayFen = $derived(
    viewIndex >= 0 && viewIndex < moveHistory.length ? fenHistory[viewIndex + 1] : fen
  );
  const isViewingLatest = $derived(viewIndex === -1 || viewIndex === moveHistory.length - 1);

  function checkGameEnd() {
    if (!chess.isGameOver()) return false;
    if (chess.isCheckmate()) {
      const winner = chess.turn() === 'w' ? 'Black' : 'White';
      gameOverText = `Checkmate! ${winner} wins.`;
    } else if (chess.isStalemate()) {
      gameOverText = 'Draw by stalemate.';
    } else if (chess.isThreefoldRepetition()) {
      gameOverText = 'Draw by threefold repetition.';
    } else if (chess.isInsufficientMaterial()) {
      gameOverText = 'Draw by insufficient material.';
    } else {
      gameOverText = 'Game drawn.';
    }
    playChessSound('gameover', prefs.soundEnabled);
    return true;
  }

  function playMoveSound(san: string, isCapture: boolean) {
    if (chess.isGameOver()) return;
    if (chess.inCheck()) playChessSound('check', prefs.soundEnabled);
    else if (san.startsWith('O-O')) playChessSound('castle', prefs.soundEnabled);
    else if (isCapture) playChessSound('capture', prefs.soundEnabled);
    else playChessSound('move', prefs.soundEnabled);
  }

  async function triggerBotMove() {
    if (chess.isGameOver() || gameOverText) return;
    if (chess.turn() === playerColor) return;

    botThinking = true;
    try {
      const uci = await engine.getBestMove(
        chess.fen(),
        selectedBot.skillLevel,
        selectedBot.moveTimeMs
      );
      if (!uci || uci === '(none)' || gameOverText) {
        botThinking = false;
        return;
      }

      const from = uci.slice(0, 2);
      const to = uci.slice(2, 4);
      const promotion = uci.slice(4) || undefined;

      const move = chess.move({ from, to, promotion });
      if (move) {
        fen = chess.fen();
        moveHistory = [...moveHistory, move.san];
        fenHistory = [...fenHistory, fen];
        viewIndex = moveHistory.length - 1;
        lastMove = { from: move.from, to: move.to };
        playMoveSound(move.san, Boolean(move.captured));
        checkGameEnd();
      }
    } finally {
      botThinking = false;
    }
  }

  function handlePlayerMove(from: string, to: string, promotion?: string) {
    if (gameOverText || botThinking || !isViewingLatest) return;
    if (chess.turn() !== playerColor) return;

    try {
      const move = chess.move({ from, to, promotion: promotion || 'q' });
      if (!move) return;

      fen = chess.fen();
      moveHistory = [...moveHistory, move.san];
      fenHistory = [...fenHistory, fen];
      viewIndex = moveHistory.length - 1;
      lastMove = { from: move.from, to: move.to };
      playMoveSound(move.san, Boolean(move.captured));

      if (!checkGameEnd()) {
        void triggerBotMove();
      }
    } catch {
      playChessSound('illegal', prefs.soundEnabled);
    }
  }

  function startNewGame(color: 'w' | 'b' = playerColor) {
    engine.stop();
    botThinking = false;
    playerColor = color;
    orientation = color;
    chess = new Chess();
    fen = chess.fen();
    moveHistory = [];
    fenHistory = [fen];
    viewIndex = -1;
    lastMove = null;
    gameOverText = null;

    if (color === 'b') {
      void triggerBotMove();
    }
  }

  function takeback() {
    if (botThinking || moveHistory.length === 0 || gameOverText) return;
    // Undo bot move + player move if it's player's turn
    chess.undo();
    if (chess.turn() !== playerColor && chess.history().length > 0) {
      chess.undo();
    }
    const hist = chess.history();
    moveHistory = hist;
    fen = chess.fen();
    fenHistory = fenHistory.slice(0, hist.length + 1);
    viewIndex = hist.length - 1;
    lastMove = null;
  }

  function resign() {
    if (gameOverText) return;
    engine.stop();
    botThinking = false;
    gameOverText = `You resigned. ${selectedBot.name} wins.`;
    playChessSound('gameover', prefs.soundEnabled);
  }
</script>

<div class="mx-auto max-w-6xl grid grid-cols-1 lg:grid-cols-[1fr_340px] gap-6 items-start">
  <!-- Board Column -->
  <div class="w-full max-w-[600px] mx-auto space-y-2.5">
    <!-- Top Player (Bot) -->
    <div class="flex items-center justify-between rounded-lg bg-[#111111] border border-white/10 px-3.5 py-2">
      <div class="flex items-center gap-2.5">
        <span class="text-xl">{selectedBot.avatar}</span>
        <div>
          <div class="text-sm font-bold text-white flex items-center gap-2">
            <span>{selectedBot.name}</span>
            <span class="text-xs font-normal text-stone-400">({selectedBot.rating})</span>
            {#if botThinking}
              <span class="text-[11px] text-[#81b64c] animate-pulse">thinking...</span>
            {/if}
          </div>
          <CapturedPieces {fen} color={orientation === 'w' ? 'b' : 'w'} />
        </div>
      </div>
    </div>

    <ChessBoard
      fen={displayFen}
      {orientation}
      {playerColor}
      interactive={!gameOverText && isViewingLatest && !botThinking}
      {lastMove}
      onMove={handlePlayerMove}
    />

    <!-- Bottom Player (You) -->
    <div class="flex items-center justify-between rounded-lg bg-[#111111] border border-white/10 px-3.5 py-2">
      <div class="flex items-center gap-2.5">
        <div class="h-7 w-7 rounded-full bg-[#81b64c] text-[#0a0a0a] flex items-center justify-center text-xs font-bold">
          Y
        </div>
        <div>
          <div class="text-sm font-bold text-white">You ({playerColor === 'w' ? 'White' : 'Black'})</div>
          <CapturedPieces {fen} color={orientation} />
        </div>
      </div>
    </div>
  </div>

  <!-- Right Panel -->
  <div class="flex flex-col gap-4 rounded-xl bg-[#111111] border border-white/10 p-4 h-[640px]">
    <div>
      <h2 class="text-sm font-bold uppercase tracking-wider text-stone-400 mb-2">Choose Bot</h2>
      <div class="grid grid-cols-3 gap-1.5">
        {#each BOT_PROFILES as bot}
          <button
            type="button"
            onclick={() => {
              selectedBot = bot;
              startNewGame(playerColor);
            }}
            class="rounded-lg p-2 text-left border transition cursor-pointer {selectedBot.id === bot.id
              ? 'bg-[#81b64c]/15 border-[#81b64c] text-white'
              : 'bg-[#181818] border-white/5 text-stone-300 hover:bg-[#222222]'}"
          >
            <div class="text-base leading-none mb-1">{bot.avatar}</div>
            <div class="text-xs font-bold truncate">{bot.name}</div>
            <div class="text-[10px] text-stone-400">{bot.rating}</div>
          </button>
        {/each}
      </div>
    </div>

    <div class="flex items-center gap-2 text-xs">
      <span class="text-stone-400">Play as:</span>
      <button
        type="button"
        onclick={() => startNewGame('w')}
        class="flex-1 rounded py-1.5 font-semibold cursor-pointer {playerColor === 'w'
          ? 'bg-white text-[#0a0a0a]'
          : 'bg-[#181818] text-stone-300'}"
      >
        White
      </button>
      <button
        type="button"
        onclick={() => startNewGame('b')}
        class="flex-1 rounded py-1.5 font-semibold cursor-pointer {playerColor === 'b'
          ? 'bg-stone-700 text-white border border-white/20'
          : 'bg-[#181818] text-stone-300'}"
      >
        Black
      </button>
    </div>

    {#if gameOverText}
      <div class="rounded-lg bg-[#81b64c]/15 border border-[#81b64c]/40 p-3 text-center space-y-2">
        <div class="text-sm font-bold text-white">{gameOverText}</div>
        <div class="flex gap-2 justify-center">
          <button
            type="button"
            onclick={() => startNewGame(playerColor)}
            class="rounded-lg bg-[#81b64c] px-3 py-1.5 text-xs font-bold text-[#0a0a0a] cursor-pointer"
          >
            Rematch
          </button>
          <a
            href={`/analysis?pgn=${encodeURIComponent(chess.pgn())}`}
            class="inline-flex items-center gap-1 rounded-lg bg-[#181818] px-3 py-1.5 text-xs font-semibold text-white hover:bg-[#222222]"
          >
            <Icons8 name="microscope" color="e5e5e5" size={14} />
            Analyze
          </a>
        </div>
      </div>
    {/if}

    <MoveList
      moves={moveHistory}
      currentIndex={viewIndex}
      onSelect={(idx) => (viewIndex = idx)}
    />

    <div class="grid grid-cols-4 gap-2 pt-1">
      <button
        type="button"
        onclick={() => (orientation = orientation === 'w' ? 'b' : 'w')}
        class="flex flex-col items-center justify-center gap-1 rounded-lg bg-[#181818] hover:bg-[#222222] py-2 text-[11px] text-stone-300 cursor-pointer"
      >
        <Icons8 name="synchronize" color="d4d4d4" size={16} />
        <span>Flip</span>
      </button>
      <button
        type="button"
        onclick={takeback}
        disabled={botThinking || moveHistory.length === 0 || Boolean(gameOverText)}
        class="flex flex-col items-center justify-center gap-1 rounded-lg bg-[#181818] hover:bg-[#222222] disabled:opacity-40 py-2 text-[11px] text-stone-300 cursor-pointer"
      >
        <Icons8 name="undo" color="d4d4d4" size={16} />
        <span>Takeback</span>
      </button>
      <button
        type="button"
        onclick={resign}
        disabled={Boolean(gameOverText)}
        class="flex flex-col items-center justify-center gap-1 rounded-lg bg-[#181818] hover:bg-rose-500/20 disabled:opacity-40 py-2 text-[11px] text-stone-300 cursor-pointer"
      >
        <Icons8 name="flag" color="d4d4d4" size={16} />
        <span>Resign</span>
      </button>
      <button
        type="button"
        onclick={() => startNewGame(playerColor)}
        class="flex flex-col items-center justify-center gap-1 rounded-lg bg-[#81b64c]/20 hover:bg-[#81b64c]/30 py-2 text-[11px] text-[#81b64c] font-semibold cursor-pointer"
      >
        <Icons8 name="plus-math" color="81b64c" size={16} />
        <span>New</span>
      </button>
    </div>
  </div>
</div>
