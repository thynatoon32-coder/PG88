(function (global) {
  'use strict';

  // Isi jika ingin menghubungkan ke proyek Supabase
const SUPABASE_URL = 'https://uiqpcvagmltgispgwrxk.supabase.co';
const SUPABASE_ANON_KEY = 'sb_publishable_OnUMZy5b0U9fcF6ZVWvxHg_DmcK5lsm';

  function isConfigured() {
    return Boolean(SUPABASE_URL && SUPABASE_ANON_KEY);
  }

  function getHeaders() {
    return {
      apikey: SUPABASE_ANON_KEY,
      Authorization: `Bearer ${SUPABASE_ANON_KEY}`,
      'Content-Type': 'application/json',
      Prefer: 'return=representation'
    };
  }

  async function sbSelect(table, query = '') {
    if (!isConfigured()) return null;
    const url = `${SUPABASE_URL}/rest/v1/${encodeURIComponent(table)}${query}`;
    const res = await fetch(url, { headers: getHeaders() });
    if (!res.ok) throw new Error(`Supabase SELECT ${table} gagal (${res.status})`);
    return res.json();
  }

  async function sbUpdate(table, filterQuery, payload) {
    if (!isConfigured()) return null;
    const url = `${SUPABASE_URL}/rest/v1/${encodeURIComponent(table)}?${filterQuery}`;
    const res = await fetch(url, {
      method: 'PATCH',
      headers: getHeaders(),
      body: JSON.stringify(payload)
    });
    if (!res.ok) throw new Error(`Supabase UPDATE ${table} gagal (${res.status})`);
    return res.json();
  }

  async function sbRpc(fnName, params = {}) {
    if (!isConfigured()) return null;
    const url = `${SUPABASE_URL}/rest/v1/rpc/${encodeURIComponent(fnName)}`;
    const res = await fetch(url, {
      method: 'POST',
      headers: getHeaders(),
      body: JSON.stringify(params)
    });
    if (!res.ok) return null;
    return res.json();
  }

  function subscribeRealtime(onChangeCallback) {
    if (!isConfigured() || !global.supabase || typeof global.supabase.createClient !== 'function') {
      return null;
    }
    try {
      const client = global.supabase.createClient(SUPABASE_URL, SUPABASE_ANON_KEY);
      const ch = client
        .channel('upbet200-admin-realtime')
        .on(
          'postgres_changes',
          { event: '*', schema: 'public' },
          () => {
            if (typeof onChangeCallback === 'function') onChangeCallback();
          }
        )
        .subscribe();
      return ch;
    } catch (_) {
      return null;
    }
  }

  global.UpbetSupabase = {
    isConfigured,
    sbSelect,
    sbUpdate,
    sbRpc,
    subscribeRealtime
  };
})(window);
