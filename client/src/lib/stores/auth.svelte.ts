import { supabase, supabaseInitError } from '../supabase';

export interface UserProfile {
  id: string;
  username: string;
  bulletRating: number;
  blitzRating: number;
  rapidRating: number;
  puzzleRating: number;
  avatarColor: string;
}

const AVATAR_COLORS = ['#ebbbff', '#e58f2a', '#4a90e2', '#9b59b6', '#e74c3c', '#1abc9c'];

function mapProfile(row: {
  id: string;
  username: string;
  bullet_rating: number;
  blitz_rating: number;
  rapid_rating: number;
  puzzle_rating: number;
  avatar_color: string;
}): UserProfile {
  return {
    id: row.id,
    username: row.username,
    bulletRating: row.bullet_rating,
    blitzRating: row.blitz_rating,
    rapidRating: row.rapid_rating,
    puzzleRating: row.puzzle_rating,
    avatarColor: row.avatar_color
  };
}

class AuthStore {
  user = $state<UserProfile | null>(null);
  avatarSrc = $state<string>('/starter-avatar.webp');
  email = $state<string>('');
  emailVerified = $state<boolean>(false);
  loading = $state<boolean>(true);
  guestName = $state<string>('Guest');
  private pendingUsername = '';

  constructor() {
    if (typeof window !== 'undefined') {
      const savedGuest = localStorage.getItem('alyxia_guest');
      if (savedGuest) {
        this.guestName = savedGuest;
      } else {
        this.guestName = `Guest_${Math.floor(1000 + Math.random() * 9000)}`;
        localStorage.setItem('alyxia_guest', this.guestName);
      }
      void this.refreshMe();
      supabase?.auth.onAuthStateChange((_event, session) => {
        if (session?.user) {
          void this.refreshMe();
        } else {
          this.user = null;
        }
      });
    } else {
      this.loading = false;
    }
  }

  get displayName(): string {
    return this.user?.username ?? this.guestName;
  }

  setCustomAvatar(src: string) {
    this.avatarSrc = src || '/starter-avatar.webp';
  }

  recordEloPoint(category: 'bullet' | 'blitz' | 'rapid' | 'puzzle', rating: number) {
    if (typeof window === 'undefined' || !this.user) return;
    const key = `alyxia_elo_history_${this.user.id}`;
    let hist: Record<'bullet' | 'blitz' | 'rapid' | 'puzzle', number[]> = {
      bullet: [1200],
      blitz: [1200],
      rapid: [1200],
      puzzle: [1200]
    };
    try {
      const raw = localStorage.getItem(key);
      if (raw) hist = { ...hist, ...JSON.parse(raw) };
    } catch {}
    const arr = hist[category] ?? [1200];
    if (arr[arr.length - 1] !== rating) {
      hist[category] = [...arr.slice(-29), rating];
      localStorage.setItem(key, JSON.stringify(hist));
    }
  }

  private syncAvatarFromStorage(userId?: string) {
    if (typeof window !== 'undefined' && userId) {
      const raw = localStorage.getItem(`alyxia_profile_custom_${userId}`);
      if (raw) {
        try {
          const parsed = JSON.parse(raw);
          if (parsed?.avatarImage) {
            this.avatarSrc = parsed.avatarImage;
            return;
          }
        } catch {}
      }
    }
    this.avatarSrc = '/starter-avatar.webp';
  }

  async refreshMe() {
    if (!supabase) {
      this.loading = false;
      return;
    }
    try {
      const { data: sessionData } = await supabase.auth.getSession();
      const sessionUser = sessionData.session?.user;
      if (!sessionUser) {
        this.user = null;
        this.avatarSrc = '/starter-avatar.webp';
        this.email = '';
        this.emailVerified = false;
        return;
      }
      this.email = sessionUser.email ?? '';
      this.emailVerified = Boolean(sessionUser.email_confirmed_at);
      this.syncAvatarFromStorage(sessionUser.id);

      const { data } = await supabase
        .from('profiles')
        .select('*')
        .eq('id', sessionUser.id)
        .maybeSingle();

      if (data) {
        this.user = mapProfile(data);
        return;
      }

      // If auth user exists without a profile row, use pendingUsername or user_metadata.username (never email)
      const metaName = typeof sessionUser.user_metadata?.username === 'string'
        ? sessionUser.user_metadata.username.trim()
        : '';
      const chosenName = this.pendingUsername || metaName;
      const fallbackName = chosenName.length >= 3 ? chosenName : `Player_${sessionUser.id.slice(0, 6)}`;
      const fallbackColor = typeof sessionUser.user_metadata?.avatar_color === 'string'
        ? sessionUser.user_metadata.avatar_color
        : '#ebbbff';

      const { data: inserted } = await supabase
        .from('profiles')
        .upsert(
          { id: sessionUser.id, username: fallbackName, avatar_color: fallbackColor },
          { onConflict: 'id' }
        )
        .select('*')
        .maybeSingle();

      this.user = inserted
        ? mapProfile(inserted)
        : {
            id: sessionUser.id,
            username: fallbackName,
            bulletRating: 1200,
            blitzRating: 1200,
            rapidRating: 1200,
            puzzleRating: 1200,
            avatarColor: fallbackColor
          };
    } finally {
      this.loading = false;
    }
  }

  async login(email: string, password: string): Promise<{ ok: boolean; error?: string }> {
    if (!supabase) return { ok: false, error: supabaseInitError || 'Supabase is not configured yet' };

    const { data, error } = await supabase.auth.signInWithPassword({
      email: email.trim(),
      password
    });
    if (error || !data.user) {
      return { ok: false, error: error?.message || 'Invalid email or password' };
    }

    await this.refreshMe();
    return { ok: true };
  }

  async register(
    username: string,
    email: string,
    password: string
  ): Promise<{ ok: boolean; error?: string }> {
    if (!supabase) return { ok: false, error: supabaseInitError || 'Supabase is not configured yet' };

    const cleanUser = username.trim();
    if (cleanUser.length < 3 || cleanUser.length > 20 || !/^[a-zA-Z0-9_]+$/.test(cleanUser)) {
      return { ok: false, error: 'Username must be 3-20 alphanumeric/underscore characters' };
    }

    // Check username uniqueness first
    const { data: existing } = await supabase
      .from('profiles')
      .select('id')
      .ilike('username', cleanUser)
      .maybeSingle();

    if (existing) {
      return { ok: false, error: 'Username is already taken' };
    }

    const avatarColor = AVATAR_COLORS[Math.floor(Math.random() * AVATAR_COLORS.length)];
    this.pendingUsername = cleanUser;
    try {
      const { data, error } = await supabase.auth.signUp({
        email: email.trim(),
        password,
        options: {
          data: {
            username: cleanUser,
            avatar_color: avatarColor
          }
        }
      });
      if (error || !data.user) {
        return { ok: false, error: error?.message || 'Registration failed' };
      }

      // If a session is active immediately, ensure profile row exists with chosen username
      if (data.session) {
        const { error: profileErr } = await supabase.from('profiles').upsert(
          {
            id: data.user.id,
            username: cleanUser,
            avatar_color: avatarColor
          },
          { onConflict: 'id' }
        );

        if (profileErr && profileErr.code !== '23505') {
          return { ok: false, error: profileErr.message };
        }

        this.user = {
          id: data.user.id,
          username: cleanUser,
          bulletRating: 1200,
          blitzRating: 1200,
          rapidRating: 1200,
          puzzleRating: 1200,
          avatarColor
        };
        await this.refreshMe();
      } else {
        return {
          ok: false,
          error: 'Account created! Please check your email to confirm your account, then sign in.'
        };
      }

      return { ok: true };
    } finally {
      this.pendingUsername = '';
    }
  }

  async updateUsername(newName: string): Promise<{ ok: boolean; error?: string }> {
    if (!supabase || !this.user) return { ok: false, error: 'Not signed in' };
    const clean = newName.trim();
    if (clean.length < 3 || clean.length > 20 || !/^[a-zA-Z0-9_]+$/.test(clean)) {
      return { ok: false, error: 'Username must be 3-20 alphanumeric/underscore characters' };
    }
    const { data: existing } = await supabase
      .from('profiles')
      .select('id')
      .ilike('username', clean)
      .neq('id', this.user.id)
      .maybeSingle();
    if (existing) return { ok: false, error: 'Username is already taken' };

    const { error } = await supabase
      .from('profiles')
      .update({ username: clean })
      .eq('id', this.user.id);
    if (error) return { ok: false, error: error.message };

    this.user = { ...this.user, username: clean };
    return { ok: true };
  }

  async updateAvatarColor(color: string): Promise<{ ok: boolean; error?: string }> {
    if (!supabase || !this.user) return { ok: false, error: 'Not signed in' };
    const { error } = await supabase
      .from('profiles')
      .update({ avatar_color: color })
      .eq('id', this.user.id);
    if (error) return { ok: false, error: error.message };
    this.user = { ...this.user, avatarColor: color };
    return { ok: true };
  }

  async updatePassword(newPassword: string): Promise<{ ok: boolean; error?: string }> {
    if (!supabase || !this.user) return { ok: false, error: 'Not signed in' };
    if (newPassword.length < 6) {
      return { ok: false, error: 'Password must be at least 6 characters' };
    }
    const { error } = await supabase.auth.updateUser({ password: newPassword });
    if (error) return { ok: false, error: error.message };
    return { ok: true };
  }

  async logout() {
    this.user = null;
    this.avatarSrc = '/starter-avatar.webp';
    if (supabase) {
      await supabase.auth.signOut();
    }
  }
}

export const auth = new AuthStore();
