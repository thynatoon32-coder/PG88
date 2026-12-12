(function (global) {
  'use strict';

  const BALANCE_KEY = 'virtual_coin_balance';
  const USERS_KEY = 'upbet200_users';
  const ACTIVE_USER_KEY = 'upbet200_active_user';
  const SETTINGS_KEY = 'upbet200_settings';
  const DEFAULT_BALANCE = 1250000;

  const channel = ('BroadcastChannel' in global)
    ? new BroadcastChannel('upbet200_live_sync')
    : null;

  function toSafeInt(val) {
    const num = Number(val);
    if (!Number.isFinite(num) || num < 0) return 0;
    return Math.floor(num);
  }

  function syncUserRecordBalance(amount) {
    try {
      const activeUser = global.localStorage.getItem(ACTIVE_USER_KEY);
      if (!activeUser) return;

      const rawUsers = global.localStorage.getItem(USERS_KEY);
      if (!rawUsers) return;

      const parsed = JSON.parse(rawUsers);

      // Dukungan jika upbet200_users berbentuk object map { username: { balance } }
      if (parsed && !Array.isArray(parsed) && typeof parsed === 'object') {
        if (parsed[activeUser]) {
          parsed[activeUser].balance = amount;
          global.localStorage.setItem(USERS_KEY, JSON.stringify(parsed));
        }
        return;
      }

      // Dukungan jika upbet200_users berbentuk array [{ username, balance }]
      if (Array.isArray(parsed)) {
        const idx = parsed.findIndex(
          (u) => u && String(u.username || '').toLowerCase() === String(activeUser).toLowerCase()
        );
        if (idx !== -1) {
          parsed[idx].balance = amount;
          global.localStorage.setItem(USERS_KEY, JSON.stringify(parsed));
        }
      }
    } catch (_) {
      // Abaikan error parsing jika struktur berbeda
    }
  }

  function broadcastUpdate(type, detail = {}) {
    try {
      const settings = JSON.parse(global.localStorage.getItem(SETTINGS_KEY) || '{}');
      settings.lastPlayerSync = Date.now();
      global.localStorage.setItem(SETTINGS_KEY, JSON.stringify(settings));
    } catch (_) {}

    if (channel) {
      try {
        channel.postMessage({
          source: 'player',
          type,
          detail,
          timestamp: Date.now()
        });
      } catch (_) {}
    }

    global.dispatchEvent(
      new CustomEvent('balanceUpdated', {
        detail: { balance: getBalance(), type, ...detail }
      })
    );
  }

  function getBalance() {
    try {
      const raw = global.localStorage.getItem(BALANCE_KEY);
      if (raw === null || raw === '') {
        global.localStorage.setItem(BALANCE_KEY, String(DEFAULT_BALANCE));
        return DEFAULT_BALANCE;
      }
      return toSafeInt(raw);
    } catch (_) {
      return DEFAULT_BALANCE;
    }
  }

  function setExactBalance(amount) {
    const safeVal = toSafeInt(amount);
    try {
      global.localStorage.setItem(BALANCE_KEY, String(safeVal));
      syncUserRecordBalance(safeVal);
    } catch (_) {}
    broadcastUpdate('balance_set', { balance: safeVal });
    return safeVal;
  }

  function addBalance(delta) {
    const nextVal = toSafeInt(getBalance() + Number(delta || 0));
    return setExactBalance(nextVal);
  }

  function subtractBalance(delta) {
    const nextVal = toSafeInt(getBalance() - Number(delta || 0));
    return setExactBalance(nextVal);
  }

  // Dengarkan perubahan saldo/status dari tab lain atau Admin Panel
  global.addEventListener('storage', (e) => {
    if (e.key === BALANCE_KEY || e.key === USERS_KEY || e.key === SETTINGS_KEY) {
      global.dispatchEvent(
        new CustomEvent('balanceUpdated', {
          detail: { balance: getBalance(), key: e.key }
        })
      );
    }
  });

  if (channel) {
    channel.onmessage = (event) => {
      const msg = event.data;
      if (!msg || msg.source === 'player') return;
      global.dispatchEvent(
        new CustomEvent('balanceUpdated', {
          detail: { balance: getBalance(), remoteType: msg.type, detail: msg.detail }
        })
      );
    };
  }

  // Pastikan key saldo tersedia saat script dimuat
  if (global.localStorage.getItem(BALANCE_KEY) === null) {
    global.localStorage.setItem(BALANCE_KEY, String(DEFAULT_BALANCE));
  }

  global.GameSync = {
    getBalance,
    setExactBalance,
    addBalance,
    subtractBalance,
    broadcastUpdate
  };
})(window);
