<script lang="ts">
  import { onMount } from 'svelte';
  import { page } from '$app/state';
  import { supabase } from '#lib/supabase';
  import { auth } from '#lib/stores/auth.svelte';
  import {
    Microscope,
    Copy,
    Palette,
    MoreHorizontal,
    Calendar,
    Swords,
    Trophy,
    Zap,
    Shield,
    Check
  } from 'lucide-svelte';

  interface ProfileData {
    id: string;
    username: string;
    bullet_rating: number;
    blitz_rating: number;
    rapid_rating: number;
    puzzle_rating: number;
    avatar_color: string;
    created_at?: string;
  }

  interface GameRow {
    id: string;
    white_id: string | null;
    black_id: string | null;
    white_name: string;
    black_name: string;
    white_rating: number;
    black_rating: number;
    time_control: string;
    result: string;
    termination: string;
    pgn: string;
  }

  type ProfileTab = 'about' | 'games' | 'ratings';

  let user = $state<ProfileData | null>(null);
  let games = $state<GameRow[]>([]);
  let stats = $state({ total: 0, wins: 0, losses: 0, draws: 0 });
  let error = $state('');
  let loading = $state(true);
  let activeTab = $state<ProfileTab>('about');
  let copiedLink = $state(false);

  const isOwnProfile = $derived(Boolean(auth.user && user && auth.user.id === user.id));

  const joinedLabel = $derived.by(() => {
    if (!user?.created_at) return 'Joined recently';
    const d = new Date(user.created_at);
    return `Joined ${d.getMonth() + 1}/${d.getDate()}/${d.getFullYear()}`;
  });

  function copyProfileLink() {
    if (typeof window === 'undefined') return;
    void navigator.clipboard.writeText(window.location.href);
    copiedLink = true;
    setTimeout(() => (copiedLink = false), 1500);
  }

  onMount(async () => {
    const username = page.params.username;
    if (!supabase) {
      error = 'Supabase is not configured';
      loading = false;
      return;
    }

    const { data: u } = await supabase
      .from('profiles')
      .select('*')
      .ilike('username', username ?? '')
      .maybeSingle();

    if (!u) {
      error = 'Player not found';
      loading = false;
      return;
    }

    user = u;

    const { data: gRows } = await supabase
      .from('games')
      .select('*')
      .or(`white_id.eq.${u.id},black_id.eq.${u.id}`)
      .order('created_at', { ascending: false })
      .limit(30);

    games = gRows || [];
    let wins = 0;
    let losses = 0;
    let draws = 0;
    for (const g of games) {
      if (g.result === '1/2-1/2') draws++;
      else if ((g.white_id === u.id && g.result === '1-0') || (g.black_id === u.id && g.result === '0-1')) wins++;
      else if (g.result === '1-0' || g.result === '0-1') losses++;
    }
    stats = { total: games.length, wins, losses, draws };
    loading = false;
  });
</script>

<div class="mx-auto max-w-[1040px] space-y-6 pb-10">
  {#if error}
    <div class="rounded-2xl bg-[#111111] border border-white/[0.08] p-8 text-center text-neutral-400">
      {error}
    </div>
  {:else if loading || !user}
    <div class="rounded-2xl bg-[#111111] border border-white/[0.08] p-8 text-center text-neutral-400">
      Loading profile...
    </div>
  {:else}
    <!-- Banner + Overlapping Avatar Header -->
    <div>
      <div class="h-32 md:h-40 w-full rounded-2xl bg-gradient-to-b from-[#17171a] via-[#131316] to-[#0f0f12]"></div>

      <div class="px-4 md:px-6 -mt-12 space-y-3">
        <div class="flex items-end justify-between gap-4">
          <!-- Overlapping Circular Avatar with Status Dot -->
          <div class="relative shrink-0">
            <div
              class="h-24 w-24 rounded-full ring-4 ring-[#0a0a0a] flex items-center justify-center text-3xl font-extrabold text-[#0a0a0a]"
              style="background-color: {user.avatar_color}"
            >
              {user.username[0].toUpperCase()}
            </div>
            <span
              class="absolute bottom-1 right-1 h-4 w-4 rounded-full bg-[#ebbbff] ring-[3px] ring-[#0a0a0a]"
              title="Online"
            ></span>
          </div>

          <!-- Right Actions -->
          <div class="flex items-center gap-2 pb-1">
            {#if isOwnProfile}
              <a
                href="/settings"
                class="inline-flex h-9 items-center gap-2 rounded-xl bg-[#1a1a1d] hover:bg-[#29292d] px-3.5 text-[13px] font-medium text-neutral-100 hover:text-white transition-colors duration-150 focus:outline-none"
              >
                <Palette class="w-4 h-4 text-neutral-200" />
                <span>Customize profile</span>
              </a>
            {/if}
            <button
              type="button"
              onclick={copyProfileLink}
              class="inline-flex h-9 w-9 items-center justify-center rounded-xl bg-[#1a1a1d] hover:bg-[#29292d] text-neutral-200 hover:text-white transition-colors duration-150 focus:outline-none cursor-pointer"
              title="Copy profile link"
            >
              {#if copiedLink}
                <Check class="w-4 h-4 text-[#ebbbff]" />
              {:else}
                <MoreHorizontal class="w-4 h-4" />
              {/if}
            </button>
          </div>
        </div>

        <!-- Name, Handle, Bio & Metadata -->
        <div class="space-y-2">
          <div>
            <div class="flex items-center gap-2">
              <h1 class="text-xl font-bold text-white tracking-tight">{user.username}</h1>
              <Shield class="w-4 h-4 text-neutral-400" />
            </div>
            <div class="text-xs text-neutral-400">@{user.username.toLowerCase()}</div>
          </div>

          <p class="text-xs text-neutral-200">Alyxia Chess Player</p>

          <div class="flex flex-wrap items-center gap-x-4 gap-y-1.5 text-xs text-neutral-400 pt-0.5">
            <span class="inline-flex items-center gap-1.5">
              <Swords class="w-3.5 h-3.5 text-neutral-500" />
              <span>{stats.total} {stats.total === 1 ? 'game' : 'games'}</span>
            </span>
            <span class="inline-flex items-center gap-1.5">
              <Calendar class="w-3.5 h-3.5 text-neutral-500" />
              <span>{joinedLabel}</span>
            </span>
            <span class="inline-flex items-center gap-1.5">
              <Trophy class="w-3.5 h-3.5 text-neutral-500" />
              <span>{stats.wins}W / {stats.draws}D / {stats.losses}L</span>
            </span>
            <span class="inline-flex items-center gap-1.5">
              <Zap class="w-3.5 h-3.5 text-[#ebbbff]" />
              <span>Blitz {user.blitz_rating}</span>
            </span>
          </div>
        </div>

        <!-- Profile Tabs -->
        <div class="flex items-center gap-1 border-b border-white/[0.08] pb-2.5 pt-2">
          {#each [
            { id: 'about', label: 'About' },
            { id: 'games', label: 'Games' },
            { id: 'ratings', label: 'Ratings' }
          ] as tab}
            <button
              type="button"
              onclick={() => (activeTab = tab.id as ProfileTab)}
              class="h-9 px-4 rounded-xl text-xs font-medium whitespace-nowrap transition-colors duration-150 focus:outline-none cursor-pointer {activeTab === tab.id
                ? 'bg-white/[0.08] text-white font-semibold'
                : 'text-neutral-400 hover:text-white hover:bg-white/[0.05]'}"
            >
              {tab.label}
            </button>
          {/each}
        </div>
      </div>
    </div>

    <!-- Tab Content -->
    <div class="px-4 md:px-6 space-y-6">
      {#if activeTab === 'about'}
        <div class="grid grid-cols-2 sm:grid-cols-4 gap-3">
          <div class="rounded-xl bg-[#111111] border border-white/[0.06] px-4 py-3">
            <div class="text-[11px] text-neutral-400 uppercase tracking-wider">Bullet</div>
            <div class="font-mono text-lg font-bold text-white mt-0.5">{user.bullet_rating}</div>
          </div>
          <div class="rounded-xl bg-[#111111] border border-white/[0.06] px-4 py-3">
            <div class="text-[11px] text-neutral-400 uppercase tracking-wider">Blitz</div>
            <div class="font-mono text-lg font-bold text-[#ebbbff] mt-0.5">{user.blitz_rating}</div>
          </div>
          <div class="rounded-xl bg-[#111111] border border-white/[0.06] px-4 py-3">
            <div class="text-[11px] text-neutral-400 uppercase tracking-wider">Rapid</div>
            <div class="font-mono text-lg font-bold text-white mt-0.5">{user.rapid_rating}</div>
          </div>
          <div class="rounded-xl bg-[#111111] border border-white/[0.06] px-4 py-3">
            <div class="text-[11px] text-neutral-400 uppercase tracking-wider">Puzzle</div>
            <div class="font-mono text-lg font-bold text-amber-300 mt-0.5">{user.puzzle_rating}</div>
          </div>
        </div>

        <div class="space-y-3">
          <h2 class="text-sm font-bold text-white">Recent Games</h2>
          {#if games.length === 0}
            <p class="text-xs text-neutral-500">No games played yet.</p>
          {:else}
            <div class="divide-y divide-white/[0.06] rounded-xl bg-[#111111] border border-white/[0.06] overflow-hidden">
              {#each games.slice(0, 8) as g}
                <div class="flex flex-col sm:flex-row sm:items-center justify-between gap-2 px-4 py-3">
                  <div>
                    <div class="text-sm font-semibold text-white">
                      {g.white_name} ({g.white_rating}) vs {g.black_name} ({g.black_rating})
                    </div>
                    <div class="text-xs text-neutral-400">
                      {g.time_control} · {g.result} ({g.termination})
                    </div>
                  </div>
                  <div class="flex items-center gap-2">
                    <button
                      type="button"
                      onclick={() => navigator.clipboard.writeText(g.pgn)}
                      class="inline-flex items-center gap-1 rounded-lg bg-white/5 hover:bg-white/10 px-2.5 py-1 text-xs text-neutral-300 cursor-pointer"
                    >
                      <Copy class="w-3 h-3" />
                      PGN
                    </button>
                    <a
                      href={`/analysis?pgn=${encodeURIComponent(g.pgn)}`}
                      class="inline-flex items-center gap-1 rounded-lg bg-[#ebbbff]/15 hover:bg-[#ebbbff]/25 px-2.5 py-1 text-xs font-semibold text-[#ebbbff]"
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
      {:else if activeTab === 'games'}
        <div class="space-y-3">
          <h2 class="text-sm font-bold text-white">All Recorded Games ({games.length})</h2>
          {#if games.length === 0}
            <p class="text-xs text-neutral-500">No games played yet.</p>
          {:else}
            <div class="divide-y divide-white/[0.06] rounded-xl bg-[#111111] border border-white/[0.06] overflow-hidden">
              {#each games as g}
                <div class="flex flex-col sm:flex-row sm:items-center justify-between gap-2 px-4 py-3">
                  <div>
                    <div class="text-sm font-semibold text-white">
                      {g.white_name} ({g.white_rating}) vs {g.black_name} ({g.black_rating})
                    </div>
                    <div class="text-xs text-neutral-400">
                      {g.time_control} · {g.result} ({g.termination})
                    </div>
                  </div>
                  <div class="flex items-center gap-2">
                    <button
                      type="button"
                      onclick={() => navigator.clipboard.writeText(g.pgn)}
                      class="inline-flex items-center gap-1 rounded-lg bg-white/5 hover:bg-white/10 px-2.5 py-1 text-xs text-neutral-300 cursor-pointer"
                    >
                      <Copy class="w-3 h-3" />
                      PGN
                    </button>
                    <a
                      href={`/analysis?pgn=${encodeURIComponent(g.pgn)}`}
                      class="inline-flex items-center gap-1 rounded-lg bg-[#ebbbff]/15 hover:bg-[#ebbbff]/25 px-2.5 py-1 text-xs font-semibold text-[#ebbbff]"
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
      {:else if activeTab === 'ratings'}
        <div class="grid grid-cols-1 sm:grid-cols-2 gap-3 max-w-2xl">
          {#each [
            { label: 'Bullet', value: user.bullet_rating, desc: 'Fast under-3-minute games' },
            { label: 'Blitz', value: user.blitz_rating, desc: '3 to 5 minute tactical battles' },
            { label: 'Rapid', value: user.rapid_rating, desc: '10+ minute classical thinking' },
            { label: 'Puzzles', value: user.puzzle_rating, desc: 'Tactical calculation rating' }
          ] as row}
            <div class="rounded-xl bg-[#111111] border border-white/[0.06] p-4 flex items-center justify-between">
              <div>
                <div class="text-sm font-bold text-white">{row.label}</div>
                <div class="text-xs text-neutral-400">{row.desc}</div>
              </div>
              <div class="font-mono text-xl font-extrabold text-[#ebbbff]">{row.value}</div>
            </div>
          {/each}
        </div>
      {/if}
    </div>
  {/if}
</div>
