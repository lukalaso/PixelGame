import { Config } from '../shared/config.js';
import { Util } from '../shared/util.js';

const { STORAGE_KEY, COLORS, AVATARS } = Config;
const { uid } = Util;

// DEMO-GRADE hashing (cyrb53). A real backend must use bcrypt/argon2 server-side.
function hash(str) {
  let h1 = 0xdeadbeef;
  let h2 = 0x41c6ce57;
  for (let i = 0; i < str.length; i++) {
    const ch = str.charCodeAt(i);
    h1 = Math.imul(h1 ^ ch, 2654435761);
    h2 = Math.imul(h2 ^ ch, 1597334677);
  }
  h1 = Math.imul(h1 ^ (h1 >>> 16), 2246822507) ^ Math.imul(h2 ^ (h2 >>> 13), 3266489909);
  h2 = Math.imul(h2 ^ (h2 >>> 16), 2246822507) ^ Math.imul(h1 ^ (h1 >>> 13), 3266489909);
  return (4294967296 * (2097151 & h2) + (h1 >>> 0)).toString(36);
}

const ok = (profile) => ({ ok: true, profile });
const fail = (error) => ({ ok: false, error });

function cleanDisplayName(raw) {
  const s = String(raw ?? '').replace(/\s+/g, ' ').trim();
  return s.length >= 2 && s.length <= 16 ? s : null;
}

export class AccountStore {
  constructor(storage) {
    this.storage = storage || null;
    this.data = this._load();
  }

  _load() {
    if (!this.storage) return { users: {} };
    try {
      const raw = JSON.parse(this.storage.getItem(STORAGE_KEY));
      if (raw && typeof raw.users === 'object' && raw.users !== null) return raw;
    } catch (_) {
      // Corrupt data: start fresh.
    }
    return { users: {} };
  }

  /**
   * Other tabs share the same localStorage. Re-read it before touching account data so
   * one tab's save never overwrites another tab's XP, wins or new accounts.
   */
  _refresh() {
    if (this.storage) this.data = this._load();
  }

  _save() {
    if (!this.storage) return;
    try {
      this.storage.setItem(STORAGE_KEY, JSON.stringify(this.data));
    } catch (_) {
      // Storage blocked or quota exceeded.
    }
  }

  toProfile(u) {
    return {
      username: u.username,
      displayName: u.displayName,
      color: u.color,
      avatar: AVATARS.includes(u.avatar) ? u.avatar : AVATARS[0],
      xp: u.xp,
      level: Math.floor(u.xp / 100) + 1,
      wins: u.wins,
      losses: u.losses,
      draws: u.draws,
    };
  }

  register({ username, password, displayName, avatar }) {
    this._refresh();
    const name = String(username ?? '').trim().toLowerCase();
    if (!/^[a-z0-9_]{3,16}$/.test(name)) return fail('Username: 3-16 letters, numbers or _');
    if (String(password ?? '').length < 6) return fail('Password must be at least 6 characters');

    const rawDisplay = String(displayName ?? '').trim();
    const dn = cleanDisplayName(rawDisplay || name);
    if (!dn) return fail('Display name must be 2-16 characters');
    if (this.data.users[name]) return fail('Username already taken');

    const chosenAvatar = AVATARS.includes(avatar) ? avatar : AVATARS[0];
    const salt = uid('s');
    const user = {
      username: name,
      displayName: dn,
      color: COLORS[0],
      avatar: chosenAvatar,
      salt,
      passHash: hash(salt + password),
      xp: 0,
      wins: 0,
      losses: 0,
      draws: 0,
      createdAt: Date.now(),
    };
    this.data.users[name] = user;
    this._save();
    return ok(this.toProfile(user));
  }

  login({ username, password }) {
    this._refresh();
    const user = this.data.users[String(username ?? '').trim().toLowerCase()];
    if (!user || user.passHash !== hash(user.salt + String(password ?? ''))) {
      return fail('Wrong username or password');
    }
    return ok(this.toProfile(user));
  }

  quickLogin({ avatar } = {}) {
    this._refresh();
    const name = 'tester';
    let user = this.data.users[name];
    const chosenAvatar = AVATARS.includes(avatar) ? avatar : null;
    if (!user) {
      const salt = uid('s');
      user = {
        username: name,
        displayName: 'Tester',
        color: COLORS[0],
        avatar: chosenAvatar || AVATARS[0],
        salt,
        passHash: hash(salt + 'tester123'),
        xp: 0,
        wins: 0,
        losses: 0,
        draws: 0,
        createdAt: Date.now(),
      };
      this.data.users[name] = user;
      this._save();
    } else if (chosenAvatar && user.avatar !== chosenAvatar) {
      user.avatar = chosenAvatar;
      this._save();
    }
    return ok(this.toProfile(user));
  }

  updateProfile(username, { displayName, color, avatar }) {
    this._refresh();
    const user = this.data.users[username];
    if (!user) return fail('Unknown account');
    const dn = cleanDisplayName(displayName);
    if (!dn) return fail('Display name must be 2-16 characters');
    if (!COLORS.includes(color)) return fail('Invalid colour');
    const nextAvatar = avatar === undefined ? (user.avatar || AVATARS[0]) : avatar;
    if (!AVATARS.includes(nextAvatar)) return fail('Invalid avatar style');
    user.displayName = dn;
    user.color = color;
    user.avatar = nextAvatar;
    this._save();
    return ok(this.toProfile(user));
  }

  recordResult(username, { outcome, xp }) {
    this._refresh();
    const user = this.data.users[username];
    if (!user) return null;
    user.xp += xp;
    // 'noContest' only keeps the XP: no win, loss or draw is recorded.
    if (outcome === 'win') user.wins++;
    else if (outcome === 'loss') user.losses++;
    else if (outcome === 'draw') user.draws++;
    this._save();
    return this.toProfile(user);
  }
}
