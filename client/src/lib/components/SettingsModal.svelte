<script lang="ts">
  import { auth } from '#lib/stores/auth.svelte';
  import { prefs } from '#lib/stores/preferences.svelte';
  import { BOARD_THEMES } from '#lib/config';
  import { X, Check } from 'lucide-svelte';

  interface Props {
    open: boolean;
    onClose: () => void;
  }

  let { open, onClose }: Props = $props();
  let usernameInput = $state('');
  let statusMsg = $state('');
  let statusErr = $state('');
  let saving = $state(false);

  $effect(() => {
    if (open && auth.user) {
      usernameInput = auth.user.username;
      statusMsg = '';
      statusErr = '';
    }
  });

  async function saveUsername(e: Event) {
    e.preventDefault();
    statusMsg = '';
    statusErr = '';
    saving = true;
    const res = await auth.updateUsername(usernameInput);
    saving = false;
    if (!res.ok) {
      statusErr = res.error || 'Failed to update username';
      return;
    }
    statusMsg = 'Username updated';
  }
</script>

{#if open}
  <div class="fixed inset-0 z-50 flex items-center justify-center bg-black/75 backdrop-blur-sm p-4">
    <div class="relative w-full max-w-md rounded-2xl bg-[#111111] border border-white/[0.08] p-6 shadow-2xl space-y-5">
      <div class="flex items-center justify-between">
        <h2 class="text-lg font-bold text-white">Settings</h2>
        <button
          type="button"
          onclick={onClose}
          class="rounded-lg p-1.5 text-neutral-400 hover:bg-[#1a1a1a] hover:text-white transition cursor-pointer"
          aria-label="Close settings"
        >
          <X class="w-4 h-4" />
        </button>
      </div>

      {#if auth.user}
        <form onsubmit={saveUsername} class="space-y-2">
          <label for="settings-username" class="block text-xs font-semibold text-neutral-300">
            Username
          </label>
          <div class="flex gap-2">
            <input
              id="settings-username"
              type="text"
              bind:value={usernameInput}
              minlength="3"
              maxlength="20"
              class="flex-1 rounded-lg bg-[#181818] border border-white/[0.08] px-3 py-2 text-sm text-white focus:border-[#ebbbff] focus:outline-none"
            />
            <button
              type="submit"
              disabled={saving}
              class="btn-primary rounded-lg px-4 py-2 text-xs font-bold disabled:opacity-50 cursor-pointer"
            >
              {saving ? 'Saving...' : 'Save'}
            </button>
          </div>
          {#if statusErr}
            <p class="text-xs text-rose-400">{statusErr}</p>
          {:else if statusMsg}
            <p class="text-xs text-[#ebbbff]">{statusMsg}</p>
          {/if}
        </form>
      {/if}

      <div class="space-y-2">
        <div class="text-xs font-semibold text-neutral-300">Board Theme</div>
        <div class="grid grid-cols-2 gap-2">
          {#each BOARD_THEMES as theme}
            {@const selected = prefs.themeId === theme.id}
            <button
              type="button"
              onclick={() => prefs.setTheme(theme.id)}
              class="flex items-center justify-between rounded-xl px-3 py-2 text-xs font-medium transition cursor-pointer {selected
                ? 'bg-[#222222] text-white ring-1 ring-[#ebbbff]/50'
                : 'bg-[#181818] text-neutral-300 hover:bg-[#1e1e1e]'}"
            >
              <span class="flex items-center gap-2">
                <span class="flex h-4 w-4 overflow-hidden rounded border border-white/10">
                  <span class="w-1/2 h-full" style="background-color: {theme.light}"></span>
                  <span class="w-1/2 h-full" style="background-color: {theme.dark}"></span>
                </span>
                <span>{theme.name}</span>
              </span>
              {#if selected}
                <Check class="w-3.5 h-3.5 text-[#ebbbff]" />
              {/if}
            </button>
          {/each}
        </div>
      </div>

      <div class="space-y-2 pt-1 border-t border-white/[0.08]">
        <button
          type="button"
          onclick={() => prefs.toggleCoordinates()}
          class="w-full flex items-center justify-between rounded-xl bg-[#181818] hover:bg-[#1e1e1e] px-3.5 py-2.5 text-xs font-medium text-neutral-200 transition cursor-pointer"
        >
          <span>Board Coordinates</span>
          <span class="font-semibold {prefs.showCoordinates ? 'text-[#ebbbff]' : 'text-neutral-500'}">
            {prefs.showCoordinates ? 'ON' : 'OFF'}
          </span>
        </button>

        <button
          type="button"
          onclick={() => prefs.toggleSound()}
          class="w-full flex items-center justify-between rounded-xl bg-[#181818] hover:bg-[#1e1e1e] px-3.5 py-2.5 text-xs font-medium text-neutral-200 transition cursor-pointer"
        >
          <span>Sound Effects</span>
          <span class="font-semibold {prefs.soundEnabled ? 'text-[#ebbbff]' : 'text-neutral-500'}">
            {prefs.soundEnabled ? 'ON' : 'OFF'}
          </span>
        </button>
      </div>
    </div>
  </div>
{/if}
