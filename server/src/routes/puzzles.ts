import { Router } from 'express';
import { prisma } from '../db.js';
import { optionalAuth, type AuthedRequest } from '../middleware/auth.js';
import { calculateElo } from '../services/rating.js';

const router = Router();

router.get('/', async (_req, res) => {
  try {
    const puzzles = await prisma.puzzle.findMany({
      orderBy: { rating: 'asc' }
    });
    res.json({ puzzles });
  } catch (err) {
    console.error('List puzzles error:', err);
    res.status(500).json({ error: 'Failed to load puzzles' });
  }
});

router.get('/next', optionalAuth, async (req: AuthedRequest, res) => {
  try {
    const excludeId = String(req.query.exclude || '');
    let targetRating = 1200;

    if (req.user) {
      const user = await prisma.user.findUnique({ where: { id: req.user.userId } });
      if (user) targetRating = user.puzzleRating;
    }

    const puzzles = await prisma.puzzle.findMany({
      where: excludeId ? { id: { not: excludeId } } : undefined
    });

    if (puzzles.length === 0) {
      res.status(404).json({ error: 'No puzzles available' });
      return;
    }

    // Pick from puzzles closest to user rating with slight randomness
    const sorted = [...puzzles].sort(
      (a, b) => Math.abs(a.rating - targetRating) - Math.abs(b.rating - targetRating)
    );
    const pool = sorted.slice(0, Math.min(5, sorted.length));
    const chosen = pool[Math.floor(Math.random() * pool.length)];

    res.json({ puzzle: chosen });
  } catch (err) {
    console.error('Next puzzle error:', err);
    res.status(500).json({ error: 'Failed to load next puzzle' });
  }
});

router.post('/:id/attempt', optionalAuth, async (req: AuthedRequest, res) => {
  try {
    const solved = Boolean(req.body?.solved);
    const puzzle = await prisma.puzzle.findUnique({ where: { id: String(req.params.id) } });
    if (!puzzle) {
      res.status(404).json({ error: 'Puzzle not found' });
      return;
    }

    if (!req.user) {
      res.json({ solved, ratingDelta: 0 });
      return;
    }

    const user = await prisma.user.findUnique({ where: { id: req.user.userId } });
    if (!user) {
      res.json({ solved, ratingDelta: 0 });
      return;
    }

    const { newRatingA, deltaA } = calculateElo(
      user.puzzleRating,
      puzzle.rating,
      solved ? 1 : 0,
      24
    );

    await prisma.user.update({
      where: { id: user.id },
      data: { puzzleRating: newRatingA }
    });

    res.json({ solved, newRating: newRatingA, ratingDelta: deltaA });
  } catch (err) {
    console.error('Puzzle attempt error:', err);
    res.status(500).json({ error: 'Failed to record attempt' });
  }
});

export default router;
