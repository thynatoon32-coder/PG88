export type WinrateMode = 'normal' | 'gacor' | 'rungkad';

export interface SyncUser {
  username: string;
  password?: string;
  fullName?: string;
  phone?: string;
  ip?: string;
  lastActivity?: string;
  paymentAccount?: string;
  status: 'Active' | 'Suspend' | string;
  balance: number;
  winrateMode: WinrateMode;
  winratePct: number;
}

export interface SyncHistoryEntry {
  time: string;
  username: string;
  game: string;
  mode: string;
  bet: number;
  win: number;
  amount: number;
  note: string;
}

const USERS_KEY = 'upbet200_users';
const HISTORY_KEY = 'upbet200_game_history';
const ACTIVE_USER_KEY = 'upbet200_active_user';
const CHANNEL_NAME = 'upbet200_live_sync';
const GAME_TITLE = 'Gates of Gatot Kaca 1000';

const DEFAULT_USERS: SyncUser[] = [
  {
    username: 'Cendol4d',
    password: 'password123',
    fullName: 'I KOMANG KAE',
    phone: '081234567890',
    ip: '114.122.100.146',
    lastActivity: 'Hari Ini',
    paymentAccount: 'DANA - 081234567890 - I KOMANG KAE',
    status: 'Active',
    balance: 1500000,
    winrateMode: 'gacor',
    winratePct: 98,
  },
];

let channelInstance: BroadcastChannel | null = null;
function getChannel(): BroadcastChannel | null {
  if (typeof window === 'undefined' || !('BroadcastChannel' in window)) return null;
  if (!channelInstance) {
    channelInstance = new BroadcastChannel(CHANNEL_NAME);
  }
  return channelInstance;
}

function readUsers(): SyncUser[] {
  try {
    const raw = localStorage.getItem(USERS_KEY);
    if (raw) {
      const parsed = JSON.parse(raw);
      if (Array.isArray(parsed) && parsed.length > 0) {
        return parsed;
      }
    }
  } catch {
    // Abaikan error parsing storage
  }
  localStorage.setItem(USERS_KEY, JSON.stringify(DEFAULT_USERS));
  return [...DEFAULT_USERS];
}

function getActiveUsername(users: SyncUser[]): string {
  const saved = localStorage.getItem(ACTIVE_USER_KEY);
  if (saved && users.some((u) => (u.username || '').toLowerCase() === saved.toLowerCase())) {
    return saved;
  }
  const first = users[0]?.username || 'Cendol4d';
  localStorage.setItem(ACTIVE_USER_KEY, first);
  return first;
}

function normalizeUser(raw: SyncUser): SyncUser {
  const mode = raw.winrateMode === 'gacor' || raw.winrateMode === 'rungkad' ? raw.winrateMode : 'normal';
  return {
    ...raw,
    status: raw.status || 'Active',
    balance: Math.max(0, Number(raw.balance || 0)),
    winrateMode: mode,
    winratePct: Number(raw.winratePct || (mode === 'gacor' ? 98 : mode === 'rungkad' ? 35 : 96)),
  };
}

function dispatchLiveSync(type: string, detail: Record<string, unknown> = {}) {
  window.dispatchEvent(new CustomEvent('balanceUpdated', { detail: { origin: 'gatotkaca', type, ...detail } }));
  const ch = getChannel();
  if (ch) {
    try {
      ch.postMessage({
        source: 'player',
        origin: 'gatotkaca',
        type,
        detail,
        timestamp: Date.now(),
      });
    } catch {
      // Abaikan kegagalan BroadcastChannel
    }
  }
}

export function getActiveSyncUser(): SyncUser {
  const users = readUsers();
  const uname = getActiveUsername(users);
  const found = users.find((u) => (u.username || '').toLowerCase() === uname.toLowerCase()) || users[0];
  return normalizeUser(found);
}

export function getSyncBalance(): number {
  return getActiveSyncUser().balance;
}

export function deductSyncBet(betAmount: number): { ok: boolean; balance: number; user: SyncUser } {
  const users = readUsers();
  const uname = getActiveUsername(users);
  const idx = users.findIndex((u) => (u.username || '').toLowerCase() === uname.toLowerCase());
  if (idx === -1) {
    const fallback = getActiveSyncUser();
    return { ok: false, balance: fallback.balance, user: fallback };
  }

  const user = normalizeUser(users[idx]);
  if (user.status === 'Suspend' || user.balance < betAmount) {
    return { ok: false, balance: user.balance, user };
  }

  if (betAmount > 0) {
    users[idx] = {
      ...users[idx],
      balance: Math.max(0, user.balance - betAmount),
      lastActivity: `${new Date().toLocaleString('id-ID')} (${GAME_TITLE})`,
    };
    localStorage.setItem(USERS_KEY, JSON.stringify(users));
    dispatchLiveSync('bet_placed', {
      username: users[idx].username,
      game: GAME_TITLE,
      balance: users[idx].balance,
    });
  }

  return {
    ok: true,
    balance: Math.max(0, Number(users[idx].balance || 0)),
    user: normalizeUser(users[idx]),
  };
}

export function recordSyncSpinResult(params: { bet: number; win: number; note?: string }): number {
  const users = readUsers();
  const uname = getActiveUsername(users);
  const idx = users.findIndex((u) => (u.username || '').toLowerCase() === uname.toLowerCase());
  if (idx === -1) return 0;

  const win = Math.max(0, Math.round(Number(params.win || 0)));
  const bet = Math.max(0, Math.round(Number(params.bet || 0)));
  const currentBal = Math.max(0, Number(users[idx].balance || 0));
  const nextBal = Math.max(0, currentBal + win);

  users[idx] = {
    ...users[idx],
    balance: nextBal,
    lastActivity: `${new Date().toLocaleString('id-ID')} (${GAME_TITLE})`,
  };
  localStorage.setItem(USERS_KEY, JSON.stringify(users));

  let history: SyncHistoryEntry[] = [];
  try {
    const rawHist = JSON.parse(localStorage.getItem(HISTORY_KEY) || '[]');
    if (Array.isArray(rawHist)) history = rawHist;
  } catch {
    history = [];
  }

  history.unshift({
    time: new Date().toLocaleTimeString('id-ID'),
    username: users[idx].username,
    game: GAME_TITLE,
    mode: users[idx].winrateMode || 'normal',
    bet,
    win,
    amount: win - bet,
    note: params.note || (win > 0 ? 'Spin Win' : 'Spin'),
  });
  if (history.length > 100) history.length = 100;
  localStorage.setItem(HISTORY_KEY, JSON.stringify(history));

  dispatchLiveSync('game_spin_recorded', {
    username: users[idx].username,
    game: GAME_TITLE,
    bet,
    win,
    balance: nextBal,
  });

  return nextBal;
}

export function setSyncExactBalance(newBalance: number): number {
  const users = readUsers();
  const uname = getActiveUsername(users);
  const idx = users.findIndex((u) => (u.username || '').toLowerCase() === uname.toLowerCase());
  if (idx === -1) return 0;

  const clamped = Math.max(0, Math.round(Number(newBalance || 0)));
  users[idx] = {
    ...users[idx],
    balance: clamped,
    lastActivity: `${new Date().toLocaleString('id-ID')} (${GAME_TITLE})`,
  };
  localStorage.setItem(USERS_KEY, JSON.stringify(users));
  dispatchLiveSync('balance_set', {
    username: users[idx].username,
    game: GAME_TITLE,
    balance: clamped,
  });
  return clamped;
}

export function subscribeGameSync(onUpdate: (user: SyncUser) => void): () => void {
  const notify = () => {
    onUpdate(getActiveSyncUser());
  };

  const handleStorage = (e: StorageEvent) => {
    if (!e.key || e.key === USERS_KEY || e.key === ACTIVE_USER_KEY || e.key === HISTORY_KEY) {
      notify();
    }
  };

  const handleBalanceUpdated = (e: Event) => {
    const custom = e as CustomEvent<{ origin?: string }>;
    if (custom?.detail?.origin === 'gatotkaca') return;
    notify();
  };

  const ch = getChannel();
  const handleChannelMessage = (e: MessageEvent<{ origin?: string }>) => {
    if (e.data?.origin === 'gatotkaca') return;
    notify();
  };

  window.addEventListener('storage', handleStorage);
  window.addEventListener('balanceUpdated', handleBalanceUpdated);
  ch?.addEventListener('message', handleChannelMessage);

  return () => {
    window.removeEventListener('storage', handleStorage);
    window.removeEventListener('balanceUpdated', handleBalanceUpdated);
    ch?.removeEventListener('message', handleChannelMessage);
  };
}
