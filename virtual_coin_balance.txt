<script>
  (function () {
    'use strict';

    const BALANCE_KEY = 'virtual_coin_balance';
    const USERS_KEY = 'upbet200_users';
    const ACTIVE_USER_KEY = 'upbet200_active_user';
    const SYNC_CHANNEL_NAME = 'upbet200_live_sync';

    const syncChannel = ('BroadcastChannel' in window)
      ? new BroadcastChannel(SYNC_CHANNEL_NAME)
      : null;

    let lastAppliedBalance = null;
    let isSyncing = false;

    function getActiveUsername() {
      const raw = localStorage.getItem(ACTIVE_USER_KEY);
      if (raw) {
        const trimmed = String(raw).trim();
        if (trimmed.startsWith('{') || trimmed.startsWith('"')) {
          try {
            const parsed = JSON.parse(trimmed);
            if (typeof parsed === 'string' && parsed.trim()) return parsed.trim();
            if (parsed && typeof parsed === 'object') {
              const found = String(parsed.username || parsed.user || parsed.name || '').trim();
              if (found) return found;
            }
          } catch (_) {}
        }
        const cleaned = trimmed.replace(/^"+|"+$/g, '');
        if (cleaned) return cleaned;
      }

      // Fallback: cari username dari teks profil di header lobby jika ada
      const candidates = document.querySelectorAll('[data-username], .username, .user-name, .player-name');
      for (const el of candidates) {
        const txt = String(el.dataset.username || el.textContent || '').trim();
        if (txt && !txt.toLowerCase().startsWith('id:') && !txt.toLowerCase().startsWith('rp')) {
          return txt.split('\n')[0].trim();
        }
      }
      return '';
    }

    function parseRupiahNumber(val) {
      if (typeof val === 'number') {
        return Number.isFinite(val) && val >= 0 ? Math.floor(val) : null;
      }
      if (val === null || val === undefined) return null;
      const str = String(val).trim();
      if (!str) return null;

      // Tangani format desimal seperti "1,530,100.00" atau "128,000.00" -> ambil bagian sebelum ".00"
      const withoutCents = str.replace(/\.\d{1,2}$/, '');
      const digitsOnly = withoutCents.replace(/[^\d]/g, '');
      if (!digitsOnly) return null;

      const num = Number(digitsOnly);
      return Number.isFinite(num) && num >= 0 ? Math.floor(num) : null;
    }

    function formatRupiah(amount) {
      const clean = Math.max(0, Math.floor(Number(amount) || 0));
      return 'Rp ' + clean.toLocaleString('id-ID');
    }

    function readUsersList() {
      try {
        const raw = localStorage.getItem(USERS_KEY);
        const parsed = raw ? JSON.parse(raw) : [];
        return Array.isArray(parsed) ? parsed : [];
      } catch (_) {
        return [];
      }
    }

    function writeUsersList(list) {
      try {
        localStorage.setItem(USERS_KEY, JSON.stringify(list));
      } catch (_) {}
    }

    function getLocalBalance(username) {
      const fromStorage = parseRupiahNumber(localStorage.getItem(BALANCE_KEY));
      const fromGameSync = (window.GameSync && typeof window.GameSync.getBalance === 'function')
        ? parseRupiahNumber(window.GameSync.getBalance())
        : null;

      let fromUserRecord = null;
      if (username) {
        const users = readUsersList();
        const found = users.find(
          u => String(u.username || '').toLowerCase() === String(username).toLowerCase()
        );
        if (found && found.balance !== undefined) {
          fromUserRecord = parseRupiahNumber(found.balance);
        }
      }

      if (fromStorage !== null) return fromStorage;
      if (fromGameSync !== null) return fromGameSync;
      if (fromUserRecord !== null) return fromUserRecord;
      return 1250000;
    }

    function persistBalanceEverywhere(newBalance, opts = {}) {
      const cleanBal = Math.max(0, Math.floor(Number(newBalance) || 0));
      const username = opts.username || getActiveUsername();

      isSyncing = true;
      try {
        localStorage.setItem(BALANCE_KEY, String(cleanBal));

        if (window.GameSync && typeof window.GameSync.setBalance === 'function') {
          try {
            window.GameSync.setBalance(cleanBal);
          } catch (_) {}
        }

        if (username) {
          const users = readUsersList();
          const idx = users.findIndex(
            u => String(u.username || '').toLowerCase() === String(username).toLowerCase()
          );
          if (idx !== -1) {
            users[idx] = {
              ...users[idx],
              balance: cleanBal
            };
            writeUsersList(users);
          }
        }
      } finally {
        isSyncing = false;
      }

      if (opts.pushSupabase && username && window.UpbetSupabase && window.UpbetSupabase.isConfigured()) {
        window.UpbetSupabase.sbUpdate(
          'profiles',
          `username=eq.${encodeURIComponent(username)}`,
          { balance: cleanBal }
        ).catch(() => {});
      }

      if (opts.broadcast && syncChannel) {
        try {
          syncChannel.postMessage({
            source: 'lobby',
            type: 'balance_updated',
            detail: { username, balance: cleanBal },
            timestamp: Date.now()
          });
        } catch (_) {}
      }
    }

    function findBalanceElements() {
      const selectorList = [
        '[data-balance]',
        '[data-saldo]',
        '#user-balance',
        '#player-balance',
        '#lobby-balance',
        '#saldo-user',
        '#saldo',
        '.user-balance',
        '.player-balance',
        '.balance-amount',
        '.saldo-text'
      ];

      const matched = new Set();
      selectorList.forEach(sel => {
        document.querySelectorAll(sel).forEach(el => matched.add(el));
      });

      // Fallback: cari elemen kecil/tengah (bukan container besar) yang teksnya diawali "Rp "
      if (matched.size === 0) {
        document.querySelectorAll('span, div, p, strong, b, button, a').forEach(el => {
          if (el.children.length > 2) return;
          const txt = String(el.textContent || '').trim();
          if (/^rp\s*[\d.,]+$/i.test(txt)) {
            matched.add(el);
          }
        });
      }

      return Array.from(matched);
    }

    function renderBalanceToLobbyDOM(amount) {
      const cleanBal = Math.max(0, Math.floor(Number(amount) || 0));
      const formatted = formatRupiah(cleanBal);
      const els = findBalanceElements();

      els.forEach(el => {
        if (el.dataset && el.dataset.balance !== undefined) {
          el.dataset.balance = String(cleanBal);
        }
        if (el.dataset && el.dataset.saldo !== undefined) {
          el.dataset.saldo = String(cleanBal);
        }

        // Jika di dalam elemen ada child span/text khusus nominal, update teksnya dengan aman
        if (el.children.length === 0) {
          if (el.textContent.trim() !== formatted) {
            el.textContent = formatted;
          }
        } else {
          const textLeaf = Array.from(el.childNodes).find(
            node => node.nodeType === Node.TEXT_NODE && /rp/i.test(node.textContent || '')
          );
          if (textLeaf) {
            if (textLeaf.textContent.trim() !== formatted) {
              textLeaf.textContent = ' ' + formatted + ' ';
            }
          } else {
            const innerRp = Array.from(el.querySelectorAll('span, strong, b')).find(
              child => child.children.length === 0 && /rp\s*[\d.,]+/i.test(child.textContent || '')
            );
            if (innerRp && innerRp.textContent.trim() !== formatted) {
              innerRp.textContent = formatted;
            }
          }
        }
      });

      // Update fungsi format/render saldo bawaan lobby jika tersedia
      if (typeof window.updateBalanceDisplay === 'function') {
        try { window.updateBalanceDisplay(cleanBal); } catch (_) {}
      }
      if (typeof window.renderBalance === 'function') {
        try { window.renderBalance(cleanBal); } catch (_) {}
      }
    }

    async function pullLatestBalanceFromSupabase() {
      const username = getActiveUsername();
      const sb = window.UpbetSupabase;
      if (!username || !sb || !sb.isConfigured()) return null;

      try {
        const rows = await sb.sbSelect(
          'profiles',
          `select=username,balance&username=eq.${encodeURIComponent(username)}&limit=1`
        );
        if (Array.isArray(rows) && rows.length > 0 && rows[0].balance !== undefined) {
          return parseRupiahNumber(rows[0].balance);
        }
      } catch (_) {}
      return null;
    }

    async function syncLobbyBalanceNow(options = {}) {
      if (isSyncing) return;
      const username = getActiveUsername();
      let targetBalance = getLocalBalance(username);

      if (options.fromSupabase) {
        const remoteBal = await pullLatestBalanceFromSupabase();
        if (remoteBal !== null && remoteBal !== targetBalance) {
          targetBalance = remoteBal;
          persistBalanceEverywhere(targetBalance, {
            username,
            pushSupabase: false,
            broadcast: true
          });
        }
      } else if (username) {
        // Pastikan localStorage & record user ikut memiliki saldo terbaru
        persistBalanceEverywhere(targetBalance, {
          username,
          pushSupabase: Boolean(options.pushSupabase),
          broadcast: Boolean(options.broadcast)
        });
      }

      lastAppliedBalance = targetBalance;
      renderBalanceToLobbyDOM(targetBalance);
      return targetBalance;
    }

    // Event listener saat perubahan terjadi dari tab/game/admin lain
    window.addEventListener('storage', (e) => {
      if (isSyncing) return;
      if (e.key === BALANCE_KEY || e.key === USERS_KEY || e.key === ACTIVE_USER_KEY) {
        syncLobbyBalanceNow({ fromSupabase: false });
      }
    });

    window.addEventListener('balanceUpdated', (e) => {
      if (isSyncing) return;
      const explicitBal = e && e.detail ? parseRupiahNumber(e.detail.balance) : null;
      if (explicitBal !== null) {
        persistBalanceEverywhere(explicitBal, { pushSupabase: true, broadcast: true });
        renderBalanceToLobbyDOM(explicitBal);
        lastAppliedBalance = explicitBal;
      } else {
        syncLobbyBalanceNow({ fromSupabase: false });
      }
    });

    if (syncChannel) {
      syncChannel.addEventListener('message', (event) => {
        if (isSyncing) return;
        const msg = event && event.data;
        if (!msg || msg.source === 'lobby') return;
        if (
          msg.type === 'balance_updated' ||
          msg.type === 'game_spin_recorded' ||
          msg.type === 'admin_balance_updated' ||
          msg.type === 'transaction_decided'
        ) {
          const nextBal = msg.detail && msg.detail.balance !== undefined
            ? parseRupiahNumber(msg.detail.balance)
            : null;
          if (nextBal !== null) {
            persistBalanceEverywhere(nextBal, { pushSupabase: false, broadcast: false });
            lastAppliedBalance = nextBal;
            renderBalanceToLobbyDOM(nextBal);
          } else {
            syncLobbyBalanceNow({ fromSupabase: true });
          }
        }
      });
    }

    // Saat kembali ke tab lobby (misalnya setelah tutup/kembali dari game atau admin)
    document.addEventListener('visibilitychange', () => {
      if (!document.hidden) {
        syncLobbyBalanceNow({ fromSupabase: true });
      }
    });

    window.addEventListener('focus', () => {
      syncLobbyBalanceNow({ fromSupabase: true });
    });

    // Polling ringan agar perubahan saldo di key localStorage terdeteksi cepat
    setInterval(() => {
      if (isSyncing) return;
      const username = getActiveUsername();
      const current = getLocalBalance(username);
      if (current !== lastAppliedBalance) {
        lastAppliedBalance = current;
        renderBalanceToLobbyDOM(current);
      }
    }, 800);

    // Sinkronisasi awal saat halaman dimuat
    document.addEventListener('DOMContentLoaded', () => {
      syncLobbyBalanceNow({ fromSupabase: true });
    });

    // Ekspos helper jika ingin dipanggil manual dari console atau skrip lain
    window.PG88LobbyBalance = {
      getBalance: () => getLocalBalance(getActiveUsername()),
      setBalance: (val) => {
        const clean = parseRupiahNumber(val);
        if (clean !== null) {
          persistBalanceEverywhere(clean, { pushSupabase: true, broadcast: true });
          lastAppliedBalance = clean;
          renderBalanceToLobbyDOM(clean);
        }
      },
      refresh: () => syncLobbyBalanceNow({ fromSupabase: true })
    };
  })();
</script>