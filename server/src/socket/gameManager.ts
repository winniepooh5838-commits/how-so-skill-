import type { Server, Socket } from 'socket.io';
import { Chess } from 'chess.js';
import crypto from 'node:crypto';
import { prisma } from '../db.js';
import { verifyToken } from '../middleware/auth.js';
import { calculateElo, getTimeCategory } from '../services/rating.js';

interface PlayerInfo {
  socketId: string;
  userId?: string;
  username: string;
  rating: number;
  connected: boolean;
  disconnectTimer?: NodeJS.Timeout;
}

interface QueueEntry {
  socketId: string;
  userId?: string;
  username: string;
  rating: number;
  timeControl: string;
}

interface ChallengeEntry {
  code: string;
  creatorSocketId: string;
  creatorUserId?: string;
  creatorUsername: string;
  creatorRating: number;
  timeControl: string;
  preferredColor: 'w' | 'b' | 'random';
}

interface ActiveGame {
  id: string;
  chess: Chess;
  timeControl: string;
  category: 'bullet' | 'blitz' | 'rapid';
  white: PlayerInfo;
  black: PlayerInfo;
  whiteTimeMs: number;
  blackTimeMs: number;
  incrementMs: number;
  lastTickAt: number;
  drawOfferBy: 'w' | 'b' | null;
  rematchVotes: Set<'w' | 'b'>;
  status: 'active' | 'finished';
  timer?: NodeJS.Timeout;
  history: Array<{ san: string; fen: string; from: string; to: string }>;
}

const queues = new Map<string, QueueEntry[]>();
const challenges = new Map<string, ChallengeEntry>();
const games = new Map<string, ActiveGame>();
const socketToGame = new Map<string, string>();

function parseTimeControl(tc: string): { baseMs: number; incrementMs: number } {
  const [minStr, incStr] = tc.split('+');
  const minutes = Math.max(1, Number(minStr) || 5);
  const inc = Math.max(0, Number(incStr) || 0);
  return { baseMs: minutes * 60 * 1000, incrementMs: inc * 1000 };
}

async function resolveSocketPlayer(socket: Socket, timeControl: string): Promise<{
  userId?: string;
  username: string;
  rating: number;
}> {
  const token = socket.handshake.auth?.token as string | undefined;
  const guestName = String(socket.handshake.auth?.guestName || '').trim();
  const category = getTimeCategory(timeControl);

  if (token) {
    const payload = verifyToken(token);
    if (payload) {
      const user = await prisma.user.findUnique({ where: { id: payload.userId } });
      if (user) {
        const rating =
          category === 'bullet'
            ? user.bulletRating
            : category === 'rapid'
              ? user.rapidRating
              : user.blitzRating;
        return { userId: user.id, username: user.username, rating };
      }
    }
  }

  const fallback = guestName || `Guest_${socket.id.slice(0, 4)}`;
  return { username: fallback, rating: 1200 };
}

function serializeGameState(game: ActiveGame) {
  return {
    gameId: game.id,
    fen: game.chess.fen(),
    turn: game.chess.turn(),
    timeControl: game.timeControl,
    category: game.category,
    white: {
      username: game.white.username,
      rating: game.white.rating,
      connected: game.white.connected
    },
    black: {
      username: game.black.username,
      rating: game.black.rating,
      connected: game.black.connected
    },
    whiteTimeMs: Math.max(0, Math.round(game.whiteTimeMs)),
    blackTimeMs: Math.max(0, Math.round(game.blackTimeMs)),
    incrementMs: game.incrementMs,
    drawOfferBy: game.drawOfferBy,
    status: game.status,
    history: game.history
  };
}

export function setupSocketServer(io: Server): void {
  function removeFromAllQueues(socketId: string) {
    for (const [tc, list] of queues.entries()) {
      const filtered = list.filter((entry) => entry.socketId !== socketId);
      if (filtered.length === 0) queues.delete(tc);
      else queues.set(tc, filtered);
    }
  }

  async function finishGame(
    game: ActiveGame,
    result: '1-0' | '0-1' | '1/2-1/2' | '*',
    termination: string
  ) {
    if (game.status === 'finished') return;
    game.status = 'finished';
    if (game.timer) {
      clearInterval(game.timer);
      game.timer = undefined;
    }

    let whiteDelta = 0;
    let blackDelta = 0;

    const isRated =
      result !== '*' &&
      game.history.length >= 2 &&
      Boolean(game.white.userId && game.black.userId) &&
      game.white.userId !== game.black.userId;

    if (isRated && game.white.userId && game.black.userId) {
      const scoreA: 1 | 0.5 | 0 = result === '1-0' ? 1 : result === '0-1' ? 0 : 0.5;
      const { newRatingA, newRatingB, deltaA, deltaB } = calculateElo(
        game.white.rating,
        game.black.rating,
        scoreA
      );
      whiteDelta = deltaA;
      blackDelta = deltaB;

      const ratingField =
        game.category === 'bullet'
          ? 'bulletRating'
          : game.category === 'rapid'
            ? 'rapidRating'
            : 'blitzRating';

      await Promise.all([
        prisma.user.update({
          where: { id: game.white.userId },
          data: { [ratingField]: newRatingA }
        }),
        prisma.user.update({
          where: { id: game.black.userId },
          data: { [ratingField]: newRatingB }
        })
      ]);
    }

    let savedId = game.id;
    try {
      const saved = await prisma.game.create({
        data: {
          whiteId: game.white.userId ?? null,
          blackId: game.black.userId ?? null,
          whiteName: game.white.username,
          blackName: game.black.username,
          whiteRating: game.white.rating,
          blackRating: game.black.rating,
          timeControl: game.timeControl,
          category: game.category,
          result,
          termination,
          pgn: game.chess.pgn(),
          finalFen: game.chess.fen(),
          movesCount: game.history.length
        }
      });
      savedId = saved.id;
    } catch (err) {
      console.error('Failed to persist game:', err);
    }

    io.to(game.id).emit('game:over', {
      gameId: game.id,
      savedGameId: savedId,
      result,
      termination,
      whiteDelta,
      blackDelta,
      fen: game.chess.fen(),
      pgn: game.chess.pgn()
    });
  }

  function startGame(
    p1: Omit<PlayerInfo, 'connected'>,
    p2: Omit<PlayerInfo, 'connected'>,
    timeControl: string,
    p1Color?: 'w' | 'b'
  ) {
    const gameId = crypto.randomUUID().slice(0, 12);
    const { baseMs, incrementMs } = parseTimeControl(timeControl);
    const category = getTimeCategory(timeControl);

    const assignP1White = p1Color ? p1Color === 'w' : Math.random() < 0.5;
    const white: PlayerInfo = { ...(assignP1White ? p1 : p2), connected: true };
    const black: PlayerInfo = { ...(assignP1White ? p2 : p1), connected: true };

    const game: ActiveGame = {
      id: gameId,
      chess: new Chess(),
      timeControl,
      category,
      white,
      black,
      whiteTimeMs: baseMs,
      blackTimeMs: baseMs,
      incrementMs,
      lastTickAt: Date.now(),
      drawOfferBy: null,
      rematchVotes: new Set(),
      status: 'active',
      history: []
    };

    games.set(gameId, game);
    socketToGame.set(white.socketId, gameId);
    socketToGame.set(black.socketId, gameId);

    const whiteSocket = io.sockets.sockets.get(white.socketId);
    const blackSocket = io.sockets.sockets.get(black.socketId);

    whiteSocket?.join(gameId);
    blackSocket?.join(gameId);

    game.timer = setInterval(() => {
      if (game.status !== 'active') return;
      const now = Date.now();
      const elapsed = now - game.lastTickAt;
      game.lastTickAt = now;

      // Clock only ticks after white's first move
      if (game.history.length === 0) return;

      const turn = game.chess.turn();
      if (turn === 'w') {
        game.whiteTimeMs -= elapsed;
        if (game.whiteTimeMs <= 0) {
          game.whiteTimeMs = 0;
          void finishGame(game, '0-1', 'timeout');
        }
      } else {
        game.blackTimeMs -= elapsed;
        if (game.blackTimeMs <= 0) {
          game.blackTimeMs = 0;
          void finishGame(game, '1-0', 'timeout');
        }
      }
    }, 100);

    const state = serializeGameState(game);
    whiteSocket?.emit('game:started', { ...state, yourColor: 'w' });
    blackSocket?.emit('game:started', { ...state, yourColor: 'b' });
  }

  io.on('connection', (socket) => {
    socket.on('queue:join', async (data: { timeControl?: string }) => {
      const timeControl = String(data?.timeControl || '5+0');
      removeFromAllQueues(socket.id);

      const player = await resolveSocketPlayer(socket, timeControl);
      const queue = queues.get(timeControl) || [];

      if (queue.length > 0) {
        const opponent = queue.shift()!;
        if (queue.length === 0) queues.delete(timeControl);
        else queues.set(timeControl, queue);

        startGame(
          { socketId: opponent.socketId, userId: opponent.userId, username: opponent.username, rating: opponent.rating },
          { socketId: socket.id, userId: player.userId, username: player.username, rating: player.rating },
          timeControl
        );
      } else {
        queue.push({ socketId: socket.id, ...player, timeControl });
        queues.set(timeControl, queue);
        socket.emit('queue:waiting', { timeControl });
      }
    });

    socket.on('queue:leave', () => {
      removeFromAllQueues(socket.id);
      socket.emit('queue:left');
    });

    socket.on(
      'challenge:create',
      async (data: { timeControl?: string; color?: 'w' | 'b' | 'random' }) => {
        const timeControl = String(data?.timeControl || '5+0');
        const preferredColor = data?.color || 'random';
        const player = await resolveSocketPlayer(socket, timeControl);
        const code = crypto.randomBytes(4).toString('hex');

        challenges.set(code, {
          code,
          creatorSocketId: socket.id,
          creatorUserId: player.userId,
          creatorUsername: player.username,
          creatorRating: player.rating,
          timeControl,
          preferredColor
        });

        socket.emit('challenge:created', { code, timeControl, preferredColor });
      }
    );

    socket.on('challenge:join', async (data: { code?: string }) => {
      const code = String(data?.code || '').trim();
      const challenge = challenges.get(code);
      if (!challenge) {
        socket.emit('challenge:error', { message: 'Challenge not found or expired' });
        return;
      }
      if (challenge.creatorSocketId === socket.id) {
        socket.emit('challenge:error', { message: 'Cannot join your own challenge' });
        return;
      }

      const creatorSocket = io.sockets.sockets.get(challenge.creatorSocketId);
      if (!creatorSocket) {
        challenges.delete(code);
        socket.emit('challenge:error', { message: 'Challenger disconnected' });
        return;
      }

      challenges.delete(code);
      const joiner = await resolveSocketPlayer(socket, challenge.timeControl);
      const p1Color =
        challenge.preferredColor === 'random' ? undefined : challenge.preferredColor;

      startGame(
        {
          socketId: challenge.creatorSocketId,
          userId: challenge.creatorUserId,
          username: challenge.creatorUsername,
          rating: challenge.creatorRating
        },
        {
          socketId: socket.id,
          userId: joiner.userId,
          username: joiner.username,
          rating: joiner.rating
        },
        challenge.timeControl,
        p1Color
      );
    });

    socket.on(
      'game:move',
      (data: { gameId: string; from: string; to: string; promotion?: string }) => {
        const game = games.get(data?.gameId);
        if (!game || game.status !== 'active') return;

        const turn = game.chess.turn();
        const player = turn === 'w' ? game.white : game.black;
        if (player.socketId !== socket.id) return;

        const now = Date.now();
        if (game.history.length > 0) {
          const elapsed = now - game.lastTickAt;
          if (turn === 'w') game.whiteTimeMs = Math.max(0, game.whiteTimeMs - elapsed);
          else game.blackTimeMs = Math.max(0, game.blackTimeMs - elapsed);
        }
        game.lastTickAt = now;

        try {
          const move = game.chess.move({
            from: data.from,
            to: data.to,
            promotion: data.promotion || 'q'
          });
          if (!move) return;

          if (game.history.length > 0 || turn === 'w') {
            if (turn === 'w' && game.history.length > 0) {
              game.whiteTimeMs += game.incrementMs;
            } else if (turn === 'b') {
              game.blackTimeMs += game.incrementMs;
            }
          }

          game.drawOfferBy = null;
          game.history.push({
            san: move.san,
            fen: game.chess.fen(),
            from: move.from,
            to: move.to
          });

          io.to(game.id).emit('game:moved', {
            move: { from: move.from, to: move.to, san: move.san, promotion: move.promotion },
            fen: game.chess.fen(),
            turn: game.chess.turn(),
            whiteTimeMs: Math.max(0, Math.round(game.whiteTimeMs)),
            blackTimeMs: Math.max(0, Math.round(game.blackTimeMs)),
            inCheck: game.chess.inCheck()
          });

          if (game.chess.isGameOver()) {
            if (game.chess.isCheckmate()) {
              const winner = turn === 'w' ? '1-0' : '0-1';
              void finishGame(game, winner, 'checkmate');
            } else if (game.chess.isStalemate()) {
              void finishGame(game, '1/2-1/2', 'stalemate');
            } else if (game.chess.isThreefoldRepetition()) {
              void finishGame(game, '1/2-1/2', 'repetition');
            } else if (game.chess.isInsufficientMaterial()) {
              void finishGame(game, '1/2-1/2', 'insufficient');
            } else {
              void finishGame(game, '1/2-1/2', 'draw');
            }
          }
        } catch {
          socket.emit('game:illegal', { from: data.from, to: data.to });
        }
      }
    );

    socket.on('game:resign', (data: { gameId: string }) => {
      const game = games.get(data?.gameId);
      if (!game || game.status !== 'active') return;
      if (game.white.socketId === socket.id) {
        void finishGame(game, '0-1', 'resignation');
      } else if (game.black.socketId === socket.id) {
        void finishGame(game, '1-0', 'resignation');
      }
    });

    socket.on('game:abort', (data: { gameId: string }) => {
      const game = games.get(data?.gameId);
      if (!game || game.status !== 'active' || game.history.length >= 2) return;
      if (game.white.socketId === socket.id || game.black.socketId === socket.id) {
        void finishGame(game, '*', 'aborted');
      }
    });

    socket.on('game:draw_offer', (data: { gameId: string }) => {
      const game = games.get(data?.gameId);
      if (!game || game.status !== 'active') return;
      const color =
        game.white.socketId === socket.id ? 'w' : game.black.socketId === socket.id ? 'b' : null;
      if (!color) return;

      game.drawOfferBy = color;
      const opponentSocketId = color === 'w' ? game.black.socketId : game.white.socketId;
      io.to(opponentSocketId).emit('game:draw_offered', { by: color });
    });

    socket.on('game:draw_respond', (data: { gameId: string; accept: boolean }) => {
      const game = games.get(data?.gameId);
      if (!game || game.status !== 'active' || !game.drawOfferBy) return;
      const color =
        game.white.socketId === socket.id ? 'w' : game.black.socketId === socket.id ? 'b' : null;
      if (!color || color === game.drawOfferBy) return;

      if (data.accept) {
        void finishGame(game, '1/2-1/2', 'draw');
      } else {
        game.drawOfferBy = null;
        io.to(game.id).emit('game:draw_declined');
      }
    });

    socket.on('game:rematch', (data: { gameId: string }) => {
      const game = games.get(data?.gameId);
      if (!game || game.status !== 'finished') return;
      const color =
        game.white.socketId === socket.id ? 'w' : game.black.socketId === socket.id ? 'b' : null;
      if (!color) return;

      game.rematchVotes.add(color);
      const opponentSocketId = color === 'w' ? game.black.socketId : game.white.socketId;
      io.to(opponentSocketId).emit('game:rematch_offered');

      if (game.rematchVotes.size === 2) {
        // Swap colors for rematch
        startGame(
          {
            socketId: game.black.socketId,
            userId: game.black.userId,
            username: game.black.username,
            rating: game.black.rating
          },
          {
            socketId: game.white.socketId,
            userId: game.white.userId,
            username: game.white.username,
            rating: game.white.rating
          },
          game.timeControl,
          'w'
        );
      }
    });

    socket.on('disconnect', () => {
      removeFromAllQueues(socket.id);
      for (const [code, ch] of challenges.entries()) {
        if (ch.creatorSocketId === socket.id) challenges.delete(code);
      }

      const gameId = socketToGame.get(socket.id);
      if (gameId) {
        socketToGame.delete(socket.id);
        const game = games.get(gameId);
        if (game && game.status === 'active') {
          const isWhite = game.white.socketId === socket.id;
          const player = isWhite ? game.white : game.black;
          player.connected = false;
          io.to(game.id).emit('game:opponent_disconnected');

          player.disconnectTimer = setTimeout(() => {
            if (game.status === 'active' && !player.connected) {
              void finishGame(game, isWhite ? '0-1' : '1-0', 'abandoned');
            }
          }, 15000);
        }
      }
    });
  });
}
