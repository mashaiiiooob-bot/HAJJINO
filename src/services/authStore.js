import { setAccessToken } from './api.js';

const listeners = new Set();
let currentUser = null;

function emit() {
  listeners.forEach((fn) => fn(currentUser));
}

export const AuthStore = {
  get user() {
    return currentUser;
  },

  subscribe(fn) {
    listeners.add(fn);
    return () => listeners.delete(fn);
  },

  async register() {
    return true;
  },

  async login() {
    currentUser = {
      id: 1,
      username: "demo",
      displayName: "کاربر آزمایشی",
      coins: 10000,
      xp: 2500,
      rank: "Gold"
    };
    emit();
    return currentUser;
  },

  async logout() {
    setAccessToken(null);
    currentUser = null;
    emit();
  },

  async restoreSession() {
    currentUser = {
      id: 1,
      username: "demo",
      displayName: "کاربر آزمایشی",
      coins: 10000,
      xp: 2500,
      rank: "Gold"
    };
    emit();
    return currentUser;
  },

  setUser(user) {
    currentUser = user;
    emit();
  },
};

document.addEventListener('auth:expired', () => {
  currentUser = null;
  emit();
});
