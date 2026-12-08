<script lang="ts">
  import { onDestroy } from 'svelte';
  import { Chess } from 'chess.js';
  import ChessBoard from '#lib/components/ChessBoard.svelte';
  import MoveList from '#lib/components/MoveList.svelte';
  import CapturedPieces from '#lib/components/CapturedPieces.svelte';
  import { BOT_PROFILES, type BotProfile } from '#lib/config';
  import { StockfishEngine } from '#lib/engine/stockfish';
  import { auth } from '#lib/stores/auth.svelte';
  import { supabase, calculateElo } from '#lib/supabase';
  import { prefs } from '#lib/stores/preferences.svelte';
  import { playChessSound } from '#lib/utils/sound';
  import { Bot, RotateCw, Undo2, Flag, PlusCircle, Microscope, ArrowLeft } from 'lucide-svelte';

  let selectedBot = $state<BotProfile>(BOT_PROFILES[2]); // Sven 1200
  let colorChoice = $state<'w' | 'b' | 'random'>('w');
  let playerColor = $state<'w' | 'b'>('w');
  let orientation = $state<'w' | 'b'>('w');
  let gameStarted = $state(false);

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

  async function recordBotGameResult(result: '1-0' | '0-1' | '1/2-1/2', termination: string, baseText: string) {
    if (!auth.user || !supabase || moveHistory.length < 2) return;

    const myScore: 1 | 0.5 | 0 =
      result === '1/2-1/2'
        ? 0.5
        : (playerColor === 'w' && result === '1-0') || (playerColor === 'b' && result === '0-1')
          ? 1
          : 0;

    const { newRatingA, deltaA } = calculateElo(auth.user.blitzRating, selectedBot.rating, myScore, 24);
    const prevRating = auth.user.blitzRating;
    auth.user = { ...auth.user, blitzRating: newRatingA };
    auth.recordEloPoint('blitz', newRatingA);

    const sign = deltaA >= 0 ? `+${deltaA}` : `${deltaA}`;
    gameOverText = `${baseText} (${sign} Elo)`;

    await Promise.all([
      supabase.from('profiles').update({ blitz_rating: newRatingA }).eq('id', auth.user.id),
      supabase.from('games').insert({
        white_id: playerColor === 'w' ? auth.user.id : null,
        black_id: playerColor === 'b' ? auth.user.id : null,
        white_name: playerColor === 'w' ? auth.user.username : selectedBot.name,
        black_name: playerColor === 'b' ? auth.user.username : selectedBot.name,
        white_rating: playerColor === 'w' ? prevRating : selectedBot.rating,
        black_rating: playerColor === 'b' ? prevRating : selectedBot.rating,
        time_control: 'Bot',
        category: 'blitz',
        result,
        termination,
        pgn: chess.pgn(),
        final_fen: chess.fen(),
        moves_count: moveHistory.length
      })
    ]);
    await auth.refreshMe();
  }

  function checkGameEnd() {
    if (!chess.isGameOver()) return false;
    let result: '1-0' | '0-1' | '1/2-1/2' = '1/2-1/2';
    let termination = 'draw';
    let baseText = 'Game drawn.';

    if (chess.isCheckmate()) {
      const winnerColor = chess.turn() === 'w' ? 'b' : 'w';
      const winner = winnerColor === 'w' ? 'White' : 'Black';
      result = winnerColor === 'w' ? '1-0' : '0-1';
      termination = 'checkmate';
      baseText = `Checkmate! ${winner} wins.`;
    } else if (chess.isStalemate()) {
      termination = 'stalemate';
      baseText = 'Draw by stalemate.';
    } else if (chess.isThreefoldRepetition()) {
      termination = 'repetition';
      baseText = 'Draw by threefold repetition.';
    } else if (chess.isInsufficientMaterial()) {
      termination = 'insufficient';
      baseText = 'Draw by insufficient material.';
    }

    gameOverText = baseText;
    playChessSound('gameover', prefs.soundEnabled);
    void recordBotGameResult(result, termination, baseText);
    return true;
  }

  function playMoveSound(san: string, isCapture: boolean) {
    if (chess.isGameOver()) return;
    if (chess.inCheck()) playChessSound('check', prefs.soundEnabled);
    else if (san.startsWith('O-O')) playChessSound('castle', prefs.soundEnabled);
    else if (isCapture) playChessSound('capture', prefs.soundEnabled);
    else playChessSound('move', prefs.soundEnabled);
  }

  function pickBeginnerMove(): { from: string; to: string; promotion?: string } | null {
    const legal = chess.moves({ verbose: true });
    if (legal.length === 0) return null;

    // Weight captures/checks lightly so low-Elo bots still notice obvious takes sometimes
    const weighted = legal.map((m) => {
      let w = 1;
      if (m.captured) w += 1.5;
      if (m.san.includes('+')) w += 1;
      return { move: m, w };
    });

    const total = weighted.reduce((sum, x) => sum + x.w, 0);
    let r = Math.random() * total;
    for (const item of weighted) {
      r -= item.w;
      if (r <= 0) {
        return {
          from: item.move.from,
          to: item.move.to,
          promotion: item.move.promotion || undefined
        };
      }
    }
    const last = legal[legal.length - 1];
    return { from: last.from, to: last.to, promotion: last.promotion || undefined };
  }

  async function triggerBotMove() {
    if (chess.isGameOver() || gameOverText) return;
    if (chess.turn() === playerColor) return;

    botThinking = true;
    try {
      let moveInput: { from: string; to: string; promotion?: string } | null = null;

      if (selectedBot.blunderRate && Math.random() < selectedBot.blunderRate) {
        await new Promise((r) => setTimeout(r, 250 + Math.random() * 250));
        if (gameOverText) return;
        moveInput = pickBeginnerMove();
      } else {
        const uci = await engine.getBestMove(
          chess.fen(),
          selectedBot.skillLevel,
          selectedBot.moveTimeMs,
          {
            depth: selectedBot.depth,
            elo: selectedBot.useUciElo ? selectedBot.rating : undefined
          }
        );
        if (!uci || uci === '(none)' || gameOverText) return;
        moveInput = {
          from: uci.slice(0, 2),
          to: uci.slice(2, 4),
          promotion: uci.slice(4) || undefined
        };
      }

      if (!moveInput || gameOverText) return;

      const move = chess.move(moveInput);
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
    if (!gameStarted || gameOverText || botThinking || !isViewingLatest) return;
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

  function startNewGame() {
    engine.stop();
    botThinking = false;
    const resolvedColor: 'w' | 'b' =
      colorChoice === 'random' ? (Math.random() < 0.5 ? 'w' : 'b') : colorChoice;
    playerColor = resolvedColor;
    orientation = resolvedColor;
    chess = new Chess();
    fen = chess.fen();
    moveHistory = [];
    fenHistory = [fen];
    viewIndex = -1;
    lastMove = null;
    gameOverText = null;
    gameStarted = true;

    if (resolvedColor === 'b') {
      void triggerBotMove();
    }
  }

  function backToBotSelect() {
    engine.stop();
    botThinking = false;
    gameStarted = false;
    chess = new Chess();
    fen = chess.fen();
    moveHistory = [];
    fenHistory = [fen];
    viewIndex = -1;
    lastMove = null;
    gameOverText = null;
    orientation = 'w';
  }

  function takeback() {
    if (botThinking || moveHistory.length === 0 || gameOverText) return;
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
    const baseText = `You resigned. ${selectedBot.name} wins.`;
    gameOverText = baseText;
    playChessSound('gameover', prefs.soundEnabled);
    const result: '1-0' | '0-1' = playerColor === 'w' ? '0-1' : '1-0';
    void recordBotGameResult(result, 'resignation', baseText);
  }
</script>

<div class="mx-auto max-w-6xl grid grid-cols-1 lg:grid-cols-[1fr_360px] gap-6 items-start">
  <!-- Left Column: Board -->
  <div class="w-full max-w-[600px] mx-auto space-y-2.5">
    <!-- Top Player (Bot) -->
    <div class="flex items-center justify-between rounded-lg bg-[#111111]/55 backdrop-blur-md px-3.5 py-2">
      <div class="flex items-center gap-2.5">
        <div class="h-8 w-8 rounded-md bg-[#181818]/55 flex items-center justify-center text-lg overflow-hidden shrink-0">
          {#if selectedBot.avatar.startsWith('/')}
            <img src={selectedBot.avatar} alt={selectedBot.name} class="h-full w-full object-cover" />
          {:else}
            {selectedBot.avatar}
          {/if}
        </div>
        <div>
          <div class="text-sm font-bold text-white flex items-center gap-2">
            <span>{selectedBot.name}</span>
            <span class="text-xs font-normal text-neutral-400">({selectedBot.rating})</span>
            {#if botThinking}
              <span class="text-[11px] text-[#ebbbff] animate-pulse">thinking...</span>
            {/if}
          </div>
          {#if gameStarted}
            <CapturedPieces {fen} color={orientation === 'w' ? 'b' : 'w'} />
          {/if}
        </div>
      </div>
    </div>

    <ChessBoard
      fen={gameStarted ? displayFen : new Chess().fen()}
      {orientation}
      {playerColor}
      interactive={gameStarted && !gameOverText && isViewingLatest && !botThinking}
      {lastMove}
      onMove={handlePlayerMove}
    />

    <!-- Bottom Player (You) -->
    <div class="flex items-center justify-between rounded-lg bg-[#111111]/55 backdrop-blur-md px-3.5 py-2">
      <div class="flex items-center gap-2.5">
        <img
          src={auth.avatarSrc}
          alt={auth.displayName}
          class="h-8 w-8 rounded-md object-cover bg-[#181818]/55 shrink-0"
        />
        <div>
          <div class="text-sm font-bold text-white">{auth.displayName}</div>
          {#if gameStarted}
            <CapturedPieces {fen} color={orientation} />
          {/if}
        </div>
      </div>
    </div>
  </div>

  <!-- Right Panel: Chess.com-style Bot Selector & Game Panel -->
  <div class="flex flex-col rounded-xl bg-[#111111]/55 backdrop-blur-md overflow-hidden h-[660px]">
    <!-- Header -->
    <div class="flex items-center justify-between bg-[#161616]/60 backdrop-blur-md px-4 py-3 shrink-0">
      {#if gameStarted}
        <button
          type="button"
          onclick={backToBotSelect}
          class="text-neutral-400 hover:text-white transition cursor-pointer"
          title="Back to bots"
        >
          <ArrowLeft class="w-4 h-4" />
        </button>
      {:else}
        <div class="w-4"></div>
      {/if}
      <div class="flex items-center gap-2 text-sm font-bold text-white">
        <Bot class="w-4 h-4 text-[#ebbbff]" />
        <span>Play vs. Bots</span>
      </div>
      <div class="w-4"></div>
    </div>

    {#if !gameStarted}
      <!-- Bot Spotlight -->
      <div class="p-4 flex items-center gap-3.5 shrink-0">
        <div class="h-14 w-14 rounded-xl bg-[#181818]/55 flex items-center justify-center text-3xl overflow-hidden shrink-0">
          {#if selectedBot.avatar.startsWith('/')}
            <img src={selectedBot.avatar} alt={selectedBot.name} class="h-full w-full object-cover" />
          {:else}
            {selectedBot.avatar}
          {/if}
        </div>
        <div class="min-w-0">
          <div class="flex items-center gap-2">
            <span class="text-base font-extrabold text-white">{selectedBot.name}</span>
            <span class="text-xs font-mono text-[#ebbbff]">{selectedBot.rating}</span>
          </div>
          <p class="text-xs text-neutral-400 mt-0.5">{selectedBot.tagline}</p>
        </div>
      </div>

      <!-- All Bots List -->
      <div class="flex-1 overflow-y-auto px-4 space-y-2">
        <div class="text-[11px] font-semibold uppercase tracking-wider text-neutral-500 px-1">
          All Bots
        </div>
        <div class="space-y-1.5">
          {#each BOT_PROFILES as bot}
            <button
              type="button"
              onclick={() => (selectedBot = bot)}
              class="w-full flex items-center justify-between rounded-lg px-3 py-2 text-left transition cursor-pointer {selectedBot.id === bot.id
                ? 'bg-[#242424] text-white'
                : 'bg-[#161616]/60 backdrop-blur-md text-neutral-300 hover:bg-[#1e1e1e]'}"
            >
              <span class="flex items-center gap-2.5 text-xs font-semibold">
                {#if bot.avatar.startsWith('/')}
                  <img src={bot.avatar} alt={bot.name} class="h-5 w-5 rounded object-cover shrink-0" />
                {:else}
                  <span class="w-5 text-center">{bot.avatar}</span>
                {/if}
                <span>{bot.name}</span>
              </span>
              <span class="text-xs font-mono text-neutral-400">{bot.rating}</span>
            </button>
          {/each}
        </div>
      </div>

      <!-- Bottom Play Dock -->
      <div class="p-4 bg-[#141414]/55 backdrop-blur-md space-y-3 shrink-0">
        <div class="flex items-center justify-between gap-2 text-xs">
          <span class="text-neutral-400 font-medium">Play as</span>
          <div class="grid grid-cols-3 gap-1.5 flex-1 max-w-[220px]">
            {#each [
              { id: 'w', label: 'White' },
              { id: 'random', label: 'Random' },
              { id: 'b', label: 'Black' }
            ] as const as opt}
              <button
                type="button"
                onclick={() => (colorChoice = opt.id)}
                class="rounded-md py-1.5 text-xs font-semibold transition cursor-pointer {colorChoice === opt.id
                  ? 'bg-[#2a2a2a] text-white'
                  : 'bg-[#181818]/55 text-neutral-400 hover:text-white'}"
              >
                {opt.label}
              </button>
            {/each}
          </div>
        </div>

        <button
          type="button"
          onclick={startNewGame}
          class="btn-primary w-full rounded-lg py-3 text-sm font-extrabold cursor-pointer"
        >
          Play
        </button>
      </div>
    {:else}
      <!-- Active Game Panel -->
      <div class="flex-1 flex flex-col gap-3 p-4 min-h-0">
        {#if gameOverText}
          <div class="rounded-lg bg-[#ebbbff]/15 p-3 text-center space-y-2">
            <div class="text-sm font-bold text-white">{gameOverText}</div>
            <div class="flex gap-2 justify-center">
              <button
                type="button"
                onclick={startNewGame}
                class="btn-primary rounded-lg px-3 py-1.5 text-xs font-bold cursor-pointer"
              >
                Rematch
              </button>
              <a
                href={`/analysis?pgn=${encodeURIComponent(chess.pgn())}`}
                class="inline-flex items-center gap-1 rounded-lg bg-[#181818]/55 px-3 py-1.5 text-xs font-semibold text-white hover:bg-[#222222]"
              >
                <Microscope class="w-3.5 h-3.5" />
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
            class="flex flex-col items-center justify-center gap-1 rounded-lg bg-[#181818]/55 hover:bg-[#222222] py-2 text-[11px] text-stone-300 cursor-pointer"
          >
            <RotateCw class="w-4 h-4" />
            <span>Flip</span>
          </button>
          <button
            type="button"
            onclick={takeback}
            disabled={botThinking || moveHistory.length === 0 || Boolean(gameOverText)}
            class="flex flex-col items-center justify-center gap-1 rounded-lg bg-[#181818]/55 hover:bg-[#222222] disabled:opacity-40 py-2 text-[11px] text-stone-300 cursor-pointer"
          >
            <Undo2 class="w-4 h-4" />
            <span>Takeback</span>
          </button>
          <button
            type="button"
            onclick={resign}
            disabled={Boolean(gameOverText)}
            class="flex flex-col items-center justify-center gap-1 rounded-lg bg-[#181818]/55 hover:bg-rose-500/20 disabled:opacity-40 py-2 text-[11px] text-stone-300 cursor-pointer"
          >
            <Flag class="w-4 h-4" />
            <span>Resign</span>
          </button>
          <button
            type="button"
            onclick={startNewGame}
            class="flex flex-col items-center justify-center gap-1 rounded-lg bg-[#ebbbff]/20 hover:bg-[#ebbbff]/30 py-2 text-[11px] text-[#ebbbff] font-semibold cursor-pointer"
          >
            <PlusCircle class="w-4 h-4" />
            <span>New</span>
          </button>
        </div>
      </div>
    {/if}
  </div>
</div>
