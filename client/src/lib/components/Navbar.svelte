<script lang="ts">
  import { page } from '$app/state';
  import { auth } from '#lib/stores/auth.svelte';
  import { prefs } from '#lib/stores/preferences.svelte';
  import SettingsModal from '#lib/components/SettingsModal.svelte';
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
  let settingsOpen = $state(false);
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
    ? 'md:w-[68px]'
    : 'md:w-[232px]'}"
>
  <div class="flex md:flex-col items-center md:items-stretch w-full min-h-0 flex-1">
    <!-- Brand Header -->
    <div class="flex items-center justify-between px-4 pt-2.5 pb-1 shrink-0">
      <a href="/" class="flex items-center gap-2 text-white select-none">
        {#if collapsed}
          <img src="/alyxia-icon.png" alt="Alyxia" class="h-9 w-9 object-contain" />
        {:else}
          <img src="/alyxia-logo.png" alt="Alyxia" class="h-11 w-auto object-contain" />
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

    <div class="flex-1 overflow-auto pt-1 pb-2 scrollbar-hidden min-h-0 overscroll-contain overflow-x-hidden overflow-y-auto flex md:flex-col gap-2 px-2.5 transition-[padding] duration-300 ease-[cubic-bezier(.22,1,.36,1)] group-data-[collapsible=icon]:px-2 motion-reduce:transition-none">
      <!-- Main Nav -->
      <nav class="flex md:flex-col gap-1 overflow-x-auto">
        {#each navItems as item}
          {@const active = isActive(item.href, item.exact)}
          {@const Icon = item.icon}
          <a
            href={item.href}
            class="flex items-center gap-3 rounded-md px-2.5 py-1.5 text-[13.5px] font-normal transition whitespace-nowrap {active
              ? 'bg-[#181818] text-white'
              : 'text-[#e5e5e5] hover:bg-[#161616] hover:text-white'}"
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
            class="flex items-center gap-3 rounded-md px-2.5 py-1.5 text-[13.5px] font-normal transition whitespace-nowrap {profileActive
              ? 'bg-[#181818] text-white'
              : 'text-[#e5e5e5] hover:bg-[#161616] hover:text-white'}"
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
            <span class="text-[10px] font-semibold px-1.5 py-0.5 rounded bg-white/[0.06] text-neutral-400">
              {prefs.soundEnabled ? 'ON' : 'OFF'}
            </span>
          {/if}
        </button>
      </nav>
    </div>
  </div>

  <!-- Bottom Section (profile row + upward popover menu) -->
  <div bind:this={userMenuEl} class="relative hidden md:flex flex-col gap-3 px-2.5 pb-3 pt-2">
    {#if auth.user}
      {#if userMenuOpen}
        <div class="absolute bottom-full left-2.5 mb-2 z-40 min-w-[208px] rounded-xl bg-[#161616] border border-white/[0.08] shadow-2xl overflow-hidden">
          <div class="p-1 space-y-0.5">
            <a
              href={`/profile/${auth.user.username}`}
              onclick={() => (userMenuOpen = false)}
              class="flex items-center gap-2.5 rounded-lg px-3 py-2 text-[13px] font-medium text-neutral-200 hover:bg-[#222222] hover:text-white transition"
            >
              <User class="w-4 h-4 text-neutral-300 shrink-0" />
              <span>Profile</span>
            </a>
            <button
              type="button"
              onclick={() => {
                userMenuOpen = false;
                settingsOpen = true;
              }}
              class="w-full flex items-center gap-2.5 rounded-lg px-3 py-2 text-[13px] font-medium text-neutral-200 hover:bg-[#222222] hover:text-white transition text-left cursor-pointer"
            >
              <Settings class="w-4 h-4 text-neutral-300 shrink-0" />
              <span>Settings</span>
            </button>
          </div>

          <div class="border-t border-white/[0.08] p-1 space-y-0.5">
            <a
              href="/auth?mode=login"
              onclick={() => (userMenuOpen = false)}
              class="flex items-center gap-2.5 rounded-lg px-3 py-2 text-[13px] font-medium text-neutral-200 hover:bg-[#222222] hover:text-white transition"
            >
              <ArrowLeftRight class="w-4 h-4 text-neutral-300 shrink-0" />
              <span>Switch account</span>
            </a>
            <button
              type="button"
              onclick={() => {
                userMenuOpen = false;
                void auth.logout();
              }}
              class="w-full flex items-center gap-2.5 rounded-lg px-3 py-2 text-[13px] font-medium text-neutral-200 hover:bg-[#222222] hover:text-rose-300 transition text-left cursor-pointer"
            >
              <LogOut class="w-4 h-4 text-neutral-300 shrink-0" />
              <span>Log Out</span>
            </button>
          </div>
        </div>
      {/if}

      <button
        type="button"
        onclick={() => (userMenuOpen = !userMenuOpen)}
        class="w-full flex items-center gap-2.5 px-2 py-1.5 rounded-lg hover:bg-[#181818] transition text-left cursor-pointer"
      >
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
      </button>
    {:else}
      <a
        href="/auth"
        class="flex items-center gap-2.5 px-2 py-1.5 rounded-lg hover:bg-[#181818] transition text-left"
      >
        <div class="h-8 w-8 rounded-full bg-[#181818] border border-white/10 flex items-center justify-center text-neutral-300 shrink-0">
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

<SettingsModal open={settingsOpen} onClose={() => (settingsOpen = false)} />
