<script lang="ts">
  interface Props {
    cp?: number;
    mate?: number;
    orientation?: 'w' | 'b';
  }

  let { cp = 0, mate, orientation = 'w' }: Props = $props();

  const whitePercent = $derived.by(() => {
    if (mate !== undefined) {
      return mate > 0 ? 100 : 0;
    }
    // Smooth sigmoid mapping centipawns to 5%..95%
    const clamped = Math.max(-1000, Math.min(1000, cp));
    return 50 + 45 * (2 / (1 + Math.exp(-0.004 * clamped)) - 1);
  });

  const label = $derived.by(() => {
    if (mate !== undefined) return `M${Math.abs(mate)}`;
    const val = Math.abs(cp) / 100;
    return val.toFixed(1);
  });

  const whiteWinning = $derived(mate !== undefined ? mate > 0 : cp >= 0);
</script>

<div class="relative h-full w-7 overflow-hidden rounded bg-[#262421] border border-white/10 flex flex-col justify-between select-none">
  {#if orientation === 'w'}
    <div class="w-full bg-[#22201d] transition-all duration-300" style="height: {100 - whitePercent}%"></div>
    <div class="w-full bg-[#f0efed] transition-all duration-300" style="height: {whitePercent}%"></div>
  {:else}
    <div class="w-full bg-[#f0efed] transition-all duration-300" style="height: {whitePercent}%"></div>
    <div class="w-full bg-[#22201d] transition-all duration-300" style="height: {100 - whitePercent}%"></div>
  {/if}

  <span
    class="absolute left-0 right-0 text-center text-[10px] font-bold px-0.5 {whiteWinning
      ? orientation === 'w'
        ? 'bottom-1 text-[#22201d]'
        : 'top-1 text-[#22201d]'
      : orientation === 'w'
        ? 'top-1 text-[#f0efed]'
        : 'bottom-1 text-[#f0efed]'}"
  >
    {label}
  </span>
</div>
