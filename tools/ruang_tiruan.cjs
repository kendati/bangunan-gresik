// Tiruan kecil Supabase Realtime (Phoenix) untuk uji dua browser tanpa internet. Hanya untuk uji, tidak dipakai situs.
// const ruang = require('./ruang_tiruan.cjs')(); await ruang.pasang(context); ruang.palsu(topic, event, payload); ruang.putus(context)
module.exports = () => {
  const topik = new Map(), stat = { masuk: 0, keluar: 0, perDetik: [], isi: [] }, catat = (k, n = 1) => { stat[k] += n; const t = Math.floor(Date.now() / 1000); stat.perDetik[t] = (stat.perDetik[t] || 0) + n; }; let ref = 0; const mati = new Set();
  const kirim = (s, topic, event, payload, r = null, jr = null) => { try { s.ws.send(s.v2 ? JSON.stringify([jr, r, topic, event, payload]) : JSON.stringify({ topic, event, payload, ref: r, join_ref: jr })); } catch { /* sudah tutup */ } };
  const siar = (t, kecuali, event, payload) => { for (const [s, m] of topik.get(t) || []) if (s !== kecuali) { catat('keluar'); kirim(s, t, event, payload, null, m.jr); } };
  const pergi = (s, t) => { const T = topik.get(t), m = T?.get(s); if (!m) return; T.delete(s); if (m.meta) siar(t, null, 'presence_diff', { joins: {}, leaves: { [m.key]: { metas: [m.meta] } } }); if (!T.size) topik.delete(t); };
  return {
    stat, topik,
    async pasang(ctx) {
      await ctx.routeWebSocket(/supabase\.co\/realtime/, ws => {
        if (mati.has(ctx)) return ws.close(); const s = { ws, ctx, v2: /vsn=2/.test(ws.url()) }; ctx._soket = (ctx._soket || new Set()).add(s); ws.onClose(() => { ctx._soket.delete(s); for (const t of [...topik.keys()]) pergi(s, t); });
        ws.onMessage(raw => { let m, j, r, t, e, p; if (typeof raw !== 'string') { const b = Buffer.from(raw); let k = 7; const q = i => b.toString('utf8', k, k += b[i]), jr = q(1), rf = q(2), tp = q(3), ev = q(4); q(5); m = [jr, rf, tp, 'broadcast', { type: 'broadcast', event: ev, payload: JSON.parse(b.toString('utf8', k)) }]; } else m = JSON.parse(raw);  if (Array.isArray(m)) [j, r, t, e, p] = m; else ({ join_ref: j, ref: r, topic: t, event: e, payload: p } = m); const ok = (x = {}) => kirim(s, t, 'phx_reply', { status: 'ok', response: x }, r, j);
          if (e === 'heartbeat') return ok(); if (e === 'phx_join') { if (!topik.has(t)) topik.set(t, new Map()); const T = topik.get(t); T.set(s, { key: p.config.presence.key, jr: j, meta: null }); ok({ postgres_changes: [] }); const st = {}; for (const m of T.values()) if (m.meta) st[m.key] = { metas: [m.meta] }; return kirim(s, t, 'presence_state', st, null, j); } if (e === 'phx_leave') { pergi(s, t); return ok(); }
          const me = topik.get(t)?.get(s); if (!me) return; if (e === 'presence') { catat('masuk'); const lama = me.meta; me.meta = p.event === 'untrack' ? null : { ...p.payload, phx_ref: String(++ref) }; ok(); return siar(t, null, 'presence_diff', { joins: me.meta ? { [me.key]: { metas: [me.meta] } } : {}, leaves: lama ? { [me.key]: { metas: [lama] } } : {} }); }
          if (e === 'broadcast') { catat('masuk'); stat.isi.push([Date.now(), p.event, JSON.stringify(p).length]); if (stat.isi.length > 5000) stat.isi.shift(); siar(t, s, 'broadcast', p); } });
      });
    },
    palsu: (t, event, payload) => siar(t, null, 'broadcast', { type: 'broadcast', event, payload }), putus(ctx, ya = true) { ya ? mati.add(ctx) : mati.delete(ctx); if (ya) for (const s of [...(ctx._soket || [])]) { s.ws.close(); ctx._soket.delete(s); for (const t of [...topik.keys()]) pergi(s, t); } }
  };
};
