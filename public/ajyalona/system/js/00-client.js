/* 00-client.js — طبقة الاتصال بخادم أجيالنا: نفس نداءات supabase-js التي يستخدمها النظام، فلا يتغيّر كود الشاشات */
(() => {
  const post = async (u, b, raw) => { try { const r = await fetch(u, { method: 'POST', credentials: 'same-origin', headers: raw ? {} : { 'content-type': 'application/json' }, body: raw ? b : JSON.stringify(b || {}) }); const j = await r.json().catch(() => ({})); return r.ok ? { data: j, error: null } : { data: null, error: new Error(j.error || 'تعذّر الاتصال بالخادم') }; } catch (e) { return { data: null, error: new Error('تعذّر الاتصال بالخادم') }; } };
  class Q {
    constructor(t) { this.b = { table: t, op: 'select', filters: [] }; }
    select() { return this; } insert(v) { this.b.op = 'insert'; this.b.values = v; return this; } update(v) { this.b.op = 'update'; this.b.values = v; return this; } upsert(v, o = {}) { this.b.op = 'upsert'; this.b.values = v; this.b.onConflict = o.onConflict; return this; } delete() { this.b.op = 'delete'; return this; }
    eq(k, v) { this.b.filters.push([k, 'eq', v]); return this; } neq(k, v) { this.b.filters.push([k, 'neq', v]); return this; } gte(k, v) { this.b.filters.push([k, 'gte', v]); return this; } lte(k, v) { this.b.filters.push([k, 'lte', v]); return this; } in(k, v) { this.b.filters.push([k, 'in', v]); return this; }
    order(k, o = {}) { this.b.order = k; this.b.asc = o.ascending !== false; return this; } limit(n) { this.b.limit = n; return this; } single() { this.one = 1; return this; } maybeSingle() { this.one = 2; return this; }
    async run() { const { data, error } = await post('/api/db', this.b); if (error) return { data: null, error }; const a = data.data || []; if (!this.one) return { data: a, error: null }; if (!a.length && this.one === 1) return { data: null, error: new Error('السجل غير موجود أو ما عندك صلاحية') }; return { data: a[0] || null, error: null }; }
    then(a, b) { return this.run().then(a, b); }
  }
  const no = async () => ({ data: null, error: new Error('غير متاح في هذه النسخة') });
  window.supabase = { createClient: () => ({
    from: t => new Q(t), rpc: async (n, a) => { const r = await post('/api/rpc/' + n, a); return r.error ? r : { data: r.data.data, error: null }; }, functions: { invoke: no },
    storage: { from: () => ({ async upload(p, blob) { const r = await post('/api/upload?public=1&name=' + encodeURIComponent(p.split('/').pop()), blob, 1); if (!r.error) window.__up = Object.assign(window.__up || {}, { [p]: r.data.url }); return r; }, getPublicUrl: p => ({ data: { publicUrl: (window.__up || {})[p] || '' } }) }) },
    auth: {
      async getSession() { const r = await fetch('/api/auth/me', { credentials: 'same-origin' }).then(x => x.json()).catch(() => ({})); return { data: { session: r.user ? { user: r.user } : null } }; },
      async signInWithPassword(v) { const r = await post('/api/auth/login', v); return r.error ? r : { data: { user: r.data.user, session: { user: r.data.user } }, error: null }; }, signOut: () => post('/api/auth/logout'),
      resetPasswordWithToken: (token, password) => post('/api/auth/activate', { token, password }), onAuthStateChange: () => ({ data: { subscription: { unsubscribe() {} } } }), signUp: no, resetPasswordForEmail: no, updateUser: no, sendEmailCode: no, verifyOtp: no, signInWithOAuth: no,
    } }) };
})();
