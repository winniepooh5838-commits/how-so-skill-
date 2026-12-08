<script lang="ts">
  import type { PieceStyleId } from '#lib/config';
  import { prefs } from '#lib/stores/preferences.svelte';

  interface Props {
    piece: string; // e.g. 'wP', 'bK'
    style?: PieceStyleId;
    class?: string;
  }

  let { piece, style, class: className = 'w-full h-full' }: Props = $props();

  const activeStyle = $derived(style ?? prefs.pieceStyle);
  const isBlack = $derived(piece[0]?.toLowerCase() === 'b');
  const type = $derived(piece[1]?.toUpperCase() ?? 'P');
  const code = $derived(`${isBlack ? 'b' : 'w'}${type}`);
</script>

<img
  src="/{activeStyle === 'pixelart' ? 'pieces' : 'pieces-main'}/{code}.png"
  alt={code}
  draggable="false"
  class={`${className} select-none pointer-events-none object-contain drop-shadow-[0_2px_3px_rgba(0,0,0,0.35)]`}
/>
