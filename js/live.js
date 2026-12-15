/* Live mode: turns the database into the same in-memory shape the app uses, and saves back only the parts that changed.
   Each part has one writer: a student writes "stu:<id>", supervisors write grades "grd:<student>", the project leader writes "content" and accounts. */
window.Q = window.Q || {};
Q.live = (() => {
  const CONTENT = ['content', 'ayat', 'criteria', 'challenges', 'saRounds', 'library', 'settings', 'stuAyat', 'stuVirtue', 'teams'];
  const PER = ['drafts', 'listens', 'recites', 'reps', 'ch', 'mirrors', 'review', 'toured', 'notified'];
  const GRADE = ['status', 'grade', 'rubric', 'comment', 'by', 'byAt'];
  let last = {}, timer = null, role = null, myId = null, busy = Promise.resolve();
  const iso = (d) => new Date(d.getTime() - d.getTimezoneOffset() * 6e4).toISOString().slice(0, 10);
  const daysAgo = (at) => Math.round((new Date(iso(Q.TODAY) + 'T12:00') - new Date(at + 'T12:00')) / 864e5);

  function stuSlice(db, sid) {
    const s = db.students.find(x => x.id === sid) || {};
    return { subs: db.subs.filter(x => x.sid === sid).map(x => { const o = { ...x }; GRADE.forEach(k => delete o[k]); delete o.status; return o; }),
      moods: db.moods.filter(m => m.sid === sid && m.at).map(m => ({ at: m.at, v: m.v })),
      recs: db.files.filter(f => f.sid === sid && f.rec).map(f => ({ id: f.id, rec: f.rec, st: f.st, name: f.name, type: f.type, size: f.size, at: f.at })),
      prof: { virtue: s.virtue, streak: s.streak || 0 },
      ...Object.fromEntries(PER.map(k => [k, db[k]?.[sid] ?? null])) };
  }
  function grdSlice(db, sid) { const o = {}; db.subs.filter(x => x.sid === sid && x.status && x.status !== 'sub').forEach(x => { o[x.id] = Object.fromEntries(GRADE.map(k => [k, x[k] ?? null])); }); return o; }
  const contentSlice = (db) => Object.fromEntries(CONTENT.map(k => [k, db[k] ?? null]));
  const userOf = (s, r) => ({ id: s.id, role: r, name: s.name, email: s.email || null, username: s.user, password: s.pass || '', team: s.team || null, sup: s.sup || null, grade: s.grade || null });
  const roster = (db) => Object.fromEntries([...db.students.map(s => userOf(s, 'student')), ...db.sups.map(s => userOf(s, 'sup'))].map(u => [u.id, u]));

  function snapshot(db) {
    const out = {};
    if (role === 'student') out['stu:' + myId] = stuSlice(db, myId);
    if (role === 'sup' || role === 'owner') db.students.filter(s => { const sp = db.sups.find(x => x.id === myId); return role === 'owner' || s.sup === myId || (sp?.team && s.team === sp.team); }).forEach(s => { out['grd:' + s.id] = grdSlice(db, s.id); });
    if (role === 'owner') { out.content = contentSlice(db); out.roster = roster(db); }
    return Object.fromEntries(Object.entries(out).map(([k, v]) => [k, JSON.stringify(v)]));
  }

  /* database → app shape */
  function build(res, base) {
    const db = base; db.students = []; db.sups = []; db.subs = []; db.files = []; db.moods = []; db.audit = res.audit || [];
    PER.forEach(k => { db[k] = {}; });
    const staff = {};
    (res.users || []).forEach(u => {
      const o = { id: u.id, name: u.name, user: u.username, pass: u.password || '', email: u.email || '', team: u.team, sup: u.sup, grade: u.grade };
      if (u.role === 'student') db.students.push({ ...o, virtue: 'ihsan', streak: 0, done: [], happyBefore: null, happyNow: null });
      else if (u.role === 'sup') db.sups.push(o); else staff[u.id] = { ...o, role: u.role };
    });
    const S = Object.fromEntries((res.states || []).map(x => [x.k, x.d || {}]));
    if (S.content) CONTENT.forEach(k => { if (S.content[k] != null) db[k] = S.content[k]; });
    db.students.forEach(s => {
      const d = S['stu:' + s.id] || {}, g = S['grd:' + s.id] || {}, f = S['fil:' + s.id] || {};
      (d.subs || []).forEach(x => db.subs.push({ ...x, sid: s.id, status: 'sub', ...(g[x.id] ? Object.fromEntries(Object.entries(g[x.id]).filter(([, v]) => v != null)) : {}) }));
      (d.moods || []).forEach(m => db.moods.push({ sid: s.id, at: m.at, d: daysAgo(m.at), v: m.v, mine: daysAgo(m.at) === 0 }));
      (d.recs || []).forEach(r => db.files.push({ ...r, sid: s.id }));
      (f.files || []).forEach(x => { const stn = db.content.find(c => c.id === x.st), up = stn?.steps?.find(t => t.t === 'upload' && t.due);
        db.files.push({ ...x, sid: s.id, late: Q.C?.lateBy ? Q.C.lateBy(up?.due || stn?.due, new Date(x.at + 'T12:00')) : 0 }); });
      if (d.prof?.virtue) s.virtue = d.prof.virtue; s.streak = d.prof?.streak || 0;
      PER.forEach(k => { if (d[k] != null) db[k][s.id] = d[k]; });
      const s1 = db.subs.find(x => x.sid === s.id && x.answers?.scale); s.happyBefore = s1 ? +s1.answers.scale : null;
      const mm = db.moods.filter(m => m.sid === s.id && m.d <= 6).map(m => m.v); s.happyNow = mm.length ? mm.reduce((a, b) => a + b, 0) / mm.length * 2 : null;
    });
    return { db, staff, me: res.me };
  }

  async function load(base) {
    const res = await Q.api.pull(); if (!res) return null;
    role = res.me.role; myId = res.me.id;
    const out = build(res, base); last = snapshot(out.db); return out;
  }

  /* app shape → database: push only what changed, a moment after the last change */
  function sync(db) {
    clearTimeout(timer);
    timer = setTimeout(() => { busy = busy.then(() => flush(db)).catch(() => {}); }, 700);
  }
  async function flush(db) {
    const now = snapshot(db), jobs = [];
    for (const [k, v] of Object.entries(now)) {
      if (last[k] === v) continue;
      if (k === 'roster') {
        const a = JSON.parse(v), b = last.roster ? JSON.parse(last.roster) : {};
        Object.values(a).forEach(u => { if (JSON.stringify(u) !== JSON.stringify(b[u.id])) jobs.push(Q.api.adminUser(u)); });
      } else jobs.push(Q.api.push(k, JSON.parse(v)).then(ok => { if (!ok) throw new Error('refused ' + k); }));
      last[k] = v;
    }
    if (!jobs.length) return;
    try { await Promise.all(jobs); Q.live.onSaved?.(true); } catch (e) { Q.live.onSaved?.(false); last = {}; }
  }
  const pending = () => !!timer;
  return { load, sync, flush: (db) => { clearTimeout(timer); return (busy = busy.then(() => flush(db))); }, pending, get role() { return role; } };
})();
