<script lang="ts">
  import { page } from '$app/state';
  import { auth } from '#lib/stores/auth.svelte';
  import { prefs } from '#lib/stores/preferences.svelte';
  import PixelIcon, { type PixelIconName } from '#lib/components/PixelIcon.svelte';

  interface Props {
    onOpenAuth: () => void;
  }

  let { onOpenAuth: _onOpenAuth }: Props = $props();
  let collapsed = $state(false);

  const navItems: { href: string; label: string; icon: PixelIconName; exact?: boolean }[] = [
    { href: '/', label: 'Home', icon: 'home', exact: true },
    { href: '/play/online', label: 'Play Online', icon: 'swords' },
    { href: '/play/bot', label: 'Play Bots', icon: 'bot' },
    { href: '/puzzles', label: 'Puzzles', icon: 'puzzle' },
    { href: '/analysis', label: 'Analysis', icon: 'microscope' },
    { href: '/leaderboard', label: 'Leaderboard', icon: 'trophy' }
  ];

  function isActive(href: string, exact = false): boolean {
    if (exact) return page.url.pathname === href;
    return page.url.pathname.startsWith(href);
  }
</script>

<aside
  data-collapsible={collapsed ? 'icon' : 'expanded'}
  class="px-frame group flex md:flex-col justify-between md:sticky md:top-2 md:h-[calc(100vh-1rem)] shrink-0 overflow-hidden transition-[width] duration-300 ease-[cubic-bezier(.22,1,.36,1)] motion-reduce:transition-none {collapsed
    ? 'md:w-[68px]'
    : 'md:w-[224px]'}"
>
  <div class="flex md:flex-col items-center md:items-stretch w-full min-h-0 flex-1 bg-[#23222b]">
    <!-- Brand Header -->
    <div class="px-titlebar flex items-center justify-between px-3.5 py-2 shrink-0">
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
        <PixelIcon name="collapse" class="w-3.5 h-3.5" />
      </button>
    </div>

    <div class="px-sidebar-body flex-1 overflow-auto py-2.5 scrollbar-hidden min-h-0 overscroll-contain overflow-x-hidden overflow-y-auto flex md:flex-col gap-2 px-2 transition-[padding] duration-300 ease-[cubic-bezier(.22,1,.36,1)] group-data-[collapsible=icon]:px-1.5 motion-reduce:transition-none">
      <!-- Main Nav -->
      <nav class="flex md:flex-col gap-1 overflow-x-auto">
        {#each navItems as item}
          {@const active = isActive(item.href, item.exact)}
          <a
            href={item.href}
            class="flex items-center gap-3 px-2.5 py-1.5 text-[13.5px] font-semibold transition whitespace-nowrap {active
              ? 'px-btn-active text-[#141318]'
              : 'rounded text-white hover:bg-white/10'}"
            title={collapsed ? item.label : undefined}
          >
            <PixelIcon
              name={item.icon}
              dark={active}
              class="w-[18px] h-[18px] shrink-0"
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
            <PixelIcon
              name="user"
              dark={profileActive}
              class="w-[18px] h-[18px] shrink-0"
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
            <PixelIcon
              name={prefs.soundEnabled ? 'sound-on' : 'sound-off'}
              class="w-[18px] h-[18px] shrink-0"
            />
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

  <!-- Bottom Section (profile row with crisp slate divider) -->
  <div class="hidden md:flex flex-col border-t-2 border-[#0d0c11] shadow-[inset_0_2px_0_#4b4659] bg-[#19181f] px-2.5 py-2.5">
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
            <PixelIcon name="logout" class="w-4 h-4" />
          </button>
        {/if}
      </div>
    {:else}
      <a
        href="/auth"
        class="flex items-center gap-2.5 px-1.5 py-1 rounded hover:bg-white/10 transition text-left"
      >
        <div class="px-btn h-8 w-8 flex items-center justify-center shrink-0">
          <PixelIcon name="login" class="w-4 h-4" />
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
