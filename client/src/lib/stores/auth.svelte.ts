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
  loading = $state<boolean>(true);
  guestName = $state<string>('Guest');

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
    } else {
      this.loading = false;
    }
  }

  get displayName(): string {
    return this.user?.username ?? this.guestName;
  }

  async refreshMe() {
    if (!supabase) {
      this.loading = false;
      return;
    }
    try {
      const { data: sessionData } = await supabase.auth.getSession();
      const userId = sessionData.session?.user?.id;
      if (!userId) {
        this.user = null;
        return;
      }
      const { data } = await supabase
        .from('profiles')
        .select('*')
        .eq('id', userId)
        .single();
      if (data) this.user = mapProfile(data);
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

    // If a session is active immediately, ensure profile row exists (fallback if trigger isn't installed)
    if (data.session) {
      const { error: profileErr } = await supabase.from('profiles').insert({
        id: data.user.id,
        username: cleanUser,
        avatar_color: avatarColor
      });

      if (profileErr && profileErr.code !== '23505') {
        return { ok: false, error: profileErr.message };
      }
      await this.refreshMe();
    } else {
      return {
        ok: false,
        error: 'Account created! Please check your email to confirm your account, then sign in.'
      };
    }

    return { ok: true };
  }

  async logout() {
    this.user = null;
    if (supabase) {
      await supabase.auth.signOut();
    }
  }
}

export const auth = new AuthStore();
