<script lang="ts">
  import '../app.css';
  import { page } from '$app/state';
  import Navbar from '#lib/components/Navbar.svelte';
  import AuthModal from '#lib/components/AuthModal.svelte';

  let { children } = $props();
  let authOpen = $state(false);
  const isAuthPage = $derived(page.url.pathname === '/auth');
</script>

<svelte:head>
  <title>Alyxia Chess — Play, Analyze & Master Chess</title>
</svelte:head>

{#if isAuthPage}
  {@render children()}
{:else}
  <div class="flex flex-col md:flex-row min-h-screen bg-[#1c1b22] text-white p-2 gap-2">
    <Navbar onOpenAuth={() => (authOpen = true)} />
    <main class="px-frame flex-1 p-3 md:p-4 overflow-y-auto">
      {@render children()}
    </main>
  </div>

  <AuthModal open={authOpen} onClose={() => (authOpen = false)} />
{/if}
