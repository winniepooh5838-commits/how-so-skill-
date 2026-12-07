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
  class="px-frame px-sidebar-body group flex md:flex-col justify-between md:sticky md:top-2 md:h-[calc(100vh-1rem)] shrink-0 overflow-hidden transition-[width] duration-300 ease-[cubic-bezier(.22,1,.36,1)] motion-reduce:transition-none {collapsed
    ? 'md:w-[68px]'
    : 'md:w-[224px]'}"
>
  <div class="flex md:flex-col items-center md:items-stretch w-full min-h-0 flex-1">
    <!-- Brand Header -->
    <div class="px-titlebar flex items-center justify-between px-3.5 py-2.5 shrink-0">
      <a href="/" class="flex items-center gap-2 text-white select-none">
        {#if collapsed}
          <span class="text-lg font-black tracking-wider">A</span>
        {:else}
          <span class="text-[19px] font-black tracking-[0.08em] uppercase leading-none">
            ALYXIA
          </span>
        {/if}
      </a>
      <button
        type="button"
        onclick={() => (collapsed = !collapsed)}
        class="px-btn hidden md:flex items-center justify-center p-1 cursor-pointer"
        title={collapsed ? 'Expand sidebar' : 'Collapse sidebar'}
      >
        <PanelLeft class="w-3.5 h-3.5" />
      </button>
    </div>

    <div class="px-sidebar-body flex-1 overflow-auto py-2.5 scrollbar-hidden min-h-0 overscroll-contain overflow-x-hidden overflow-y-auto flex md:flex-col gap-2 px-2 transition-[padding] duration-300 ease-[cubic-bezier(.22,1,.36,1)] group-data-[collapsible=icon]:px-1.5 motion-reduce:transition-none">
      <!-- Main Nav -->
      <nav class="flex md:flex-col gap-1 overflow-x-auto">
        {#each navItems as item}
          {@const active = isActive(item.href, item.exact)}
          {@const Icon = item.icon}
          <a
            href={item.href}
            class="flex items-center gap-3 px-2.5 py-1.5 text-[13.5px] font-semibold transition whitespace-nowrap {active
              ? 'px-btn-active text-[#141318]'
              : 'rounded text-white hover:bg-white/10'}"
            title={collapsed ? item.label : undefined}
          >
            <Icon
              class="w-[17px] h-[17px] shrink-0 {active ? 'text-[#141318]' : 'text-white'}"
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
            class="flex items-center gap-3 px-2.5 py-1.5 text-[13.5px] font-semibold transition whitespace-nowrap {profileActive
              ? 'px-btn-active text-[#141318]'
              : 'rounded text-white hover:bg-white/10'}"
          >
            <User
              class="w-[17px] h-[17px] shrink-0 {profileActive ? 'text-[#141318]' : 'text-white'}"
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
          class="hidden md:flex items-center justify-between rounded px-2.5 py-1.5 text-[13.5px] font-medium text-neutral-100 hover:bg-white/10 transition cursor-pointer"
          title="Toggle sound"
        >
          <span class="flex items-center gap-3">
            {#if prefs.soundEnabled}
              <Volume2 class="w-[17px] h-[17px] shrink-0" />
            {:else}
              <VolumeX class="w-[17px] h-[17px] shrink-0 text-neutral-300" />
            {/if}
            {#if !collapsed}
              <span>Sound</span>
            {/if}
          </span>
          {#if !collapsed}
            <span class="px-btn px-1.5 py-0.5 text-[10px] font-bold">
              {prefs.soundEnabled ? 'ON' : 'OFF'}
            </span>
          {/if}
        </button>
      </nav>
    </div>
  </div>

  <!-- Bottom Section (profile row) -->
  <div class="hidden md:flex flex-col border-t-2 border-[#141318] bg-[#464452] px-2.5 py-2.5">
    {#if auth.user}
      <div class="flex items-center justify-between px-1.5 py-1 rounded hover:bg-white/10 transition">
        <a href={`/profile/${auth.user.username}`} class="flex items-center gap-2.5 min-w-0">
          <div
            class="h-8 w-8 rounded-full border-[1.5px] border-[#141318] flex items-center justify-center text-xs font-bold text-[#141318] shrink-0"
            style="background-color: {auth.user.avatarColor}"
          >
            {auth.user.username[0].toUpperCase()}
          </div>
          {#if !collapsed}
            <div class="min-w-0 leading-tight">
              <div class="text-[13px] font-bold text-white truncate">{auth.user.username}</div>
              <div class="text-[11px] text-neutral-300 truncate">@{auth.user.username.toLowerCase()}</div>
            </div>
          {/if}
        </a>
        {#if !collapsed}
          <button
            type="button"
            onclick={() => void auth.logout()}
            class="text-neutral-300 hover:text-rose-300 p-1 cursor-pointer"
            title="Sign out"
          >
            <LogOut class="w-3.5 h-3.5" />
          </button>
        {/if}
      </div>
    {:else}
      <a
        href="/auth"
        class="flex items-center gap-2.5 px-1.5 py-1 rounded hover:bg-white/10 transition text-left"
      >
        <div class="px-btn h-8 w-8 rounded-full flex items-center justify-center shrink-0">
          <LogIn class="w-4 h-4" />
        </div>
        {#if !collapsed}
          <div class="min-w-0 leading-tight">
            <div class="text-[13px] font-bold text-white">Sign In</div>
            <div class="text-[11px] text-neutral-300 truncate">to save progress</div>
          </div>
        {/if}
      </a>
    {/if}
  </div>
</aside>
