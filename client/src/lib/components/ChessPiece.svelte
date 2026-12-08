<script lang="ts">
  interface Props {
    piece: string; // e.g. 'wP', 'bK'
    class?: string;
  }

  let { piece, class: className = 'w-full h-full' }: Props = $props();

  const code = $derived(
    `${piece[0]?.toLowerCase() === 'b' ? 'b' : 'w'}${piece[1]?.toUpperCase() ?? 'P'}`
  );
</script>

<img
  src="/pieces/{code}.png"
  alt={code}
  draggable="false"
  class={`${className} select-none pointer-events-none object-contain drop-shadow-[0_2px_3px_rgba(0,0,0,0.35)]`}
/>
