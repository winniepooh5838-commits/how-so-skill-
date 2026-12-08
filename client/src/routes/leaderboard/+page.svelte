<script lang="ts">
  import { onMount } from 'svelte';
  import { supabase } from '#lib/supabase';
  import { auth } from '#lib/stores/auth.svelte';
  import { Trophy } from 'lucide-svelte';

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

  function playerAvatar(player: PlayerRow): string {
    if (auth.user?.id === player.id) return auth.avatarSrc;
    if (typeof window !== 'undefined') {
      try {
        const raw = localStorage.getItem(`alyxia_profile_custom_${player.id}`);
        if (raw) {
          const parsed = JSON.parse(raw);
          if (parsed?.avatarImage) return parsed.avatarImage;
        }
      } catch {}
    }
    return '/starter-avatar.webp';
  }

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

<div class="mx-auto max-w-4xl space-y-5">
  <!-- Header Card -->
  <div class="rounded-xl bg-[#111111]/75 backdrop-blur-md p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
    <div class="flex items-center gap-3">
      <Trophy class="w-6 h-6 text-[#ebbbff]" />
      <div>
        <h1 class="text-xl font-extrabold text-white">Leaderboard</h1>
        <p class="text-xs text-neutral-400">Top players ranked by {category} rating</p>
      </div>
    </div>

    <div class="flex gap-1 rounded-xl bg-[#181818]/75 p-1">
      {#each ['bullet', 'blitz', 'rapid', 'puzzle'] as const as cat}
        <button
          type="button"
          onclick={() => loadLeaderboard(cat)}
          class="rounded-lg px-3.5 py-1.5 text-xs font-semibold capitalize transition-all duration-150 cursor-pointer {category === cat
            ? 'btn-primary font-bold'
            : 'text-neutral-300 hover:text-white hover:bg-[#222222]'}"
        >
          {cat}
        </button>
      {/each}
    </div>
  </div>

  <!-- Rankings List -->
  <div class="rounded-xl bg-[#111111]/75 backdrop-blur-md p-4">
    {#if loading}
      <div class="py-10 text-center text-sm text-neutral-400">Loading rankings...</div>
    {:else if players.length === 0}
      <div class="py-10 text-center text-sm text-neutral-400">
        No registered players yet. Create an account to appear on the leaderboard!
      </div>
    {:else}
      <div class="space-y-1.5">
        {#each players as player, idx}
          <a
            href={`/profile/${player.username}`}
            class="flex items-center justify-between rounded-xl bg-[#161616]/80 backdrop-blur-md hover:bg-[#1e1e1e] px-4 py-3 transition"
          >
            <div class="flex items-center gap-3.5 min-w-0">
              <span
                class="w-7 text-sm font-mono font-bold shrink-0 {idx === 0
                  ? 'text-amber-400'
                  : idx === 1
                    ? 'text-neutral-300'
                    : idx === 2
                      ? 'text-amber-600'
                      : 'text-neutral-500'}"
              >
                #{idx + 1}
              </span>
              <img
                src={playerAvatar(player)}
                alt={player.username}
                class="h-8 w-8 rounded-full object-cover bg-[#181818]/75 shrink-0"
              />
              <span class="font-semibold text-white truncate">{player.username}</span>
            </div>

            <div class="flex items-center gap-5 shrink-0">
              <div class="hidden sm:flex items-center gap-3 text-[11px] font-mono text-neutral-500">
                <span>B {player.bullet_rating}</span>
                <span>Z {player.blitz_rating}</span>
                <span>R {player.rapid_rating}</span>
              </div>
              <span class="font-mono text-base font-extrabold text-[#ebbbff] min-w-[48px] text-right">
                {getRating(player)}
              </span>
            </div>
          </a>
        {/each}
      </div>
    {/if}
  </div>
</div>
