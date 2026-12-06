<script lang="ts">
  import { onMount } from 'svelte';
  import { page } from '$app/state';
  import { API_URL } from '#lib/config';
  import { Microscope, Copy } from 'lucide-svelte';

  interface ProfileResponse {
    user: {
      id: string;
      username: string;
      bulletRating: number;
      blitzRating: number;
      rapidRating: number;
      puzzleRating: number;
      avatarColor: string;
      createdAt: string;
    };
    stats: { total: number; wins: number; losses: number; draws: number };
    games: Array<{
      id: string;
      whiteName: string;
      blackName: string;
      whiteRating: number;
      blackRating: number;
      timeControl: string;
      result: string;
      termination: string;
      pgn: string;
      createdAt: string;
    }>;
  }

  let profile = $state<ProfileResponse | null>(null);
  let error = $state('');

  onMount(async () => {
    const username = page.params.username;
    try {
      const res = await fetch(`${API_URL}/api/users/${username}`);
      if (!res.ok) {
        error = 'Player not found';
        return;
      }
      profile = await res.json();
    } catch {
      error = 'Unable to load profile';
    }
  });
</script>

<div class="mx-auto max-w-4xl space-y-6">
  {#if error}
    <div class="rounded-xl bg-[#1f1e1b] border border-white/10 p-8 text-center text-stone-400">
      {error}
    </div>
  {:else if !profile}
    <div class="rounded-xl bg-[#1f1e1b] border border-white/10 p-8 text-center text-stone-400">
      Loading profile...
    </div>
  {:else}
    <!-- Header -->
    <div class="rounded-2xl bg-[#1f1e1b] border border-white/10 p-6 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
      <div class="flex items-center gap-4">
        <div
          class="h-14 w-14 rounded-full flex items-center justify-center text-2xl font-extrabold text-[#161512]"
          style="background-color: {profile.user.avatarColor}"
        >
          {profile.user.username[0].toUpperCase()}
        </div>
        <div>
          <h1 class="text-2xl font-extrabold text-white">{profile.user.username}</h1>
          <p class="text-xs text-stone-400">
            {profile.stats.total} games · {profile.stats.wins}W / {profile.stats.draws}D / {profile.stats.losses}L
          </p>
        </div>
      </div>

      <div class="grid grid-cols-4 gap-2 text-center">
        <div class="rounded-lg bg-[#262421] px-3 py-2">
          <div class="text-[10px] text-stone-400 uppercase">Bullet</div>
          <div class="font-mono text-sm font-bold text-white">{profile.user.bulletRating}</div>
        </div>
        <div class="rounded-lg bg-[#262421] px-3 py-2">
          <div class="text-[10px] text-stone-400 uppercase">Blitz</div>
          <div class="font-mono text-sm font-bold text-[#81b64c]">{profile.user.blitzRating}</div>
        </div>
        <div class="rounded-lg bg-[#262421] px-3 py-2">
          <div class="text-[10px] text-stone-400 uppercase">Rapid</div>
          <div class="font-mono text-sm font-bold text-white">{profile.user.rapidRating}</div>
        </div>
        <div class="rounded-lg bg-[#262421] px-3 py-2">
          <div class="text-[10px] text-stone-400 uppercase">Puzzle</div>
          <div class="font-mono text-sm font-bold text-amber-400">{profile.user.puzzleRating}</div>
        </div>
      </div>
    </div>

    <!-- Game History -->
    <div class="rounded-2xl bg-[#1f1e1b] border border-white/10 p-6 space-y-3">
      <h2 class="text-lg font-bold text-white">Recent Games</h2>
      {#if profile.games.length === 0}
        <p class="text-sm text-stone-500">No games played yet.</p>
      {:else}
        <div class="divide-y divide-white/5 rounded-xl bg-[#262421] border border-white/5 overflow-hidden">
          {#each profile.games as g}
            <div class="flex flex-col sm:flex-row sm:items-center justify-between gap-2 px-4 py-3">
              <div>
                <div class="text-sm font-semibold text-white">
                  {g.whiteName} ({g.whiteRating}) vs {g.blackName} ({g.blackRating})
                </div>
                <div class="text-xs text-stone-400">
                  {g.timeControl} · {g.result} ({g.termination})
                </div>
              </div>
              <div class="flex items-center gap-2">
                <button
                  type="button"
                  onclick={() => navigator.clipboard.writeText(g.pgn)}
                  class="inline-flex items-center gap-1 rounded bg-white/5 hover:bg-white/10 px-2.5 py-1 text-xs text-stone-300 cursor-pointer"
                >
                  <Copy class="w-3 h-3" />
                  PGN
                </button>
                <a
                  href={`/analysis?gameId=${g.id}`}
                  class="inline-flex items-center gap-1 rounded bg-[#81b64c]/20 hover:bg-[#81b64c]/30 px-2.5 py-1 text-xs font-semibold text-[#81b64c]"
                >
                  <Microscope class="w-3 h-3" />
                  Analyze
                </a>
              </div>
            </div>
          {/each}
        </div>
      {/if}
    </div>
  {/if}
</div>
