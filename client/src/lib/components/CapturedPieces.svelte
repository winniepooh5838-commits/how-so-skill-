<script lang="ts">
  import { Chess } from 'chess.js';

  interface Props {
    fen: string;
    color: 'w' | 'b';
  }

  let { fen, color }: Props = $props();

  const PIECE_VALUES: Record<string, number> = { p: 1, n: 3, b: 3, r: 5, q: 9 };
  const STARTING_COUNTS: Record<string, number> = { p: 8, n: 2, b: 2, r: 2, q: 1 };
  const SYMBOLS: Record<string, string> = {
    p: '♟',
    n: '♞',
    b: '♝',
    r: '♜',
    q: '♛'
  };

  const summary = $derived.by(() => {
    const chess = new Chess(fen);
    const board = chess.board();
    const myCounts: Record<string, number> = { p: 0, n: 0, b: 0, r: 0, q: 0 };
    const oppCounts: Record<string, number> = { p: 0, n: 0, b: 0, r: 0, q: 0 };

    for (const row of board) {
      for (const sq of row) {
        if (!sq || sq.type === 'k') continue;
        if (sq.color === color) myCounts[sq.type]++;
        else oppCounts[sq.type]++;
      }
    }

    let myMat = 0;
    let oppMat = 0;
    const captured: string[] = [];

    for (const t of ['q', 'r', 'b', 'n', 'p']) {
      myMat += myCounts[t] * PIECE_VALUES[t];
      oppMat += oppCounts[t] * PIECE_VALUES[t];
      const missingFromOpp = Math.max(0, STARTING_COUNTS[t] - oppCounts[t]);
      for (let i = 0; i < missingFromOpp; i++) {
        captured.push(SYMBOLS[t]);
      }
    }

    return {
      captured,
      advantage: myMat - oppMat
    };
  });
</script>

<div class="flex items-center gap-1.5 text-xs text-stone-400 min-h-[18px]">
  {#if summary.captured.length > 0}
    <span class="tracking-tighter text-stone-300">{summary.captured.join('')}</span>
  {/if}
  {#if summary.advantage > 0}
    <span class="font-semibold text-[#ebbbff]">+{summary.advantage}</span>
  {/if}
</div>
