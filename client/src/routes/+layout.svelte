<script lang="ts">
  import '../app.css';
  import Navbar from '#lib/components/Navbar.svelte';
  import AuthModal from '#lib/components/AuthModal.svelte';

  let { children } = $props();
  let authOpen = $state(false);
</script>

<svelte:head>
  <title>Alyxia Chess — Play, Analyze & Master Chess</title>
</svelte:head>

<div class="flex flex-col md:flex-row min-h-screen bg-[#09090b] text-[#e6e4e0]">
  <Navbar onOpenAuth={() => (authOpen = true)} />
  <main class="flex-1 p-4 md:p-6 overflow-y-auto">
    {@render children()}
  </main>
</div>

<AuthModal open={authOpen} onClose={() => (authOpen = false)} />
