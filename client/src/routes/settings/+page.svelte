<script lang="ts">
  import { goto } from '$app/navigation';
  import { auth } from '#lib/stores/auth.svelte';
  import { prefs } from '#lib/stores/preferences.svelte';
  import { BOARD_THEMES } from '#lib/config';
  import { Pencil, Check, Trash2 } from 'lucide-svelte';

  type SettingsTab = 'account' | 'security' | 'appearance';
  let activeTab = $state<SettingsTab>('account');
  let tabEls = $state<Record<string, HTMLButtonElement | null>>({});
  let pillStyle = $state('left: 0px; width: 0px; opacity: 0;');

  $effect(() => {
    const el = tabEls[activeTab];
    if (el) {
      pillStyle = `left: ${el.offsetLeft}px; width: ${el.offsetWidth}px; opacity: 1;`;
    }
  });

  let editingField = $state<'username' | 'password' | null>(null);
  let usernameDraft = $state('');
  let passwordDraft = $state('');
  let feedback = $state<{ msg: string; err: boolean } | null>(null);
  let saving = $state(false);
  let confirmDelete = $state(false);

  const AVATAR_COLORS = ['#ebbbff', '#e58f2a', '#4a90e2', '#9b59b6', '#e74c3c', '#1abc9c'];

  const maskedEmail = $derived.by(() => {
    const raw = auth.email;
    if (!raw || !raw.includes('@')) return 'Not set';
    const [local, domain] = raw.split('@');
    if (local.length <= 1) return `${local}****@${domain}`;
    return `${local[0]}****@${domain}`;
  });

  function startEditUsername() {
    usernameDraft = auth.user?.username ?? '';
    feedback = null;
    editingField = 'username';
  }

  async function saveUsername(e: Event) {
    e.preventDefault();
    saving = true;
    feedback = null;
    const res = await auth.updateUsername(usernameDraft);
    saving = false;
    if (!res.ok) {
      feedback = { msg: res.error || 'Failed to update username', err: true };
      return;
    }
    editingField = null;
    feedback = { msg: 'Username updated', err: false };
  }

  function startEditPassword() {
    passwordDraft = '';
    feedback = null;
    editingField = 'password';
  }

  async function savePassword(e: Event) {
    e.preventDefault();
    saving = true;
    feedback = null;
    const res = await auth.updatePassword(passwordDraft);
    saving = false;
    if (!res.ok) {
      feedback = { msg: res.error || 'Failed to update password', err: true };
      return;
    }
    editingField = null;
    passwordDraft = '';
    feedback = { msg: 'Password updated', err: false };
  }

  async function pickAvatarColor(color: string) {
    feedback = null;
    const res = await auth.updateAvatarColor(color);
    if (!res.ok) {
      feedback = { msg: res.error || 'Failed to update color', err: true };
    }
  }

  async function handleDeleteSignOut() {
    await auth.logout();
    await goto('/');
  }
</script>

<div class="mx-auto max-w-[920px] space-y-6 pb-10">
  <!-- Top Horizontal Tabs with smooth sliding pill highlight -->
  <div class="relative flex items-center gap-1 border-b border-white/[0.08] pb-2.5 overflow-x-auto scrollbar-hidden">
    <div
      aria-hidden="true"
      class="pointer-events-none absolute top-0 h-9 rounded-xl bg-white/[0.08] border border-white/[0.06] shadow-[inset_0_1px_0_rgba(255,255,255,0.08)] transition-all duration-250 ease-[cubic-bezier(.22,1,.36,1)]"
      style={pillStyle}
    ></div>
    {#each [
      { id: 'account', label: 'Account' },
      { id: 'security', label: 'Security' },
      { id: 'appearance', label: 'Appearance' }
    ] as tab}
      <button
        type="button"
        bind:this={tabEls[tab.id]}
        onclick={() => {
          activeTab = tab.id as SettingsTab;
          editingField = null;
          feedback = null;
        }}
        class="relative z-10 h-9 px-4 rounded-xl text-sm font-medium whitespace-nowrap transition-colors duration-150 cursor-pointer {activeTab === tab.id
          ? 'text-white font-semibold'
          : 'text-neutral-400 hover:text-white hover:bg-white/[0.04]'}"
      >
        {tab.label}
      </button>
    {/each}
  </div>

  {#if feedback}
    <div
      class="max-w-[520px] rounded-xl px-4 py-2.5 text-xs font-medium {feedback.err
        ? 'bg-rose-500/15 text-rose-300'
        : 'bg-[#ebbbff]/15 text-[#ebbbff]'}"
    >
      {feedback.msg}
    </div>
  {/if}

  {#if activeTab === 'account'}
    <div class="space-y-8">
      <section class="space-y-4 max-w-[520px]">
        <h1 class="text-base font-bold text-white">Account details</h1>

        {#if !auth.user}
          <div class="rounded-xl bg-[#111111] border border-white/[0.08] p-4 flex items-center justify-between">
            <span class="text-sm text-neutral-300">Sign in to manage your account details.</span>
            <a href="/auth" class="btn-primary rounded-lg px-4 py-2 text-xs font-bold">Sign In</a>
          </div>
        {:else}
          <!-- Username -->
          <div class="space-y-1.5">
            <div class="text-xs font-medium text-neutral-300">Username</div>
            {#if editingField === 'username'}
              <form onsubmit={saveUsername} class="flex items-center gap-2">
                <input
                  type="text"
                  bind:value={usernameDraft}
                  minlength="3"
                  maxlength="20"
                  class="flex-1 rounded-xl bg-[#0e0e0e] border border-[#ebbbff] px-3.5 py-2.5 text-sm text-white focus:outline-none"
                />
                <button
                  type="submit"
                  disabled={saving}
                  class="btn-primary rounded-xl px-4 py-2.5 text-xs font-bold cursor-pointer"
                >
                  {saving ? '...' : 'Save'}
                </button>
                <button
                  type="button"
                  onclick={() => (editingField = null)}
                  class="rounded-xl bg-[#181818] px-3.5 py-2.5 text-xs font-medium text-neutral-300 hover:text-white cursor-pointer"
                >
                  Cancel
                </button>
              </form>
            {:else}
              <div class="flex items-center justify-between rounded-xl bg-[#0e0e0e] border border-white/[0.08] px-3.5 py-2.5">
                <span class="text-sm text-neutral-100">@{auth.user.username.toLowerCase()}</span>
                <button
                  type="button"
                  onclick={startEditUsername}
                  class="text-neutral-400 hover:text-white p-1 transition cursor-pointer"
                  title="Edit username"
                >
                  <Pencil class="w-3.5 h-3.5" />
                </button>
              </div>
            {/if}
          </div>

          <!-- Email -->
          <div class="space-y-1.5">
            <div class="flex items-center gap-2">
              <span class="text-xs font-medium text-neutral-300">Email</span>
              {#if auth.emailVerified}
                <span class="rounded px-1.5 py-0.5 text-[10px] font-semibold bg-emerald-500/15 text-emerald-400">
                  Verified
                </span>
              {/if}
            </div>
            <div class="flex items-center justify-between rounded-xl bg-[#0e0e0e] border border-white/[0.08] px-3.5 py-2.5">
              <span class="text-sm text-neutral-100">{maskedEmail}</span>
            </div>
          </div>

          <!-- Password -->
          <div class="space-y-1.5">
            <div class="text-xs font-medium text-neutral-300">Password</div>
            {#if editingField === 'password'}
              <form onsubmit={savePassword} class="flex items-center gap-2">
                <input
                  type="password"
                  bind:value={passwordDraft}
                  minlength="6"
                  placeholder="Enter new password (min 6 chars)"
                  class="flex-1 rounded-xl bg-[#0e0e0e] border border-[#ebbbff] px-3.5 py-2.5 text-sm text-white placeholder:text-neutral-500 focus:outline-none"
                />
                <button
                  type="submit"
                  disabled={saving}
                  class="btn-primary rounded-xl px-4 py-2.5 text-xs font-bold cursor-pointer"
                >
                  {saving ? '...' : 'Save'}
                </button>
                <button
                  type="button"
                  onclick={() => (editingField = null)}
                  class="rounded-xl bg-[#181818] px-3.5 py-2.5 text-xs font-medium text-neutral-300 hover:text-white cursor-pointer"
                >
                  Cancel
                </button>
              </form>
            {:else}
              <div class="flex items-center justify-between rounded-xl bg-[#0e0e0e] border border-white/[0.08] px-3.5 py-2.5">
                <span class="text-sm tracking-widest text-neutral-100">••••••••••••</span>
                <button
                  type="button"
                  onclick={startEditPassword}
                  class="text-neutral-400 hover:text-white p-1 transition cursor-pointer"
                  title="Change password"
                >
                  <Pencil class="w-3.5 h-3.5" />
                </button>
              </div>
            {/if}
          </div>

          <!-- Avatar Accent Color -->
          <div class="space-y-2 pt-1">
            <div class="text-xs font-medium text-neutral-300">Avatar Color</div>
            <div class="flex items-center gap-2.5">
              {#each AVATAR_COLORS as color}
                <button
                  type="button"
                  onclick={() => void pickAvatarColor(color)}
                  class="h-7 w-7 rounded-full transition cursor-pointer flex items-center justify-center {auth.user.avatarColor === color
                    ? 'ring-2 ring-white ring-offset-2 ring-offset-[#0a0a0a]'
                    : 'opacity-80 hover:opacity-100'}"
                  style="background-color: {color}"
                  aria-label={`Select avatar color ${color}`}
                ></button>
              {/each}
            </div>
          </div>
        {/if}
      </section>

      {#if auth.user}
        <!-- Delete Account -->
        <section class="space-y-3 pt-4 border-t border-white/[0.08] max-w-[520px]">
          <h2 class="text-base font-bold text-white">Delete account</h2>
          <div class="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <p class="text-xs text-neutral-400 max-w-xs leading-relaxed">
              Sign out and schedule your account for deletion. Contact support if you need immediate removal.
            </p>
            {#if confirmDelete}
              <div class="flex items-center gap-2 shrink-0">
                <button
                  type="button"
                  onclick={handleDeleteSignOut}
                  class="btn-primary inline-flex items-center gap-1.5 rounded-lg px-3.5 py-2 text-xs font-bold cursor-pointer"
                >
                  <Trash2 class="w-3.5 h-3.5" />
                  <span>Confirm</span>
                </button>
                <button
                  type="button"
                  onclick={() => (confirmDelete = false)}
                  class="rounded-lg bg-[#181818] px-3 py-2 text-xs text-neutral-300 hover:text-white cursor-pointer"
                >
                  Cancel
                </button>
              </div>
            {:else}
              <button
                type="button"
                onclick={() => (confirmDelete = true)}
                class="btn-primary inline-flex items-center gap-1.5 shrink-0 rounded-lg px-3.5 py-2 text-xs font-bold cursor-pointer"
              >
                <Trash2 class="w-3.5 h-3.5" />
                <span>Delete account</span>
              </button>
            {/if}
          </div>
        </section>
      {/if}
    </div>
  {:else if activeTab === 'security'}
    <section class="space-y-4 max-w-[520px]">
      <h2 class="text-base font-bold text-white">Security</h2>
      <p class="text-xs text-neutral-400">
        Update your account password or sign out of your current session.
      </p>
      {#if auth.user}
        <form onsubmit={savePassword} class="space-y-3">
          <div class="space-y-1.5">
            <label for="sec-pass" class="block text-xs font-medium text-neutral-300">New password</label>
            <input
              id="sec-pass"
              type="password"
              bind:value={passwordDraft}
              minlength="6"
              placeholder="Minimum 6 characters"
              class="w-full rounded-xl bg-[#0e0e0e] border border-white/[0.08] px-3.5 py-2.5 text-sm text-white focus:border-[#ebbbff] focus:outline-none"
            />
          </div>
          <button
            type="submit"
            disabled={saving || passwordDraft.length < 6}
            class="btn-primary rounded-xl px-4 py-2 text-xs font-bold disabled:opacity-40 cursor-pointer"
          >
            {saving ? 'Updating...' : 'Update password'}
          </button>
        </form>
      {:else}
        <p class="text-xs text-neutral-500">Sign in to manage security settings.</p>
      {/if}
    </section>
  {:else if activeTab === 'appearance'}
    <section class="space-y-6 max-w-[520px]">
      <div class="space-y-3">
        <h2 class="text-base font-bold text-white">Board Theme</h2>
        <div class="grid grid-cols-2 gap-2.5">
          {#each BOARD_THEMES as theme}
            {@const selected = prefs.themeId === theme.id}
            <button
              type="button"
              onclick={() => prefs.setTheme(theme.id)}
              class="flex items-center justify-between rounded-xl px-3.5 py-2.5 text-xs font-medium transition cursor-pointer {selected
                ? 'bg-[#1a1a1a] text-white border border-[#ebbbff]/50'
                : 'bg-[#0e0e0e] border border-white/[0.08] text-neutral-300 hover:bg-[#161616]'}"
            >
              <span class="flex items-center gap-2.5">
                <span class="flex h-4 w-4 overflow-hidden rounded border border-white/10">
                  <span class="w-1/2 h-full" style="background-color: {theme.light}"></span>
                  <span class="w-1/2 h-full" style="background-color: {theme.dark}"></span>
                </span>
                <span>{theme.name}</span>
              </span>
              {#if selected}
                <Check class="w-3.5 h-3.5 text-[#ebbbff]" />
              {/if}
            </button>
          {/each}
        </div>
      </div>

      <div class="space-y-2.5 pt-2 border-t border-white/[0.08]">
        <h2 class="text-base font-bold text-white">Preferences</h2>
        <button
          type="button"
          onclick={() => prefs.toggleCoordinates()}
          class="w-full flex items-center justify-between rounded-xl bg-[#0e0e0e] border border-white/[0.08] hover:bg-[#161616] px-3.5 py-2.5 text-xs font-medium text-neutral-200 transition cursor-pointer"
        >
          <span>Board Coordinates</span>
          <span class="font-semibold {prefs.showCoordinates ? 'text-[#ebbbff]' : 'text-neutral-500'}">
            {prefs.showCoordinates ? 'ON' : 'OFF'}
          </span>
        </button>

        <button
          type="button"
          onclick={() => prefs.toggleSound()}
          class="w-full flex items-center justify-between rounded-xl bg-[#0e0e0e] border border-white/[0.08] hover:bg-[#161616] px-3.5 py-2.5 text-xs font-medium text-neutral-200 transition cursor-pointer"
        >
          <span>Sound Effects</span>
          <span class="font-semibold {prefs.soundEnabled ? 'text-[#ebbbff]' : 'text-neutral-500'}">
            {prefs.soundEnabled ? 'ON' : 'OFF'}
          </span>
        </button>
      </div>
    </section>
  {/if}
</div>
