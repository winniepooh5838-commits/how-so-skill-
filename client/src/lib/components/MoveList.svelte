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

<div class="flex-1 overflow-y-auto bg-[#45404e] border-2 border-[#141318] shadow-[inset_2px_2px_0_rgba(0,0,0,0.35)] rounded-[3px] p-2.5 text-sm font-mono">
  {#if pairs.length === 0}
    <div class="py-8 text-center text-xs text-neutral-300">No moves yet</div>
  {:else}
    <div class="grid grid-cols-[2.2rem_1fr_1fr] gap-y-0.5">
      {#each pairs as row}
        <div class="px-1.5 py-1 text-neutral-300 select-none text-right">{row.moveNumber}.</div>
        <button
          type="button"
          onclick={() => onSelect?.(row.wIdx)}
          class="px-2 py-1 text-left rounded-[3px] transition cursor-pointer {currentIndex === row.wIdx
            ? 'bg-[#ebbbff] text-[#141318] font-bold'
            : 'text-white hover:bg-white/10'}"
        >
          {row.white}
        </button>
        {#if row.black}
          <button
            type="button"
            onclick={() => onSelect?.(row.bIdx)}
            class="px-2 py-1 text-left rounded-[3px] transition cursor-pointer {currentIndex === row.bIdx
              ? 'bg-[#ebbbff] text-[#141318] font-bold'
              : 'text-white hover:bg-white/10'}"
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
