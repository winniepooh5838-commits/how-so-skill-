<script lang="ts">
  import { onMount, onDestroy } from 'svelte';
  import { page } from '$app/state';
  import { io, type Socket } from 'socket.io-client';
  import { Chess } from 'chess.js';
  import ChessBoard from '#lib/components/ChessBoard.svelte';
  import MoveList from '#lib/components/MoveList.svelte';
  import CapturedPieces from '#lib/components/CapturedPieces.svelte';
  import Clock from '#lib/components/Clock.svelte';
  import { API_URL, TIME_CONTROLS } from '#lib/config';
  import { auth } from '#lib/stores/auth.svelte';
  import { prefs } from '#lib/stores/preferences.svelte';
  import { playChessSound } from '#lib/utils/sound';
  import { Swords, Link2, Copy, Check, Flag, Handshake, RotateCw, Microscope, X } from 'lucide-svelte';

  type LobbyState = 'idle' | 'searching' | 'waiting_challenge' | 'playing';

  let socket: Socket | null = null;
  let connected = $state(false);
  let lobbyState = $state<LobbyState>('idle');
  let selectedTimeControl = $state('5+0');
  let challengeCode = $state('');
  let challengeError = $state('');
  let copied = $state(false);

  // Active game state
  let gameId = $state('');
  let yourColor = $state<'w' | 'b'>('w');
  let orientation = $state<'w' | 'b'>('w');
  let fen = $state(new Chess().fen());
  let turn = $state<'w' | 'b'>('w');
  let moveHistory = $state<string[]>([]);
  let fenHistory = $state<string[]>([new Chess().fen()]);
  let viewIndex = $state(-1);
  let lastMove = $state<{ from: string; to: string } | null>(null);

  let whitePlayer = $state({ username: 'White', rating: 1200 });
  let blackPlayer = $state({ username: 'Black', rating: 1200 });
  let whiteTimeMs = $state(300000);
  let blackTimeMs = $state(300000);
  let incomingDrawOffer = $state(false);
  let rematchOffered = $state(false);
  let opponentDisconnected = $state(false);
  let gameOver = $state<{
    result: string;
    termination: string;
    whiteDelta: number;
    blackDelta: number;
    savedGameId?: string;
  } | null>(null);

  let clockInterval: ReturnType<typeof setInterval> | null = null;
  let lastLocalTick = Date.now();

  const displayFen = $derived(
    viewIndex >= 0 && viewIndex < moveHistory.length ? fenHistory[viewIndex + 1] : fen
  );
  const isViewingLatest = $derived(viewIndex === -1 || viewIndex === moveHistory.length - 1);

  function startLocalClock() {
    stopLocalClock();
    lastLocalTick = Date.now();
    clockInterval = setInterval(() => {
      if (gameOver || moveHistory.length === 0) {
        lastLocalTick = Date.now();
        return;
      }
      const now = Date.now();
      const dt = now - lastLocalTick;
      lastLocalTick = now;
      if (turn === 'w') whiteTimeMs = Math.max(0, whiteTimeMs - dt);
      else blackTimeMs = Math.max(0, blackTimeMs - dt);
    }, 100);
  }

  function stopLocalClock() {
    if (clockInterval) {
      clearInterval(clockInterval);
      clockInterval = null;
    }
  }

  onMount(() => {
    socket = io(API_URL, {
      auth: {
        token: auth.token,
        guestName: auth.guestName
      }
    });

    socket.on('connect', () => {
      connected = true;
      const code = page.url.searchParams.get('challenge');
      if (code) {
        socket?.emit('challenge:join', { code });
      }
    });

    socket.on('disconnect', () => {
      connected = false;
    });

    socket.on('queue:waiting', () => {
      lobbyState = 'searching';
    });

    socket.on('queue:left', () => {
      lobbyState = 'idle';
    });

    socket.on('challenge:created', (data: { code: string }) => {
      challengeCode = data.code;
      lobbyState = 'waiting_challenge';
      challengeError = '';
    });

    socket.on('challenge:error', (data: { message: string }) => {
      challengeError = data.message;
      lobbyState = 'idle';
    });

    socket.on('game:started', (data) => {
      gameId = data.gameId;
      yourColor = data.yourColor;
      orientation = data.yourColor;
      fen = data.fen;
      turn = data.turn;
      whitePlayer = data.white;
      blackPlayer = data.black;
      whiteTimeMs = data.whiteTimeMs;
      blackTimeMs = data.blackTimeMs;
      moveHistory = [];
      fenHistory = [data.fen];
      viewIndex = -1;
      lastMove = null;
      gameOver = null;
      incomingDrawOffer = false;
      rematchOffered = false;
      opponentDisconnected = false;
      lobbyState = 'playing';
      playChessSound('move', prefs.soundEnabled);
      startLocalClock();
    });

    socket.on('game:moved', (data) => {
      fen = data.fen;
      turn = data.turn;
      whiteTimeMs = data.whiteTimeMs;
      blackTimeMs = data.blackTimeMs;
      lastLocalTick = Date.now();
      lastMove = { from: data.move.from, to: data.move.to };
      moveHistory = [...moveHistory, data.move.san];
      fenHistory = [...fenHistory, data.fen];
      viewIndex = moveHistory.length - 1;
      incomingDrawOffer = false;

      if (data.inCheck) playChessSound('check', prefs.soundEnabled);
      else if (data.move.san.startsWith('O-O')) playChessSound('castle', prefs.soundEnabled);
      else if (data.move.san.includes('x')) playChessSound('capture', prefs.soundEnabled);
      else playChessSound('move', prefs.soundEnabled);
    });

    socket.on('game:draw_offered', () => {
      incomingDrawOffer = true;
    });

    socket.on('game:draw_declined', () => {
      incomingDrawOffer = false;
    });

    socket.on('game:rematch_offered', () => {
      rematchOffered = true;
    });

    socket.on('game:opponent_disconnected', () => {
      opponentDisconnected = true;
    });

    socket.on('game:over', (data) => {
      stopLocalClock();
      gameOver = data;
      incomingDrawOffer = false;
      playChessSound('gameover', prefs.soundEnabled);
      void auth.refreshMe();
    });
  });

  onDestroy(() => {
    stopLocalClock();
    socket?.disconnect();
  });

  function joinQueue() {
    challengeError = '';
    socket?.emit('queue:join', { timeControl: selectedTimeControl });
  }

  function leaveQueue() {
    socket?.emit('queue:leave');
    lobbyState = 'idle';
  }

  function createChallenge() {
    challengeError = '';
    socket?.emit('challenge:create', { timeControl: selectedTimeControl, color: 'random' });
  }

  function copyInviteLink() {
    const url = `${window.location.origin}/play/online?challenge=${challengeCode}`;
    void navigator.clipboard.writeText(url);
    copied = true;
    setTimeout(() => (copied = false), 2000);
  }

  function handleMove(from: string, to: string, promotion?: string) {
    if (gameOver || !isViewingLatest) return;
    socket?.emit('game:move', { gameId, from, to, promotion });
  }

  const topPlayer = $derived(orientation === 'w' ? blackPlayer : whitePlayer);
  const bottomPlayer = $derived(orientation === 'w' ? whitePlayer : blackPlayer);
  const topTimeMs = $derived(orientation === 'w' ? blackTimeMs : whiteTimeMs);
  const bottomTimeMs = $derived(orientation === 'w' ? whiteTimeMs : blackTimeMs);
  const topActive = $derived(!gameOver && moveHistory.length > 0 && turn !== orientation);
  const bottomActive = $derived(!gameOver && moveHistory.length > 0 && turn === orientation);
</script>

{#if lobbyState !== 'playing'}
  <div class="mx-auto max-w-2xl rounded-2xl bg-[#1f1e1b] border border-white/10 p-6 md:p-8 space-y-6 shadow-xl">
    <div class="flex items-center justify-between">
      <div>
        <h1 class="text-2xl font-extrabold text-white flex items-center gap-2.5">
          <Swords class="w-6 h-6 text-[#81b64c]" />
          Play Online
        </h1>
        <p class="text-xs text-stone-400 mt-1">
          {connected ? `Connected as ${auth.displayName}` : 'Connecting to matchmaking server...'}
        </p>
      </div>
      <span class="h-2.5 w-2.5 rounded-full {connected ? 'bg-[#81b64c]' : 'bg-rose-500'}"></span>
    </div>

    {#if challengeError}
      <div class="rounded-lg bg-rose-500/15 border border-rose-500/30 px-3 py-2 text-xs text-rose-300">
        {challengeError}
      </div>
    {/if}

    <div>
      <div class="text-xs font-semibold uppercase tracking-wider text-stone-400 mb-2.5">
        Time Control
      </div>
      <div class="grid grid-cols-3 sm:grid-cols-4 gap-2">
        {#each TIME_CONTROLS as tc}
          <button
            type="button"
            disabled={lobbyState !== 'idle'}
            onclick={() => (selectedTimeControl = tc.value)}
            class="rounded-xl p-3 text-center border transition cursor-pointer disabled:opacity-50 {selectedTimeControl === tc.value
              ? 'bg-[#81b64c]/15 border-[#81b64c] text-white'
              : 'bg-[#262421] border-white/5 text-stone-300 hover:bg-[#312e2b]'}"
          >
            <div class="text-sm font-bold">{tc.label}</div>
            <div class="text-[10px] text-stone-400">{tc.category}</div>
          </button>
        {/each}
      </div>
    </div>

    {#if lobbyState === 'idle'}
      <div class="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-2">
        <button
          type="button"
          disabled={!connected}
          onclick={joinQueue}
          class="rounded-xl bg-[#81b64c] hover:bg-[#93c85c] disabled:opacity-40 py-3.5 font-extrabold text-[#161512] transition cursor-pointer"
        >
          Find Match ({selectedTimeControl})
        </button>
        <button
          type="button"
          disabled={!connected}
          onclick={createChallenge}
          class="flex items-center justify-center gap-2 rounded-xl bg-[#262421] hover:bg-[#312e2b] border border-white/10 py-3.5 font-bold text-white transition cursor-pointer"
        >
          <Link2 class="w-4 h-4 text-[#81b64c]" />
          Play a Friend
        </button>
      </div>
    {:else if lobbyState === 'searching'}
      <div class="rounded-xl bg-[#262421] border border-[#81b64c]/30 p-5 text-center space-y-3">
        <div class="text-sm font-bold text-white animate-pulse">
          Searching for a {selectedTimeControl} opponent...
        </div>
        <button
          type="button"
          onclick={leaveQueue}
          class="inline-flex items-center gap-1.5 rounded-lg bg-rose-500/20 hover:bg-rose-500/30 px-4 py-2 text-xs font-semibold text-rose-300 cursor-pointer"
        >
          <X class="w-3.5 h-3.5" />
          Cancel Search
        </button>
      </div>
    {:else if lobbyState === 'waiting_challenge'}
      <div class="rounded-xl bg-[#262421] border border-[#81b64c]/30 p-5 space-y-3">
        <div class="text-sm font-bold text-white">Share this invite link with a friend:</div>
        <div class="flex items-center gap-2">
          <input
            type="text"
            readonly
            value={`${typeof window !== 'undefined' ? window.location.origin : ''}/play/online?challenge=${challengeCode}`}
            class="flex-1 rounded-lg bg-[#161512] border border-white/10 px-3 py-2 text-xs text-stone-300 font-mono"
          />
          <button
            type="button"
            onclick={copyInviteLink}
            class="flex items-center gap-1.5 rounded-lg bg-[#81b64c] px-3 py-2 text-xs font-bold text-[#161512] cursor-pointer"
          >
            {#if copied}
              <Check class="w-3.5 h-3.5" />
              Copied
            {:else}
              <Copy class="w-3.5 h-3.5" />
              Copy
            {/if}
          </button>
        </div>
        <button
          type="button"
          onclick={() => (lobbyState = 'idle')}
          class="text-xs text-stone-400 hover:text-white underline cursor-pointer"
        >
          Cancel challenge
        </button>
      </div>
    {/if}
  </div>
{:else}
  <div class="mx-auto max-w-6xl grid grid-cols-1 lg:grid-cols-[1fr_340px] gap-6 items-start">
    <!-- Board Column -->
    <div class="w-full max-w-[600px] mx-auto space-y-2.5">
      <!-- Top Player -->
      <div class="flex items-center justify-between rounded-lg bg-[#1f1e1b] border border-white/10 px-3.5 py-2">
        <div>
          <div class="text-sm font-bold text-white flex items-center gap-2">
            <span>{topPlayer.username}</span>
            <span class="text-xs font-normal text-stone-400">({topPlayer.rating})</span>
            {#if opponentDisconnected && !gameOver}
              <span class="text-[11px] text-amber-400">reconnecting...</span>
            {/if}
          </div>
          <CapturedPieces {fen} color={orientation === 'w' ? 'b' : 'w'} />
        </div>
        <Clock timeMs={topTimeMs} active={topActive} />
      </div>

      <ChessBoard
        fen={displayFen}
        {orientation}
        playerColor={yourColor}
        interactive={!gameOver && isViewingLatest}
        allowPremove={!gameOver && isViewingLatest}
        {lastMove}
        onMove={handleMove}
      />

      <!-- Bottom Player -->
      <div class="flex items-center justify-between rounded-lg bg-[#1f1e1b] border border-white/10 px-3.5 py-2">
        <div>
          <div class="text-sm font-bold text-white flex items-center gap-2">
            <span>{bottomPlayer.username}</span>
            <span class="text-xs font-normal text-stone-400">({bottomPlayer.rating})</span>
          </div>
          <CapturedPieces {fen} color={orientation} />
        </div>
        <Clock timeMs={bottomTimeMs} active={bottomActive} />
      </div>
    </div>

    <!-- Right Sidebar -->
    <div class="flex flex-col gap-3 rounded-xl bg-[#1f1e1b] border border-white/10 p-4 h-[640px]">
      {#if incomingDrawOffer && !gameOver}
        <div class="rounded-lg bg-amber-500/15 border border-amber-500/30 p-3 text-center space-y-2">
          <div class="text-xs font-bold text-amber-200">Opponent offered a draw</div>
          <div class="flex gap-2 justify-center">
            <button
              type="button"
              onclick={() => socket?.emit('game:draw_respond', { gameId, accept: true })}
              class="rounded bg-[#81b64c] px-3 py-1 text-xs font-bold text-[#161512] cursor-pointer"
            >
              Accept
            </button>
            <button
              type="button"
              onclick={() => {
                incomingDrawOffer = false;
                socket?.emit('game:draw_respond', { gameId, accept: false });
              }}
              class="rounded bg-[#262421] px-3 py-1 text-xs font-semibold text-white cursor-pointer"
            >
              Decline
            </button>
          </div>
        </div>
      {/if}

      {#if gameOver}
        <div class="rounded-lg bg-[#81b64c]/15 border border-[#81b64c]/40 p-3.5 text-center space-y-2.5">
          <div class="text-base font-extrabold text-white">{gameOver.result}</div>
          <div class="text-xs text-stone-300 capitalize">Ended by {gameOver.termination}</div>
          {#if gameOver.whiteDelta !== 0 || gameOver.blackDelta !== 0}
            <div class="text-xs text-stone-400">
              Rating change: {yourColor === 'w'
                ? `${gameOver.whiteDelta >= 0 ? '+' : ''}${gameOver.whiteDelta}`
                : `${gameOver.blackDelta >= 0 ? '+' : ''}${gameOver.blackDelta}`}
            </div>
          {/if}
          <div class="flex flex-wrap gap-2 justify-center pt-1">
            <button
              type="button"
              onclick={() => socket?.emit('game:rematch', { gameId })}
              class="rounded-lg bg-[#81b64c] px-3 py-1.5 text-xs font-bold text-[#161512] cursor-pointer"
            >
              {rematchOffered ? 'Accept Rematch' : 'Rematch'}
            </button>
            {#if gameOver.savedGameId}
              <a
                href={`/analysis?gameId=${gameOver.savedGameId}`}
                class="inline-flex items-center gap-1 rounded-lg bg-[#262421] px-3 py-1.5 text-xs font-semibold text-white hover:bg-[#312e2b]"
              >
                <Microscope class="w-3.5 h-3.5" />
                Analyze
              </a>
            {/if}
            <button
              type="button"
              onclick={() => (lobbyState = 'idle')}
              class="rounded-lg bg-[#262421] px-3 py-1.5 text-xs font-semibold text-stone-300 hover:bg-[#312e2b] cursor-pointer"
            >
              Lobby
            </button>
          </div>
        </div>
      {/if}

      <MoveList
        moves={moveHistory}
        currentIndex={viewIndex}
        onSelect={(idx) => (viewIndex = idx)}
      />

      <div class="grid grid-cols-3 gap-2 pt-1">
        <button
          type="button"
          onclick={() => (orientation = orientation === 'w' ? 'b' : 'w')}
          class="flex flex-col items-center justify-center gap-1 rounded-lg bg-[#262421] hover:bg-[#312e2b] py-2 text-[11px] text-stone-300 cursor-pointer"
        >
          <RotateCw class="w-4 h-4" />
          <span>Flip</span>
        </button>

        <button
          type="button"
          disabled={Boolean(gameOver) || moveHistory.length < 2}
          onclick={() => socket?.emit('game:draw_offer', { gameId })}
          class="flex flex-col items-center justify-center gap-1 rounded-lg bg-[#262421] hover:bg-[#312e2b] disabled:opacity-40 py-2 text-[11px] text-stone-300 cursor-pointer"
        >
          <Handshake class="w-4 h-4" />
          <span>Draw</span>
        </button>

        {#if moveHistory.length < 2 && !gameOver}
          <button
            type="button"
            onclick={() => socket?.emit('game:abort', { gameId })}
            class="flex flex-col items-center justify-center gap-1 rounded-lg bg-[#262421] hover:bg-rose-500/20 py-2 text-[11px] text-stone-300 cursor-pointer"
          >
            <X class="w-4 h-4" />
            <span>Abort</span>
          </button>
        {:else}
          <button
            type="button"
            disabled={Boolean(gameOver)}
            onclick={() => socket?.emit('game:resign', { gameId })}
            class="flex flex-col items-center justify-center gap-1 rounded-lg bg-[#262421] hover:bg-rose-500/20 disabled:opacity-40 py-2 text-[11px] text-stone-300 cursor-pointer"
          >
            <Flag class="w-4 h-4" />
            <span>Resign</span>
          </button>
        {/if}
      </div>
    </div>
  </div>
{/if}
