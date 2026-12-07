import { createClient, type SupabaseClient } from '@supabase/supabase-js';

const clean = (v?: string) => (v || '').trim().replace(/^["']|["']$/g, '');

const rawUrl = clean(import.meta.env.VITE_SUPABASE_URL || import.meta.env.PUBLIC_SUPABASE_URL);
const rawKey = clean(
  import.meta.env.VITE_SUPABASE_ANON_KEY || import.meta.env.PUBLIC_SUPABASE_ANON_KEY
);

let client: SupabaseClient | null = null;
let initError = '';

if (!rawUrl || !rawKey) {
  initError = `Missing env at build time (url=${Boolean(rawUrl)}, key=${Boolean(rawKey)})`;
} else if (!rawUrl.startsWith('http')) {
  initError = 'VITE_SUPABASE_URL must start with https://';
} else {
  try {
    const parsed = new URL(rawUrl);
    if (parsed.hostname === 'supabase.com') {
      initError = 'VITE_SUPABASE_URL must be your project API URL (https://<ref>.supabase.co), not the dashboard URL';
    } else {
      client = createClient(parsed.origin, rawKey, {
        realtime: { params: { eventsPerSecond: 20 } }
      });
    }
  } catch (err) {
    initError = err instanceof Error ? err.message : 'Supabase init failed';
  }
}

export const supabase = client;
export const isSupabaseConfigured = Boolean(client);
export const supabaseInitError = initError;

export function calculateElo(
  ratingA: number,
  ratingB: number,
  scoreA: 1 | 0.5 | 0,
  kFactor = 32
): { newRatingA: number; deltaA: number } {
  const expectedA = 1 / (1 + Math.pow(10, (ratingB - ratingA) / 400));
  const deltaA = Math.round(kFactor * (scoreA - expectedA));
  return {
    newRatingA: Math.max(100, ratingA + deltaA),
    deltaA
  };
}

export function getTimeCategory(timeControl: string): 'bullet' | 'blitz' | 'rapid' {
  const [minutesStr, incStr] = timeControl.split('+');
  const minutes = Number(minutesStr) || 0;
  const inc = Number(incStr) || 0;
  const estimatedSeconds = minutes * 60 + inc * 40;
  if (estimatedSeconds < 180) return 'bullet';
  if (estimatedSeconds < 600) return 'blitz';
  return 'rapid';
}
