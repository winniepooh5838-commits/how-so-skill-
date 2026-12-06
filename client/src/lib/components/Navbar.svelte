<script lang="ts">
  import { page } from '$app/state';
  import { goto } from '$app/navigation';
  import { auth } from '#lib/stores/auth.svelte';
  import { prefs } from '#lib/stores/preferences.svelte';
  import { BOARD_THEMES } from '#lib/config';
  import {
    Search,
    Home,
    Swords,
    Bot,
    Puzzle,
    Microscope,
    Trophy,
    User,
    Volume2,
    VolumeX,
    Palette,
    PanelLeft,
    LogOut,
    LogIn,
    Zap
  } from 'lucide-svelte';

  interface Props {
    onOpenAuth: () => void;
  }

  let { onOpenAuth }: Props = $props();
  let collapsed = $state(false);
  let showThemes = $state(false);
  let showSearch = $state(false);
  let searchQuery = $state('');

  const navItems = [
    { href: '/', label: 'Home', icon: Home, exact: true },
    { href: '/play/online', label: 'Play Online', icon: Swords },
    { href: '/play/bot', label: 'Play Bots', icon: Bot },
    { href: '/puzzles', label: 'Puzzles', icon: Puzzle },
    { href: '/analysis', label: 'Analysis', icon: Microscope },
    { href: '/leaderboard', label: 'Leaderboard', icon: Trophy }
  ];

  function isActive(href: string, exact = false): boolean {
    if (exact) return page.url.pathname === href;
    return page.url.pathname.startsWith(href);
  }

  function handleSearchSubmit(e: Event) {
    e.preventDefault();
    const q = searchQuery.trim();
    if (!q) return;
    showSearch = false;
    searchQuery = '';
    void goto(`/profile/${encodeURIComponent(q)}`);
  }
</script>

<aside
  data-collapsible={collapsed ? 'icon' : 'expanded'}
  class="group flex md:flex-col justify-between bg-[#0d0d0e] border-b md:border-b-0 md:border-r border-white/[0.06] md:sticky md:top-0 md:h-screen shrink-0 transition-[width] duration-300 ease-[cubic-bezier(.22,1,.36,1)] motion-reduce:transition-none {collapsed
    ? 'md:w-[68px]'
    : 'md:w-[232px]'}"
>
  <div class="flex md:flex-col items-center md:items-stretch w-full min-h-0 flex-1">
    <!-- Brand Header -->
    <div class="flex items-center justify-between px-4 py-3.5 md:mb-1 shrink-0">
      <a href="/" class="flex items-center gap-2 text-white select-none">
        {#if collapsed}
          <span class="text-xl font-black tracking-wider">A</span>
        {:else}
          <span class="text-[21px] font-black tracking-[0.08em] uppercase leading-none">
            ALYXIA
          </span>
        {/if}
      </a>
      <button
        type="button"
        onclick={() => (collapsed = !collapsed)}
        class="hidden md:flex items-center justify-center rounded-md p-1 text-neutral-500 hover:text-neutral-200 hover:bg-white/5 transition cursor-pointer"
        title={collapsed ? 'Expand sidebar' : 'Collapse sidebar'}
      >
        <PanelLeft class="w-4 h-4" />
      </button>
    </div>

    <div class="flex-1 overflow-auto py-2 scrollbar-hidden min-h-0 overscroll-contain overflow-x-hidden overflow-y-auto flex md:flex-col gap-2 px-2.5 transition-[padding] duration-300 ease-[cubic-bezier(.22,1,.36,1)] group-data-[collapsible=icon]:px-2 motion-reduce:transition-none">
      <!-- Search Trigger -->
      <button
        type="button"
        onclick={() => (showSearch = !showSearch)}
        class="hidden md:flex items-center gap-3.5 rounded-lg px-3 py-2 text-[13.5px] font-medium text-[#d4d4d8] hover:bg-white/[0.04] hover:text-white transition cursor-pointer"
        title="Search player"
      >
        <Search class="w-[17px] h-[17px] shrink-0 text-neutral-300" />
        {#if !collapsed}
          <span>Search</span>
        {/if}
      </button>

      {#if showSearch && !collapsed}
        <form onsubmit={handleSearchSubmit} class="px-1">
          <input
            type="text"
            bind:value={searchQuery}
            placeholder="Find player..."
            class="w-full rounded-lg bg-[#161618] border border-white/10 px-2.5 py-1.5 text-xs text-white placeholder:text-neutral-500 focus:border-white/25 focus:outline-none"
          />
        </form>
      {/if}

      <!-- Main Nav -->
      <nav class="flex md:flex-col gap-1 overflow-x-auto">
      {#each navItems as item}
        {@const active = isActive(item.href, item.exact)}
        {@const Icon = item.icon}
        <a
          href={item.href}
          class="flex items-center gap-3.5 rounded-lg px-3 py-2 text-[13.5px] font-medium transition whitespace-nowrap {active
            ? 'bg-white/[0.06] text-white'
            : 'text-[#d4d4d8] hover:bg-white/[0.04] hover:text-white'}"
          title={collapsed ? item.label : undefined}
        >
          <Icon
            class="w-[17px] h-[17px] shrink-0 {active ? 'text-white' : 'text-neutral-300'}"
            fill={active ? 'currentColor' : 'none'}
          />
          {#if !collapsed}
            <span>{item.label}</span>
          {/if}
        </a>
      {/each}

      <!-- Profile Link -->
      {#if auth.user}
        {@const profileActive = page.url.pathname.startsWith('/profile')}
        <a
          href={`/profile/${auth.user.username}`}
          class="flex items-center gap-3.5 rounded-lg px-3 py-2 text-[13.5px] font-medium transition whitespace-nowrap {profileActive
            ? 'bg-[#1c1c1f] text-white'
            : 'text-[#d4d4d8] hover:bg-[#151517] hover:text-white'}"
        >
          <User
            class="w-[17px] h-[17px] shrink-0 {profileActive ? 'text-white' : 'text-neutral-300'}"
            fill={profileActive ? 'currentColor' : 'none'}
          />
          {#if !collapsed}
            <span>Profile</span>
          {/if}
        </a>
      {/if}

      <!-- Sound Toggle -->
      <button
        type="button"
        onclick={() => prefs.toggleSound()}
        class="hidden md:flex items-center justify-between rounded-lg px-3 py-2 text-[13.5px] font-medium text-[#d4d4d8] hover:bg-[#151517] hover:text-white transition cursor-pointer"
        title="Toggle sound"
      >
        <span class="flex items-center gap-3.5">
          {#if prefs.soundEnabled}
            <Volume2 class="w-[17px] h-[17px] shrink-0 text-neutral-300" />
          {:else}
            <VolumeX class="w-[17px] h-[17px] shrink-0 text-neutral-500" />
          {/if}
          {#if !collapsed}
            <span>Sound</span>
          {/if}
        </span>
        {#if !collapsed}
          <span class="text-[10px] font-semibold px-1.5 py-0.5 rounded bg-white/[0.06] text-neutral-400">
            {prefs.soundEnabled ? 'ON' : 'OFF'}
          </span>
        {/if}
      </button>
      </nav>
    </div>
  </div>

  <!-- Bottom Section (Luduvo-style pills + profile row) -->
  <div class="hidden md:flex flex-col gap-3 px-2.5 pb-3 pt-2">
    {#if !collapsed}
      <div class="relative flex items-center gap-2 px-1">
        <div
          class="flex items-center gap-1.5 rounded-full bg-[#18181b] border border-white/[0.08] px-3 py-1.5 text-xs font-semibold text-white"
          title="Blitz Rating"
        >
          <Zap class="w-3.5 h-3.5 text-neutral-300" />
          <span>{auth.user?.blitzRating ?? 1200}</span>
        </div>

        <button
          type="button"
          onclick={() => (showThemes = !showThemes)}
          class="flex items-center gap-1.5 rounded-full bg-[#18181b] hover:bg-[#222226] border border-white/[0.08] px-3.5 py-1.5 text-xs font-medium text-neutral-200 transition cursor-pointer"
        >
          <Palette class="w-3.5 h-3.5 text-neutral-300" />
          <span>Theme</span>
        </button>

        {#if showThemes}
          <div class="absolute bottom-11 left-0 right-0 rounded-xl bg-[#161618] border border-white/10 p-1.5 shadow-2xl z-40">
            {#each BOARD_THEMES as t}
              <button
                type="button"
                onclick={() => {
                  prefs.setTheme(t.id);
                  showThemes = false;
                }}
                class="w-full flex items-center gap-2 rounded-lg px-2.5 py-1.5 text-xs text-left hover:bg-white/5 cursor-pointer {prefs.themeId === t.id
                  ? 'text-white font-semibold bg-white/5'
                  : 'text-neutral-300'}"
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
    {/if}

    {#if auth.user}
      <div class="flex items-center justify-between px-2 py-1.5 rounded-lg hover:bg-[#151517] transition">
        <a href={`/profile/${auth.user.username}`} class="flex items-center gap-2.5 min-w-0">
          <div
            class="h-8 w-8 rounded-full flex items-center justify-center text-xs font-bold text-[#0a0a0b] shrink-0"
            style="background-color: {auth.user.avatarColor}"
          >
            {auth.user.username[0].toUpperCase()}
          </div>
          {#if !collapsed}
            <div class="min-w-0 leading-tight">
              <div class="text-[13px] font-semibold text-white truncate">{auth.user.username}</div>
              <div class="text-[11px] text-neutral-500 truncate">@{auth.user.username.toLowerCase()}</div>
            </div>
          {/if}
        </a>
        {#if !collapsed}
          <button
            type="button"
            onclick={() => void auth.logout()}
            class="text-neutral-500 hover:text-rose-400 p-1 cursor-pointer"
            title="Sign out"
          >
            <LogOut class="w-3.5 h-3.5" />
          </button>
        {/if}
      </div>
    {:else}
      <button
        type="button"
        onclick={onOpenAuth}
        class="flex items-center gap-2.5 px-2 py-1.5 rounded-lg hover:bg-[#151517] transition text-left cursor-pointer"
      >
        <div class="h-8 w-8 rounded-full bg-[#1c1c1f] border border-white/10 flex items-center justify-center text-neutral-300 shrink-0">
          <LogIn class="w-4 h-4" />
        </div>
        {#if !collapsed}
          <div class="min-w-0 leading-tight">
            <div class="text-[13px] font-semibold text-white">Sign In</div>
            <div class="text-[11px] text-neutral-500 truncate">@{auth.guestName.toLowerCase()}</div>
          </div>
        {/if}
      </button>
    {/if}
  </div>
</aside>
