<script lang="ts">
  interface Props {
    timeMs: number;
    active?: boolean;
  }

  let { timeMs, active = false }: Props = $props();

  const formatted = $derived.by(() => {
    const safe = Math.max(0, timeMs);
    const totalSeconds = Math.floor(safe / 1000);
    const mins = Math.floor(totalSeconds / 60);
    const secs = totalSeconds % 60;
    if (safe < 20000) {
      const tenths = Math.floor((safe % 1000) / 100);
      return `${mins}:${secs.toString().padStart(2, '0')}.${tenths}`;
    }
    return `${mins}:${secs.toString().padStart(2, '0')}`;
  });

  const isLow = $derived(timeMs < 20000);
</script>

<div
  class="px-3 py-1.5 rounded-md font-mono text-lg font-bold tracking-tight transition-colors min-w-[84px] text-center {active
    ? isLow
      ? 'bg-rose-600 text-white animate-pulse'
      : 'bg-[#f0efed] text-[#0a0a0a]'
    : 'bg-[#181818] text-stone-400 border border-white/5'}"
>
  {formatted}
</div>
