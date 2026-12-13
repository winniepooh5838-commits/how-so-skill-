<script lang="ts">
  import { onDestroy } from 'svelte';
  import { Chess } from 'chess.js';
  import ChessBoard from '#lib/components/ChessBoard.svelte';
  import MoveList from '#lib/components/MoveList.svelte';
  import CapturedPieces from '#lib/components/CapturedPieces.svelte';
  import { BOT_PROFILES, type BotProfile } from '#lib/config';
  import { StockfishEngine } from '#lib/engine/stockfish';
  import { auth } from '#lib/stores/auth.svelte';
  import { supabase } from '#lib/supabase';
  import { prefs } from '#lib/stores/preferences.svelte';
  import { playChessSound } from '#lib/utils/sound';
  import { Bot, RotateCw, Undo2, Flag, PlusCircle, Microscope, ArrowLeft, Shuffle } from 'lucide-svelte';

  const STARTING_FEN = 'rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1';

  const BOT_TIERS: Record<string, { label: string; bars: number }> = {
    elly: { label: 'Beginner', bars: 1 },
    elena: { label: 'Casual', bars: 2 },
    sven: { label: 'Intermediate', bars: 3 },
    antonio: { label: 'Advanced', bars: 4 },
    sophia: { label: 'Master', bars: 5 },
    stockfish: { label: 'Engine', bars: 5 }
  };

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
  let gameOutcome = $state<'win' | 'loss' | 'draw' | null>(null);

  const engine = new StockfishEngine();

  onDestroy(() => {
    engine.destroy();
  });

  const displayFen = $derived(
    viewIndex >= 0 && viewIndex < moveHistory.length ? fenHistory[viewIndex + 1] : fen
  );
  const isViewingLatest = $derived(viewIndex === -1 || viewIndex === moveHistory.length - 1);
  const isBotTurn = $derived(gameStarted && !gameOverText && chess.turn() !== playerColor);
  const isPlayerTurn = $derived(gameStarted && !gameOverText && chess.turn() === playerColor);
  const canTakeback = $derived(
    !botThinking &&
      !gameOverText &&
      (playerColor === 'w' ? moveHistory.length >= 1 : moveHistory.length >= 2)
  );

  async function recordBotGameResult(result: '1-0' | '0-1' | '1/2-1/2', termination: string) {
    if (!auth.user || !supabase || moveHistory.length < 2) return;

    const currentRating = auth.user.blitzRating;

    await supabase.from('games').insert({
      white_id: playerColor === 'w' ? auth.user.id : null,
      black_id: playerColor === 'b' ? auth.user.id : null,
      white_name: playerColor === 'w' ? auth.user.username : selectedBot.name,
      black_name: playerColor === 'b' ? auth.user.username : selectedBot.name,
      white_rating: playerColor === 'w' ? currentRating : selectedBot.rating,
      black_rating: playerColor === 'b' ? currentRating : selectedBot.rating,
      time_control: 'Bot',
      category: 'blitz',
      result,
      termination,
      pgn: chess.pgn(),
      final_fen: chess.fen(),
      moves_count: moveHistory.length
    });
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
      gameOutcome = winnerColor === playerColor ? 'win' : 'loss';
    } else if (chess.isStalemate()) {
      termination = 'stalemate';
      baseText = 'Draw by stalemate.';
      gameOutcome = 'draw';
    } else if (chess.isThreefoldRepetition()) {
      termination = 'repetition';
      baseText = 'Draw by threefold repetition.';
      gameOutcome = 'draw';
    } else if (chess.isInsufficientMaterial()) {
      termination = 'insufficient';
      baseText = 'Draw by insufficient material.';
      gameOutcome = 'draw';
    }

    gameOverText = baseText;
    playChessSound('gameover', prefs.soundEnabled);
    void recordBotGameResult(result, termination);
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
    gameOutcome = null;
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
    gameOutcome = null;
    orientation = 'w';
  }

  function takeback() {
    if (!canTakeback) return;
    chess.undo();
    if (chess.turn() !== playerColor && chess.history().length > 0) {
      chess.undo();
    }
    const verbose = chess.history({ verbose: true });
    const prev = verbose.at(-1);
    moveHistory = verbose.map((m) => m.san);
    fen = chess.fen();
    fenHistory = fenHistory.slice(0, verbose.length + 1);
    viewIndex = verbose.length - 1;
    lastMove = prev ? { from: prev.from, to: prev.to } : null;
  }

  function resign() {
    if (gameOverText) return;
    engine.stop();
    botThinking = false;
    gameOverText = `You resigned. ${selectedBot.name} wins.`;
    gameOutcome = 'loss';
    playChessSound('gameover', prefs.soundEnabled);
    const result: '1-0' | '0-1' = playerColor === 'w' ? '0-1' : '1-0';
    void recordBotGameResult(result, 'resignation');
  }
</script>

<div class="mx-auto max-w-6xl grid grid-cols-1 lg:grid-cols-[1fr_380px] gap-6 items-start">
  <!-- Left Column: Board -->
  <div class="w-full max-w-[600px] mx-auto space-y-2.5">
    <!-- Top Player (Bot) -->
    <div
      class="flex items-center justify-between gap-3 rounded-xl bg-[#111111]/55 backdrop-blur-md px-3.5 py-2.5 transition {isBotTurn
        ? 'ring-1 ring-[#ebbbff]/45'
        : ''}"
    >
      <div class="flex items-center gap-2.5 min-w-0">
        <div class="h-9 w-9 rounded-lg bg-[#181818]/70 flex items-center justify-center text-lg overflow-hidden shrink-0 ring-1 ring-white/[0.06]">
          {#if selectedBot.avatar.startsWith('/')}
            <img src={selectedBot.avatar} alt={selectedBot.name} class="h-full w-full object-cover" />
          {:else}
            {selectedBot.avatar}
          {/if}
        </div>
        <div class="min-w-0">
          <div class="text-sm font-bold text-white flex items-center gap-2">
            <span class="truncate">{selectedBot.name}</span>
            <span class="rounded bg-white/[0.07] px-1.5 py-0.5 text-[11px] font-mono font-medium text-neutral-300">
              {selectedBot.rating}
            </span>
          </div>
          <div class="min-h-[18px] flex items-center">
            {#if gameStarted}
              <CapturedPieces {fen} color={orientation === 'w' ? 'b' : 'w'} />
            {:else}
              <span class="text-[11px] text-neutral-500 truncate">{selectedBot.tagline}</span>
            {/if}
          </div>
        </div>
      </div>

      {#if botThinking}
        <span class="inline-flex items-center gap-1.5 rounded-full bg-[#ebbbff]/15 px-2.5 py-1 text-[11px] font-semibold text-[#ebbbff] shrink-0">
          <span class="h-1.5 w-1.5 rounded-full bg-[#ebbbff] animate-pulse"></span>
          Thinking
        </span>
      {/if}
    </div>

    <ChessBoard
      fen={gameStarted ? displayFen : STARTING_FEN}
      orientation={gameStarted ? orientation : colorChoice === 'b' ? 'b' : 'w'}
      {playerColor}
      interactive={gameStarted && !gameOverText && isViewingLatest && !botThinking}
      {lastMove}
      onMove={handlePlayerMove}
    />

    <!-- Bottom Player (You) -->
    <div
      class="flex items-center justify-between gap-3 rounded-xl bg-[#111111]/55 backdrop-blur-md px-3.5 py-2.5 transition {isPlayerTurn
        ? 'ring-1 ring-[#ebbbff]/45'
        : ''}"
    >
      <div class="flex items-center gap-2.5 min-w-0">
        <img
          src={auth.avatarSrc}
          alt={auth.displayName}
          class="h-9 w-9 rounded-lg object-cover bg-[#181818]/70 shrink-0 ring-1 ring-white/[0.06]"
        />
        <div class="min-w-0">
          <div class="text-sm font-bold text-white flex items-center gap-2">
            <span class="truncate">{auth.displayName}</span>
            {#if auth.user}
              <span class="rounded bg-white/[0.07] px-1.5 py-0.5 text-[11px] font-mono font-medium text-neutral-300">
                {auth.user.blitzRating}
              </span>
            {/if}
          </div>
          <div class="min-h-[18px] flex items-center">
            {#if gameStarted}
              <CapturedPieces {fen} color={orientation} />
            {:else}
              <span class="text-[11px] text-neutral-500">Unrated practice game</span>
            {/if}
          </div>
        </div>
      </div>

      {#if isPlayerTurn}
        <span class="inline-flex items-center gap-1.5 rounded-full bg-white/[0.08] px-2.5 py-1 text-[11px] font-semibold text-neutral-200 shrink-0">
          <span class="h-1.5 w-1.5 rounded-full bg-[#ebbbff]"></span>
          Your turn
        </span>
      {/if}
    </div>
  </div>

  <!-- Right Panel: Redesigned Bot Selector & Game Panel -->
  <div class="flex flex-col rounded-xl bg-[#111111]/55 backdrop-blur-md overflow-hidden lg:h-[676px]">
    <!-- Header -->
    <div class="flex items-center justify-between bg-[#161616]/55 backdrop-blur-md px-4 py-3 shrink-0">
      {#if gameStarted}
        <button
          type="button"
          onclick={backToBotSelect}
          class="rounded-md p-1 -ml-1 text-neutral-400 hover:text-white hover:bg-white/5 transition cursor-pointer"
          title="Back to bots"
        >
          <ArrowLeft class="w-4 h-4" />
        </button>
      {:else}
        <div class="w-6"></div>
      {/if}
      <div class="flex items-center gap-2 text-sm font-bold text-white">
        <Bot class="w-4 h-4 text-[#ebbbff]" />
        <span>Play vs. Bots</span>
      </div>
      <div class="w-6"></div>
    </div>

    {#if !gameStarted}
      {@const activeTier = BOT_TIERS[selectedBot.id] ?? { label: 'Bot', bars: 3 }}
      <!-- Featured Bot Showcase -->
      <div class="relative px-4 pt-4 pb-3 shrink-0">
        <div class="rounded-xl bg-gradient-to-b from-[#1a1621]/75 to-[#141414]/60 p-4 ring-1 ring-white/[0.07]">
          <div class="flex items-center gap-3.5">
            <div class="relative h-16 w-16 rounded-2xl bg-[#181818] ring-1 ring-[#ebbbff]/30 flex items-center justify-center text-3xl overflow-hidden shrink-0 shadow-lg">
              {#if selectedBot.avatar.startsWith('/')}
                <img src={selectedBot.avatar} alt={selectedBot.name} class="h-full w-full object-cover" />
              {:else}
                {selectedBot.avatar}
              {/if}
            </div>
            <div class="min-w-0 flex-1">
              <div class="flex items-center justify-between gap-2">
                <span class="text-base font-extrabold text-white truncate">{selectedBot.name}</span>
                <span class="rounded-md bg-[#ebbbff]/15 px-2 py-0.5 text-xs font-mono font-bold text-[#ebbbff] shrink-0">
                  {selectedBot.rating}
                </span>
              </div>
              <div class="flex items-center gap-2 mt-1">
                <span class="text-[11px] font-semibold text-neutral-300">{activeTier.label}</span>
                <span class="flex items-center gap-0.5" aria-label={`Strength ${activeTier.bars} of 5`}>
                  {#each [1, 2, 3, 4, 5] as lvl}
                    <span
                      class="h-1.5 w-3 rounded-full transition-colors {lvl <= activeTier.bars
                        ? 'bg-[#ebbbff]'
                        : 'bg-white/10'}"
                    ></span>
                  {/each}
                </span>
              </div>
              <p class="text-xs text-neutral-400 mt-1.5 leading-snug line-clamp-2">{selectedBot.tagline}</p>
            </div>
          </div>
        </div>
      </div>

      <!-- 2-Column Bot Grid -->
      <div class="flex-1 overflow-y-auto px-4 pb-2 space-y-2 min-h-0">
        <div class="flex items-center justify-between px-0.5">
          <span class="text-[11px] font-semibold uppercase tracking-wider text-neutral-500">
            Select Opponent
          </span>
          <span class="text-[11px] text-neutral-500">{BOT_PROFILES.length} bots</span>
        </div>
        <div class="grid grid-cols-2 gap-2">
          {#each BOT_PROFILES as bot}
            {@const isSelected = selectedBot.id === bot.id}
            {@const tier = BOT_TIERS[bot.id] ?? { label: 'Bot', bars: 3 }}
            <button
              type="button"
              onclick={() => (selectedBot = bot)}
              class="group flex items-center gap-2.5 rounded-xl p-2.5 text-left transition cursor-pointer {isSelected
                ? 'bg-white/[0.11] ring-1 ring-[#ebbbff]/65 text-white'
                : 'bg-[#161616]/55 text-neutral-300 hover:bg-white/[0.07] hover:text-white'}"
            >
              {#if bot.avatar.startsWith('/')}
                <img
                  src={bot.avatar}
                  alt={bot.name}
                  class="h-9 w-9 rounded-lg object-cover shrink-0 bg-[#181818] ring-1 ring-white/[0.06]"
                />
              {:else}
                <span class="h-9 w-9 rounded-lg bg-[#181818] flex items-center justify-center text-lg shrink-0">
                  {bot.avatar}
                </span>
              {/if}
              <div class="min-w-0 flex-1">
                <div class="text-xs font-bold truncate">{bot.name}</div>
                <div class="flex items-center justify-between gap-1 mt-0.5">
                  <span class="text-[10px] text-neutral-500 truncate">{tier.label}</span>
                  <span class="text-[11px] font-mono {isSelected ? 'text-[#ebbbff] font-semibold' : 'text-neutral-400'}">
                    {bot.rating}
                  </span>
                </div>
              </div>
            </button>
          {/each}
        </div>
      </div>

      <!-- Bottom Play Dock -->
      <div class="p-4 bg-[#141414]/60 backdrop-blur-md space-y-3 shrink-0">
        <div class="space-y-1.5">
          <div class="text-[11px] font-semibold uppercase tracking-wider text-neutral-500 px-0.5">
            Play As
          </div>
          <div class="grid grid-cols-3 gap-1 rounded-xl bg-[#181818]/75 p-1">
            {#each [
              { id: 'w', label: 'White' },
              { id: 'random', label: 'Random' },
              { id: 'b', label: 'Black' }
            ] as const as opt}
              {@const active = colorChoice === opt.id}
              <button
                type="button"
                onclick={() => (colorChoice = opt.id)}
                class="flex items-center justify-center gap-1.5 rounded-lg py-2 text-xs font-semibold transition cursor-pointer {active
                  ? 'bg-white/[0.12] text-white shadow-sm'
                  : 'text-neutral-400 hover:text-white'}"
              >
                {#if opt.id === 'w'}
                  <span class="h-2.5 w-2.5 rounded-full bg-white border border-black/30 shrink-0"></span>
                {:else if opt.id === 'b'}
                  <span class="h-2.5 w-2.5 rounded-full bg-[#262626] border border-white/40 shrink-0"></span>
                {:else}
                  <Shuffle class="w-3 h-3 shrink-0" />
                {/if}
                <span>{opt.label}</span>
              </button>
            {/each}
          </div>
        </div>

        <button
          type="button"
          onclick={startNewGame}
          class="btn-primary w-full rounded-xl py-3 text-sm font-extrabold cursor-pointer"
        >
          Play {selectedBot.name}
        </button>
      </div>
    {:else}
      <!-- Active Game Panel -->
      <div class="flex-1 flex flex-col gap-3 p-4 min-h-0">
        <!-- Compact Match Banner -->
        <div class="flex items-center justify-between gap-2 rounded-xl bg-[#161616]/60 px-3 py-2 shrink-0">
          <div class="flex items-center gap-2 min-w-0">
            {#if selectedBot.avatar.startsWith('/')}
              <img src={selectedBot.avatar} alt={selectedBot.name} class="h-6 w-6 rounded-md object-cover shrink-0" />
            {/if}
            <span class="text-xs font-bold text-white truncate">vs. {selectedBot.name}</span>
            <span class="text-[11px] font-mono text-neutral-400">({selectedBot.rating})</span>
          </div>
          <span class="text-[11px] font-medium shrink-0 {botThinking ? 'text-[#ebbbff]' : 'text-neutral-400'}">
            {#if gameOverText}
              Finished
            {:else if botThinking}
              Thinking...
            {:else}
              Move {Math.floor(moveHistory.length / 2) + 1}
            {/if}
          </span>
        </div>

        {#if gameOverText}
          <div
            class="rounded-xl p-3 text-center space-y-2.5 ring-1 {gameOutcome === 'win'
              ? 'bg-emerald-500/12 ring-emerald-500/30'
              : gameOutcome === 'loss'
                ? 'bg-rose-500/12 ring-rose-500/30'
                : 'bg-[#ebbbff]/12 ring-[#ebbbff]/25'}"
          >
            <div class="text-sm font-bold text-white">{gameOverText}</div>
            <div class="flex gap-2 justify-center">
              <button
                type="button"
                onclick={startNewGame}
                class="btn-primary rounded-lg px-3.5 py-1.5 text-xs font-bold cursor-pointer"
              >
                Rematch
              </button>
              <a
                href={`/analysis?pgn=${encodeURIComponent(chess.pgn())}`}
                class="inline-flex items-center gap-1.5 rounded-lg bg-[#181818]/75 px-3.5 py-1.5 text-xs font-semibold text-white hover:bg-[#222222] transition"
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

        <div class="grid grid-cols-4 gap-2 pt-1 shrink-0">
          <button
            type="button"
            onclick={() => (orientation = orientation === 'w' ? 'b' : 'w')}
            class="flex flex-col items-center justify-center gap-1 rounded-xl bg-[#181818]/55 hover:bg-white/[0.08] py-2 text-[11px] font-medium text-neutral-300 hover:text-white transition cursor-pointer"
          >
            <RotateCw class="w-4 h-4" />
            <span>Flip</span>
          </button>
          <button
            type="button"
            onclick={takeback}
            disabled={!canTakeback}
            class="flex flex-col items-center justify-center gap-1 rounded-xl bg-[#181818]/55 hover:bg-white/[0.08] disabled:opacity-40 py-2 text-[11px] font-medium text-neutral-300 hover:text-white transition cursor-pointer"
          >
            <Undo2 class="w-4 h-4" />
            <span>Takeback</span>
          </button>
          <button
            type="button"
            onclick={resign}
            disabled={Boolean(gameOverText)}
            class="flex flex-col items-center justify-center gap-1 rounded-xl bg-[#181818]/55 hover:bg-rose-500/20 disabled:opacity-40 py-2 text-[11px] font-medium text-neutral-300 hover:text-rose-200 transition cursor-pointer"
          >
            <Flag class="w-4 h-4" />
            <span>Resign</span>
          </button>
          <button
            type="button"
            onclick={startNewGame}
            class="flex flex-col items-center justify-center gap-1 rounded-xl bg-[#ebbbff]/15 hover:bg-[#ebbbff]/25 py-2 text-[11px] text-[#ebbbff] font-semibold transition cursor-pointer"
          >
            <PlusCircle class="w-4 h-4" />
            <span>New</span>
          </button>
        </div>
      </div>
    {/if}
  </div>
</div>
