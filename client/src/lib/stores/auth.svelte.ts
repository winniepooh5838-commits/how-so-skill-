import { API_URL } from '../config';

export interface UserProfile {
  id: string;
  username: string;
  email: string;
  bulletRating: number;
  blitzRating: number;
  rapidRating: number;
  puzzleRating: number;
  avatarColor: string;
}

class AuthStore {
  user = $state<UserProfile | null>(null);
  token = $state<string | null>(null);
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

      const savedToken = localStorage.getItem('alyxia_token');
      if (savedToken) {
        this.token = savedToken;
        void this.refreshMe();
      } else {
        this.loading = false;
      }
    } else {
      this.loading = false;
    }
  }

  get displayName(): string {
    return this.user?.username ?? this.guestName;
  }

  async refreshMe() {
    if (!this.token) {
      this.loading = false;
      return;
    }
    try {
      const res = await fetch(`${API_URL}/api/auth/me`, {
        headers: { Authorization: `Bearer ${this.token}` }
      });
      if (res.ok) {
        const data = await res.json();
        this.user = data.user;
      } else {
        this.logout();
      }
    } catch {
      // Server might be starting up
    } finally {
      this.loading = false;
    }
  }

  async login(identifier: string, password: string): Promise<{ ok: boolean; error?: string }> {
    try {
      const res = await fetch(`${API_URL}/api/auth/login`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ identifier, password })
      });
      const data = await res.json();
      if (!res.ok) return { ok: false, error: data.error || 'Login failed' };

      this.token = data.token;
      this.user = data.user;
      localStorage.setItem('alyxia_token', data.token);
      return { ok: true };
    } catch {
      return { ok: false, error: 'Unable to reach server' };
    }
  }

  async register(
    username: string,
    email: string,
    password: string
  ): Promise<{ ok: boolean; error?: string }> {
    try {
      const res = await fetch(`${API_URL}/api/auth/register`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ username, email, password })
      });
      const data = await res.json();
      if (!res.ok) return { ok: false, error: data.error || 'Registration failed' };

      this.token = data.token;
      this.user = data.user;
      localStorage.setItem('alyxia_token', data.token);
      return { ok: true };
    } catch {
      return { ok: false, error: 'Unable to reach server' };
    }
  }

  logout() {
    this.token = null;
    this.user = null;
    if (typeof window !== 'undefined') {
      localStorage.removeItem('alyxia_token');
    }
  }
}

export const auth = new AuthStore();
