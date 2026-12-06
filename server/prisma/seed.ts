import { PrismaClient } from '@prisma/client';
import { Chess } from 'chess.js';

const prisma = new PrismaClient();

const PUZZLES = [
  {
    title: 'Back Rank Checkmate',
    fen: '6k1/5ppp/8/8/8/8/5PPP/R5K1 w - - 0 1',
    moves: 'a1a8',
    rating: 800,
    themes: 'mateIn1,backRankMate'
  },
  {
    title: 'Queen & Bishop Battery',
    fen: 'r1bqk2r/pppp1ppp/2n5/2b1p3/2B1P3/5Q2/PPPP1PPP/RNB1K1NR w KQkq - 4 4',
    moves: 'f3f7',
    rating: 850,
    themes: 'mateIn1,scholarsMate'
  },
  {
    title: 'Smothered Knight Mate',
    fen: '6rk/5Npp/8/8/8/8/8/6K1 w - - 0 1',
    moves: 'f7h6',
    rating: 950,
    themes: 'mateIn1,smotheredMate'
  },
  {
    title: 'Royal Knight Fork',
    fen: 'r3k3/8/8/4N3/8/8/8/4K3 w - - 0 1',
    moves: 'e5c6',
    rating: 1000,
    themes: 'fork,knightFork'
  },
  {
    title: 'Skewer the King & Queen',
    fen: '4k3/8/8/8/8/4Q3/8/4R1K1 w - - 0 1',
    moves: 'e3e8',
    rating: 1050,
    themes: 'mateIn1,battery'
  },
  {
    title: 'Two-Move Back Rank Mate',
    fen: '3r2k1/5ppp/8/8/8/8/4QPPP/3R2K1 w - - 0 1',
    moves: 'd1d8',
    rating: 850,
    themes: 'mateIn1,backRankMate'
  },
  {
    title: 'Classic Smothered Mate Setup',
    fen: 'r5rk/6pp/7N/8/8/1Q6/8/6K1 w - - 0 1',
    moves: 'b3g8 a8g8 h6f7',
    rating: 1350,
    themes: 'mateIn2,smotheredMate,sacrifice'
  },
  {
    title: 'Anastasia Mate',
    fen: '5r1k/4Nppp/8/8/8/8/6QR/6K1 w - - 0 1',
    moves: 'h2h7 h8h7 g2h3',
    rating: 1250,
    themes: 'mateIn2,anastasiaMate,sacrifice'
  },
  {
    title: 'Pin and Win the Queen',
    fen: '4k3/4q3/8/8/8/8/4R3/4K3 w - - 0 1',
    moves: 'e2e7',
    rating: 900,
    themes: 'pin,capture'
  },
  {
    title: 'Greek Gift Follow-up',
    fen: 'r1bq1rk1/pppn1ppp/4pn2/3p4/2PP4/2NBPN2/PP3PPP/R1BQK2R w KQ - 0 7',
    moves: 'd3h7 g8h7 f3g5',
    rating: 1400,
    themes: 'sacrifice,greekGift,attack'
  },
  {
    title: 'Discovered Check Winning Queen',
    fen: '3qk3/8/8/3N4/8/8/3R4/4K3 w - - 0 1',
    moves: 'd5f6 e8e7 d2d8',
    rating: 1300,
    themes: 'discoveredAttack,doubleCheck'
  },
  {
    title: 'Arabian Mate',
    fen: '7k/5N2/6R1/8/8/8/8/6K1 w - - 0 1',
    moves: 'g6h6 h8g8 h6h8',
    rating: 1200,
    themes: 'mateIn2,arabianMate'
  }
];

async function main() {
  // Validate all puzzle FENs and move sequences before inserting
  for (const p of PUZZLES) {
    const chess = new Chess(p.fen);
    const uciMoves = p.moves.split(' ');
    for (const uci of uciMoves) {
      const from = uci.slice(0, 2);
      const to = uci.slice(2, 4);
      const promotion = uci.slice(4) || undefined;
      const res = chess.move({ from, to, promotion });
      if (!res) {
        throw new Error(`Invalid puzzle "${p.title}": illegal move ${uci} in ${p.fen}`);
      }
    }
  }

  await prisma.puzzle.deleteMany();
  await prisma.puzzle.createMany({ data: PUZZLES });
  console.log(`Seeded ${PUZZLES.length} verified tactical puzzles.`);
}

main()
  .catch((err) => {
    console.error(err);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
