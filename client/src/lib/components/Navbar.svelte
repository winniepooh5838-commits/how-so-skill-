<script lang="ts">
  import { page } from '$app/state';
  import { auth } from '#lib/stores/auth.svelte';
  import { prefs } from '#lib/stores/preferences.svelte';
  import { BOARD_THEMES } from '#lib/config';
  import {
    Crown,
    Swords,
    Bot,
    Puzzle,
    Microscope,
    Trophy,
    Volume2,
    VolumeX,
    Palette,
    LogIn,
    LogOut,
    User
  } from 'lucide-svelte';

  interface Props {
    onOpenAuth: () => void;
  }

  let { onOpenAuth }: Props = $props();
  let showThemes = $state(false);

  const navItems = [
    { href: '/play/online', label: 'Play Online', icon: Swords },
    { href: '/play/bot', label: 'Play Bots', icon: Bot },
    { href: '/puzzles', label: 'Puzzles', icon: Puzzle },
    { href: '/analysis', label: 'Analysis', icon: Microscope },
    { href: '/leaderboard', label: 'Leaderboard', icon: Trophy }
  ];
</script>

<aside class="flex md:flex-col justify-between bg-[#1f1e1b] border-b md:border-b-0 md:border-r border-white/10 px-4 py-3 md:w-56 md:min-h-screen shrink-0">
  <div class="flex md:flex-col items-center md:items-stretch gap-4 md:gap-2 w-full">
    <a href="/" class="flex items-center gap-2.5 px-2 py-2 text-white font-extrabold text-lg tracking-tight">
      <div class="flex h-8 w-8 items-center justify-center rounded-lg bg-[#81b64c] text-[#161512]">
        <Crown class="w-5 h-5" />
      </div>
      <span>Alyxia<span class="text-[#81b64c]">Chess</span></span>
    </a>

    <nav class="flex md:flex-col gap-1 overflow-x-auto md:mt-3">
      {#each navItems as item}
        {@const active = page.url.pathname.startsWith(item.href)}
        {@const Icon = item.icon}
        <a
          href={item.href}
          class="flex items-center gap-3 rounded-lg px-3 py-2.5 text-sm font-medium transition whitespace-nowrap {active
            ? 'bg-[#81b64c]/15 text-[#81b64c]'
            : 'text-stone-300 hover:bg-white/5 hover:text-white'}"
        >
          <Icon class="w-4 h-4 shrink-0" />
          <span>{item.label}</span>
        </a>
      {/each}
    </nav>
  </div>

  <div class="hidden md:flex flex-col gap-2 pt-4 border-t border-white/10">
    <!-- Theme & Sound Controls -->
    <div class="relative flex items-center gap-1.5">
      <button
        type="button"
        onclick={() => prefs.toggleSound()}
        class="flex-1 flex items-center justify-center gap-1.5 rounded-lg bg-[#262421] hover:bg-[#312e2b] px-2.5 py-2 text-xs text-stone-300 transition cursor-pointer"
        title={prefs.soundEnabled ? 'Mute sounds' : 'Enable sounds'}
      >
        {#if prefs.soundEnabled}
          <Volume2 class="w-3.5 h-3.5 text-[#81b64c]" />
        {:else}
          <VolumeX class="w-3.5 h-3.5 text-stone-500" />
        {/if}
        <span>Sound</span>
      </button>

      <button
        type="button"
        onclick={() => (showThemes = !showThemes)}
        class="flex-1 flex items-center justify-center gap-1.5 rounded-lg bg-[#262421] hover:bg-[#312e2b] px-2.5 py-2 text-xs text-stone-300 transition cursor-pointer"
      >
        <Palette class="w-3.5 h-3.5 text-[#81b64c]" />
        <span>Theme</span>
      </button>

      {#if showThemes}
        <div class="absolute bottom-11 left-0 right-0 rounded-lg bg-[#262421] border border-white/10 p-1.5 shadow-xl z-40">
          {#each BOARD_THEMES as t}
            <button
              type="button"
              onclick={() => {
                prefs.setTheme(t.id);
                showThemes = false;
              }}
              class="w-full flex items-center gap-2 rounded px-2 py-1.5 text-xs text-left hover:bg-white/5 cursor-pointer {prefs.themeId === t.id
                ? 'text-[#81b64c] font-semibold'
                : 'text-stone-300'}"
            >
              <span class="flex h-3.5 w-3.5 overflow-hidden rounded-xs border border-white/20">
                <span class="w-1/2 h-full" style="background:{t.light}"></span>
                <span class="w-1/2 h-full" style="background:{t.dark}"></span>
              </span>
              <span>{t.name}</span>
            </button>
          {/each}
        </div>
      {/if}
    </div>

    <!-- User Account -->
    {#if auth.user}
      <div class="flex items-center justify-between rounded-lg bg-[#262421] p-2.5 border border-white/5">
        <a href={`/profile/${auth.user.username}`} class="flex items-center gap-2 min-w-0">
          <div
            class="h-7 w-7 rounded-full flex items-center justify-center text-xs font-bold text-[#161512] shrink-0"
            style="background-color: {auth.user.avatarColor}"
          >
            {auth.user.username[0].toUpperCase()}
          </div>
          <div class="min-w-0">
            <div class="text-xs font-semibold text-white truncate">{auth.user.username}</div>
            <div class="text-[10px] text-stone-400">Blitz {auth.user.blitzRating}</div>
          </div>
        </a>
        <button
          type="button"
          onclick={() => auth.logout()}
          class="text-stone-400 hover:text-rose-400 p-1 cursor-pointer"
          title="Sign out"
        >
          <LogOut class="w-4 h-4" />
        </button>
      </div>
    {:else}
      <button
        type="button"
        onclick={onOpenAuth}
        class="w-full flex items-center justify-center gap-2 rounded-lg bg-[#81b64c] hover:bg-[#93c85c] py-2.5 text-sm font-bold text-[#161512] transition cursor-pointer"
      >
        <LogIn class="w-4 h-4" />
        <span>Sign In</span>
      </button>
      <div class="flex items-center justify-center gap-1.5 text-[11px] text-stone-500">
        <User class="w-3 h-3" />
        <span>Playing as {auth.guestName}</span>
      </div>
    {/if}
  </div>
</aside>
