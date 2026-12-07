<script lang="ts">
  import { onMount } from 'svelte';
  import { goto } from '$app/navigation';
  import { page } from '$app/state';
  import { auth } from '#lib/stores/auth.svelte';
  import { Eye, EyeOff, ArrowLeft } from 'lucide-svelte';

  let artCanvas = $state<HTMLCanvasElement | null>(null);

  let mode = $state<'register' | 'login'>(
    page.url.searchParams.get('mode') === 'login' ? 'login' : 'register'
  );
  let username = $state('');
  let email = $state('');
  let password = $state('');
  let showPassword = $state(false);
  let error = $state('');
  let submitting = $state(false);

  const passwordStrength = $derived.by(() => {
    if (password.length === 0) return { score: 0, label: '', barClass: 'bg-[#1c1c1c]', textClass: '' };
    let pts = 0;
    if (password.length >= 8) pts++;
    if (/[a-z]/.test(password) && /[A-Z]/.test(password)) pts++;
    if (/[0-9]/.test(password) && /[^a-zA-Z0-9]/.test(password)) pts++;

    if (pts <= 1) {
      return { score: 1, label: 'Weak', barClass: 'bg-[#7e5a9b]', textClass: 'text-[#a882c7]' };
    }
    if (pts === 2) {
      return { score: 2, label: 'Fair', barClass: 'bg-[#b983e0]', textClass: 'text-[#c896ec]' };
    }
    return { score: 3, label: 'Strong', barClass: 'bg-[#ebbbff]', textClass: 'text-[#ebbbff]' };
  });

  async function handleSubmit(e: Event) {
    e.preventDefault();
    error = '';
    submitting = true;

    const res =
      mode === 'login'
        ? await auth.login(email, password)
        : await auth.register(username, email, password);

    submitting = false;
    if (!res.ok) {
      error = res.error || 'Authentication failed';
      return;
    }

    await goto('/');
  }

  onMount(() => {
    if (!artCanvas) return;
    const ctx = artCanvas.getContext('2d');
    if (!ctx) return;

    const W = 160;
    const H = 180;
    const PAL = ['#0a0a0a', '#2b1838', '#9d68c4', '#ebbbff'] as const;
    const BAYER = [
      [0, 8, 2, 10],
      [12, 4, 14, 6],
      [3, 11, 1, 9],
      [15, 7, 13, 5]
    ];

    const px = (x: number, y: number, c: 0 | 1 | 2 | 3) => {
      ctx.fillStyle = PAL[c];
      ctx.fillRect(Math.floor(x), Math.floor(y), 1, 1);
    };

    // 1. Bayer-dithered sky gradient (starts dithered from y=0)
    const horizon = 108;
    for (let y = 0; y < horizon; y++) {
      const t = 0.25 + (y / horizon) * 2.15;
      for (let x = 0; x < W; x++) {
        const b = BAYER[y & 3][x & 3] / 16;
        const level = Math.min(3, Math.max(0, Math.floor(t + b - 0.15))) as 0 | 1 | 2 | 3;
        px(x, y, level);
      }
    }

    // 2. Pixel stars & sparkles
    const stars = [
      [18, 12], [42, 8], [68, 18], [110, 10], [138, 16],
      [25, 32], [88, 28], [144, 38], [54, 42], [122, 34]
    ];
    for (const [sx, sy] of stars) {
      px(sx, sy, 3);
      if (sx % 2 === 0) {
        px(sx - 1, sy, 2);
        px(sx + 1, sy, 2);
        px(sx, sy - 1, 2);
        px(sx, sy + 1, 2);
      }
    }

    // 3. Perspective pixel checkerboard horizon
    for (let y = horizon; y < H; y++) {
      const depth = (y - horizon + 8) / (H - horizon);
      for (let x = 0; x < W; x++) {
        const cx = (x - W / 2) / depth;
        const cy = 18 / depth;
        const tile = (Math.floor(cx / 14) + Math.floor(cy / 2)) & 1;
        const b = BAYER[y & 3][x & 3] / 16;
        if (tile === 0) {
          px(x, y, y > 138 && b > 0.65 ? 3 : 2);
        } else {
          px(x, y, y < 120 && b > 0.5 ? 1 : 0);
        }
      }
    }
    // Horizon crisp ink line
    ctx.fillStyle = PAL[0];
    ctx.fillRect(0, horizon, W, 2);

    // Helper to stamp a scaled 1-bit sprite with thick ink outline & dithered fill
    function drawSprite(
      rows: string[],
      ox: number,
      oy: number,
      scale: number
    ) {
      const h = rows.length;
      const w = rows[0].length;
      // Pass 1: 1-cell black outline
      for (let r = 0; r < h; r++) {
        for (let c = 0; c < w; c++) {
          if (rows[r][c] === '#') {
            ctx!.fillStyle = PAL[0];
            ctx!.fillRect(
              ox + (c - 1) * scale,
              oy + (r - 1) * scale,
              scale * 3,
              scale * 3
            );
          }
        }
      }
      // Pass 2: inner shading (rim light + dithered lavender)
      for (let r = 0; r < h; r++) {
        for (let c = 0; c < w; c++) {
          if (rows[r][c] === '#') {
            const isTopOrLeftEdge =
              r === 0 || c === 0 || rows[r - 1][c] !== '#' || rows[r][c - 1] !== '#';
            const shade = isTopOrLeftEdge
              ? 3
              : (c + r) % 3 === 0 && c > w * 0.55
                ? 1
                : 2;
            ctx!.fillStyle = PAL[shade];
            ctx!.fillRect(ox + c * scale, oy + r * scale, scale, scale);
          }
        }
      }
    }

    // 4. Pixel Knight (left)
    const KNIGHT = [
      '......###.......',
      '....#######.....',
      '...#########....',
      '..###########...',
      '.############...',
      '######..######..',
      '####....######..',
      '.......#######..',
      '......########..',
      '.....#########..',
      '....##########..',
      '....#########...',
      '...##########...',
      '..############..',
      '..############..',
      '.##############.',
      '.##############.'
    ];
    drawSprite(KNIGHT, 22, 44, 4);

    // 5. Pixel King (right)
    const KING = [
      '.......##.......',
      '.....######.....',
      '.......##.......',
      '....########....',
      '..############..',
      '.##############.',
      '.##############.',
      '..############..',
      '...##########...',
      '....########....',
      '....########....',
      '...##########...',
      '...##########...',
      '..############..',
      '..############..',
      '.##############.',
      '################'
    ];
    drawSprite(KING, 88, 36, 4);
  });
</script>

<div class="h-screen w-full overflow-hidden grid grid-cols-1 lg:grid-cols-2 bg-[#0a0a0a]">
  <!-- Left Column: Form -->
  <div class="flex flex-col justify-between p-6 sm:p-10 h-full overflow-y-auto">
    <div>
      <a
        href="/"
        class="inline-flex items-center gap-2 text-xs font-medium text-neutral-400 hover:text-white transition"
      >
        <ArrowLeft class="w-4 h-4" />
        <span>Back to Alyxia</span>
      </a>
    </div>

    <div class="mx-auto w-full max-w-[380px] space-y-6 py-8">
      <div>
        <h1 class="text-2xl font-extrabold text-white tracking-tight">
          {mode === 'register' ? 'Create an Alyxia account' : 'Sign in to Alyxia'}
        </h1>
      </div>

      {#if error}
        <div class="rounded-lg bg-rose-500/15 px-3.5 py-2.5 text-xs text-rose-300">
          {error}
        </div>
      {/if}

      <form onsubmit={handleSubmit} class="space-y-4">
        {#if mode === 'register'}
          <div class="space-y-1.5">
            <label for="auth-username" class="block text-xs font-semibold text-neutral-200">
              Username
            </label>
            <input
              id="auth-username"
              type="text"
              bind:value={username}
              required
              minlength="3"
              maxlength="20"
              placeholder="Enter your preferred username"
              class="w-full rounded-lg bg-[#141414] border border-white/[0.08] px-3.5 py-2.5 text-sm text-white placeholder:text-neutral-500 focus:border-[#ebbbff] focus:outline-none transition"
            />
          </div>
        {/if}

        <div class="space-y-1.5">
          <label for="auth-email" class="block text-xs font-semibold text-neutral-200">
            Email
          </label>
          <input
            id="auth-email"
            type="email"
            bind:value={email}
            required
            placeholder="Enter your email"
            class="w-full rounded-lg bg-[#141414] border border-white/[0.08] px-3.5 py-2.5 text-sm text-white placeholder:text-neutral-500 focus:border-[#ebbbff] focus:outline-none transition"
          />
        </div>

        <div class="space-y-2">
          <label for="auth-password" class="block text-xs font-semibold text-neutral-200">
            Password
          </label>
          <div class="relative">
            <input
              id="auth-password"
              type={showPassword ? 'text' : 'password'}
              bind:value={password}
              required
              minlength={mode === 'register' ? 8 : 6}
              placeholder="Enter your password"
              class="w-full rounded-lg bg-[#141414] border border-white/[0.08] px-3.5 py-2.5 pr-10 text-sm text-white placeholder:text-neutral-500 focus:border-[#ebbbff] focus:outline-none transition"
            />
            <button
              type="button"
              onclick={() => (showPassword = !showPassword)}
              class="absolute right-3 top-1/2 -translate-y-1/2 text-neutral-500 hover:text-neutral-200 cursor-pointer"
              aria-label="Toggle password visibility"
            >
              {#if showPassword}
                <EyeOff class="w-4 h-4" />
              {:else}
                <Eye class="w-4 h-4" />
              {/if}
            </button>
          </div>

          {#if mode === 'register'}
            <div class="grid grid-cols-3 gap-1.5 pt-0.5">
              {#each [1, 2, 3] as bar}
                <div
                  class="h-1 rounded-full transition-colors {passwordStrength.score >= bar
                    ? passwordStrength.barClass
                    : 'bg-[#1c1c1c]'}"
                ></div>
              {/each}
            </div>
            <div class="flex items-center justify-between gap-2 text-[11px]">
              <span class="text-neutral-500">
                Use at least 8 characters and avoid common or repeated patterns
              </span>
              {#if passwordStrength.label}
                <span class="font-semibold shrink-0 {passwordStrength.textClass}">
                  {passwordStrength.label}
                </span>
              {/if}
            </div>
          {/if}
        </div>

        <button
          type="submit"
          disabled={submitting}
          class="btn-primary w-full rounded-xl disabled:opacity-50 py-3 text-sm font-extrabold cursor-pointer mt-2"
        >
          {submitting
            ? 'Please wait...'
            : mode === 'register'
              ? 'Create an account'
              : 'Log in'}
        </button>
      </form>

      <div class="text-center text-xs text-neutral-400 pt-1">
        {#if mode === 'register'}
          Already have an account?
          <button
            type="button"
            onclick={() => {
              mode = 'login';
              error = '';
            }}
            class="text-white font-semibold hover:text-[#ebbbff] ml-1 cursor-pointer"
          >
            Log in
          </button>
        {:else}
          Don't have an account?
          <button
            type="button"
            onclick={() => {
              mode = 'register';
              error = '';
            }}
            class="text-white font-semibold hover:text-[#ebbbff] ml-1 cursor-pointer"
          >
            Create an account
          </button>
        {/if}
      </div>
    </div>

    <div></div>
  </div>

  <!-- Right Column: 4-Color Dithered Pixel-Art Chess Scene -->
  <div class="hidden lg:block relative h-full overflow-hidden bg-[#0a0a0a]">
    <canvas
      bind:this={artCanvas}
      width="160"
      height="180"
      class="block h-full w-full object-cover object-top"
      style="image-rendering: pixelated;"
    ></canvas>
  </div>
</div>
