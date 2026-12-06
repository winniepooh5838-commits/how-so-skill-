<script lang="ts">
  import { onMount } from 'svelte';
  import { supabase } from '#lib/supabase';
  import Icons8 from '#lib/components/Icons8.svelte';

  interface PlayerRow {
    id: string;
    username: string;
    bullet_rating: number;
    blitz_rating: number;
    rapid_rating: number;
    puzzle_rating: number;
    avatar_color: string;
  }

  let category = $state<'blitz' | 'bullet' | 'rapid' | 'puzzle'>('blitz');
  let players = $state<PlayerRow[]>([]);
  let loading = $state(true);

  async function loadLeaderboard(cat: typeof category) {
    category = cat;
    loading = true;
    if (!supabase) {
      loading = false;
      return;
    }
    const col =
      cat === 'bullet'
        ? 'bullet_rating'
        : cat === 'rapid'
          ? 'rapid_rating'
          : cat === 'puzzle'
            ? 'puzzle_rating'
            : 'blitz_rating';

    const { data } = await supabase
      .from('profiles')
      .select('id, username, bullet_rating, blitz_rating, rapid_rating, puzzle_rating, avatar_color')
      .order(col, { ascending: false })
      .limit(25);

    players = data || [];
    loading = false;
  }

  onMount(() => {
    void loadLeaderboard('blitz');
  });

  function getRating(p: PlayerRow): number {
    if (category === 'bullet') return p.bullet_rating;
    if (category === 'rapid') return p.rapid_rating;
    if (category === 'puzzle') return p.puzzle_rating;
    return p.blitz_rating;
  }
</script>

<div class="mx-auto max-w-3xl rounded-2xl bg-[#111111] border border-white/10 p-6 space-y-5">
  <div class="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
    <h1 class="text-2xl font-extrabold text-white flex items-center gap-2.5">
      <Icons8 name="trophy" color="ebbbff" size={24} />
      Leaderboard
    </h1>

    <div class="flex gap-1.5 rounded-lg bg-[#181818] p-1">
      {#each ['bullet', 'blitz', 'rapid', 'puzzle'] as const as cat}
        <button
          type="button"
          onclick={() => loadLeaderboard(cat)}
          class="rounded-md px-3 py-1.5 text-xs font-semibold capitalize transition cursor-pointer {category === cat
            ? 'bg-[#ebbbff] text-[#0a0a0a]'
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
    <div class="divide-y divide-white/5 rounded-xl bg-[#181818] border border-white/5 overflow-hidden">
      {#each players as player, idx}
        <a
          href={`/profile/${player.username}`}
          class="flex items-center justify-between px-4 py-3 hover:bg-white/5 transition"
        >
          <div class="flex items-center gap-3">
            <span class="w-6 text-sm font-mono font-bold text-stone-400">#{idx + 1}</span>
            <div
              class="h-8 w-8 rounded-full flex items-center justify-center text-xs font-bold text-[#0a0a0a]"
              style="background-color: {player.avatar_color}"
            >
              {player.username[0].toUpperCase()}
            </div>
            <span class="font-semibold text-white">{player.username}</span>
          </div>
          <span class="font-mono text-base font-bold text-[#ebbbff]">{getRating(player)}</span>
        </a>
      {/each}
    </div>
  {/if}
</div>
