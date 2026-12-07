<script lang="ts">
  import { page } from '$app/state';
  import { auth } from '#lib/stores/auth.svelte';
  import { prefs } from '#lib/stores/preferences.svelte';
  import {
    Home,
    Swords,
    Bot,
    Puzzle,
    Microscope,
    Trophy,
    User,
    Volume2,
    VolumeX,
    PanelLeft,
    LogOut,
    LogIn
  } from 'lucide-svelte';

  interface Props {
    onOpenAuth: () => void;
  }

  let { onOpenAuth }: Props = $props();
  let collapsed = $state(false);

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
</script>

<aside
  data-collapsible={collapsed ? 'icon' : 'expanded'}
  class="group neu-surface flex md:flex-col justify-between md:rounded-2xl md:m-3 md:mr-0 md:sticky md:top-3 md:h-[calc(100vh-1.5rem)] shrink-0 transition-[width] duration-300 ease-[cubic-bezier(.22,1,.36,1)] motion-reduce:transition-none {collapsed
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
      <!-- Main Nav -->
      <nav class="flex md:flex-col gap-1 overflow-x-auto">
        {#each navItems as item}
          {@const active = isActive(item.href, item.exact)}
          {@const Icon = item.icon}
          <a
            href={item.href}
            class="flex items-center gap-3 rounded-xl px-2.5 py-2 text-[13.5px] font-medium transition whitespace-nowrap {active
              ? 'neu-btn-active text-white'
              : 'text-[#e5e5e5] hover:bg-white/[0.04] hover:text-white'}"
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
            class="flex items-center gap-3 rounded-xl px-2.5 py-2 text-[13.5px] font-medium transition whitespace-nowrap {profileActive
              ? 'neu-btn-active text-white'
              : 'text-[#e5e5e5] hover:bg-white/[0.04] hover:text-white'}"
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
          class="hidden md:flex items-center justify-between rounded-md px-2.5 py-1.5 text-[13.5px] font-normal text-[#e5e5e5] hover:bg-[#161616] hover:text-white transition cursor-pointer"
          title="Toggle sound"
        >
          <span class="flex items-center gap-3">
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
            <span class="neu-inset text-[10px] font-semibold px-2 py-0.5 rounded-md text-[#ebbbff]">
              {prefs.soundEnabled ? 'ON' : 'OFF'}
            </span>
          {/if}
        </button>
      </nav>
    </div>
  </div>

  <!-- Bottom Section (profile row) -->
  <div class="hidden md:flex flex-col gap-3 px-2.5 pb-3 pt-2">
    {#if auth.user}
      <div class="flex items-center justify-between px-2 py-1.5 rounded-lg hover:bg-[#181818] transition">
        <a href={`/profile/${auth.user.username}`} class="flex items-center gap-2.5 min-w-0">
          <div
            class="h-8 w-8 rounded-full flex items-center justify-center text-xs font-bold text-[#0a0a0a] shrink-0"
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
      <a
        href="/auth"
        class="neu-btn flex items-center gap-2.5 px-2.5 py-2 rounded-xl text-left"
      >
        <div class="neu-inset h-8 w-8 rounded-full flex items-center justify-center text-[#ebbbff] shrink-0">
          <LogIn class="w-4 h-4" />
        </div>
        {#if !collapsed}
          <div class="min-w-0 leading-tight">
            <div class="text-[13px] font-semibold text-white">Sign In</div>
            <div class="text-[11px] text-neutral-500 truncate">@{auth.guestName.toLowerCase()}</div>
          </div>
        {/if}
      </a>
    {/if}
  </div>
</aside>
