<script lang="ts">
  export type PixelIconName =
    | 'home'
    | 'swords'
    | 'bot'
    | 'puzzle'
    | 'microscope'
    | 'trophy'
    | 'sound-on'
    | 'sound-off'
    | 'users'
    | 'login'
    | 'logout'
    | 'user'
    | 'collapse'
    | 'close';

  interface Props {
    name: PixelIconName;
    class?: string;
    dark?: boolean;
  }

  let { name, class: className = 'w-4 h-4', dark = false }: Props = $props();
  const fill = $derived(dark ? '#141318' : '#ffffff');
  const stroke = $derived(dark ? '#141318' : '#141318');
</script>

<svg
  viewBox="0 0 16 16"
  shape-rendering="crispEdges"
  class={className}
  aria-hidden="true"
>
  {#if name === 'home'}
    <path
      d="M8 1L1 7h2v7h4V9h2v5h4V7h2L8 1z"
      fill={fill}
      stroke={stroke}
      stroke-width="1.2"
      stroke-linejoin="miter"
    />
  {:else if name === 'swords'}
    <path
      d="M2 2h3l4 4 4-4h1v3l-4 4 2 2-1.5 1.5-2-2-2 2L5 11l2-2-4-4V2zM2 12l2 2 2-2-2-2-2 2zm10 0l2 2 2-2-2-2-2 2z"
      fill={fill}
      stroke={stroke}
      stroke-width="1.1"
    />
  {:else if name === 'bot'}
    <rect x="7" y="1" width="2" height="2" fill={fill} stroke={stroke} stroke-width="1" />
    <rect x="2" y="3" width="12" height="10" rx="1" fill={fill} stroke={stroke} stroke-width="1.3" />
    <rect x="4" y="6" width="2" height="2" fill="#141318" />
    <rect x="10" y="6" width="2" height="2" fill="#141318" />
    <rect x="5" y="10" width="6" height="1.5" fill="#141318" />
  {:else if name === 'puzzle'}
    <path
      d="M6 2a2 2 0 0 1 4 0h3v4a2 2 0 0 1 0 4v4H9a2 2 0 0 1-4 0H2V9a2 2 0 0 1 0-4V2h4z"
      fill={fill}
      stroke={stroke}
      stroke-width="1.2"
    />
  {:else if name === 'microscope'}
    <path
      d="M6 2h3v6H6V2zm4 2h2v5a4 4 0 0 1-4 4H4v2h9v-2h-2a5 5 0 0 0 2-9zM4 10h5v2H4v-2z"
      fill={fill}
      stroke={stroke}
      stroke-width="1.1"
    />
  {:else if name === 'trophy'}
    <path
      d="M4 2h8v5a4 4 0 0 1-8 0V2zM2 3h2v3H2V3zm10 0h2v3h-2V3zM7 11h2v2H7v-2zm-2 2h6v2H5v-2z"
      fill={fill}
      stroke={stroke}
      stroke-width="1.1"
    />
  {:else if name === 'sound-on'}
    <path
      d="M2 6h3l4-3v10L5 10H2V6zm9 0.5a3 3 0 0 1 0 3m2-5a5.5 5.5 0 0 1 0 7"
      fill={fill}
      stroke={stroke}
      stroke-width="1.2"
      stroke-linecap="square"
    />
  {:else if name === 'sound-off'}
    <path
      d="M2 6h3l4-3v10L5 10H2V6z"
      fill={fill}
      stroke={stroke}
      stroke-width="1.2"
    />
    <path d="M11 6l3 4m0-4l-3 4" stroke={fill} stroke-width="1.8" stroke-linecap="square" />
  {:else if name === 'users'}
    <circle cx="6" cy="5" r="2.5" fill={fill} stroke={stroke} stroke-width="1.1" />
    <path d="M1.5 14c0-2.5 2-4 4.5-4s4.5 1.5 4.5 4H1.5z" fill={fill} stroke={stroke} stroke-width="1.1" />
    <circle cx="11.5" cy="5.5" r="2" fill={fill} stroke={stroke} stroke-width="1.1" />
    <path d="M10.5 14h4.5c0-2-1.5-3.2-3.5-3.5" fill={fill} stroke={stroke} stroke-width="1.1" />
  {:else if name === 'login'}
    <path
      d="M7 2h6v12H7v-2h4V4H7V2zM2 7h6V5l3.5 3L8 11V9H2V7z"
      fill={fill}
      stroke={stroke}
      stroke-width="1"
    />
  {:else if name === 'logout'}
    <path
      d="M3 2h6v2H5v8h4v2H3V2zm6 5h4V5l2 3-2 3V9H9V7z"
      fill={fill}
      stroke={stroke}
      stroke-width="1"
    />
  {:else if name === 'user'}
    <circle cx="8" cy="5" r="3" fill={fill} stroke={stroke} stroke-width="1.2" />
    <path d="M2.5 14c0-3 2.5-4.5 5.5-4.5s5.5 1.5 5.5 4.5h-11z" fill={fill} stroke={stroke} stroke-width="1.2" />
  {:else if name === 'collapse'}
    <rect x="2" y="2" width="12" height="12" fill="none" stroke={fill} stroke-width="1.5" />
    <rect x="5" y="2" width="1.5" height="12" fill={fill} />
  {:else if name === 'close'}
    <path d="M4 4l8 8M12 4l-8 8" stroke={fill} stroke-width="2" stroke-linecap="square" />
  {/if}
</svg>
