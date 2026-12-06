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
  type RightTab = 'new' | 'games' | 'players';

  interface PlayerSummary {
    clientId: string;
    userId?: string;
    username: string;
    rating: number;
  }

  interface RecentGameRow {
    id: string;
    white_name: string;
    black_name: string;
    result: string;
    time_control: string;
    pgn: string;
  }

  interface TopPlayerRow {
    username: string;
    blitz_rating: number;
    avatar_color: string;
  }

  const myClientId =
    typeof crypto !== 'undefined' && crypto.randomUUID
      ? crypto.randomUUID().slice(0, 12)
      : Math.random().toString(36).slice(2, 12);

  let lobbyState = $state<LobbyState>('idle');
  let rightTab = $state<RightTab>('new');
  let showTcPicker = $state(false);
  let selectedTimeControl = $state('10+0');
  let challengeCode = $state('');
  let challengeError = $state('');
  let copied = $state(false);

  let recentGames = $state<RecentGameRow[]>([]);
  let topPlayers = $state<TopPlayerRow[]>([]);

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
  let whiteTimeMs = $state(600000);
  let blackTimeMs = $state(600000);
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
  const selectedTcInfo = $derived(
    TIME_CONTROLS.find((t) => t.value === selectedTimeControl) ?? TIME_CONTROLS[5]
  );
  const previewMs = $derived(parseTimeControl(selectedTimeControl).baseMs);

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
          enterGame(`${newGameId}_r`, blackPlayer, whitePlayer, selectedTimeControl);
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

  onMount(async () => {
    const tcParam = page.url.searchParams.get('tc');
    if (tcParam && TIME_CONTROLS.some((t) => t.value === tcParam)) {
      selectedTimeControl = tcParam;
    }
    const code = page.url.searchParams.get('challenge');
    if (code && supabase) {
      joinChallenge(code);
    }

    if (supabase) {
      const [gRes, pRes] = await Promise.all([
        supabase
          .from('games')
          .select('id, white_name, black_name, result, time_control, pgn')
          .order('created_at', { ascending: false })
          .limit(10),
        supabase
          .from('profiles')
          .select('username, blitz_rating, avatar_color')
          .order('blitz_rating', { ascending: false })
          .limit(10)
      ]);
      if (gRes.data) recentGames = gRes.data;
      if (pRes.data) topPlayers = pRes.data;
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

<div class="mx-auto max-w-6xl grid grid-cols-1 lg:grid-cols-[1fr_360px] gap-6 items-start">
  <!-- Left Column: Chessboard (Preview in Lobby, Live in Game) -->
  <div class="w-full max-w-[600px] mx-auto space-y-2.5">
    <!-- Top Player Bar -->
    <div class="flex items-center justify-between rounded-lg bg-[#111111] px-3.5 py-2">
      <div class="flex items-center gap-2.5">
        <div class="h-7 w-7 rounded-md bg-[#181818] flex items-center justify-center shrink-0">
          <Icons8 name="user--v1" color="a3a3a3" size={16} />
        </div>
        <div>
          {#if lobbyState === 'playing'}
            <div class="text-sm font-bold text-white flex items-center gap-2">
              <span>{topPlayer.username}</span>
              <span class="text-xs font-normal text-neutral-400">({topPlayer.rating})</span>
            </div>
            <CapturedPieces {fen} color={orientation === 'w' ? 'b' : 'w'} />
          {:else}
            <div class="text-sm font-semibold text-neutral-300">Opponent</div>
          {/if}
        </div>
      </div>
      <Clock timeMs={lobbyState === 'playing' ? topTimeMs : previewMs} active={topActive} />
    </div>

    <!-- Board -->
    <ChessBoard
      fen={lobbyState === 'playing' ? displayFen : new Chess().fen()}
      orientation={lobbyState === 'playing' ? orientation : 'w'}
      playerColor={lobbyState === 'playing' ? yourColor : 'w'}
      interactive={lobbyState === 'playing' && !gameOver && isViewingLatest}
      allowPremove={lobbyState === 'playing' && !gameOver && isViewingLatest}
      lastMove={lobbyState === 'playing' ? lastMove : null}
      onMove={handleMove}
    />

    <!-- Bottom Player Bar -->
    <div class="flex items-center justify-between rounded-lg bg-[#111111] px-3.5 py-2">
      <div class="flex items-center gap-2.5">
        <div
          class="h-7 w-7 rounded-md flex items-center justify-center text-xs font-bold text-[#0a0a0a] shrink-0"
          style="background-color: {auth.user?.avatarColor ?? '#ebbbff'}"
        >
          {auth.displayName[0].toUpperCase()}
        </div>
        <div>
          {#if lobbyState === 'playing'}
            <div class="text-sm font-bold text-white flex items-center gap-2">
              <span>{bottomPlayer.username}</span>
              <span class="text-xs font-normal text-neutral-400">({bottomPlayer.rating})</span>
            </div>
            <CapturedPieces {fen} color={orientation} />
          {:else}
            <div class="text-sm font-bold text-white flex items-center gap-2">
              <span>{auth.displayName}</span>
              <span class="text-xs font-normal text-neutral-400">({getMyRating(selectedTimeControl)})</span>
            </div>
          {/if}
        </div>
      </div>
      <Clock timeMs={lobbyState === 'playing' ? bottomTimeMs : previewMs} active={bottomActive} />
    </div>
  </div>

  <!-- Right Column: Chess.com-style Tabbed Panel -->
  <div class="flex flex-col rounded-xl bg-[#111111] overflow-hidden h-[660px]">
    {#if lobbyState !== 'playing'}
      <!-- 3-Tab Header -->
      <div class="grid grid-cols-3 bg-[#161616]">
        <button
          type="button"
          onclick={() => (rightTab = 'new')}
          class="flex flex-col items-center justify-center gap-1 py-3 text-xs font-semibold transition cursor-pointer {rightTab === 'new'
            ? 'bg-[#111111] text-white'
            : 'text-neutral-400 hover:text-white'}"
        >
          <Icons8 name="plus-math" color={rightTab === 'new' ? 'ffffff' : 'a3a3a3'} size={16} />
          <span>New Game</span>
        </button>
        <button
          type="button"
          onclick={() => (rightTab = 'games')}
          class="flex flex-col items-center justify-center gap-1 py-3 text-xs font-semibold transition cursor-pointer {rightTab === 'games'
            ? 'bg-[#111111] text-white'
            : 'text-neutral-400 hover:text-white'}"
        >
          <Icons8 name="sword" color={rightTab === 'games' ? 'ffffff' : 'a3a3a3'} size={16} />
          <span>Games</span>
        </button>
        <button
          type="button"
          onclick={() => (rightTab = 'players')}
          class="flex flex-col items-center justify-center gap-1 py-3 text-xs font-semibold transition cursor-pointer {rightTab === 'players'
            ? 'bg-[#111111] text-white'
            : 'text-neutral-400 hover:text-white'}"
        >
          <Icons8 name="conference-call" color={rightTab === 'players' ? 'ffffff' : 'a3a3a3'} size={16} />
          <span>Players</span>
        </button>
      </div>

      <!-- Tab Content -->
      <div class="flex-1 flex flex-col justify-between p-5 overflow-y-auto">
        {#if rightTab === 'new'}
          <div class="space-y-3">
            {#if challengeError}
              <div class="rounded-lg bg-rose-500/15 px-3 py-2 text-xs text-rose-300">
                {challengeError}
              </div>
            {/if}

            <!-- Time Control Selector Button -->
            <button
              type="button"
              disabled={lobbyState !== 'idle'}
              onclick={() => (showTcPicker = !showTcPicker)}
              class="w-full flex items-center justify-between rounded-xl bg-[#181818] hover:bg-[#202020] disabled:opacity-50 px-4 py-3 text-sm font-semibold text-white transition cursor-pointer"
            >
              <span class="flex items-center gap-2.5">
                <Icons8 name="lightning-bolt" color="ebbbff" size={16} />
                <span>{selectedTcInfo.label} ({selectedTcInfo.category})</span>
              </span>
              <span class="text-xs text-neutral-400">{showTcPicker ? '▲' : '▼'}</span>
            </button>

            {#if showTcPicker && lobbyState === 'idle'}
              <div class="grid grid-cols-3 gap-1.5 rounded-xl bg-[#161616] p-2">
                {#each TIME_CONTROLS as tc}
                  <button
                    type="button"
                    onclick={() => {
                      selectedTimeControl = tc.value;
                      showTcPicker = false;
                    }}
                    class="rounded-lg py-2 px-1.5 text-center transition cursor-pointer {selectedTimeControl === tc.value
                      ? 'bg-[#282828] text-white'
                      : 'bg-[#181818] text-neutral-300 hover:bg-[#222222]'}"
                  >
                    <div class="text-xs font-bold">{tc.label}</div>
                    <div class="text-[10px] text-neutral-400">{tc.category}</div>
                  </button>
                {/each}
              </div>
            {/if}

            {#if lobbyState === 'idle'}
              <button
                type="button"
                disabled={!isSupabaseConfigured}
                onclick={joinQueue}
                class="btn-primary w-full rounded-xl disabled:opacity-40 py-3.5 text-base font-extrabold cursor-pointer"
              >
                Start Game
              </button>

              <div class="space-y-2 pt-2">
                <button
                  type="button"
                  disabled={!isSupabaseConfigured}
                  onclick={createChallenge}
                  class="w-full flex items-center justify-center gap-2.5 rounded-xl bg-[#181818] hover:bg-[#222222] disabled:opacity-40 py-3 text-sm font-semibold text-neutral-200 transition cursor-pointer"
                >
                  <Icons8 name="handshake" filled={true} color="ffffff" size={17} />
                  <span>Play a Friend</span>
                </button>

                <a
                  href="/play/bot"
                  class="w-full flex items-center justify-center gap-2.5 rounded-xl bg-[#181818] hover:bg-[#222222] py-3 text-sm font-semibold text-neutral-200 transition"
                >
                  <Icons8 name="bot" filled={true} color="ffffff" size={17} />
                  <span>Play vs. Bots</span>
                </a>

                <a
                  href="/leaderboard"
                  class="w-full flex items-center justify-center gap-2.5 rounded-xl bg-[#181818] hover:bg-[#222222] py-3 text-sm font-semibold text-neutral-200 transition"
                >
                  <Icons8 name="trophy" filled={true} color="ffffff" size={17} />
                  <span>Leaderboard</span>
                </a>
              </div>
            {:else if lobbyState === 'searching'}
              <div class="rounded-xl bg-[#181818] p-5 text-center space-y-3">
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
              <div class="rounded-xl bg-[#181818] p-4 space-y-3">
                <div class="text-xs font-bold text-white">Share this invite link:</div>
                <div class="flex items-center gap-2">
                  <input
                    type="text"
                    readonly
                    value={`${typeof window !== 'undefined' ? window.location.origin : ''}/play/online?challenge=${challengeCode}`}
                    class="flex-1 rounded-lg bg-[#0a0a0a] px-3 py-2 text-xs text-stone-300 font-mono"
                  />
                  <button
                    type="button"
                    onclick={copyInviteLink}
                    class="btn-primary flex items-center gap-1.5 rounded-lg px-3 py-2 text-xs font-bold cursor-pointer"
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
                  class="text-xs text-neutral-400 hover:text-white underline cursor-pointer"
                >
                  Cancel challenge
                </button>
              </div>
            {/if}
          </div>

          <!-- Footer status -->
          <div class="flex items-center justify-between text-xs text-neutral-400 pt-4 border-t border-white/[0.06]">
            <span class="flex items-center gap-2">
              <span class="h-2 w-2 rounded-full {isSupabaseConfigured ? 'bg-[#ebbbff]' : 'bg-rose-500'}"></span>
              <span>{isSupabaseConfigured ? 'Matchmaking Ready' : 'Offline'}</span>
            </span>
            <span class="font-mono">{recentGames.length} recent games</span>
          </div>
        {:else if rightTab === 'games'}
          <div class="space-y-2">
            {#if recentGames.length === 0}
              <p class="text-xs text-neutral-500 py-6 text-center">No recent games yet.</p>
            {:else}
              {#each recentGames as g}
                <a
                  href={`/analysis?pgn=${encodeURIComponent(g.pgn)}`}
                  class="flex items-center justify-between rounded-lg bg-[#181818] hover:bg-[#222222] px-3 py-2.5 text-xs transition"
                >
                  <span class="text-neutral-200 truncate">{g.white_name} vs {g.black_name}</span>
                  <span class="font-mono text-[#ebbbff] shrink-0 ml-2">{g.result}</span>
                </a>
              {/each}
            {/if}
          </div>
        {:else}
          <div class="space-y-2">
            {#if topPlayers.length === 0}
              <p class="text-xs text-neutral-500 py-6 text-center">No registered players yet.</p>
            {:else}
              {#each topPlayers as p}
                <a
                  href={`/profile/${p.username}`}
                  class="flex items-center justify-between rounded-lg bg-[#181818] hover:bg-[#222222] px-3 py-2.5 text-xs transition"
                >
                  <span class="font-semibold text-white">{p.username}</span>
                  <span class="font-mono text-[#ebbbff]">{p.blitz_rating}</span>
                </a>
              {/each}
            {/if}
          </div>
        {/if}
      </div>
    {:else}
      <!-- Active Game Sidebar -->
      <div class="flex flex-col gap-3 p-4 h-full">
        {#if incomingDrawOffer && !gameOver}
          <div class="rounded-lg bg-amber-500/15 p-3 text-center space-y-2">
            <div class="text-xs font-bold text-amber-200">Opponent offered a draw</div>
            <div class="flex gap-2 justify-center">
              <button
                type="button"
                onclick={() => void broadcastAndFinish('1/2-1/2', 'draw')}
                class="btn-primary rounded px-3 py-1 text-xs font-bold cursor-pointer"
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
          <div class="rounded-lg bg-[#ebbbff]/15 p-3.5 text-center space-y-2.5">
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
                class="btn-primary rounded-lg px-3 py-1.5 text-xs font-bold cursor-pointer"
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
    {/if}
  </div>
</div>
