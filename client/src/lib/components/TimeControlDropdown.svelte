<script lang="ts">
  import { TIME_CONTROLS } from '#lib/config';
  import { Clock, ChevronsUpDown, Check } from 'lucide-svelte';

  interface Props {
    value: string;
    disabled?: boolean;
  }

  let { value = $bindable('5+0'), disabled = false }: Props = $props();
  let open = $state(false);
  let containerEl = $state<HTMLDivElement | null>(null);
  let triggerEl = $state<HTMLButtonElement | null>(null);
  let menuEl = $state<HTMLDivElement | null>(null);
  let menuPos = $state<{ left: number; width: number; top?: number; bottom?: number }>({
    left: 0,
    width: 0,
    top: 0
  });

  const selected = $derived(
    TIME_CONTROLS.find((t) => t.value === value) ?? TIME_CONTROLS[4]
  );

  function updatePosition() {
    if (!triggerEl) return;
    const rect = triggerEl.getBoundingClientRect();
    const spaceBelow = window.innerHeight - rect.bottom;
    const openUpward = spaceBelow < 280 && rect.top > spaceBelow;
    menuPos = openUpward
      ? { left: rect.left, width: rect.width, bottom: window.innerHeight - rect.top + 6 }
      : { left: rect.left, width: rect.width, top: rect.bottom + 6 };
  }

  function toggleOpen() {
    if (open) {
      open = false;
      return;
    }
    updatePosition();
    open = true;
  }

  function selectOption(tcValue: string) {
    value = tcValue;
    open = false;
  }

  function handleWindowClick(e: MouseEvent) {
    const target = e.target as Node;
    if (
      open &&
      containerEl &&
      !containerEl.contains(target) &&
      (!menuEl || !menuEl.contains(target))
    ) {
      open = false;
    }
  }

  function handleKeydown(e: KeyboardEvent) {
    if (e.key === 'Escape' && open) open = false;
  }

  function handleScrollOrResize() {
    if (open) updatePosition();
  }

  function portal(node: HTMLElement) {
    document.body.appendChild(node);
    return {
      destroy() {
        node.remove();
      }
    };
  }
</script>

<svelte:window
  onclick={handleWindowClick}
  onkeydown={handleKeydown}
  onresize={handleScrollOrResize}
  onscroll={handleScrollOrResize}
/>

<div bind:this={containerEl} class="relative w-full">
  <button
    bind:this={triggerEl}
    type="button"
    {disabled}
    onclick={toggleOpen}
    aria-haspopup="listbox"
    aria-expanded={open}
    class="w-full flex items-center justify-between gap-2.5 rounded-lg bg-[#181818]/55 hover:bg-[#222222] border border-white/[0.06] disabled:opacity-50 px-3.5 py-2.5 text-sm font-medium text-white transition cursor-pointer"
  >
    <span class="flex items-center gap-2.5 min-w-0">
      <Clock class="w-4 h-4 text-[#ebbbff] shrink-0" />
      <span class="truncate">{selected.label} · {selected.category}</span>
    </span>
    <ChevronsUpDown class="w-4 h-4 text-neutral-400 shrink-0" />
  </button>

  {#if open && !disabled}
    <div
      bind:this={menuEl}
      use:portal
      role="listbox"
      style="left: {menuPos.left}px; width: {menuPos.width}px; {menuPos.top !== undefined
        ? `top: ${menuPos.top}px;`
        : `bottom: ${menuPos.bottom}px;`}"
      class="fixed z-[60] max-h-[300px] overflow-y-auto rounded-xl bg-[#141414]/95 backdrop-blur-xl border border-white/[0.09] p-1 shadow-2xl space-y-0.5"
    >
      {#each TIME_CONTROLS as tc}
        {@const isSelected = tc.value === value}
        <button
          type="button"
          role="option"
          aria-selected={isSelected}
          onclick={() => selectOption(tc.value)}
          class="w-full flex items-center justify-between gap-2.5 rounded-lg px-2.5 py-2 text-sm transition text-left cursor-pointer {isSelected
            ? 'bg-[#262626] text-white font-semibold'
            : 'text-neutral-200 hover:bg-[#1e1e1e] font-medium'}"
        >
          <span class="flex items-center gap-2.5 min-w-0">
            {#if isSelected}
              <Check class="w-4 h-4 text-[#ebbbff] shrink-0" />
            {:else}
              <span class="w-4 shrink-0"></span>
            {/if}
            <span class="truncate">{tc.label} · {tc.category}</span>
          </span>
          <span class="text-xs font-mono text-neutral-400 shrink-0">{tc.value}</span>
        </button>
      {/each}
    </div>
  {/if}
</div>
