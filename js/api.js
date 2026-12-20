/* Bridge to the school's own backend.
   - Supabase (database): sign-in, everyone's progress, grades, content. Only reachable through checked functions (backend/schema-public.sql).
   - Drive (school Google account): students upload on a small Google page that files work as Team → Student → Station.
   With an empty config.js the app runs as a demo that keeps data in this browser only. */
window.Q = window.Q || {};
Q.api = (() => {
  const C = window.QCONFIG || {};
  const live = !!(C.SUPABASE_URL && C.SUPABASE_ANON_KEY);
  const rpc = async (fn, args) => {
    const r = await fetch(`${C.SUPABASE_URL.replace(/\/$/, '')}/rest/v1/rpc/${fn}`, { method: 'POST',
      headers: { apikey: C.SUPABASE_ANON_KEY, Authorization: 'Bearer ' + C.SUPABASE_ANON_KEY, 'Content-Type': 'application/json' }, body: JSON.stringify(args || {}) });
    if (!r.ok) throw new Error('rpc ' + fn + ' ' + r.status);
    const txt = await r.text(); return txt ? JSON.parse(txt) : null;
  };
  const toB64 = (blob) => new Promise((res, rej) => { const r = new FileReader(); r.onload = () => res(String(r.result).split(',')[1]); r.onerror = rej; r.readAsDataURL(blob); });
  const tok = () => { try { return JSON.parse(localStorage.getItem('q_session') || sessionStorage.getItem('q_session'))?.token; } catch { return null; } };
  return {
    live, demo: !live, drive: !!C.DRIVE_WEBAPP_URL,
    login: (u, p) => rpc('q_login', { u, p }),
    logout: () => tok() && rpc('q_logout', { tok: tok() }).catch(() => {}),
    pull: () => rpc('q_pull', { tok: tok() }),
    push: (key, data) => rpc('q_push', { tok: tok(), key, data }),
    log: (what) => rpc('q_log', { tok: tok(), what }).catch(() => {}),
    password: (old, nw) => rpc('q_password', { tok: tok(), old, new: nw }),
    forgot: (u) => rpc('q_forgot', { u }),
    adminUser: (u) => rpc('q_admin_user', { tok: tok(), u }),
    recAdd: async (blob, name) => rpc('q_rec_add', { tok: tok(), name, mime: blob.type || 'audio/webm', data: await toB64(blob) }),
    recGet: (rid) => rpc('q_rec_get', { tok: tok(), rid }),
    /* project leader's assistant (agent): streams one model turn from the "ai" edge function (Gemini).
       Keeps the model's parts exactly as sent (function calls and their thought signatures must go back unchanged). */
    ai: async ({ contents, guide, tools, today, signal, lite }, onText) => {
      const r = await fetch(`${C.SUPABASE_URL.replace(/\/$/, '')}/functions/v1/ai`, { method: 'POST', signal,
        headers: { apikey: C.SUPABASE_ANON_KEY, Authorization: 'Bearer ' + C.SUPABASE_ANON_KEY, 'Content-Type': 'application/json' }, body: JSON.stringify({ tok: tok(), contents, guide, tools, today, lite }) });
      if (!r.ok) { let e = {}; try { e = await r.json(); } catch {} throw Object.assign(new Error(e.error || 'ai ' + r.status), { status: r.status, detail: e.detail }); }
      const rd = r.body.getReader(), dec = new TextDecoder(); let buf = '', text = '', docs = []; const parts = [];
      const addText = (p) => { const last = parts.at(-1); if (last && 'text' in last && !last.functionCall && !p.thoughtSignature) last.text += p.text; else parts.push({ ...p }); text += p.text; };
      let wd; const watch = () => { clearTimeout(wd); wd = setTimeout(() => rd.cancel('stall').catch(() => {}), 40000); }; watch(); // nothing for 40 s: give up on this stream
      for (;;) { const { value, done } = await rd.read(); if (done) break; watch(); buf += dec.decode(value, { stream: true });
        let i; while ((i = buf.indexOf('\n')) >= 0) { const line = buf.slice(0, i).trim(); buf = buf.slice(i + 1); if (!line.startsWith('data:')) continue;
          let d; try { d = JSON.parse(line.slice(5)); } catch { continue; }
          if (d.qdocs) { docs = d.qdocs; continue; } if (d.qerror) { if (!parts.length) { clearTimeout(wd); throw new Error('stall'); } continue; }
          (d.candidates?.[0]?.content?.parts || []).forEach(p => { if (p.thought) return; if (p.functionCall) parts.push(p); else if (typeof p.text === 'string') addText(p); else if (p.thoughtSignature) parts.push(p); });
          onText(text, docs); } }
      clearTimeout(wd); if (!parts.length && !signal?.aborted) throw new Error('stall');
      return { text, parts, docs, calls: parts.filter(p => p.functionCall).map(p => p.functionCall) };
    },
    aiSearch: async (query) => {
      const r = await fetch(`${C.SUPABASE_URL.replace(/\/$/, '')}/functions/v1/ai`, { method: 'POST',
        headers: { apikey: C.SUPABASE_ANON_KEY, Authorization: 'Bearer ' + C.SUPABASE_ANON_KEY, 'Content-Type': 'application/json' }, body: JSON.stringify({ tok: tok(), mode: 'search', query }) });
      return r.ok ? r.json() : { error: 'search_failed' };
    },
    edge: async (body) => { // the server function (also used for notifications)
      const r = await fetch(`${C.SUPABASE_URL.replace(/\/$/, '')}/functions/v1/ai`, { method: 'POST',
        headers: { apikey: C.SUPABASE_ANON_KEY, Authorization: 'Bearer ' + C.SUPABASE_ANON_KEY, 'Content-Type': 'application/json' }, body: JSON.stringify({ tok: tok(), ...body }) });
      return r.ok ? r.json() : { error: 'failed', status: r.status };
    },
    pushKey: () => Q.api.edge({ mode: 'pushkey' }).then(r => r.key || null).catch(() => null),
    pushSub: (sub) => rpc('q_push_sub', { tok: tok(), sub, ua: navigator.userAgent.slice(0, 200) }),
    notify: (payload) => Q.api.edge({ mode: 'notify', ...payload }),
    aiIndex: async () => { // rebuild the assistant's meaning-based search index from the project documents
      const r = await fetch(`${C.SUPABASE_URL.replace(/\/$/, '')}/functions/v1/ai`, { method: 'POST',
        headers: { apikey: C.SUPABASE_ANON_KEY, Authorization: 'Bearer ' + C.SUPABASE_ANON_KEY, 'Content-Type': 'application/json' }, body: JSON.stringify({ tok: tok(), mode: 'index' }) });
      return r.ok ? r.json() : { error: 'index_failed', status: r.status };
    },
    /* the Drive upload page (opens in a new tab, signed in with the school Google account) */
    uploadUrl: (station) => `${C.DRIVE_WEBAPP_URL}?st=${encodeURIComponent(station?.id || 'general')}&n=${encodeURIComponent(station ? 'المحطة ' + station.n : 'عام')}&t=${encodeURIComponent(station ? (station.ar || '') : '')}`,
    folderUrl: () => C.DRIVE_WEBAPP_URL ? C.DRIVE_WEBAPP_URL + '?view=1' : '',
    // demo-era hooks kept harmless
    upload: async () => null, uploadVideo: async () => null, uploadFile: async () => null, share: async () => null, push_: () => {}
  };
})();
