// Simpan sebagai: fulll/balance-sync.js
(function (window) {
  'use strict';

  const USERS_KEY = 'upbet200_users';
  const HISTORY_KEY = 'upbet200_game_history';
  const ACTIVE_USER_KEY = 'upbet200_active_user';
  const syncChannel = ('BroadcastChannel' in window)
    ? new BroadcastChannel('upbet200_live_sync')
    : null;

  function ensureUsers() {
    let users = [];
    try {
      users = JSON.parse(localStorage.getItem(USERS_KEY) || '[]');
    } catch {}
    if (!Array.isArray(users) || users.length === 0) {
      users = [{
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
        winratePct: 98
      }];
      localStorage.setItem(USERS_KEY, JSON.stringify(users));
    }
    return users;
  }

  function getActiveUsername() {
    const users = ensureUsers();
    const saved = localStorage.getItem(ACTIVE_USER_KEY);
    if (saved && users.some(u => u.username.toLowerCase() === saved.toLowerCase())) {
      return saved;
    }
    const firstUser = users[0].username;
    localStorage.setItem(ACTIVE_USER_KEY, firstUser);
    return firstUser;
  }

  function broadcastUpdate(type, detail = {}) {
    window.dispatchEvent(new Event('balanceUpdated'));
    if (syncChannel) {
      try {
        syncChannel.postMessage({ source: 'player', type, detail, timestamp: Date.now() });
      } catch {}
    }
  }

  const GameSync = {
    getActiveUser() {
      const users = ensureUsers();
      const uname = getActiveUsername();
      return users.find(u => u.username.toLowerCase() === uname.toLowerCase()) || users[0];
    },

    getBalance() {
      const user = this.getActiveUser();
      return Number(user.balance || 0);
    },

    updateBalance(amount, note = 'Game Spin', meta = {}) {
      const users = ensureUsers();
      const uname = getActiveUsername();
      const idx = users.findIndex(u => u.username.toLowerCase() === uname.toLowerCase());
      if (idx === -1) return 0;

      const delta = Number(amount || 0);
      users[idx].balance = Math.max(0, Number(users[idx].balance || 0) + delta);
      users[idx].lastActivity = new Date().toLocaleString('id-ID');
      localStorage.setItem(USERS_KEY, JSON.stringify(users));

      // Catat ke riwayat agar muncul di Admin Panel -> History All Player
      let history = [];
      try {
        history = JSON.parse(localStorage.getItem(HISTORY_KEY) || '[]');
      } catch {}
      if (!Array.isArray(history)) history = [];

      history.unshift({
        time: new Date().toLocaleTimeString('id-ID'),
        username: users[idx].username,
        game: meta.game || note,
        mode: users[idx].winrateMode || 'normal',
        bet: delta < 0 ? Math.abs(delta) : (meta.bet || 0),
        win: delta > 0 ? delta : 0,
        amount: delta,
        note: note
      });
      if (history.length > 100) history.pop();
      localStorage.setItem(HISTORY_KEY, JSON.stringify(history));

      broadcastUpdate('game_spin_recorded', {
        username: users[idx].username,
        game: meta.game || note,
        balance: users[idx].balance
      });
      return users[idx].balance;
    },

    setExactBalance(newBalance) {
      const users = ensureUsers();
      const uname = getActiveUsername();
      const idx = users.findIndex(u => u.username.toLowerCase() === uname.toLowerCase());
      if (idx === -1) return 0;
      users[idx].balance = Math.max(0, Number(newBalance || 0));
      localStorage.setItem(USERS_KEY, JSON.stringify(users));
      broadcastUpdate('balance_set', { balance: users[idx].balance });
      return users[idx].balance;
    },

    getData() {
      let history = [];
      try {
        history = JSON.parse(localStorage.getItem(HISTORY_KEY) || '[]');
      } catch {}
      const user = this.getActiveUser();
      return {
        username: user.username,
        balance: Number(user.balance || 0),
        history: Array.isArray(history) ? history : []
      };
    },

    saveData(data) {
      if (data && typeof data.balance === 'number') {
        this.setExactBalance(data.balance);
      }
      if (data && Array.isArray(data.history)) {
        localStorage.setItem(HISTORY_KEY, JSON.stringify(data.history));
      }
      broadcastUpdate('data_saved');
    }
  };

  // Dengarkan perubahan real-time dari Admin Panel atau Tab lain
  window.addEventListener('storage', (e) => {
    if (e.key === USERS_KEY || e.key === HISTORY_KEY || e.key === ACTIVE_USER_KEY) {
      window.dispatchEvent(new Event('balanceUpdated'));
    }
  });

  if (syncChannel) {
    syncChannel.onmessage = () => {
      window.dispatchEvent(new Event('balanceUpdated'));
    };
  }

  window.GameSync = GameSync;
})(window);