<script lang="ts">
  import { goto } from '$app/navigation';
  import { page } from '$app/state';
  import { auth } from '#lib/stores/auth.svelte';
  import { Eye, EyeOff, ArrowLeft } from 'lucide-svelte';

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
      return { score: 1, label: 'Weak', barClass: 'bg-rose-500', textClass: 'text-rose-500' };
    }
    if (pts === 2) {
      return { score: 2, label: 'Fair', barClass: 'bg-amber-400', textClass: 'text-amber-400' };
    }
    return { score: 3, label: 'Strong', barClass: 'bg-emerald-400', textClass: 'text-emerald-400' };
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
</script>

<div class="min-h-screen w-full grid grid-cols-1 lg:grid-cols-2 bg-[#0a0a0a]">
  <!-- Left Column: Form -->
  <div class="flex flex-col justify-between p-6 sm:p-10">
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

    <div class="text-[11px] text-neutral-600">ALYXIA CHESS</div>
  </div>

  <!-- Right Column: Stylized Lavender Halftone Chess Artwork -->
  <div class="hidden lg:block relative overflow-hidden bg-[#181020]">
    <svg
      viewBox="0 0 800 900"
      preserveAspectRatio="xMidYMid slice"
      class="h-full w-full"
    >
      <defs>
        <pattern id="halftone" width="12" height="12" patternUnits="userSpaceOnUse">
          <rect width="12" height="12" fill="#2b1938" />
          <circle cx="3" cy="3" r="2.3" fill="#ebbbff" opacity="0.55" />
          <circle cx="9" cy="9" r="2.3" fill="#ebbbff" opacity="0.55" />
        </pattern>
        <pattern id="halftone-dense" width="8" height="8" patternUnits="userSpaceOnUse">
          <rect width="8" height="8" fill="#4f2d68" />
          <circle cx="2" cy="2" r="1.9" fill="#ebbbff" opacity="0.85" />
          <circle cx="6" cy="6" r="1.9" fill="#ebbbff" opacity="0.85" />
        </pattern>
      </defs>

      <!-- Base halftone background -->
      <rect width="800" height="900" fill="url(#halftone)" />

      <!-- Bold geometric checkerboard slash -->
      <polygon points="0,0 480,0 240,900 0,900" fill="url(#halftone-dense)" opacity="0.65" />
      <polygon points="520,0 800,0 800,900 320,900" fill="#1a0e24" opacity="0.5" />

      <!-- Stylized oversized Knight silhouette -->
      <g transform="translate(150, 140) scale(11)" fill="#ebbbff" stroke="#0a0a0a" stroke-width="1.6" stroke-linejoin="round">
        <path d="M 22,10 C 32.5,11 38.5,18 38,39 L 15,39 C 15,30 25,32.5 23,18" />
        <path d="M 24,18 C 24.38,20.91 18.45,25.37 16,27 C 13,29 13.18,31.34 11,31 C 9.958,30.06 12.41,27.96 11,28 C 10,28 11.19,29.23 10,30 C 9,30 5.997,31 6,26 C 6,24 12,14 12,14 C 12,14 13.89,12.1 14,10.5 C 13.27,9.506 13.5,8.5 13.5,7.5 C 14.5,6.5 16.5,10 16.5,10 L 18.5,10 C 18.5,10 19.28,8.008 21,7 C 22,7 22,10 22,10" />
      </g>

      <!-- Stylized King silhouette foreground -->
      <g transform="translate(360, 420) scale(10.5)" fill="url(#halftone-dense)" stroke="#0a0a0a" stroke-width="1.7" stroke-linejoin="round">
        <path d="M 22.5,11.63 L 22.5,6 M 20,8 L 25,8" />
        <path d="M 22.5,25 C 22.5,25 27,17.5 25.5,14.5 C 25.5,14.5 24.5,12 22.5,12 C 20.5,12 19.5,14.5 19.5,14.5 C 18,17.5 22.5,25 22.5,25" fill="#ebbbff" />
        <path d="M 11.5,37 C 17,40.5 27,40.5 32.5,37 L 32.5,30 C 32.5,30 41.5,25.5 38.5,19.5 C 34.5,13 25,16 22.5,23.5 L 22.5,27 L 22.5,23.5 C 19,16 9.5,13 6.5,19.5 C 3.5,25.5 11.5,29.5 11.5,29.5 L 11.5,37 z" />
      </g>

      <!-- Bold comic accent strokes -->
      <rect x="0" y="0" width="800" height="900" fill="none" stroke="#0a0a0a" stroke-width="16" />
    </svg>
  </div>
</div>
