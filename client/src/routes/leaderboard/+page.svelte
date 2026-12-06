<script lang="ts">
  import { onMount } from 'svelte';
  import { API_URL } from '#lib/config';
  import { Trophy } from 'lucide-svelte';

  interface PlayerRow {
    id: string;
    username: string;
    bulletRating: number;
    blitzRating: number;
    rapidRating: number;
    puzzleRating: number;
    avatarColor: string;
  }

  let category = $state<'blitz' | 'bullet' | 'rapid' | 'puzzle'>('blitz');
  let players = $state<PlayerRow[]>([]);
  let loading = $state(true);

  async function loadLeaderboard(cat: typeof category) {
    category = cat;
    loading = true;
    try {
      const res = await fetch(`${API_URL}/api/leaderboard?category=${cat}`);
      if (res.ok) {
        const data = await res.json();
        players = data.players || [];
      }
    } finally {
      loading = false;
    }
  }

  onMount(() => {
    void loadLeaderboard('blitz');
  });

  function getRating(p: PlayerRow): number {
    if (category === 'bullet') return p.bulletRating;
    if (category === 'rapid') return p.rapidRating;
    if (category === 'puzzle') return p.puzzleRating;
    return p.blitzRating;
  }
</script>

<div class="mx-auto max-w-3xl rounded-2xl bg-[#1f1e1b] border border-white/10 p-6 space-y-5">
  <div class="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
    <h1 class="text-2xl font-extrabold text-white flex items-center gap-2.5">
      <Trophy class="w-6 h-6 text-[#81b64c]" />
      Leaderboard
    </h1>

    <div class="flex gap-1.5 rounded-lg bg-[#262421] p-1">
      {#each ['bullet', 'blitz', 'rapid', 'puzzle'] as const as cat}
        <button
          type="button"
          onclick={() => loadLeaderboard(cat)}
          class="rounded-md px-3 py-1.5 text-xs font-semibold capitalize transition cursor-pointer {category === cat
            ? 'bg-[#81b64c] text-[#161512]'
            : 'text-stone-300 hover:text-white'}"
        >
          {cat}
        </button>
      {/each}
    </div>
  </div>

  {#if loading}
    <div class="py-8 text-center text-sm text-stone-400">Loading rankings...</div>
  {:else if players.length === 0}
    <div class="py-8 text-center text-sm text-stone-400">
      No registered players yet. Create an account to appear on the leaderboard!
    </div>
  {:else}
    <div class="divide-y divide-white/5 rounded-xl bg-[#262421] border border-white/5 overflow-hidden">
      {#each players as player, idx}
        <a
          href={`/profile/${player.username}`}
          class="flex items-center justify-between px-4 py-3 hover:bg-white/5 transition"
        >
          <div class="flex items-center gap-3">
            <span class="w-6 text-sm font-mono font-bold text-stone-400">#{idx + 1}</span>
            <div
              class="h-8 w-8 rounded-full flex items-center justify-center text-xs font-bold text-[#161512]"
              style="background-color: {player.avatarColor}"
            >
              {player.username[0].toUpperCase()}
            </div>
            <span class="font-semibold text-white">{player.username}</span>
          </div>
          <span class="font-mono text-base font-bold text-[#81b64c]">{getRating(player)}</span>
        </a>
      {/each}
    </div>
  {/if}
</div>
