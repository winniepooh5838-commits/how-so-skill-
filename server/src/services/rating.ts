/**
 * Elo rating calculation helper.
 * Uses K=32 for standard games and returns rounded integer ratings and deltas.
 */
export function calculateElo(
  ratingA: number,
  ratingB: number,
  scoreA: 1 | 0.5 | 0,
  kFactor = 32
): { newRatingA: number; newRatingB: number; deltaA: number; deltaB: number } {
  const expectedA = 1 / (1 + Math.pow(10, (ratingB - ratingA) / 400));
  const expectedB = 1 - expectedA;
  const scoreB = 1 - scoreA;

  const deltaA = Math.round(kFactor * (scoreA - expectedA));
  const deltaB = Math.round(kFactor * (scoreB - expectedB));

  return {
    newRatingA: Math.max(100, ratingA + deltaA),
    newRatingB: Math.max(100, ratingB + deltaB),
    deltaA,
    deltaB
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
