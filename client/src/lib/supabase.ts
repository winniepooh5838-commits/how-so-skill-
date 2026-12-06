import { createClient, type SupabaseClient } from '@supabase/supabase-js';
import { env } from '$env/dynamic/public';

const SUPABASE_URL = import.meta.env.VITE_SUPABASE_URL || env.PUBLIC_SUPABASE_URL || '';
const SUPABASE_ANON_KEY =
  import.meta.env.VITE_SUPABASE_ANON_KEY || env.PUBLIC_SUPABASE_ANON_KEY || '';

export const isSupabaseConfigured = Boolean(SUPABASE_URL && SUPABASE_ANON_KEY);

export const supabase: SupabaseClient | null = isSupabaseConfigured
  ? createClient(SUPABASE_URL, SUPABASE_ANON_KEY, {
      realtime: { params: { eventsPerSecond: 20 } }
    })
  : null;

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
