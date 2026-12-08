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
  class="relative z-10 group flex md:flex-col justify-between bg-[#111111]/55 backdrop-blur-md border-b md:border-b-0 md:border-r border-[#ffffff14] md:sticky md:top-0 md:h-screen shrink-0 transition-[width] duration-300 ease-[cubic-bezier(.22,1,.36,1)] motion-reduce:transition-none {collapsed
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
            class="group/nav-item relative grid w-full grid-cols-[1.25rem_minmax(0,1fr)_auto] items-center gap-x-3 overflow-hidden rounded-md px-2 py-2 text-[15px] font-medium leading-tight no-underline transition-[padding,column-gap,background-color] duration-300 ease-[cubic-bezier(.22,1,.36,1)] hover:bg-[#181818]/55 hover:text-white focus-visible:ring-2 focus-visible:ring-[#ebbbff] focus-visible:ring-offset-1 focus-visible:ring-offset-[#111111] group-data-[collapsible=icon]:grid-cols-[1.25rem_0_0] group-data-[collapsible=icon]:gap-x-0 group-data-[collapsible=icon]:px-3.5 motion-reduce:transition-none whitespace-nowrap {active
              ? 'bg-[#181818]/55 text-white'
              : 'text-neutral-200'}"
            title={collapsed ? item.label : undefined}
          >
            <Icon
              class="w-5 h-5 shrink-0 {active ? 'text-white' : 'text-neutral-300'}"
              strokeWidth={active ? 2.1 : 1.9}
              fill="none"
            />
            <span class="truncate">{item.label}</span>
            <span></span>
          </a>
        {/each}

        <!-- Profile Link -->
        {#if auth.user}
          {@const profileActive = page.url.pathname.startsWith('/profile')}
          <a
            href={`/profile/${auth.user.username}`}
            class="group/nav-item relative grid w-full grid-cols-[1.25rem_minmax(0,1fr)_auto] items-center gap-x-3 overflow-hidden rounded-md px-2 py-2 text-[15px] font-medium leading-tight no-underline transition-[padding,column-gap,background-color] duration-300 ease-[cubic-bezier(.22,1,.36,1)] hover:bg-[#181818]/55 hover:text-white focus-visible:ring-2 focus-visible:ring-[#ebbbff] focus-visible:ring-offset-1 focus-visible:ring-offset-[#111111] group-data-[collapsible=icon]:grid-cols-[1.25rem_0_0] group-data-[collapsible=icon]:gap-x-0 group-data-[collapsible=icon]:px-3.5 motion-reduce:transition-none whitespace-nowrap {profileActive
              ? 'bg-[#181818]/55 text-white'
              : 'text-neutral-200'}"
            title={collapsed ? 'Profile' : undefined}
          >
            <User
              class="w-5 h-5 shrink-0 {profileActive ? 'text-white' : 'text-neutral-300'}"
              strokeWidth={profileActive ? 2.1 : 1.9}
              fill="none"
            />
            <span class="truncate">Profile</span>
            <span></span>
          </a>
        {/if}

        <!-- Sound Toggle -->
        <button
          type="button"
          onclick={() => prefs.toggleSound()}
          class="hidden md:grid group/nav-item relative w-full grid-cols-[1.25rem_minmax(0,1fr)_auto] items-center gap-x-3 overflow-hidden rounded-md px-2 py-2 text-left text-[15px] font-medium leading-tight text-neutral-200 transition-[padding,column-gap,background-color] duration-300 ease-[cubic-bezier(.22,1,.36,1)] hover:bg-[#181818]/55 hover:text-white focus-visible:ring-2 focus-visible:ring-[#ebbbff] focus-visible:ring-offset-1 focus-visible:ring-offset-[#111111] group-data-[collapsible=icon]:grid-cols-[1.25rem_0_0] group-data-[collapsible=icon]:gap-x-0 group-data-[collapsible=icon]:px-3.5 motion-reduce:transition-none cursor-pointer"
          title="Toggle sound"
        >
          {#if prefs.soundEnabled}
            <Volume2 class="w-5 h-5 shrink-0 text-neutral-300" strokeWidth={1.9} />
          {:else}
            <VolumeX class="w-5 h-5 shrink-0 text-neutral-500" strokeWidth={1.9} />
          {/if}
          <span class="truncate">Sound</span>
          <span class="text-[11px] font-semibold px-1.5 py-0.5 rounded bg-white/[0.06] text-neutral-400">
            {prefs.soundEnabled ? 'ON' : 'OFF'}
          </span>
        </button>
      </nav>
    </div>
  </div>

  <!-- Bottom Section (compact profile row) -->
  <div bind:this={userMenuEl} class="relative hidden md:flex flex-col px-2.5 pb-3 pt-2">
    {#if auth.user}
      {#if userMenuOpen}
        <div class="absolute bottom-full left-3 mb-1.5 z-40 w-[192px] rounded-lg bg-[#111111]/55 backdrop-blur-md border border-white/[0.12] shadow-2xl overflow-hidden">
          <div class="p-1">
            <a
              href={`/profile/${auth.user.username}`}
              onclick={() => (userMenuOpen = false)}
              class="flex items-center gap-2.5 rounded px-2.5 py-1.5 text-[13.5px] font-medium text-neutral-200 hover:bg-[#1e1e1e] hover:text-white transition"
            >
              <User class="w-4 h-4 text-neutral-300 shrink-0" />
              <span>Profile</span>
            </a>
            <a
              href="/settings"
              onclick={() => (userMenuOpen = false)}
              class="flex items-center gap-2.5 rounded px-2.5 py-1.5 text-[13.5px] font-medium text-neutral-200 hover:bg-[#1e1e1e] hover:text-white transition"
            >
              <Settings class="w-4 h-4 text-neutral-300 shrink-0" />
              <span>Settings</span>
            </a>
          </div>

          <div class="border-t border-white/[0.1] p-1">
            <a
              href="/auth?mode=login"
              onclick={() => (userMenuOpen = false)}
              class="flex items-center gap-2.5 rounded px-2.5 py-1.5 text-[13.5px] font-medium text-neutral-200 hover:bg-[#1e1e1e] hover:text-white transition"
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
              class="w-full flex items-center gap-2.5 rounded px-2.5 py-1.5 text-[13.5px] font-medium text-neutral-200 hover:bg-[#1e1e1e] hover:text-rose-300 transition text-left cursor-pointer"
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
        class="w-full flex items-center gap-2.5 px-2 py-1.5 rounded-lg hover:bg-[#181818]/55 transition text-left cursor-pointer"
      >
        <img
          src={auth.avatarSrc}
          alt={auth.user.username}
          class="h-8 w-8 rounded-full object-cover bg-[#181818]/55 shrink-0"
        />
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
        class="flex items-center gap-2.5 px-2 py-1.5 rounded-lg hover:bg-[#181818]/55 transition text-left"
      >
        <div class="h-8 w-8 rounded-full bg-[#181818]/55 border border-white/10 flex items-center justify-center text-neutral-300 shrink-0">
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
