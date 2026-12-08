<script lang="ts">
  interface Props {
    moves: string[];
    currentIndex?: number;
    onSelect?: (index: number) => void;
  }

  let { moves, currentIndex = moves.length - 1, onSelect }: Props = $props();

  const pairs = $derived.by(() => {
    const rows: Array<{ moveNumber: number; white?: string; black?: string; wIdx: number; bIdx: number }> = [];
    for (let i = 0; i < moves.length; i += 2) {
      rows.push({
        moveNumber: Math.floor(i / 2) + 1,
        white: moves[i],
        black: moves[i + 1],
        wIdx: i,
        bIdx: i + 1
      });
    }
    return rows;
  });
</script>

<div class="flex-1 overflow-y-auto bg-[#161616]/60 backdrop-blur-md rounded-xl p-2.5 text-sm font-mono">
  {#if pairs.length === 0}
    <div class="py-8 text-center text-xs text-stone-500">No moves yet</div>
  {:else}
    <div class="grid grid-cols-[2.2rem_1fr_1fr] gap-y-0.5">
      {#each pairs as row}
        <div class="px-1.5 py-1 text-stone-500 select-none text-right">{row.moveNumber}.</div>
        <button
          type="button"
          onclick={() => onSelect?.(row.wIdx)}
          class="px-2 py-1 text-left rounded transition cursor-pointer {currentIndex === row.wIdx
            ? 'bg-[#ebbbff]/30 text-white font-semibold'
            : 'text-stone-200 hover:bg-white/5'}"
        >
          {row.white}
        </button>
        {#if row.black}
          <button
            type="button"
            onclick={() => onSelect?.(row.bIdx)}
            class="px-2 py-1 text-left rounded transition cursor-pointer {currentIndex === row.bIdx
              ? 'bg-[#ebbbff]/30 text-white font-semibold'
              : 'text-stone-200 hover:bg-white/5'}"
          >
            {row.black}
          </button>
        {:else}
          <div></div>
        {/if}
      {/each}
    </div>
  {/if}
</div>
