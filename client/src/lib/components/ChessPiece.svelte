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
  const type = $derived(piece[1]?.toLowerCase() ?? 'p');
  const code = $derived(`${isBlack ? 'b' : 'w'}${type.toUpperCase()}`);

  // Neo palette: smooth matte white/charcoal with subtle right-side shading
  const fill = $derived(isBlack ? '#545351' : '#f8f8f6');
  const shade = $derived(isBlack ? '#3e3d3b' : '#deded9');
  const base = $derived(isBlack ? '#2f2e2c' : '#d2d2cc');
  const stroke = $derived(isBlack ? '#262523' : '#585854');
  const accent = $derived(isBlack ? '#c9c8c4' : '#6a6a65');
</script>

{#if activeStyle === 'main' || activeStyle === 'pixelart'}
  <img
    src="/{activeStyle === 'main' ? 'pieces-main' : 'pieces'}/{code}.png"
    alt={code}
    draggable="false"
    class={`${className} select-none pointer-events-none object-contain drop-shadow-[0_2px_3px_rgba(0,0,0,0.35)]`}
  />
{:else}
  <svg
    viewBox="0 0 100 100"
    class={`${className} select-none pointer-events-none drop-shadow-[0_2px_3px_rgba(0,0,0,0.3)]`}
  >
    {#if type === 'p'}
      <circle cx="50" cy="30" r="12.5" {fill} {stroke} stroke-width="2.6" />
      <path d="M 50,17.5 A 12.5,12.5 0 0,1 50,42.5 Z" fill={shade} />
      <path
        d="M 38,44 C 41,47 41,54 36,64 C 31,73 25,77 24,84 L 76,84 C 75,77 69,73 64,64 C 59,54 59,47 62,44 Z"
        {fill}
        {stroke}
        stroke-width="2.6"
        stroke-linejoin="round"
      />
      <path
        d="M 50,44 L 62,44 C 59,47 59,54 64,64 C 69,73 75,77 76,84 L 50,84 Z"
        fill={shade}
      />
      <rect x="22" y="81" width="56" height="7" rx="3.5" fill={base} {stroke} stroke-width="2.4" />
      <rect x="36" y="41" width="28" height="5" rx="2.5" {fill} {stroke} stroke-width="2.2" />
    {:else if type === 'r'}
      <path
        d="M 27,20 L 35,20 L 35,27 L 44,27 L 44,20 L 56,20 L 56,27 L 65,27 L 65,20 L 73,20 L 73,36 L 66,42 L 66,73 L 76,81 L 76,88 L 24,88 L 24,81 L 34,73 L 34,42 L 27,36 Z"
        {fill}
        {stroke}
        stroke-width="2.6"
        stroke-linejoin="round"
      />
      <path
        d="M 50,20 L 56,20 L 56,27 L 65,27 L 65,20 L 73,20 L 73,36 L 66,42 L 66,73 L 76,81 L 76,88 L 50,88 Z"
        fill={shade}
      />
      <rect x="22" y="81" width="56" height="7" rx="3.5" fill={base} {stroke} stroke-width="2.4" />
      <line x1="34" y1="42" x2="66" y2="42" stroke={accent} stroke-width="2.2" />
      <line x1="34" y1="73" x2="66" y2="73" stroke={accent} stroke-width="2.2" />
    {:else if type === 'n'}
      <path
        d="M 25,84 C 25,72 34,64 42,57 C 37,58 31,61 25,62 C 20,62 18,56 21,51 C 25,43 32,33 38,25 C 39,20 40,15 44,13 C 46,16 48,18 50,18 C 53,15 56,13 60,13 C 60,17 59,20 58,22 C 69,27 77,41 77,60 C 77,70 75,78 75,84 Z"
        {fill}
        {stroke}
        stroke-width="2.6"
        stroke-linejoin="round"
      />
      <path
        d="M 55,22 C 67,28 75,42 75,60 C 75,70 74,78 74,84 L 54,84 C 55,68 58,52 50,41 C 55,34 57,28 55,22 Z"
        fill={shade}
      />
      <circle cx="38" cy="35" r="2.6" fill={accent} />
      <path d="M 28,53 C 30,51 32,51 33,53" fill="none" stroke={accent} stroke-width="2" stroke-linecap="round" />
      <rect x="22" y="81" width="56" height="7" rx="3.5" fill={base} {stroke} stroke-width="2.4" />
    {:else if type === 'b'}
      <circle cx="50" cy="17" r="5" {fill} {stroke} stroke-width="2.4" />
      <path
        d="M 50,22 C 36,30 31,45 34,58 C 36,64 38,68 35,73 L 26,81 L 26,88 L 74,88 L 74,81 L 65,73 C 62,68 64,64 66,58 C 69,45 64,30 50,22 Z"
        {fill}
        {stroke}
        stroke-width="2.6"
        stroke-linejoin="round"
      />
      <path
        d="M 50,22 C 64,30 69,45 66,58 C 64,64 62,68 65,73 L 74,81 L 74,88 L 50,88 Z"
        fill={shade}
      />
      <path d="M 43,43 L 57,43 M 50,36 L 50,50" stroke={accent} stroke-width="2.8" stroke-linecap="round" />
      <rect x="22" y="81" width="56" height="7" rx="3.5" fill={base} {stroke} stroke-width="2.4" />
      <rect x="33" y="68" width="34" height="5" rx="2.5" {fill} {stroke} stroke-width="2.2" />
    {:else if type === 'q'}
      <circle cx="20" cy="28" r="4.5" {fill} {stroke} stroke-width="2.2" />
      <circle cx="35" cy="21" r="4.5" {fill} {stroke} stroke-width="2.2" />
      <circle cx="50" cy="18" r="4.8" {fill} {stroke} stroke-width="2.2" />
      <circle cx="65" cy="21" r="4.5" {fill} {stroke} stroke-width="2.2" />
      <circle cx="80" cy="28" r="4.5" {fill} {stroke} stroke-width="2.2" />
      <path
        d="M 21,32 L 33,55 L 36,25 L 45,53 L 50,23 L 55,53 L 64,25 L 67,55 L 79,32 L 70,74 L 76,81 L 76,88 L 24,88 L 24,81 L 30,74 Z"
        {fill}
        {stroke}
        stroke-width="2.6"
        stroke-linejoin="round"
      />
      <path
        d="M 50,23 L 55,53 L 64,25 L 67,55 L 79,32 L 70,74 L 76,81 L 76,88 L 50,88 Z"
        fill={shade}
      />
      <rect x="22" y="81" width="56" height="7" rx="3.5" fill={base} {stroke} stroke-width="2.4" />
      <line x1="30" y1="73" x2="70" y2="73" stroke={accent} stroke-width="2.2" />
    {:else if type === 'k'}
      <path d="M 50,11 L 50,24 M 43,16 L 57,16" stroke={stroke} stroke-width="3.6" stroke-linecap="round" />
      <path
        d="M 50,25 C 43,25 39,28 38,34 C 31,29 21,31 19,41 C 17,52 26,64 31,73 L 24,81 L 24,88 L 76,88 L 76,81 L 69,73 C 74,64 83,52 81,41 C 79,31 69,29 62,34 C 61,28 57,25 50,25 Z"
        {fill}
        {stroke}
        stroke-width="2.6"
        stroke-linejoin="round"
      />
      <path
        d="M 50,25 C 57,25 61,28 62,34 C 69,29 79,31 81,41 C 83,52 74,64 69,73 L 76,81 L 76,88 L 50,88 Z"
        fill={shade}
      />
      <path d="M 50,35 L 50,66" stroke={accent} stroke-width="2.2" stroke-linecap="round" />
      <rect x="22" y="81" width="56" height="7" rx="3.5" fill={base} {stroke} stroke-width="2.4" />
      <line x1="31" y1="73" x2="69" y2="73" stroke={accent} stroke-width="2.2" />
    {/if}
  </svg>
{/if}
