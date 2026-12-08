<script lang="ts">
  import { goto } from '$app/navigation';
  import { auth } from '#lib/stores/auth.svelte';
  import { prefs } from '#lib/stores/preferences.svelte';
  import { BOARD_THEMES, PIECE_STYLES } from '#lib/config';
  import ChessPiece from '#lib/components/ChessPiece.svelte';
  import { Pencil, Trash2 } from 'lucide-svelte';

  type SettingsTab = 'account' | 'security' | 'appearance';
  let activeTab = $state<SettingsTab>('account');

  let editingField = $state<'username' | 'password' | null>(null);
  let usernameDraft = $state('');
  let passwordDraft = $state('');
  let feedback = $state<{ msg: string; err: boolean } | null>(null);
  let saving = $state(false);
  let confirmDelete = $state(false);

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

  async function handleDeleteSignOut() {
    await auth.logout();
    await goto('/');
  }
</script>

<div class="mx-auto max-w-[920px] space-y-6 pb-10">
  <!-- Top Horizontal Tabs (borderless fade highlight) -->
  <div class="flex items-center gap-1 pb-1 overflow-x-auto scrollbar-hidden">
    {#each [
      { id: 'account', label: 'Account' },
      { id: 'security', label: 'Security' },
      { id: 'appearance', label: 'Appearance' }
    ] as tab}
      <button
        type="button"
        onclick={() => {
          activeTab = tab.id as SettingsTab;
          editingField = null;
          feedback = null;
        }}
        class="h-9 px-4 rounded-xl text-sm font-medium whitespace-nowrap transition-colors duration-150 focus:outline-none cursor-pointer {activeTab === tab.id
          ? 'bg-white/[0.08] text-white font-semibold'
          : 'text-neutral-400 hover:text-white hover:bg-white/[0.05]'}"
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
          <div class="rounded-xl bg-[#111111]/55 backdrop-blur-md border border-white/[0.08] p-4 flex items-center justify-between">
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
                  class="flex-1 rounded-xl bg-[#0e0e0e]/55 border border-[#ebbbff] px-3.5 py-2.5 text-sm text-white focus:outline-none"
                />
                <button
                  type="submit"
                  disabled={saving}
                  class="btn-primary rounded-lg px-4 py-2.5 text-xs font-bold cursor-pointer"
                >
                  {saving ? '...' : 'Save'}
                </button>
                <button
                  type="button"
                  onclick={() => (editingField = null)}
                  class="rounded-xl bg-[#181818]/55 px-3.5 py-2.5 text-xs font-medium text-neutral-300 hover:text-white cursor-pointer"
                >
                  Cancel
                </button>
              </form>
            {:else}
              <div class="flex items-center justify-between rounded-xl bg-[#0e0e0e]/55 border border-white/[0.08] px-3.5 py-2.5">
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
            <div class="flex items-center justify-between rounded-xl bg-[#0e0e0e]/55 border border-white/[0.08] px-3.5 py-2.5">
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
                  class="flex-1 rounded-xl bg-[#0e0e0e]/55 border border-[#ebbbff] px-3.5 py-2.5 text-sm text-white placeholder:text-neutral-500 focus:outline-none"
                />
                <button
                  type="submit"
                  disabled={saving}
                  class="btn-primary rounded-lg px-4 py-2.5 text-xs font-bold cursor-pointer"
                >
                  {saving ? '...' : 'Save'}
                </button>
                <button
                  type="button"
                  onclick={() => (editingField = null)}
                  class="rounded-xl bg-[#181818]/55 px-3.5 py-2.5 text-xs font-medium text-neutral-300 hover:text-white cursor-pointer"
                >
                  Cancel
                </button>
              </form>
            {:else}
              <div class="flex items-center justify-between rounded-xl bg-[#0e0e0e]/55 border border-white/[0.08] px-3.5 py-2.5">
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
        {/if}
      </section>

      {#if auth.user}
        <!-- Delete Account -->
        <section class="space-y-3 pt-6 max-w-[520px]">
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
                  class="rounded-lg bg-[#181818]/55 px-3 py-2 text-xs text-neutral-300 hover:text-white cursor-pointer"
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
              class="w-full rounded-xl bg-[#0e0e0e]/55 border border-white/[0.08] px-3.5 py-2.5 text-sm text-white focus:border-[#ebbbff] focus:outline-none"
            />
          </div>
          <button
            type="submit"
            disabled={saving || passwordDraft.length < 6}
            class="btn-primary rounded-lg px-4 py-2 text-xs font-bold disabled:opacity-40 cursor-pointer"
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
        <div class="grid grid-cols-4 gap-3.5 max-w-[380px]">
          {#each BOARD_THEMES as theme}
            {@const selected = prefs.themeId === theme.id}
            <button
              type="button"
              onclick={() => prefs.setTheme(theme.id)}
              class="group flex flex-col items-center gap-1.5 cursor-pointer focus:outline-none"
              title={theme.name}
            >
              <div
                class="w-full aspect-square rounded-lg overflow-hidden grid grid-cols-2 grid-rows-2 transition-transform duration-150 group-hover:scale-[1.04] {selected
                  ? 'ring-2 ring-[#ebbbff] ring-offset-2 ring-offset-[#0a0a0a]'
                  : 'opacity-85 group-hover:opacity-100'}"
              >
                <span style="background-color: {theme.light}"></span>
                <span style="background-color: {theme.dark}"></span>
                <span style="background-color: {theme.dark}"></span>
                <span style="background-color: {theme.light}"></span>
              </div>
              <span class="text-[11px] font-medium truncate w-full text-center {selected ? 'text-white font-semibold' : 'text-neutral-400 group-hover:text-neutral-200'}">
                {theme.name}
              </span>
            </button>
          {/each}
        </div>
      </div>

      <div class="space-y-3">
        <h2 class="text-base font-bold text-white">Piece Style</h2>
        <div class="grid grid-cols-4 gap-3.5 max-w-[380px]">
          {#each PIECE_STYLES as style}
            {@const selected = prefs.pieceStyle === style.id}
            <button
              type="button"
              onclick={() => prefs.setPieceStyle(style.id)}
              class="group flex flex-col items-center gap-1.5 cursor-pointer focus:outline-none"
              title={style.name}
            >
              <div
                class="relative w-full aspect-square rounded-lg overflow-hidden grid grid-cols-2 grid-rows-2 transition-transform duration-150 group-hover:scale-[1.04] {selected
                  ? 'ring-2 ring-[#ebbbff] ring-offset-2 ring-offset-[#0a0a0a]'
                  : 'opacity-85 group-hover:opacity-100'}"
              >
                <span class="flex items-center justify-center p-1" style="background-color: {prefs.theme.light}">
                  <ChessPiece piece="wN" style={style.id} />
                </span>
                <span class="flex items-center justify-center p-1" style="background-color: {prefs.theme.dark}">
                  <ChessPiece piece="bK" style={style.id} />
                </span>
                <span style="background-color: {prefs.theme.dark}"></span>
                <span style="background-color: {prefs.theme.light}"></span>
              </div>
              <span class="text-[11px] font-medium truncate w-full text-center {selected ? 'text-white font-semibold' : 'text-neutral-400 group-hover:text-neutral-200'}">
                {style.name}
              </span>
            </button>
          {/each}
        </div>
      </div>

      <div class="space-y-2.5 pt-4">
        <h2 class="text-base font-bold text-white">Preferences</h2>
        <button
          type="button"
          role="checkbox"
          aria-checked={prefs.showCoordinates}
          onclick={() => prefs.toggleCoordinates()}
          class="group w-full flex items-center justify-between rounded-xl bg-[#0e0e0e]/55 hover:bg-[#161616]/60 backdrop-blur-md px-3.5 py-2.5 text-xs font-medium text-neutral-200 transition cursor-pointer"
        >
          <span>Board Coordinates</span>
          <span
            class="h-5 w-5 rounded-[6px] border-2 flex items-center justify-center transition-colors duration-150 {prefs.showCoordinates
              ? 'border-white'
              : 'border-neutral-600 group-hover:border-neutral-400'}"
          >
            <span
              class="h-2.5 w-2.5 rounded-[2.5px] bg-white transition-transform duration-150 {prefs.showCoordinates
                ? 'scale-100'
                : 'scale-0'}"
            ></span>
          </span>
        </button>

        <button
          type="button"
          role="checkbox"
          aria-checked={prefs.soundEnabled}
          onclick={() => prefs.toggleSound()}
          class="group w-full flex items-center justify-between rounded-xl bg-[#0e0e0e]/55 hover:bg-[#161616]/60 backdrop-blur-md px-3.5 py-2.5 text-xs font-medium text-neutral-200 transition cursor-pointer"
        >
          <span>Sound Effects</span>
          <span
            class="h-5 w-5 rounded-[6px] border-2 flex items-center justify-center transition-colors duration-150 {prefs.soundEnabled
              ? 'border-white'
              : 'border-neutral-600 group-hover:border-neutral-400'}"
          >
            <span
              class="h-2.5 w-2.5 rounded-[2.5px] bg-white transition-transform duration-150 {prefs.soundEnabled
                ? 'scale-100'
                : 'scale-0'}"
            ></span>
          </span>
        </button>
      </div>
    </section>
  {/if}
</div>
