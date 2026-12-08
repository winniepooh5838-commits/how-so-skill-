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
    Check,
    Clock,
    Flame,
    Puzzle,
    Plus,
    Minus,
    Equal,
    ChevronRight,
    Pencil,
    X,
    ImagePlus,
    RotateCcw,
    Camera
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
    moves_count?: number;
    created_at?: string;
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
  let moreMenuOpen = $state(false);
  let moreMenuEl = $state<HTMLDivElement | null>(null);
  let hoveredSpark = $state<{ key: string; idx: number } | null>(null);

  function handleWindowClick(e: MouseEvent) {
    if (moreMenuOpen && moreMenuEl && !moreMenuEl.contains(e.target as Node)) {
      moreMenuOpen = false;
    }
  }

  function handleWindowKeydown(e: KeyboardEvent) {
    if (e.key === 'Escape' && moreMenuOpen) moreMenuOpen = false;
  }

  // Customization state (persisted in localStorage + auth user_metadata)
  interface ProfileCustomization {
    displayName: string;
    bio: string;
    bannerColor: string;
    bannerImage: string;
    avatarImage: string;
  }

  let custom = $state<ProfileCustomization>({
    displayName: '',
    bio: 'Alyxia Chess Player',
    bannerColor: '',
    bannerImage: '',
    avatarImage: ''
  });

  let editOpen = $state(false);
  let draftDisplayName = $state('');
  let draftBio = $state('');
  let draftHue = $state(280);
  let draftSat = $state(35);
  let draftLight = $state(12);
  let draftBannerImage = $state('');
  let draftAvatarImage = $state('');
  let savingCustom = $state(false);
  let bannerFileEl = $state<HTMLInputElement | null>(null);
  let avatarFileEl = $state<HTMLInputElement | null>(null);
  let directAvatarFileEl = $state<HTMLInputElement | null>(null);

  const isOwnProfile = $derived(Boolean(auth.user && user && auth.user.id === user.id));
  const previewBannerCss = $derived.by(() => {
    if (draftBannerImage) return `background-image: url(${draftBannerImage}); background-size: cover; background-position: center;`;
    return `background-color: hsl(${draftHue}, ${draftSat}%, ${draftLight}%);`;
  });

  const activeBannerStyle = $derived.by(() => {
    if (custom.bannerImage) return `background-image: url(${custom.bannerImage}); background-size: cover; background-position: center;`;
    if (custom.bannerColor) return `background: ${custom.bannerColor};`;
    return '';
  });

  function openCustomizeModal() {
    if (!user) return;
    draftDisplayName = custom.displayName || user.username;
    draftBio = custom.bio || 'Alyxia Chess Player';
    draftBannerImage = custom.bannerImage || '';
    draftAvatarImage = custom.avatarImage || '';
    editOpen = true;
  }

  function handleColorPadPointer(e: PointerEvent) {
    if (e.buttons !== 1 && e.type !== 'pointerdown') return;
    const rect = (e.currentTarget as HTMLDivElement).getBoundingClientRect();
    const rx = Math.max(0, Math.min(1, (e.clientX - rect.left) / rect.width));
    const ry = Math.max(0, Math.min(1, (e.clientY - rect.top) / rect.height));
    draftSat = Math.round(rx * 100);
    // Top-left = white (100% L), top-right = pure hue (50% L), bottom = black (0% L)
    const topLight = 100 - rx * 50;
    draftLight = Math.round(topLight * (1 - ry));
    draftBannerImage = '';
  }

  function handleBannerUpload(e: Event) {
    const input = e.currentTarget as HTMLInputElement;
    const file = input.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === 'string') {
        draftBannerImage = reader.result;
      }
    };
    reader.readAsDataURL(file);
  }

  function handleAvatarUpload(e: Event) {
    const input = e.currentTarget as HTMLInputElement;
    const file = input.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === 'string') {
        draftAvatarImage = reader.result;
      }
    };
    reader.readAsDataURL(file);
  }

  function handleDirectAvatarUpload(e: Event) {
    if (!user) return;
    const input = e.currentTarget as HTMLInputElement;
    const file = input.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === 'string' && user) {
        const nextCustom: ProfileCustomization = {
          ...custom,
          avatarImage: reader.result
        };
        custom = nextCustom;
        draftAvatarImage = reader.result;
        if (typeof window !== 'undefined') {
          localStorage.setItem(`alyxia_profile_custom_${user.id}`, JSON.stringify(nextCustom));
        }
        auth.setCustomAvatar(reader.result);
      }
    };
    reader.readAsDataURL(file);
  }

  async function saveCustomization() {
    if (!user) return;
    savingCustom = true;
    const bannerColor = draftBannerImage ? '' : `hsl(${draftHue}, ${draftSat}%, ${draftLight}%)`;
    const nextCustom: ProfileCustomization = {
      displayName: draftDisplayName.trim() || user.username,
      bio: draftBio.trim() || 'Alyxia Chess Player',
      bannerColor,
      bannerImage: draftBannerImage,
      avatarImage: draftAvatarImage
    };
    custom = nextCustom;

    if (typeof window !== 'undefined') {
      localStorage.setItem(`alyxia_profile_custom_${user.id}`, JSON.stringify(nextCustom));
    }
    auth.setCustomAvatar(nextCustom.avatarImage);
    if (supabase) {
      await supabase.auth.updateUser({
        data: {
          display_name: nextCustom.displayName,
          bio: nextCustom.bio,
          banner_color: nextCustom.bannerColor
        }
      });
    }
    savingCustom = false;
    editOpen = false;
  }

  const joinedLabel = $derived.by(() => {
    if (!user?.created_at) return 'Joined recently';
    const d = new Date(user.created_at);
    return `Joined ${d.getMonth() + 1}/${d.getDate()}/${d.getFullYear()}`;
  });

  function copyProfileLink() {
    if (typeof window === 'undefined') return;
    void navigator.clipboard.writeText(window.location.href);
    copiedLink = true;
    setTimeout(() => {
      copiedLink = false;
      moreMenuOpen = false;
    }, 900);
  }

  function formatShortDate(iso?: string): string {
    if (!iso) return '—';
    return new Date(iso).toLocaleDateString('en-US', {
      month: 'short',
      day: 'numeric',
      year: 'numeric'
    });
  }

  function gameOutcomeForProfile(g: GameRow, profileId: string): 'win' | 'loss' | 'draw' {
    if (g.result === '1/2-1/2') return 'draw';
    const isWin =
      (g.white_id === profileId && g.result === '1-0') ||
      (g.black_id === profileId && g.result === '0-1');
    return isWin ? 'win' : 'loss';
  }

  function whiteScoreLabel(result: string): string {
    if (result === '1-0') return '1';
    if (result === '0-1') return '0';
    return '½';
  }

  function blackScoreLabel(result: string): string {
    if (result === '0-1') return '1';
    if (result === '1-0') return '0';
    return '½';
  }

  function isRapidTc(tc: string): boolean {
    const mins = Number(tc.split('+')[0]) || 0;
    return mins >= 10;
  }

  function isBulletTc(tc: string): boolean {
    const mins = Number(tc.split('+')[0]) || 0;
    return mins < 3;
  }

  function getSeriesForCategory(
    category: 'bullet' | 'blitz' | 'rapid' | 'puzzle',
    currentRating: number,
    profileId: string
  ): number[] {
    let stored: number[] = [];
    if (typeof window !== 'undefined') {
      try {
        const raw = localStorage.getItem(`alyxia_elo_history_${profileId}`);
        if (raw) {
          const parsed = JSON.parse(raw);
          if (Array.isArray(parsed?.[category])) stored = parsed[category];
        }
      } catch {}
    }

    if (category !== 'puzzle' && games.length > 0) {
      const catGames = games
        .filter((g) => {
          if (category === 'bullet') return isBulletTc(g.time_control);
          if (category === 'rapid') return isRapidTc(g.time_control);
          return !isBulletTc(g.time_control) && !isRapidTc(g.time_control);
        })
        .slice()
        .reverse();
      if (catGames.length > 0) {
        const fromGames = catGames.map((g) => (g.white_id === profileId ? g.white_rating : g.black_rating));
        if (fromGames[fromGames.length - 1] !== currentRating) fromGames.push(currentRating);
        return fromGames.length >= 2 ? fromGames : [1200, currentRating];
      }
    }

    if (stored.length >= 2) {
      const copy = [...stored];
      if (copy[copy.length - 1] !== currentRating) copy.push(currentRating);
      return copy;
    }

    return currentRating !== 1200 ? [1200, currentRating] : [1200, 1200];
  }

  function buildSparkline(points: number[]): {
    line: string;
    area: string;
    pts: { x: number; y: number; val: number }[];
  } {
    const min = Math.min(...points);
    const max = Math.max(...points);
    const span = max - min;
    const pts = points.map((val, idx) => {
      const x = points.length === 1 ? 220 : Math.round((idx / (points.length - 1)) * 220);
      const y = span === 0 ? 18 : Math.round(30 - ((val - min) / span) * 24);
      return { x, y, val };
    });
    const coords = pts.map((p) => `${p.x},${p.y}`);
    return {
      line: coords.join(' '),
      area: `${coords.join(' ')} 220,36 0,36`,
      pts
    };
  }

  function handleSparkMove(e: MouseEvent, key: string, count: number) {
    if (count <= 0) return;
    const rect = (e.currentTarget as Element).getBoundingClientRect();
    const ratio = Math.max(0, Math.min(1, (e.clientX - rect.left) / rect.width));
    const idx = Math.round(ratio * (count - 1));
    hoveredSpark = { key, idx };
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

    if (typeof window !== 'undefined') {
      const saved = localStorage.getItem(`alyxia_profile_custom_${u.id}`);
      if (saved) {
        try {
          custom = { ...custom, ...JSON.parse(saved) };
        } catch {}
      }
    }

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

<svelte:window onclick={handleWindowClick} onkeydown={handleWindowKeydown} />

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
      <div
        class="h-32 md:h-40 w-full rounded-2xl bg-gradient-to-b from-[#161616] via-[#121212] to-[#0e0e0e]"
        style={activeBannerStyle}
      ></div>

      <div class="px-4 md:px-6 -mt-12 space-y-3">
        <div class="flex items-end justify-between gap-4">
          <!-- Overlapping Circular Avatar with Hover Camera Upload & Status Dot -->
          <div class="relative shrink-0">
            <img
              src={custom.avatarImage || '/starter-avatar.webp'}
              alt={custom.displayName || user.username}
              class="h-24 w-24 rounded-full object-cover bg-[#181818] ring-4 ring-[#0a0a0a]"
            />
            {#if isOwnProfile}
              <input
                bind:this={directAvatarFileEl}
                type="file"
                accept="image/*"
                onchange={handleDirectAvatarUpload}
                class="hidden"
              />
              <button
                type="button"
                onclick={() => directAvatarFileEl?.click()}
                class="group/avatar absolute inset-0 rounded-full flex items-center justify-center bg-black/0 hover:bg-black/55 transition cursor-pointer focus:outline-none"
                title="Change profile icon"
                aria-label="Change profile icon"
              >
                <Camera class="w-7 h-7 text-white opacity-0 group-hover/avatar:opacity-100 transition" />
              </button>
            {/if}
            <span
              class="pointer-events-none absolute bottom-1 right-1 h-4 w-4 rounded-full bg-[#ebbbff] ring-[3px] ring-[#0a0a0a]"
              title="Online"
            ></span>
          </div>

          <!-- Right Actions -->
          <div class="flex items-center gap-2 pb-1">
            {#if isOwnProfile}
              <button
                type="button"
                onclick={openCustomizeModal}
                class="inline-flex h-9 items-center gap-2 rounded-lg bg-[#181818] hover:bg-[#262626] px-3.5 text-[13px] font-medium text-neutral-100 hover:text-white transition-colors duration-150 focus:outline-none cursor-pointer"
              >
                <Palette class="w-4 h-4 text-neutral-200" />
                <span>Customize profile</span>
              </button>
            {/if}
            <div bind:this={moreMenuEl} class="relative">
              <button
                type="button"
                onclick={() => (moreMenuOpen = !moreMenuOpen)}
                class="inline-flex h-9 w-9 items-center justify-center rounded-lg bg-[#181818] hover:bg-[#262626] text-neutral-200 hover:text-white transition-colors duration-150 focus:outline-none cursor-pointer"
                title="More options"
                aria-expanded={moreMenuOpen}
              >
                <MoreHorizontal class="w-4 h-4" />
              </button>

              {#if moreMenuOpen}
                <div class="absolute right-0 top-full mt-1.5 z-30 w-40 rounded-lg bg-[#111111] border border-white/[0.12] p-1 shadow-2xl">
                  <button
                    type="button"
                    onclick={copyProfileLink}
                    class="w-full flex items-center gap-2.5 rounded px-2.5 py-1.5 text-[13px] font-medium text-neutral-100 hover:bg-[#1e1e1e] transition text-left cursor-pointer"
                  >
                    {#if copiedLink}
                      <Check class="w-4 h-4 text-[#ebbbff] shrink-0" />
                      <span>Copied!</span>
                    {:else}
                      <Copy class="w-4 h-4 text-neutral-300 shrink-0" />
                      <span>Copy link</span>
                    {/if}
                  </button>
                </div>
              {/if}
            </div>
          </div>
        </div>

        <!-- Name, Handle, Bio & Metadata -->
        <div class="space-y-2">
          <div>
            <div class="flex items-center gap-2">
              <h1 class="text-xl font-bold text-white tracking-tight">
                {custom.displayName || user.username}
              </h1>
              <Shield class="w-4 h-4 text-neutral-400" />
            </div>
            <div class="text-xs text-neutral-400">@{user.username.toLowerCase()}</div>
          </div>

          <p class="text-xs text-neutral-200">{custom.bio || 'Alyxia Chess Player'}</p>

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
        <!-- Rating Sparkline Cards -->
        <div class="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
          {#each [
            { key: 'bullet', label: 'Bullet', rating: user.bullet_rating, color: '#f59e0b', icon: Flame },
            { key: 'blitz', label: 'Blitz', rating: user.blitz_rating, color: '#ebbbff', icon: Zap },
            { key: 'rapid', label: 'Rapid', rating: user.rapid_rating, color: '#81b64c', icon: Clock },
            { key: 'puzzle', label: 'Puzzles', rating: user.puzzle_rating, color: '#7dd3fc', icon: Puzzle }
          ] as card}
            {@const CardIcon = card.icon}
            {@const spark = buildSparkline(getSeriesForCategory(card.key as 'bullet' | 'blitz' | 'rapid' | 'puzzle', card.rating, user.id))}
            {@const activePt = hoveredSpark?.key === card.key ? spark.pts[hoveredSpark.idx] : null}
            <div class="rounded-xl bg-[#141414] p-4 space-y-3">
              <div class="flex items-center gap-3">
                <CardIcon class="w-6 h-6 shrink-0" style="color: {card.color}" />
                <div>
                  <div class="text-xs text-neutral-400 font-medium">{card.label}</div>
                  <div class="text-xl font-extrabold text-white leading-tight">{card.rating}</div>
                </div>
              </div>
              <div class="relative">
                <svg
                  viewBox="0 0 220 36"
                  role="img"
                  aria-label={`${card.label} rating history`}
                  class="w-full h-9 overflow-visible cursor-crosshair"
                  preserveAspectRatio="none"
                  onmousemove={(e) => handleSparkMove(e, card.key, spark.pts.length)}
                  onmouseleave={() => {
                    if (hoveredSpark?.key === card.key) hoveredSpark = null;
                  }}
                >
                  <defs>
                    <linearGradient id={`grad-${card.label}`} x1="0" y1="0" x2="0" y2="1">
                      <stop offset="0%" stop-color={card.color} stop-opacity="0.22" />
                      <stop offset="100%" stop-color={card.color} stop-opacity="0.03" />
                    </linearGradient>
                  </defs>
                  <polygon
                    points={spark.area}
                    fill={`url(#grad-${card.label})`}
                  />
                  <polyline
                    points={spark.line}
                    fill="none"
                    stroke={card.color}
                    stroke-width="2"
                    stroke-linecap="round"
                    stroke-linejoin="round"
                  />
                  {#if activePt}
                    <circle cx={activePt.x} cy={activePt.y} r="7" fill={card.color} fill-opacity="0.28" />
                    <circle cx={activePt.x} cy={activePt.y} r="3.5" fill={card.color} stroke="#ffffff" stroke-width="1.5" />
                  {/if}
                </svg>

                {#if activePt}
                  {@const leftPct = (activePt.x / 220) * 100}
                  {@const topPct = (activePt.y / 36) * 100}
                  <div
                    class="pointer-events-none absolute z-20 -translate-y-1/2 rounded-md bg-[#1a1a1d]/95 backdrop-blur-sm px-2 py-0.5 font-mono text-[11px] font-bold text-white shadow-xl whitespace-nowrap flex items-center gap-1.5"
                    style="top: {topPct}%; left: {leftPct > 65 ? `calc(${leftPct}% - 58px)` : `calc(${leftPct}% + 12px)`}; border: 1px solid {card.color}55;"
                  >
                    <span class="h-1.5 w-1.5 rounded-full shrink-0" style="background-color: {card.color}"></span>
                    <span>{activePt.val}</span>
                  </div>
                {/if}
              </div>
            </div>
          {/each}
        </div>

        <!-- Chess.com-style Game History Table -->
        <div class="rounded-xl bg-[#141414] overflow-hidden">
          <div class="px-5 py-3.5 border-b border-white/[0.06] flex items-center justify-between">
            <h2 class="text-sm font-bold text-white">
              Game History <span class="text-neutral-400 font-normal">({games.length})</span>
            </h2>
          </div>

          {#if games.length === 0}
            <p class="px-5 py-6 text-xs text-neutral-500">No games played yet.</p>
          {:else}
            <div class="overflow-x-auto">
              <table class="w-full text-left text-xs">
                <thead>
                  <tr class="border-b border-white/[0.06] text-neutral-400">
                    <th class="py-2.5 pl-5 pr-3 font-medium"></th>
                    <th class="py-2.5 px-3 font-medium">Players</th>
                    <th class="py-2.5 px-3 font-medium">Result</th>
                    <th class="py-2.5 px-3 font-medium text-center">Review</th>
                    <th class="py-2.5 px-3 font-medium text-center">Moves</th>
                    <th class="py-2.5 pl-3 pr-5 font-medium text-right">Date</th>
                  </tr>
                </thead>
                <tbody class="divide-y divide-white/[0.06]">
                  {#each games.slice(0, 6) as g}
                    {@const outcome = gameOutcomeForProfile(g, user.id)}
                    <tr class="hover:bg-white/[0.02] transition">
                      <td class="py-3 pl-5 pr-3 whitespace-nowrap">
                        <div class="flex flex-col items-center gap-1 w-14 text-center">
                          {#if isRapidTc(g.time_control)}
                            <Clock class="w-4 h-4 text-[#81b64c]" />
                          {:else if isBulletTc(g.time_control)}
                            <Flame class="w-4 h-4 text-amber-400" />
                          {:else}
                            <Zap class="w-4 h-4 text-[#ebbbff]" />
                          {/if}
                          <span class="text-[11px] text-neutral-400 font-mono">{g.time_control}</span>
                        </div>
                      </td>
                      <td class="py-3 px-3">
                        <div class="space-y-1">
                          <div class="flex items-center gap-2">
                            <span class="h-2.5 w-2.5 rounded-[2px] bg-white shrink-0"></span>
                            <span class="font-semibold text-white">{g.white_name}</span>
                            <span class="text-neutral-400 font-mono">({g.white_rating})</span>
                          </div>
                          <div class="flex items-center gap-2">
                            <span class="h-2.5 w-2.5 rounded-[2px] bg-neutral-600 shrink-0"></span>
                            <span class="font-semibold text-neutral-200">{g.black_name}</span>
                            <span class="text-neutral-400 font-mono">({g.black_rating})</span>
                          </div>
                        </div>
                      </td>
                      <td class="py-3 px-3">
                        <div class="flex items-center gap-2.5">
                          <div class="flex flex-col font-mono font-bold text-neutral-200 leading-tight">
                            <span>{whiteScoreLabel(g.result)}</span>
                            <span>{blackScoreLabel(g.result)}</span>
                          </div>
                          {#if outcome === 'win'}
                            <span class="h-4 w-4 rounded-[3px] bg-[#81b64c] text-[#0a0a0a] flex items-center justify-center">
                              <Plus class="w-3 h-3" strokeWidth={3} />
                            </span>
                          {:else if outcome === 'loss'}
                            <span class="h-4 w-4 rounded-[3px] bg-rose-500 text-white flex items-center justify-center">
                              <Minus class="w-3 h-3" strokeWidth={3} />
                            </span>
                          {:else}
                            <span class="h-4 w-4 rounded-[3px] bg-neutral-500 text-white flex items-center justify-center">
                              <Equal class="w-3 h-3" strokeWidth={3} />
                            </span>
                          {/if}
                        </div>
                      </td>
                      <td class="py-3 px-3 text-center">
                        <a
                          href={`/analysis?pgn=${encodeURIComponent(g.pgn)}`}
                          class="inline-flex items-center gap-1.5 rounded-lg bg-[#222222] hover:bg-[#2c2c2c] px-3.5 py-1.5 text-xs font-semibold text-neutral-100 transition"
                        >
                          <Microscope class="w-3.5 h-3.5 text-[#ebbbff]" />
                          <span>Review game</span>
                        </a>
                      </td>
                      <td class="py-3 px-3 text-center font-mono text-neutral-300">
                        {g.moves_count ?? '—'}
                      </td>
                      <td class="py-3 pl-3 pr-5 text-right text-neutral-400 whitespace-nowrap">
                        {formatShortDate(g.created_at)}
                      </td>
                    </tr>
                  {/each}
                </tbody>
              </table>
            </div>
            {#if games.length > 6}
              <button
                type="button"
                onclick={() => (activeTab = 'games')}
                class="w-full py-2.5 border-t border-white/[0.06] flex items-center justify-center gap-1 text-xs font-semibold text-neutral-300 hover:bg-white/[0.03] hover:text-white transition cursor-pointer"
              >
                <span>Show more</span>
                <ChevronRight class="w-3.5 h-3.5" />
              </button>
            {/if}
          {/if}
        </div>
      {:else if activeTab === 'games'}
        <div class="rounded-xl bg-[#141414] overflow-hidden">
          <div class="px-5 py-3.5 border-b border-white/[0.06] flex items-center justify-between">
            <h2 class="text-sm font-bold text-white">
              All Recorded Games <span class="text-neutral-400 font-normal">({games.length})</span>
            </h2>
          </div>
          {#if games.length === 0}
            <p class="px-5 py-6 text-xs text-neutral-500">No games played yet.</p>
          {:else}
            <div class="overflow-x-auto">
              <table class="w-full text-left text-xs">
                <thead>
                  <tr class="border-b border-white/[0.06] text-neutral-400">
                    <th class="py-2.5 pl-5 pr-3 font-medium"></th>
                    <th class="py-2.5 px-3 font-medium">Players</th>
                    <th class="py-2.5 px-3 font-medium">Result</th>
                    <th class="py-2.5 px-3 font-medium text-center">Review</th>
                    <th class="py-2.5 px-3 font-medium text-center">Moves</th>
                    <th class="py-2.5 pl-3 pr-5 font-medium text-right">Date</th>
                  </tr>
                </thead>
                <tbody class="divide-y divide-white/[0.06]">
                  {#each games as g}
                    {@const outcome = gameOutcomeForProfile(g, user.id)}
                    <tr class="hover:bg-white/[0.02] transition">
                      <td class="py-3 pl-5 pr-3 whitespace-nowrap">
                        <div class="flex flex-col items-center gap-1 w-14 text-center">
                          {#if isRapidTc(g.time_control)}
                            <Clock class="w-4 h-4 text-[#81b64c]" />
                          {:else if isBulletTc(g.time_control)}
                            <Flame class="w-4 h-4 text-amber-400" />
                          {:else}
                            <Zap class="w-4 h-4 text-[#ebbbff]" />
                          {/if}
                          <span class="text-[11px] text-neutral-400 font-mono">{g.time_control}</span>
                        </div>
                      </td>
                      <td class="py-3 px-3">
                        <div class="space-y-1">
                          <div class="flex items-center gap-2">
                            <span class="h-2.5 w-2.5 rounded-[2px] bg-white shrink-0"></span>
                            <span class="font-semibold text-white">{g.white_name}</span>
                            <span class="text-neutral-400 font-mono">({g.white_rating})</span>
                          </div>
                          <div class="flex items-center gap-2">
                            <span class="h-2.5 w-2.5 rounded-[2px] bg-neutral-600 shrink-0"></span>
                            <span class="font-semibold text-neutral-200">{g.black_name}</span>
                            <span class="text-neutral-400 font-mono">({g.black_rating})</span>
                          </div>
                        </div>
                      </td>
                      <td class="py-3 px-3">
                        <div class="flex items-center gap-2.5">
                          <div class="flex flex-col font-mono font-bold text-neutral-200 leading-tight">
                            <span>{whiteScoreLabel(g.result)}</span>
                            <span>{blackScoreLabel(g.result)}</span>
                          </div>
                          {#if outcome === 'win'}
                            <span class="h-4 w-4 rounded-[3px] bg-[#81b64c] text-[#0a0a0a] flex items-center justify-center">
                              <Plus class="w-3 h-3" strokeWidth={3} />
                            </span>
                          {:else if outcome === 'loss'}
                            <span class="h-4 w-4 rounded-[3px] bg-rose-500 text-white flex items-center justify-center">
                              <Minus class="w-3 h-3" strokeWidth={3} />
                            </span>
                          {:else}
                            <span class="h-4 w-4 rounded-[3px] bg-neutral-500 text-white flex items-center justify-center">
                              <Equal class="w-3 h-3" strokeWidth={3} />
                            </span>
                          {/if}
                        </div>
                      </td>
                      <td class="py-3 px-3 text-center">
                        <div class="inline-flex items-center gap-1.5">
                          <a
                            href={`/analysis?pgn=${encodeURIComponent(g.pgn)}`}
                            class="inline-flex items-center gap-1.5 rounded-lg bg-[#222222] hover:bg-[#2c2c2c] px-3 py-1.5 text-xs font-semibold text-neutral-100 transition"
                          >
                            <Microscope class="w-3.5 h-3.5 text-[#ebbbff]" />
                            <span>Review game</span>
                          </a>
                          <button
                            type="button"
                            onclick={() => navigator.clipboard.writeText(g.pgn)}
                            class="inline-flex items-center rounded-lg bg-[#1e1e1e] hover:bg-[#282828] p-1.5 text-neutral-400 hover:text-white cursor-pointer"
                            title="Copy PGN"
                          >
                            <Copy class="w-3.5 h-3.5" />
                          </button>
                        </div>
                      </td>
                      <td class="py-3 px-3 text-center font-mono text-neutral-300">
                        {g.moves_count ?? '—'}
                      </td>
                      <td class="py-3 pl-3 pr-5 text-right text-neutral-400 whitespace-nowrap">
                        {formatShortDate(g.created_at)}
                      </td>
                    </tr>
                  {/each}
                </tbody>
              </table>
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

{#if editOpen && user}
  <div class="fixed inset-0 z-50 flex items-center justify-center bg-black/75 backdrop-blur-sm p-4">
    <div class="w-full max-w-md rounded-2xl bg-[#111111] border border-white/[0.08] p-5 shadow-2xl space-y-4 max-h-[92vh] overflow-y-auto">
      <!-- Header -->
      <div class="flex items-center justify-between">
        <div class="flex items-center gap-2 text-sm font-bold text-white">
          <Pencil class="w-4 h-4 text-neutral-300" />
          <span>Edit Profile</span>
        </div>
        <button
          type="button"
          onclick={() => (editOpen = false)}
          class="rounded-lg bg-[#1c1c1c] hover:bg-[#262626] p-1.5 text-neutral-400 hover:text-white transition cursor-pointer"
        >
          <X class="w-4 h-4" />
        </button>
      </div>

      <!-- Mini Live Preview -->
      <div class="rounded-xl bg-[#0b0b0b] border border-white/[0.06] overflow-hidden">
        <div class="h-20 w-full" style={previewBannerCss}></div>
        <div class="px-4 pb-3 -mt-8 flex items-end gap-3">
          <div class="relative shrink-0">
            <img
              src={draftAvatarImage || '/starter-avatar.webp'}
              alt={draftDisplayName || user.username}
              class="h-14 w-14 rounded-full object-cover bg-[#181818] ring-4 ring-[#0b0b0b]"
            />
            <button
              type="button"
              onclick={() => avatarFileEl?.click()}
              class="group/preview-avatar absolute inset-0 rounded-full flex items-center justify-center bg-black/0 hover:bg-black/55 transition cursor-pointer focus:outline-none"
              title="Change profile icon"
              aria-label="Change profile icon"
            >
              <Camera class="w-5 h-5 text-white opacity-0 group-hover/preview-avatar:opacity-100 transition" />
            </button>
          </div>
          <div class="min-w-0 pb-0.5">
            <div class="text-sm font-bold text-white truncate">
              {draftDisplayName || user.username}
            </div>
            <div class="text-[11px] text-neutral-400 truncate">@{user.username.toLowerCase()}</div>
          </div>
        </div>
      </div>

      <!-- Banner Color / Upload -->
      <div class="space-y-2">
        <div class="flex items-center justify-between">
          <span class="text-xs font-semibold text-neutral-200">Banner</span>
          <div class="flex items-center gap-1.5">
            <input
              bind:this={bannerFileEl}
              type="file"
              accept="image/*"
              onchange={handleBannerUpload}
              class="hidden"
            />
            <button
              type="button"
              onclick={() => bannerFileEl?.click()}
              class="inline-flex items-center gap-1.5 rounded-lg bg-[#1c1c1c] hover:bg-[#262626] px-2.5 py-1 text-xs font-medium text-neutral-200 transition cursor-pointer"
            >
              <ImagePlus class="w-3.5 h-3.5" />
              <span>Upload</span>
            </button>
            <button
              type="button"
              onclick={() => {
                draftBannerImage = '';
                draftHue = 280;
                draftSat = 12;
                draftLight = 9;
              }}
              class="rounded-lg bg-[#1c1c1c] hover:bg-[#262626] p-1.5 text-neutral-300 hover:text-white transition cursor-pointer"
              title="Reset banner"
            >
              <RotateCcw class="w-3.5 h-3.5" />
            </button>
          </div>
        </div>

        <!-- 2D Saturation / Brightness Pad -->
        <div
          role="slider"
          tabindex="0"
          aria-label="Banner color picker"
          aria-valuenow={draftSat}
          onpointerdown={handleColorPadPointer}
          onpointermove={handleColorPadPointer}
          class="relative h-28 w-full rounded-xl cursor-crosshair overflow-hidden select-none"
          style="background: linear-gradient(to top, #000, transparent), linear-gradient(to right, #fff, hsl({draftHue}, 100%, 50%));"
        ></div>

        <!-- Hue Slider -->
        <div class="space-y-1">
          <div class="text-xs font-medium text-neutral-300">Hue</div>
          <input
            type="range"
            min="0"
            max="360"
            bind:value={draftHue}
            oninput={() => (draftBannerImage = '')}
            class="w-full h-2.5 rounded-full appearance-none cursor-pointer"
            style="background: linear-gradient(to right, #f00, #ff0, #0f0, #0ff, #00f, #f0f, #f00);"
          />
        </div>
      </div>

      <!-- Avatar Image Upload / Reset -->
      <div class="flex items-center justify-between">
        <span class="text-xs font-semibold text-neutral-200">Avatar Icon</span>
        <div class="flex items-center gap-1.5">
          <input
            bind:this={avatarFileEl}
            type="file"
            accept="image/*"
            onchange={handleAvatarUpload}
            class="hidden"
          />
          <button
            type="button"
            onclick={() => avatarFileEl?.click()}
            class="inline-flex items-center gap-1.5 rounded-lg bg-[#1c1c1c] hover:bg-[#262626] px-2.5 py-1 text-xs font-medium text-neutral-200 transition cursor-pointer"
          >
            <ImagePlus class="w-3.5 h-3.5" />
            <span>Upload</span>
          </button>
          <button
            type="button"
            onclick={() => (draftAvatarImage = '')}
            class="rounded-lg bg-[#1c1c1c] hover:bg-[#262626] p-1.5 text-neutral-300 hover:text-white transition cursor-pointer"
            title="Reset to starter icon"
          >
            <RotateCcw class="w-3.5 h-3.5" />
          </button>
        </div>
      </div>

      <!-- Display Name -->
      <div class="space-y-1">
        <div class="flex items-center justify-between text-xs">
          <label for="edit-display-name" class="font-semibold text-neutral-200">Display Name</label>
          <span class="text-neutral-500">{draftDisplayName.length}/30</span>
        </div>
        <input
          id="edit-display-name"
          type="text"
          maxlength="30"
          bind:value={draftDisplayName}
          class="w-full rounded-xl bg-[#0c0c0c] border border-white/[0.08] px-3 py-2 text-xs text-white focus:border-[#ebbbff] focus:outline-none"
        />
      </div>

      <!-- Bio / About -->
      <div class="space-y-1">
        <div class="flex items-center justify-between text-xs">
          <label for="edit-bio" class="font-semibold text-neutral-200">Bio / About</label>
          <span class="text-neutral-500">{draftBio.length}/160</span>
        </div>
        <textarea
          id="edit-bio"
          rows="3"
          maxlength="160"
          bind:value={draftBio}
          class="w-full rounded-xl bg-[#0c0c0c] border border-white/[0.08] px-3 py-2 text-xs text-white resize-none focus:border-[#ebbbff] focus:outline-none"
        ></textarea>
      </div>

      <!-- Footer Buttons -->
      <div class="flex items-center justify-end gap-2 pt-1">
        <button
          type="button"
          onclick={() => (editOpen = false)}
          class="rounded-lg bg-[#1c1c1c] hover:bg-[#262626] px-4 py-2 text-xs font-semibold text-neutral-200 transition cursor-pointer"
        >
          Cancel
        </button>
        <button
          type="button"
          disabled={savingCustom}
          onclick={saveCustomization}
          class="btn-primary rounded-lg px-4 py-2 text-xs font-bold disabled:opacity-50 cursor-pointer"
        >
          {savingCustom ? 'Saving...' : 'Save Changes'}
        </button>
      </div>
    </div>
  </div>
{/if}
