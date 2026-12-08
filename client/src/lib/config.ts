export const API_URL = import.meta.env.VITE_API_URL || 'http://localhost:3001';

export interface BoardTheme {
  id: string;
  name: string;
  light: string;
  dark: string;
  highlight: string;
}

export const BOARD_THEMES: BoardTheme[] = [
  {
    id: 'green',
    name: 'Classic Green',
    light: '#eeeed2',
    dark: '#769656',
    highlight: 'rgba(246, 246, 105, 0.55)'
  },
  {
    id: 'wood',
    name: 'Tournament Wood',
    light: '#f0d9b5',
    dark: '#b58863',
    highlight: 'rgba(255, 224, 92, 0.5)'
  },
  {
    id: 'slate',
    name: 'Midnight Slate',
    light: '#dee3e6',
    dark: '#8ca2ad',
    highlight: 'rgba(130, 190, 255, 0.45)'
  },
  {
    id: 'ocean',
    name: 'Ocean Blue',
    light: '#d9e4e8',
    dark: '#4b7399',
    highlight: 'rgba(110, 210, 255, 0.45)'
  }
];

export type PieceStyleId = 'main' | 'neo' | 'pixelart';

export interface PieceStyle {
  id: PieceStyleId;
  name: string;
}

export const PIECE_STYLES: PieceStyle[] = [
  { id: 'main', name: 'Alyxia' },
  { id: 'neo', name: 'Neo' },
  { id: 'pixelart', name: 'Pixel Art' }
];

export interface BotProfile {
  id: string;
  name: string;
  rating: number;
  skillLevel: number; // Stockfish Skill Level 0-20
  moveTimeMs: number;
  depth?: number;
  useUciElo?: boolean;
  blunderRate?: number; // Probability (0-1) of playing a human-like non-engine move
  tagline: string;
  avatar: string;
}

export const BOT_PROFILES: BotProfile[] = [
  {
    id: 'elly',
    name: 'Elly',
    rating: 400,
    skillLevel: 0,
    moveTimeMs: 80,
    depth: 1,
    blunderRate: 0.65,
    tagline: 'Just learning how the pieces move.',
    avatar: '/bots/elly.png'
  },
  {
    id: 'elena',
    name: 'Elena',
    rating: 800,
    skillLevel: 0,
    moveTimeMs: 120,
    depth: 2,
    blunderRate: 0.35,
    tagline: 'Loves aggressive pawn pushes.',
    avatar: '/bots/elena.png'
  },
  {
    id: 'sven',
    name: 'Sven',
    rating: 1200,
    skillLevel: 1,
    moveTimeMs: 200,
    depth: 4,
    blunderRate: 0.1,
    tagline: 'Solid tactical club player.',
    avatar: '/bots/sven.png'
  },
  {
    id: 'antonio',
    name: 'Antonio',
    rating: 1600,
    skillLevel: 10,
    moveTimeMs: 400,
    useUciElo: true,
    tagline: 'Sharp positional strategist.',
    avatar: '/bots/antonio.png'
  },
  {
    id: 'sophia',
    name: 'Sophia',
    rating: 2000,
    skillLevel: 16,
    moveTimeMs: 600,
    useUciElo: true,
    tagline: 'Candidate Master precision.',
    avatar: '/bots/sophia.png'
  },
  {
    id: 'stockfish',
    name: 'Stockfish 19',
    rating: 2800,
    skillLevel: 20,
    moveTimeMs: 900,
    tagline: 'Uncompromising engine strength.',
    avatar: '/bots/stockfish.webp'
  }
];

export const TIME_CONTROLS = [
  { label: '1 min', value: '1+0', category: 'Bullet' },
  { label: '2 | 1', value: '2+1', category: 'Bullet' },
  { label: '3 min', value: '3+0', category: 'Blitz' },
  { label: '3 | 2', value: '3+2', category: 'Blitz' },
  { label: '5 min', value: '5+0', category: 'Blitz' },
  { label: '10 min', value: '10+0', category: 'Rapid' },
  { label: '15 | 10', value: '15+10', category: 'Rapid' }
];
