const Api = window.ApiClient;

function toError(e) {
  if (e && e.message) return { message: e.message, status: e.status, ...(e.data || {}) };
  return { message: String(e) };
}

function makeQuery(table) {
  const q = {
    _table: table,
    _op: 'select',
    _select: '*',
    _filters: [],
    _order: null,
    _limit: null,
    _offset: null,
    _body: null,
    _returning: false,
    _maybeSingle: false,
    _single: false,
    select(cols = '*') { this._select = cols; this._returning = true; return this; },
    eq(col, val) { this._filters.push({ col, val, op: 'eq' }); return this; },
    neq(col, val) { this._filters.push({ col, val, op: 'neq' }); return this; },
    gte(col, val) { this._filters.push({ col, val, op: 'gte' }); return this; },
    lte(col, val) { this._filters.push({ col, val, op: 'lte' }); return this; },
    gt(col, val) { this._filters.push({ col, val, op: 'gt' }); return this; },
    lt(col, val) { this._filters.push({ col, val, op: 'lt' }); return this; },
    in(col, vals) { this._filters.push({ col, val: Array.isArray(vals)?vals:[vals], op: 'in' }); return this; },
    order(col, opts = {}) { this._order = { col, asc: opts.ascending !== false }; return this; },
    limit(n) { this._limit = n; return this; },
    range(from, to) { this._offset = from; this._limit = to - from + 1; return this; },
    maybeSingle() { this._maybeSingle = true; this._limit = 1; return this; },
    single() { this._single = true; this._limit = 1; return this; },
    insert(rows) { this._op = 'insert'; this._body = Array.isArray(rows) ? rows : [rows]; return this; },
    update(values) { this._op = 'update'; this._body = values; return this; },
    delete() { this._op = 'delete'; return this; },
    _deleteBy() { const p = new URLSearchParams(); for (const f of this._filters) { if (f.op === 'in') { const arr = Array.isArray(f.val)?f.val:[f.val]; p.append(f.col, 'in.(' + arr.map(x=>String(x)).join(',') + ')'); } else { const v=String(f.val); const prefix=f.op==='neq'?'!':f.op==='gte'?'>=':f.op==='lte'?'<=':f.op==='gt'?'>':f.op==='lt'?'<':''; p.append(f.col, prefix+v); } } return Api.del('/api/db/' + encodeURIComponent(this._table) + '?' + p.toString()); },
    upsert(rows, opts) { this._op = 'upsert'; this._body = Array.isArray(rows) ? rows : [rows]; this._onConflict = opts?.onConflict || null; return this; },
    async then(resolve, reject) {
      try { resolve(await this._exec()); } catch (e) { reject ? reject(e) : resolve({ data: null, error: toError(e) }); }
    },
    async _exec() {
      try {
        const findId = () => { const f = this._filters.find(x => x.col === 'id'); return f ? f.val : null; };
        if (this._op === 'select') {
          const p = new URLSearchParams();
          if (this._select && this._select !== '*') p.set('select', this._select);
          if (this._limit != null) p.set('limit', String(this._limit));
          if (this._offset != null) p.set('offset', String(this._offset));
          if (this._order) p.set('order', (this._order.asc ? '' : '-') + this._order.col);
          for (const f of this._filters) {
            if (f.op === 'in') {
              const arr = Array.isArray(f.val) ? f.val : [f.val];
              p.append(f.col, 'in.(' + arr.map(x => String(x)).join(',') + ')');
            } else {
              const v = String(f.val);
              const prefix = f.op === 'neq' ? '!' : f.op === 'gte' ? '>=' : f.op === 'lte' ? '<=' : f.op === 'gt' ? '>' : f.op === 'lt' ? '<' : '';
              p.append(f.col, prefix + v);
            }
          }
          const qs = p.toString();
          const res = await Api.get(`/api/db/${encodeURIComponent(this._table)}${qs ? '?' + qs : ''}`);
          const rows = res.data ?? res;
          if (this._maybeSingle) return { data: Array.isArray(rows) ? (rows[0] ?? null) : rows, error: null };
          if (this._single) {
            const row = Array.isArray(rows) ? rows[0] : rows;
            if (!row) return { data: null, error: { message: 'No rows' } };
            return { data: row, error: null };
          }
          return { data: rows, error: null };
        }
        if (this._op === 'insert') {
          const rows = [];
          for (const row of (this._body || [])) {
            const res = await Api.post(`/api/db/${encodeURIComponent(this._table)}`, row);
            rows.push(res.data ?? res);
          }
          if (this._single) return { data: rows[0] ?? null, error: null };
          if (this._maybeSingle) return { data: rows[0] ?? null, error: null };
          return { data: this._returning ? rows : null, error: null };
        }
        if (this._op === 'update') {
          const id = findId();
          if (id !== null && id !== undefined && id !== '') {
            const res = await Api.patch(`/api/db/${encodeURIComponent(this._table)}/${encodeURIComponent(id)}`, this._body || {});
            return { data: res.data ?? res, error: null };
          }
          // Supabase permite update().eq('otra_columna', valor) sin id.
          const p = new URLSearchParams();
          for (const f of this._filters) p.set(f.col, String(f.val));
          const res = await Api.patch(`/api/db/${encodeURIComponent(this._table)}?${p.toString()}`, this._body || {});
          return { data: res.data ?? res, error: null };
        }
        if (this._op === 'delete') {
          const id = findId();
          if (!id) return this._deleteBy();
          const res = await Api.del(`/api/db/${encodeURIComponent(this._table)}/${encodeURIComponent(id)}`);
          return { data: res.data ?? res, error: null };
        }
        if (this._op === 'upsert') {
          const qs = this._onConflict ? `?onConflict=${encodeURIComponent(this._onConflict)}` : '';
          const res = await Api.post(`/api/db/${encodeURIComponent(this._table)}${qs}`, this._body || []);
          return { data: res.data ?? res, error: null };
        }
        return { data: null, error: { message: 'Operación no soportada' } };
      } catch (e) { return { data: null, error: toError(e) }; }
    },
  };
  return q;
}

function makeStorage(bucket) {
  const base = `/api/storage/${encodeURIComponent(bucket)}`;
  return {
    async upload(path, file, opts = {}) {
      try {
        const fd = new FormData();
        fd.append('file', file, file.name || path);
        fd.append('key', String(path));
        fd.append('bucket', bucket);
        const res = await Api.request(`${base}/upload`, { method: 'POST', body: fd });
        return { data: { path: res.path || path }, error: null };
      } catch (e) { return { data: null, error: toError(e) }; }
    },
    getPublicUrl(path) {
      return { data: { publicUrl: `${base}/${String(path).replace(/^\/+/, '')}` } };
    },
    createSignedUrl(path, expires = 300) {
      const q = new URLSearchParams({ expires: String(expires) });
      return { data: { signedUrl: `${base}/${String(path).replace(/^\/+/, '')}?${q}` }, error: null };
    },
    async remove(paths) {
      try {
        for (const p of (Array.isArray(paths) ? paths : [paths])) {
          await Api.del(`${base}/${String(p).replace(/^\/+/, '')}`);
        }
        return { data: {}, error: null };
      } catch (e) { return { data: null, error: toError(e) }; }
    },
  };
}

function createApiShim() {
  return {
    from(table) { return makeQuery(table); },
    storage: { from(bucket) { return makeStorage(bucket); } },
    auth: {
      async signInWithPassword({ email, password }) {
        try {
          const res = await Api.login(String(email || '').trim(), String(password || ''));
          return { data: { user: res.user || res.data?.user }, error: null };
        } catch (e) { return { data: null, error: toError(e) }; }
      },
      async getSession() {
        try {
          const res = await Api.me();
          if (res && res.user) return { data: { session: { user: res.user } }, error: null };
          return { data: { session: null }, error: null };
        } catch (e) { return { data: { session: null }, error: toError(e) }; }
      },
      async getUser() {
        const s = await this.getSession();
        return { data: { user: s.data.session?.user || null }, error: s.error };
      },
      async signOut() {
        try { await Api.logout(); return { error: null }; }
        catch (e) { return { error: toError(e) }; }
      },
    },
    async rpc(name, args = {}) {
      try {
        const res = await Api.post(`/api/rpc/${encodeURIComponent(name)}`, args || {});
        return { data: res.data ?? res, error: null };
      } catch (e) { return { data: null, error: toError(e) }; }
    },
  };
}

window.createApiShim = createApiShim;
