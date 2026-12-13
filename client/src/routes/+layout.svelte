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

  function handleGlobalPointerDown(e: PointerEvent) {
    if (e.button !== 0) return;
    const target = e.target as HTMLElement | null;
    const btn = target?.closest('button, [role="button"], a.btn-primary, nav a') as HTMLElement | null;
    if (!btn || (btn as HTMLButtonElement).disabled) return;
    if (btn.closest('[data-no-ripple], [role="grid"]')) return;

    const rect = btn.getBoundingClientRect();
    if (rect.width < 12 || rect.height < 12) return;

    const x = e.clientX - rect.left;
    const y = e.clientY - rect.top;
    const radius = Math.hypot(Math.max(x, rect.width - x), Math.max(y, rect.height - y));

    const host = document.createElement('span');
    host.className = 'alyxia-ripple-host';
    host.style.left = `${rect.left}px`;
    host.style.top = `${rect.top}px`;
    host.style.width = `${rect.width}px`;
    host.style.height = `${rect.height}px`;
    host.style.borderRadius = getComputedStyle(btn).borderRadius;

    const ripple = document.createElement('span');
    ripple.className = 'alyxia-ripple';
    ripple.style.left = `${x}px`;
    ripple.style.top = `${y}px`;
    ripple.style.width = `${radius * 2}px`;
    ripple.style.height = `${radius * 2}px`;

    host.appendChild(ripple);
    document.body.appendChild(host);

    const cleanup = () => host.remove();
    ripple.addEventListener('animationend', cleanup, { once: true });
    setTimeout(cleanup, 500);
  }
</script>

<svelte:window onpointerdown={handleGlobalPointerDown} />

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
        class="h-full w-full object-cover opacity-40 grayscale contrast-125 brightness-50 blur-[14px] scale-105"
      ></video>
      <div
        class="absolute inset-0 mix-blend-color opacity-40 backdrop-blur-sm"
        style="background: radial-gradient(circle at 60% 25%, #ebbbff 0%, #1a1224 55%, #0a0a0a 100%);"
      ></div>
      <div
        class="absolute inset-0"
        style="background: radial-gradient(ellipse at 50% 45%, rgba(10, 10, 10, 0.12) 0%, rgba(10, 10, 10, 0.58) 58%, rgba(5, 5, 8, 0.94) 100%);"
      ></div>
      <div class="absolute inset-0 bg-gradient-to-b from-[#0a0a0a]/55 via-transparent to-[#0a0a0a]/85"></div>
    </div>

    <Navbar onOpenAuth={() => (authOpen = true)} />
    <main class="relative z-10 flex-1 p-4 md:p-6 overflow-y-auto">
      {@render children()}
    </main>
  </div>

  <AuthModal open={authOpen} onClose={() => (authOpen = false)} />
{/if}
