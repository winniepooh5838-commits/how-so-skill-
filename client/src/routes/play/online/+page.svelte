<script lang="ts">
  import { onMount, onDestroy } from 'svelte';
  import { page } from '$app/state';
  import type { RealtimeChannel } from '@supabase/supabase-js';
  import { Chess } from 'chess.js';
  import ChessBoard from '#lib/components/ChessBoard.svelte';
  import MoveList from '#lib/components/MoveList.svelte';
  import CapturedPieces from '#lib/components/CapturedPieces.svelte';
  import Clock from '#lib/components/Clock.svelte';
  import { TIME_CONTROLS } from '#lib/config';
  import { supabase, isSupabaseConfigured, calculateElo, getTimeCategory } from '#lib/supabase';
  import { auth } from '#lib/stores/auth.svelte';
  import { prefs } from '#lib/stores/preferences.svelte';
  import { playChessSound } from '#lib/utils/sound';
  import Icons8 from '#lib/components/Icons8.svelte';

  type LobbyState = 'idle' | 'searching' | 'waiting_challenge' | 'playing';

  interface PlayerSummary {
    clientId: string;
    userId?: string;
    username: string;
    rating: number;
  }

  const myClientId =
    typeof crypto !== 'undefined' && crypto.randomUUID
      ? crypto.randomUUID().slice(0, 12)
      : Math.random().toString(36).slice(2, 12);

  let lobbyState = $state<LobbyState>('idle');
  let selectedTimeControl = $state('5+0');
  let challengeCode = $state('');
  let challengeError = $state('');
  let copied = $state(false);

  let queueChannel: RealtimeChannel | null = null;
  let challengeChannel: RealtimeChannel | null = null;
  let gameChannel: RealtimeChannel | null = null;

  // Active game state
  let gameId = $state('');
  let yourColor = $state<'w' | 'b'>('w');
  let orientation = $state<'w' | 'b'>('w');
  let chess = new Chess();
  let fen = $state(chess.fen());
  let turn = $state<'w' | 'b'>('w');
  let moveHistory = $state<string[]>([]);
  let fenHistory = $state<string[]>([chess.fen()]);
  let viewIndex = $state(-1);
  let lastMove = $state<{ from: string; to: string } | null>(null);

  let whitePlayer = $state<PlayerSummary>({ clientId: '', username: 'White', rating: 1200 });
  let blackPlayer = $state<PlayerSummary>({ clientId: '', username: 'Black', rating: 1200 });
  let whiteTimeMs = $state(300000);
  let blackTimeMs = $state(300000);
  let incrementMs = $state(0);
  let incomingDrawOffer = $state(false);
  let myRematchVote = $state(false);
  let oppRematchVote = $state(false);
  let gameOver = $state<{
    result: string;
    termination: string;
    ratingDelta: number;
    savedGameId?: string;
  } | null>(null);

  let clockInterval: ReturnType<typeof setInterval> | null = null;
  let lastLocalTick = Date.now();

  const displayFen = $derived(
    viewIndex >= 0 && viewIndex < moveHistory.length ? fenHistory[viewIndex + 1] : fen
  );
  const isViewingLatest = $derived(viewIndex === -1 || viewIndex === moveHistory.length - 1);

  function getMyRating(tc: string): number {
    if (!auth.user) return 1200;
    const cat = getTimeCategory(tc);
    if (cat === 'bullet') return auth.user.bulletRating;
    if (cat === 'rapid') return auth.user.rapidRating;
    return auth.user.blitzRating;
  }

  function getMySummary(tc: string): PlayerSummary {
    return {
      clientId: myClientId,
      userId: auth.user?.id,
      username: auth.displayName,
      rating: getMyRating(tc)
    };
  }

  function parseTimeControl(tc: string): { baseMs: number; incMs: number } {
    const [m, i] = tc.split('+');
    return {
      baseMs: Math.max(1, Number(m) || 5) * 60 * 1000,
      incMs: Math.max(0, Number(i) || 0) * 1000
    };
  }

  function cleanupChannels() {
    if (queueChannel && supabase) {
      void supabase.removeChannel(queueChannel);
      queueChannel = null;
    }
    if (challengeChannel && supabase) {
      void supabase.removeChannel(challengeChannel);
      challengeChannel = null;
    }
    if (gameChannel && supabase) {
      void supabase.removeChannel(gameChannel);
      gameChannel = null;
    }
  }

  function stopLocalClock() {
    if (clockInterval) {
      clearInterval(clockInterval);
      clockInterval = null;
    }
  }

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
      if (turn === 'w') {
        whiteTimeMs = Math.max(0, whiteTimeMs - dt);
        if (whiteTimeMs === 0 && yourColor === 'w') {
          void broadcastAndFinish('0-1', 'timeout');
        }
      } else {
        blackTimeMs = Math.max(0, blackTimeMs - dt);
        if (blackTimeMs === 0 && yourColor === 'b') {
          void broadcastAndFinish('1-0', 'timeout');
        }
      }
    }, 100);
  }

  async function persistAndFinish(result: '1-0' | '0-1' | '1/2-1/2' | '*', termination: string) {
    if (gameOver) return;
    stopLocalClock();

    let ratingDelta = 0;
    const isRated =
      result !== '*' &&
      moveHistory.length >= 2 &&
      Boolean(whitePlayer.userId && blackPlayer.userId) &&
      whitePlayer.userId !== blackPlayer.userId;

    if (isRated && auth.user && supabase) {
      const oppRating = yourColor === 'w' ? blackPlayer.rating : whitePlayer.rating;
      const myScore: 1 | 0.5 | 0 =
        result === '1/2-1/2'
          ? 0.5
          : (yourColor === 'w' && result === '1-0') || (yourColor === 'b' && result === '0-1')
            ? 1
            : 0;
      const cat = getTimeCategory(selectedTimeControl);
      const myCurrent = getMyRating(selectedTimeControl);
      const { newRatingA, deltaA } = calculateElo(myCurrent, oppRating, myScore);
      ratingDelta = deltaA;

      const col =
        cat === 'bullet' ? 'bullet_rating' : cat === 'rapid' ? 'rapid_rating' : 'blitz_rating';
      await supabase.from('profiles').update({ [col]: newRatingA }).eq('id', auth.user.id);
      await auth.refreshMe();
    }

    let savedGameId: string | undefined;
    // White persists the game record to avoid duplicate rows
    if (yourColor === 'w' && supabase) {
      const { data } = await supabase
        .from('games')
        .insert({
          white_id: whitePlayer.userId ?? null,
          black_id: blackPlayer.userId ?? null,
          white_name: whitePlayer.username,
          black_name: blackPlayer.username,
          white_rating: whitePlayer.rating,
          black_rating: blackPlayer.rating,
          time_control: selectedTimeControl,
          category: getTimeCategory(selectedTimeControl),
          result,
          termination,
          pgn: chess.pgn(),
          final_fen: chess.fen(),
          moves_count: moveHistory.length
        })
        .select('id')
        .single();
      savedGameId = data?.id;
    }

    gameOver = { result, termination, ratingDelta, savedGameId };
    incomingDrawOffer = false;
    playChessSound('gameover', prefs.soundEnabled);
  }

  async function broadcastAndFinish(result: '1-0' | '0-1' | '1/2-1/2' | '*', termination: string) {
    if (gameOver) return;
    await gameChannel?.send({
      type: 'broadcast',
      event: 'game_over',
      payload: { result, termination }
    });
    await persistAndFinish(result, termination);
  }

  function enterGame(
    newGameId: string,
    white: PlayerSummary,
    black: PlayerSummary,
    tc: string
  ) {
    cleanupChannels();
    if (!supabase) return;

    const { baseMs, incMs } = parseTimeControl(tc);
    gameId = newGameId;
    selectedTimeControl = tc;
    whitePlayer = white;
    blackPlayer = black;
    yourColor = white.clientId === myClientId ? 'w' : 'b';
    orientation = yourColor;
    chess = new Chess();
    fen = chess.fen();
    turn = 'w';
    moveHistory = [];
    fenHistory = [fen];
    viewIndex = -1;
    lastMove = null;
    whiteTimeMs = baseMs;
    blackTimeMs = baseMs;
    incrementMs = incMs;
    incomingDrawOffer = false;
    myRematchVote = false;
    oppRematchVote = false;
    gameOver = null;
    lobbyState = 'playing';

    gameChannel = supabase.channel(`game:${newGameId}`, {
      config: { broadcast: { self: false } }
    });

    gameChannel
      .on('broadcast', { event: 'move' }, ({ payload }) => {
        if (gameOver) return;
        try {
          const m = chess.move({
            from: payload.from,
            to: payload.to,
            promotion: payload.promotion || 'q'
          });
          if (!m) return;
          fen = chess.fen();
          turn = chess.turn();
          whiteTimeMs = payload.whiteTimeMs;
          blackTimeMs = payload.blackTimeMs;
          lastLocalTick = Date.now();
          lastMove = { from: m.from, to: m.to };
          moveHistory = [...moveHistory, m.san];
          fenHistory = [...fenHistory, fen];
          viewIndex = moveHistory.length - 1;
          incomingDrawOffer = false;

          if (chess.inCheck()) playChessSound('check', prefs.soundEnabled);
          else if (m.san.startsWith('O-O')) playChessSound('castle', prefs.soundEnabled);
          else if (m.captured) playChessSound('capture', prefs.soundEnabled);
          else playChessSound('move', prefs.soundEnabled);

          if (chess.isGameOver()) {
            const mover = m.color;
            if (chess.isCheckmate()) {
              void persistAndFinish(mover === 'w' ? '1-0' : '0-1', 'checkmate');
            } else if (chess.isStalemate()) {
              void persistAndFinish('1/2-1/2', 'stalemate');
            } else if (chess.isThreefoldRepetition()) {
              void persistAndFinish('1/2-1/2', 'repetition');
            } else if (chess.isInsufficientMaterial()) {
              void persistAndFinish('1/2-1/2', 'insufficient');
            } else {
              void persistAndFinish('1/2-1/2', 'draw');
            }
          }
        } catch {
          // ignore
        }
      })
      .on('broadcast', { event: 'draw_offer' }, () => {
        if (!gameOver) incomingDrawOffer = true;
      })
      .on('broadcast', { event: 'draw_decline' }, () => {
        incomingDrawOffer = false;
      })
      .on('broadcast', { event: 'game_over' }, ({ payload }) => {
        void persistAndFinish(payload.result, payload.termination);
      })
      .on('broadcast', { event: 'rematch' }, () => {
        oppRematchVote = true;
        if (myRematchVote) {
          // Swap colors for rematch
          enterGame(
            `${newGameId}_r`,
            blackPlayer,
            whitePlayer,
            selectedTimeControl
          );
        }
      })
      .subscribe();

    playChessSound('move', prefs.soundEnabled);
    startLocalClock();
  }

  function joinQueue() {
    if (!supabase) return;
    cleanupChannels();
    challengeError = '';
    lobbyState = 'searching';

    const me = { ...getMySummary(selectedTimeControl), joinedAt: Date.now() };
    queueChannel = supabase.channel(`matchmaking:${selectedTimeControl}`, {
      config: {
        presence: { key: myClientId },
        broadcast: { self: false }
      }
    });

    queueChannel
      .on('presence', { event: 'sync' }, () => {
        if (lobbyState !== 'searching' || !queueChannel) return;
        const state = queueChannel.presenceState<{
          clientId: string;
          userId?: string;
          username: string;
          rating: number;
          joinedAt: number;
        }>();
        const waiting = Object.values(state)
          .flat()
          .sort((a, b) => a.joinedAt - b.joinedAt || a.clientId.localeCompare(b.clientId));

        if (waiting.length >= 2 && waiting[0].clientId === myClientId) {
          const opp = waiting[1];
          const newGameId = crypto.randomUUID().slice(0, 12);
          const p1White = Math.random() < 0.5;
          const white = p1White ? me : opp;
          const black = p1White ? opp : me;

          void queueChannel.send({
            type: 'broadcast',
            event: 'match_found',
            payload: {
              targetId: opp.clientId,
              gameId: newGameId,
              white,
              black,
              timeControl: selectedTimeControl
            }
          });
          enterGame(newGameId, white, black, selectedTimeControl);
        }
      })
      .on('broadcast', { event: 'match_found' }, ({ payload }) => {
        if (payload.targetId === myClientId && lobbyState === 'searching') {
          enterGame(payload.gameId, payload.white, payload.black, payload.timeControl);
        }
      })
      .subscribe(async (status) => {
        if (status === 'SUBSCRIBED') {
          await queueChannel?.track(me);
        }
      });
  }

  function leaveQueue() {
    cleanupChannels();
    lobbyState = 'idle';
  }

  function createChallenge() {
    if (!supabase) return;
    cleanupChannels();
    challengeError = '';
    const code = crypto.randomUUID().slice(0, 8);
    challengeCode = code;
    lobbyState = 'waiting_challenge';

    const me = getMySummary(selectedTimeControl);
    challengeChannel = supabase.channel(`challenge:${code}`, {
      config: { broadcast: { self: false } }
    });

    challengeChannel
      .on('broadcast', { event: 'challenge_accepted' }, ({ payload }) => {
        if (lobbyState !== 'waiting_challenge') return;
        const p1White = Math.random() < 0.5;
        const white = p1White ? me : payload.joiner;
        const black = p1White ? payload.joiner : me;
        const newGameId = `c_${code}`;

        void challengeChannel?.send({
          type: 'broadcast',
          event: 'challenge_start',
          payload: { gameId: newGameId, white, black, timeControl: selectedTimeControl }
        });
        enterGame(newGameId, white, black, selectedTimeControl);
      })
      .subscribe();
  }

  function joinChallenge(code: string) {
    if (!supabase) return;
    cleanupChannels();
    const me = getMySummary(selectedTimeControl);
    challengeChannel = supabase.channel(`challenge:${code}`, {
      config: { broadcast: { self: false } }
    });

    challengeChannel
      .on('broadcast', { event: 'challenge_start' }, ({ payload }) => {
        enterGame(payload.gameId, payload.white, payload.black, payload.timeControl);
      })
      .subscribe(async (status) => {
        if (status === 'SUBSCRIBED') {
          await challengeChannel?.send({
            type: 'broadcast',
            event: 'challenge_accepted',
            payload: { joiner: me }
          });
        }
      });
  }

  onMount(() => {
    const tcParam = page.url.searchParams.get('tc');
    if (tcParam && TIME_CONTROLS.some((t) => t.value === tcParam)) {
      selectedTimeControl = tcParam;
    }
    const code = page.url.searchParams.get('challenge');
    if (code && supabase) {
      joinChallenge(code);
    }
  });

  onDestroy(() => {
    stopLocalClock();
    cleanupChannels();
  });

  function copyInviteLink() {
    const url = `${window.location.origin}/play/online?challenge=${challengeCode}`;
    void navigator.clipboard.writeText(url);
    copied = true;
    setTimeout(() => (copied = false), 2000);
  }

  function handleMove(from: string, to: string, promotion?: string) {
    if (gameOver || !isViewingLatest || chess.turn() !== yourColor) return;

    try {
      const m = chess.move({ from, to, promotion: promotion || 'q' });
      if (!m) return;

      if (moveHistory.length > 0) {
        if (m.color === 'w') whiteTimeMs += incrementMs;
        else blackTimeMs += incrementMs;
      }

      fen = chess.fen();
      turn = chess.turn();
      lastLocalTick = Date.now();
      lastMove = { from: m.from, to: m.to };
      moveHistory = [...moveHistory, m.san];
      fenHistory = [...fenHistory, fen];
      viewIndex = moveHistory.length - 1;
      incomingDrawOffer = false;

      if (chess.inCheck()) playChessSound('check', prefs.soundEnabled);
      else if (m.san.startsWith('O-O')) playChessSound('castle', prefs.soundEnabled);
      else if (m.captured) playChessSound('capture', prefs.soundEnabled);
      else playChessSound('move', prefs.soundEnabled);

      void gameChannel?.send({
        type: 'broadcast',
        event: 'move',
        payload: {
          from: m.from,
          to: m.to,
          promotion: m.promotion,
          whiteTimeMs: Math.round(whiteTimeMs),
          blackTimeMs: Math.round(blackTimeMs)
        }
      });

      if (chess.isGameOver()) {
        if (chess.isCheckmate()) {
          void persistAndFinish(m.color === 'w' ? '1-0' : '0-1', 'checkmate');
        } else if (chess.isStalemate()) {
          void persistAndFinish('1/2-1/2', 'stalemate');
        } else if (chess.isThreefoldRepetition()) {
          void persistAndFinish('1/2-1/2', 'repetition');
        } else if (chess.isInsufficientMaterial()) {
          void persistAndFinish('1/2-1/2', 'insufficient');
        } else {
          void persistAndFinish('1/2-1/2', 'draw');
        }
      }
    } catch {
      playChessSound('illegal', prefs.soundEnabled);
    }
  }

  function voteRematch() {
    myRematchVote = true;
    void gameChannel?.send({ type: 'broadcast', event: 'rematch', payload: {} });
    if (oppRematchVote) {
      enterGame(`${gameId}_r`, blackPlayer, whitePlayer, selectedTimeControl);
    }
  }

  const topPlayer = $derived(orientation === 'w' ? blackPlayer : whitePlayer);
  const bottomPlayer = $derived(orientation === 'w' ? whitePlayer : blackPlayer);
  const topTimeMs = $derived(orientation === 'w' ? blackTimeMs : whiteTimeMs);
  const bottomTimeMs = $derived(orientation === 'w' ? whiteTimeMs : blackTimeMs);
  const topActive = $derived(!gameOver && moveHistory.length > 0 && turn !== orientation);
  const bottomActive = $derived(!gameOver && moveHistory.length > 0 && turn === orientation);
</script>

{#if lobbyState !== 'playing'}
  <div class="mx-auto max-w-2xl rounded-2xl bg-[#111111] border border-white/10 p-6 md:p-8 space-y-6 shadow-xl">
    <div class="flex items-center justify-between">
      <div>
        <h1 class="text-2xl font-extrabold text-white flex items-center gap-2.5">
          <Icons8 name="sword" color="ebbbff" size={24} />
          Play Online
        </h1>
        <p class="text-xs text-stone-400 mt-1">
          {isSupabaseConfigured
            ? `Ready as ${auth.displayName} (Supabase Realtime)`
            : 'Supabase env vars not configured yet'}
        </p>
      </div>
      <span class="h-2.5 w-2.5 rounded-full {isSupabaseConfigured ? 'bg-[#ebbbff]' : 'bg-rose-500'}"></span>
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
              ? 'bg-[#ebbbff]/15 border-[#ebbbff] text-white'
              : 'bg-[#181818] border-white/5 text-stone-300 hover:bg-[#222222]'}"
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
          disabled={!isSupabaseConfigured}
          onclick={joinQueue}
          class="rounded-xl bg-[#ebbbff] hover:bg-[#f2d1ff] disabled:opacity-40 py-3.5 font-extrabold text-[#0a0a0a] transition cursor-pointer"
        >
          Find Match ({selectedTimeControl})
        </button>
        <button
          type="button"
          disabled={!isSupabaseConfigured}
          onclick={createChallenge}
          class="flex items-center justify-center gap-2 rounded-xl bg-[#181818] hover:bg-[#222222] disabled:opacity-40 border border-white/10 py-3.5 font-bold text-white transition cursor-pointer"
        >
          <Icons8 name="link" color="ebbbff" size={16} />
          Play a Friend
        </button>
      </div>
    {:else if lobbyState === 'searching'}
      <div class="rounded-xl bg-[#181818] border border-[#ebbbff]/30 p-5 text-center space-y-3">
        <div class="text-sm font-bold text-white animate-pulse">
          Searching for a {selectedTimeControl} opponent...
        </div>
        <button
          type="button"
          onclick={leaveQueue}
          class="inline-flex items-center gap-1.5 rounded-lg bg-rose-500/20 hover:bg-rose-500/30 px-4 py-2 text-xs font-semibold text-rose-300 cursor-pointer"
        >
          <Icons8 name="delete-sign" color="fda4af" size={14} />
          Cancel Search
        </button>
      </div>
    {:else if lobbyState === 'waiting_challenge'}
      <div class="rounded-xl bg-[#181818] border border-[#ebbbff]/30 p-5 space-y-3">
        <div class="text-sm font-bold text-white">Share this invite link with a friend:</div>
        <div class="flex items-center gap-2">
          <input
            type="text"
            readonly
            value={`${typeof window !== 'undefined' ? window.location.origin : ''}/play/online?challenge=${challengeCode}`}
            class="flex-1 rounded-lg bg-[#0a0a0a] border border-white/10 px-3 py-2 text-xs text-stone-300 font-mono"
          />
          <button
            type="button"
            onclick={copyInviteLink}
            class="flex items-center gap-1.5 rounded-lg bg-[#ebbbff] px-3 py-2 text-xs font-bold text-[#0a0a0a] cursor-pointer"
          >
            {#if copied}
              <Icons8 name="checkmark" color="111111" size={14} />
              Copied
            {:else}
              <Icons8 name="copy" color="111111" size={14} />
              Copy
            {/if}
          </button>
        </div>
        <button
          type="button"
          onclick={leaveQueue}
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
      <div class="flex items-center justify-between rounded-lg bg-[#111111] border border-white/10 px-3.5 py-2">
        <div>
          <div class="text-sm font-bold text-white flex items-center gap-2">
            <span>{topPlayer.username}</span>
            <span class="text-xs font-normal text-stone-400">({topPlayer.rating})</span>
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

      <div class="flex items-center justify-between rounded-lg bg-[#111111] border border-white/10 px-3.5 py-2">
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
    <div class="flex flex-col gap-3 rounded-xl bg-[#111111] border border-white/10 p-4 h-[640px]">
      {#if incomingDrawOffer && !gameOver}
        <div class="rounded-lg bg-amber-500/15 border border-amber-500/30 p-3 text-center space-y-2">
          <div class="text-xs font-bold text-amber-200">Opponent offered a draw</div>
          <div class="flex gap-2 justify-center">
            <button
              type="button"
              onclick={() => void broadcastAndFinish('1/2-1/2', 'draw')}
              class="rounded bg-[#ebbbff] px-3 py-1 text-xs font-bold text-[#0a0a0a] cursor-pointer"
            >
              Accept
            </button>
            <button
              type="button"
              onclick={() => {
                incomingDrawOffer = false;
                void gameChannel?.send({ type: 'broadcast', event: 'draw_decline', payload: {} });
              }}
              class="rounded bg-[#181818] px-3 py-1 text-xs font-semibold text-white cursor-pointer"
            >
              Decline
            </button>
          </div>
        </div>
      {/if}

      {#if gameOver}
        <div class="rounded-lg bg-[#ebbbff]/15 border border-[#ebbbff]/40 p-3.5 text-center space-y-2.5">
          <div class="text-base font-extrabold text-white">{gameOver.result}</div>
          <div class="text-xs text-stone-300 capitalize">Ended by {gameOver.termination}</div>
          {#if gameOver.ratingDelta !== 0}
            <div class="text-xs text-stone-400">
              Rating change: {gameOver.ratingDelta >= 0 ? `+${gameOver.ratingDelta}` : gameOver.ratingDelta}
            </div>
          {/if}
          <div class="flex flex-wrap gap-2 justify-center pt-1">
            <button
              type="button"
              onclick={voteRematch}
              class="rounded-lg bg-[#ebbbff] px-3 py-1.5 text-xs font-bold text-[#0a0a0a] cursor-pointer"
            >
              {oppRematchVote ? 'Accept Rematch' : myRematchVote ? 'Waiting...' : 'Rematch'}
            </button>
            <a
              href={`/analysis?pgn=${encodeURIComponent(chess.pgn())}`}
              class="inline-flex items-center gap-1 rounded-lg bg-[#181818] px-3 py-1.5 text-xs font-semibold text-white hover:bg-[#222222]"
            >
              <Icons8 name="microscope" color="e5e5e5" size={14} />
              Analyze
            </a>
            <button
              type="button"
              onclick={() => {
                cleanupChannels();
                lobbyState = 'idle';
              }}
              class="rounded-lg bg-[#181818] px-3 py-1.5 text-xs font-semibold text-stone-300 hover:bg-[#222222] cursor-pointer"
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
          class="flex flex-col items-center justify-center gap-1 rounded-lg bg-[#181818] hover:bg-[#222222] py-2 text-[11px] text-stone-300 cursor-pointer"
        >
          <Icons8 name="synchronize" color="d4d4d4" size={16} />
          <span>Flip</span>
        </button>

        <button
          type="button"
          disabled={Boolean(gameOver) || moveHistory.length < 2}
          onclick={() => void gameChannel?.send({ type: 'broadcast', event: 'draw_offer', payload: {} })}
          class="flex flex-col items-center justify-center gap-1 rounded-lg bg-[#181818] hover:bg-[#222222] disabled:opacity-40 py-2 text-[11px] text-stone-300 cursor-pointer"
        >
          <Icons8 name="handshake" color="d4d4d4" size={16} />
          <span>Draw</span>
        </button>

        {#if moveHistory.length < 2 && !gameOver}
          <button
            type="button"
            onclick={() => void broadcastAndFinish('*', 'aborted')}
            class="flex flex-col items-center justify-center gap-1 rounded-lg bg-[#181818] hover:bg-rose-500/20 py-2 text-[11px] text-stone-300 cursor-pointer"
          >
            <Icons8 name="delete-sign" color="d4d4d4" size={16} />
            <span>Abort</span>
          </button>
        {:else}
          <button
            type="button"
            disabled={Boolean(gameOver)}
            onclick={() => void broadcastAndFinish(yourColor === 'w' ? '0-1' : '1-0', 'resignation')}
            class="flex flex-col items-center justify-center gap-1 rounded-lg bg-[#181818] hover:bg-rose-500/20 disabled:opacity-40 py-2 text-[11px] text-stone-300 cursor-pointer"
          >
            <Icons8 name="flag" color="d4d4d4" size={16} />
            <span>Resign</span>
          </button>
        {/if}
      </div>
    </div>
  </div>
{/if}
