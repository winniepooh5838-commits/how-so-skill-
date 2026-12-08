<script lang="ts">
  import '../app.css';
  import { page } from '$app/state';
  import Navbar from '#lib/components/Navbar.svelte';
  import AuthModal from '#lib/components/AuthModal.svelte';

  let { children } = $props();
  let authOpen = $state(false);
  const isAuthPage = $derived(page.url.pathname === '/auth');

  const ROUTE_TITLES: Array<[string, string]> = [
    ['/play/online', 'Play Online'],
    ['/play/bot', 'Play Bots'],
    ['/puzzles', 'Puzzles'],
    ['/analysis', 'Analysis'],
    ['/leaderboard', 'Leaderboard'],
    ['/settings', 'Settings'],
    ['/profile', 'Profile'],
    ['/auth', 'Sign In']
  ];

  const pageTitle = $derived.by(() => {
    const p = page.url.pathname;
    if (p === '/') return 'Home';
    return ROUTE_TITLES.find(([prefix]) => p.startsWith(prefix))?.[1] ?? null;
  });
</script>

<svelte:head>
  <title>{pageTitle ? `Alyxia │ ${pageTitle}` : 'Alyxia'}</title>
</svelte:head>

{#if isAuthPage}
  {@render children()}
{:else}
  <div class="relative flex flex-col md:flex-row min-h-screen text-white">
    <!-- Dark obsidian & lavender-tinted 60fps water background -->
    <div class="pointer-events-none fixed inset-0 z-0 overflow-hidden bg-[#0a0a0a]" aria-hidden="true">
      <video
        src="/bg-water.mp4"
        autoplay
        loop
        muted
        playsinline
        class="h-full w-full object-cover opacity-35 grayscale contrast-125 brightness-50"
      ></video>
      <div
        class="absolute inset-0 mix-blend-color opacity-35"
        style="background: radial-gradient(circle at 60% 25%, #ebbbff 0%, #1a1224 55%, #0a0a0a 100%);"
      ></div>
      <div class="absolute inset-0 bg-gradient-to-b from-[#0a0a0a]/60 via-[#0a0a0a]/35 to-[#0a0a0a]/85"></div>
    </div>

    <Navbar onOpenAuth={() => (authOpen = true)} />
    <main class="relative z-10 flex-1 p-4 md:p-6 overflow-y-auto">
      {@render children()}
    </main>
  </div>

  <AuthModal open={authOpen} onClose={() => (authOpen = false)} />
{/if}
