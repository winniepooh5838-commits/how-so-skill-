<script lang="ts">
  import { auth } from '#lib/stores/auth.svelte';
  import Icons8 from './Icons8.svelte';

  interface Props {
    open: boolean;
    onClose: () => void;
  }

  let { open, onClose }: Props = $props();

  let mode = $state<'login' | 'register'>('login');
  let identifier = $state('');
  let username = $state('');
  let email = $state('');
  let password = $state('');
  let error = $state('');
  let submitting = $state(false);

  async function handleSubmit(e: Event) {
    e.preventDefault();
    error = '';
    submitting = true;

    const res =
      mode === 'login'
        ? await auth.login(identifier, password)
        : await auth.register(username, email, password);

    submitting = false;
    if (!res.ok) {
      error = res.error || 'Authentication failed';
      return;
    }
    onClose();
  }
</script>

{#if open}
  <div class="fixed inset-0 z-50 flex items-center justify-center bg-black/70 backdrop-blur-xs p-4">
    <div class="w-full max-w-md rounded-xl bg-[#181818] border border-white/10 shadow-2xl p-6 relative">
      <button
        type="button"
        onclick={onClose}
        class="absolute top-4 right-4 text-stone-400 hover:text-white cursor-pointer"
        aria-label="Close modal"
      >
        <Icons8 name="delete-sign" color="a3a3a3" size={18} />
      </button>

      <h2 class="text-xl font-bold text-white mb-1">
        {mode === 'login' ? 'Sign In to Alyxia Chess' : 'Create Your Account'}
      </h2>
      <p class="text-xs text-stone-400 mb-5">
        {mode === 'login'
          ? 'Track your Elo ratings, game history, and puzzle progress.'
          : 'Join rated multiplayer games and climb the leaderboard.'}
      </p>

      {#if error}
        <div class="mb-4 rounded-lg bg-rose-500/15 border border-rose-500/30 px-3 py-2 text-xs text-rose-300">
          {error}
        </div>
      {/if}

      <form onsubmit={handleSubmit} class="space-y-3.5">
        {#if mode === 'login'}
          <div>
            <label for="login-id" class="block text-xs font-medium text-stone-300 mb-1">
              Email
            </label>
            <input
              id="login-id"
              type="email"
              bind:value={identifier}
              required
              class="w-full rounded-lg bg-[#181818] border border-white/10 px-3 py-2 text-sm text-white focus:border-[#ebbbff] focus:outline-none"
              placeholder="you@example.com"
            />
          </div>
        {:else}
          <div>
            <label for="reg-user" class="block text-xs font-medium text-stone-300 mb-1">
              Username
            </label>
            <input
              id="reg-user"
              type="text"
              bind:value={username}
              required
              minlength="3"
              maxlength="20"
              class="w-full rounded-lg bg-[#181818] border border-white/10 px-3 py-2 text-sm text-white focus:border-[#ebbbff] focus:outline-none"
              placeholder="grandmaster_99"
            />
          </div>
          <div>
            <label for="reg-email" class="block text-xs font-medium text-stone-300 mb-1">
              Email
            </label>
            <input
              id="reg-email"
              type="email"
              bind:value={email}
              required
              class="w-full rounded-lg bg-[#181818] border border-white/10 px-3 py-2 text-sm text-white focus:border-[#ebbbff] focus:outline-none"
              placeholder="you@example.com"
            />
          </div>
        {/if}

        <div>
          <label for="auth-pass" class="block text-xs font-medium text-stone-300 mb-1">
            Password
          </label>
          <input
            id="auth-pass"
            type="password"
            bind:value={password}
            required
            minlength="6"
            class="w-full rounded-lg bg-[#181818] border border-white/10 px-3 py-2 text-sm text-white focus:border-[#ebbbff] focus:outline-none"
            placeholder="••••••••"
          />
        </div>

        <button
          type="submit"
          disabled={submitting}
          class="w-full rounded-lg bg-[#ebbbff] hover:bg-[#f2d1ff] disabled:opacity-50 py-2.5 text-sm font-bold text-[#0a0a0a] transition cursor-pointer"
        >
          {submitting ? 'Please wait...' : mode === 'login' ? 'Sign In' : 'Create Account'}
        </button>
      </form>

      <div class="mt-4 text-center text-xs text-stone-400">
        {#if mode === 'login'}
          New here?
          <button
            type="button"
            onclick={() => {
              mode = 'register';
              error = '';
            }}
            class="text-[#ebbbff] hover:underline font-medium cursor-pointer"
          >
            Create an account
          </button>
        {:else}
          Already have an account?
          <button
            type="button"
            onclick={() => {
              mode = 'login';
              error = '';
            }}
            class="text-[#ebbbff] hover:underline font-medium cursor-pointer"
          >
            Sign in
          </button>
        {/if}
      </div>
    </div>
  </div>
{/if}
