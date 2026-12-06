import { Router } from 'express';
import { prisma } from '../db.js';

const router = Router();

router.get('/games', async (req, res) => {
  try {
    const limit = Math.min(50, Math.max(1, Number(req.query.limit) || 20));
    const games = await prisma.game.findMany({
      orderBy: { createdAt: 'desc' },
      take: limit
    });
    res.json({ games });
  } catch (err) {
    console.error('List games error:', err);
    res.status(500).json({ error: 'Failed to fetch games' });
  }
});

router.get('/games/:id', async (req, res) => {
  try {
    const game = await prisma.game.findUnique({ where: { id: req.params.id } });
    if (!game) {
      res.status(404).json({ error: 'Game not found' });
      return;
    }
    res.json({ game });
  } catch (err) {
    console.error('Get game error:', err);
    res.status(500).json({ error: 'Failed to fetch game' });
  }
});

router.get('/users/:username', async (req, res) => {
  try {
    const user = await prisma.user.findUnique({
      where: { username: req.params.username },
      select: {
        id: true,
        username: true,
        bulletRating: true,
        blitzRating: true,
        rapidRating: true,
        puzzleRating: true,
        avatarColor: true,
        createdAt: true
      }
    });

    if (!user) {
      res.status(404).json({ error: 'User not found' });
      return;
    }

    const games = await prisma.game.findMany({
      where: { OR: [{ whiteId: user.id }, { blackId: user.id }] },
      orderBy: { createdAt: 'desc' },
      take: 30
    });

    let wins = 0;
    let losses = 0;
    let draws = 0;

    for (const g of games) {
      if (g.result === '1/2-1/2') {
        draws++;
      } else if (
        (g.whiteId === user.id && g.result === '1-0') ||
        (g.blackId === user.id && g.result === '0-1')
      ) {
        wins++;
      } else if (g.result === '1-0' || g.result === '0-1') {
        losses++;
      }
    }

    res.json({
      user,
      stats: { total: games.length, wins, losses, draws },
      games
    });
  } catch (err) {
    console.error('User profile error:', err);
    res.status(500).json({ error: 'Failed to load profile' });
  }
});

router.get('/leaderboard', async (req, res) => {
  try {
    const category = String(req.query.category || 'blitz');
    const orderBy =
      category === 'bullet'
        ? { bulletRating: 'desc' as const }
        : category === 'rapid'
          ? { rapidRating: 'desc' as const }
          : category === 'puzzle'
            ? { puzzleRating: 'desc' as const }
            : { blitzRating: 'desc' as const };

    const players = await prisma.user.findMany({
      orderBy,
      take: 25,
      select: {
        id: true,
        username: true,
        bulletRating: true,
        blitzRating: true,
        rapidRating: true,
        puzzleRating: true,
        avatarColor: true
      }
    });

    res.json({ category, players });
  } catch (err) {
    console.error('Leaderboard error:', err);
    res.status(500).json({ error: 'Failed to load leaderboard' });
  }
});

export default router;
