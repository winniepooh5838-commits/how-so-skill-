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
    LogIn,
    Settings,
    ArrowLeftRight
  } from 'lucide-svelte';

  interface Props {
    onOpenAuth: () => void;
  }

  let { onOpenAuth }: Props = $props();
  let collapsed = $state(false);
  let userMenuOpen = $state(false);
  let userMenuEl = $state<HTMLDivElement | null>(null);

  function handleWindowClick(e: MouseEvent) {
    if (userMenuOpen && userMenuEl && !userMenuEl.contains(e.target as Node)) {
      userMenuOpen = false;
    }
  }

  function handleWindowKeydown(e: KeyboardEvent) {
    if (e.key === 'Escape' && userMenuOpen) userMenuOpen = false;
  }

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

<svelte:window onclick={handleWindowClick} onkeydown={handleWindowKeydown} />

<aside
  data-collapsible={collapsed ? 'icon' : 'expanded'}
  class="group flex md:flex-col justify-between bg-[#111111] border-b md:border-b-0 md:border-r border-[#ffffff14] md:sticky md:top-0 md:h-screen shrink-0 transition-[width] duration-300 ease-[cubic-bezier(.22,1,.36,1)] motion-reduce:transition-none {collapsed
    ? 'md:w-[86px]'
    : 'md:w-[290px]'}"
>
  <div class="flex md:flex-col items-center md:items-stretch w-full min-h-0 flex-1">
    <!-- Brand Header (flush-left with nav icons) -->
    <div class="flex items-center justify-between px-4 pt-3.5 pb-1.5 shrink-0">
      <a href="/" class="flex items-center text-white select-none">
        {#if collapsed}
          <img src="/alyxia-icon.png" alt="Alyxia" class="h-[43px] w-[43px] object-contain" />
        {:else}
          <img src="/alyxia-logo.png" alt="Alyxia" class="h-[48px] w-auto object-contain object-left" />
        {/if}
      </a>
      <button
        type="button"
        onclick={() => (collapsed = !collapsed)}
        class="hidden md:flex items-center justify-center rounded-md p-1.5 text-neutral-500 hover:text-neutral-200 hover:bg-white/5 transition cursor-pointer"
        title={collapsed ? 'Expand sidebar' : 'Collapse sidebar'}
      >
        <PanelLeft class="w-[21px] h-[21px]" />
      </button>
    </div>

    <div class="flex-1 overflow-auto pt-1.5 pb-2.5 scrollbar-hidden min-h-0 overscroll-contain overflow-x-hidden overflow-y-auto flex md:flex-col gap-1.5 px-2.5 transition-[padding] duration-300 ease-[cubic-bezier(.22,1,.36,1)] group-data-[collapsible=icon]:px-2 motion-reduce:transition-none">
      <!-- Main Nav -->
      <nav class="flex md:flex-col gap-1 overflow-x-auto">
        {#each navItems as item}
          {@const active = isActive(item.href, item.exact)}
          {@const Icon = item.icon}
          <a
            href={item.href}
            class="flex items-center gap-3.5 rounded-md px-3.5 py-2 text-[17px] font-medium transition whitespace-nowrap {active
              ? 'bg-[#181818] text-white font-semibold'
              : 'text-neutral-200 hover:bg-[#151515] hover:text-white'}"
            title={collapsed ? item.label : undefined}
          >
            <Icon
              class="w-[21px] h-[21px] shrink-0 {active ? 'text-white' : 'text-neutral-300'}"
              strokeWidth={active ? 2.2 : 1.9}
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
            class="flex items-center gap-3.5 rounded-md px-3.5 py-2 text-[17px] font-medium transition whitespace-nowrap {profileActive
              ? 'bg-[#181818] text-white font-semibold'
              : 'text-neutral-200 hover:bg-[#151515] hover:text-white'}"
          >
            <User
              class="w-[21px] h-[21px] shrink-0 {profileActive ? 'text-white' : 'text-neutral-300'}"
              strokeWidth={profileActive ? 2.2 : 1.9}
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
          class="hidden md:flex items-center justify-between rounded-md px-3.5 py-2 text-[17px] font-medium text-neutral-200 hover:bg-[#151515] hover:text-white transition cursor-pointer"
          title="Toggle sound"
        >
          <span class="flex items-center gap-3.5">
            {#if prefs.soundEnabled}
              <Volume2 class="w-[21px] h-[21px] shrink-0 text-neutral-300" strokeWidth={1.9} />
            {:else}
              <VolumeX class="w-[21px] h-[21px] shrink-0 text-neutral-500" strokeWidth={1.9} />
            {/if}
            {#if !collapsed}
              <span>Sound</span>
            {/if}
          </span>
          {#if !collapsed}
            <span class="text-[13px] font-semibold px-2 py-0.5 rounded bg-white/[0.06] text-neutral-400">
              {prefs.soundEnabled ? 'ON' : 'OFF'}
            </span>
          {/if}
        </button>
      </nav>
    </div>
  </div>

  <!-- Bottom Section (compact pills + profile row) -->
  <div bind:this={userMenuEl} class="relative hidden md:flex flex-col gap-2.5 px-3 pb-3.5 pt-2.5">
    {#if auth.user && !collapsed}
      <div class="flex items-center gap-2 px-1">
        <span class="inline-flex items-center gap-1.5 rounded-lg bg-[#181818] px-3 py-1.5 text-[16px] font-semibold text-white">
          <span class="text-[#ebbbff]">⚡</span>
          <span>{auth.user.blitzRating}</span>
        </span>
        <a
          href="/settings"
          class="inline-flex items-center rounded-lg bg-[#181818] hover:bg-[#222222] px-3 py-1.5 text-[16px] font-medium text-neutral-200 hover:text-white transition"
        >
          Settings
        </a>
      </div>
    {/if}
    {#if auth.user}
      {#if userMenuOpen}
        <div class="absolute bottom-full left-2.5 mb-1 z-40 w-[176px] rounded-xl bg-[#141414] border border-white/[0.08] shadow-2xl overflow-hidden">
          <div class="p-1">
            <a
              href={`/profile/${auth.user.username}`}
              onclick={() => (userMenuOpen = false)}
              class="flex items-center gap-2 rounded-lg px-2.5 py-1.5 text-[13px] font-medium text-neutral-200 hover:bg-[#1f1f1f] hover:text-white transition"
            >
              <User class="w-3.5 h-3.5 text-neutral-300 shrink-0" />
              <span>Profile</span>
            </a>
            <a
              href="/settings"
              onclick={() => (userMenuOpen = false)}
              class="flex items-center gap-2 rounded-lg px-2.5 py-1.5 text-[13px] font-medium text-neutral-200 hover:bg-[#1f1f1f] hover:text-white transition"
            >
              <Settings class="w-3.5 h-3.5 text-neutral-300 shrink-0" />
              <span>Settings</span>
            </a>
          </div>

          <div class="border-t border-white/[0.08] p-1">
            <a
              href="/auth?mode=login"
              onclick={() => (userMenuOpen = false)}
              class="flex items-center gap-2 rounded-lg px-2.5 py-1.5 text-[13px] font-medium text-neutral-200 hover:bg-[#1f1f1f] hover:text-white transition"
            >
              <ArrowLeftRight class="w-3.5 h-3.5 text-neutral-300 shrink-0" />
              <span>Switch account</span>
            </a>
            <button
              type="button"
              onclick={() => {
                userMenuOpen = false;
                void auth.logout();
              }}
              class="w-full flex items-center gap-2 rounded-lg px-2.5 py-1.5 text-[13px] font-medium text-neutral-200 hover:bg-[#1f1f1f] hover:text-rose-300 transition text-left cursor-pointer"
            >
              <LogOut class="w-3.5 h-3.5 text-neutral-300 shrink-0" />
              <span>Log Out</span>
            </button>
          </div>
        </div>
      {/if}

      <button
        type="button"
        onclick={() => (userMenuOpen = !userMenuOpen)}
        class="w-full flex items-center gap-3 px-2.5 py-2 rounded-lg hover:bg-[#181818] transition text-left cursor-pointer"
      >
        <div
          class="h-[43px] w-[43px] rounded-full flex items-center justify-center text-[16px] font-bold text-[#0a0a0a] shrink-0"
          style="background-color: {auth.user.avatarColor}"
        >
          {auth.user.username[0].toUpperCase()}
        </div>
        {#if !collapsed}
          <div class="min-w-0 leading-tight">
            <div class="text-[17px] font-semibold text-white truncate">{auth.user.username}</div>
            <div class="text-[14px] text-neutral-500 truncate">@{auth.user.username.toLowerCase()}</div>
          </div>
        {/if}
      </button>
    {:else}
      <a
        href="/auth"
        class="flex items-center gap-3 px-2.5 py-2 rounded-lg hover:bg-[#181818] transition text-left"
      >
        <div class="h-[43px] w-[43px] rounded-full bg-[#181818] border border-white/10 flex items-center justify-center text-neutral-300 shrink-0">
          <LogIn class="w-[21px] h-[21px]" />
        </div>
        {#if !collapsed}
          <div class="min-w-0 leading-tight">
            <div class="text-[17px] font-semibold text-white">Sign In</div>
            <div class="text-[14px] text-neutral-500 truncate">@{auth.guestName.toLowerCase()}</div>
          </div>
        {/if}
      </a>
    {/if}
  </div>
</aside>
