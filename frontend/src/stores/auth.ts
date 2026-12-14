import { defineStore } from 'pinia';
import * as api from '../api/auth';
import type { Session } from '../api/types';

const STORAGE_KEY = 'session';

export const useAuthStore = defineStore('auth', {
  state: () => ({
    session: readStoredSession(),
    /** Why the user was signed out, shown on the sign-in page. */
    signOutReason: null as string | null,
  }),

  getters: {
    isSignedIn: (state) => state.session !== null,
    token: (state) => state.session?.token ?? null,
    username: (state) => state.session?.user.username ?? '',
  },

  actions: {
    async signIn(username: string, password: string) {
      this.session = await api.signIn(username, password);
      this.signOutReason = null;
      // Survives a page refresh, but not closing the tab, which suits shared shop-floor computers.
      sessionStorage.setItem(STORAGE_KEY, JSON.stringify(this.session));
    },

    signOut(reason: string | null = null) {
      this.session = null;
      this.signOutReason = reason;
      sessionStorage.removeItem(STORAGE_KEY);
    },
  },
});

function readStoredSession(): Session | null {
  try {
    return JSON.parse(sessionStorage.getItem(STORAGE_KEY) ?? 'null');
  } catch {
    return null;
  }
}
