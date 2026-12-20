/* Qualities — core, router and student portal. Staff portals, challenges and mirrors live in js/panels.js.
   Demo mode keeps data in this browser (localStorage). js/api.js bridges to Drive / Supabase when configured. */
{
const $ = (s, r = document) => r.querySelector(s), $$ = (s, r = document) => [...r.querySelectorAll(s)];
const esc = (s) => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const t = Q.t, L = Q.L, I = Q.icon, N = Q.num, AR = () => Q.lang === 'ar';
const tx = (ar, en) => AR() ? ar : en;
const pct = (n) => N(n) + (AR() ? '٪' : '%');
const root = $('#app');
Object.assign(Q.STR, {
  library: ['المصادر', 'Resources'],
  asPrin: ['إدارة المشروع', 'Project management'], dash: ['لوحة إدارة المشروع', 'Project management dashboard'],
  grades: ['الدرجات', 'Grades'], gradeOf: ['الدرجة', 'Grade'], total: ['المجموع', 'Total'], challenges: ['التحديات', 'Challenges'],
  honor: ['لوحة الشرف', 'Leaderboard'], topGrades: ['الأعلى درجات', 'Top grades'], topReaders: ['القرّاء', 'Top reciters'],
  listened: ['استماع', 'listens'], recited: ['تسميع', 'recitations'], overview: ['نظرة عامة', 'Overview'], mirrors: ['التقييم الذاتي', 'Self-assessment'],
  account: ['حسابي', 'My account']
});

/* ---------------- store ---------------- */
const KEY = 'q_db_v5';
const iso = (d) => new Date(d.getTime() - d.getTimezoneOffset() * 6e4).toISOString().slice(0, 10);
const LIVE = !!Q.api?.live;
function baseDb() {
  const db = { students: [], sups: [], subs: [], files: [], moods: [], audit: [], drafts: {},
    content: structuredClone(Q.STATIONS).map(s => ({ ...s, points: 10, forceOpen: false, steps: s.steps.map(x => x.t === 'text' ? { ...x, minWords: 50 } : x) })),
    ayat: { shared: ['2:195', '3:76'], experts: ['2:195', '3:134'], ambassadors: ['2:195', '16:128'], action: ['2:195', '3:133-134'] },
    criteria: structuredClone(Q.CRITERIA), challenges: structuredClone(Q.CHALLENGES), saRounds: structuredClone(Q.SA_ROUNDS),
    library: structuredClone(Q.LIBRARY), settings: {}, listens: {}, recites: {}, reps: {}, ch: {}, mirrors: {}, review: {}, toured: {}, notified: {} };
  if (LIVE) { db.content.forEach(c => { c.opens = ''; c.due = ''; }); db.saRounds[0].date = iso(Q.TODAY); db.ayat.shared = []; } // real launch: the project leader sets the dates
  return db;
}
function seed() {
  const db = baseDb(); db.students = structuredClone(Q.STUDENTS); db.sups = structuredClone(Q.SUPERVISORS);
  const missions = ['أن أكون سببًا في ابتسامة كل من أقابله، وأن أُتقن كل عمل أبدؤه.', 'أن أستخدم موهبتي في الرسم لأنشر الخير وأُسعد الأطفال في المستشفيات.',
    'أن أكون عادلًا مع إخوتي وأصدقائي، وأن أساعد من لا يجد من يساعده.', 'أن أتعلم كثيرًا لأعلّم غيري، فالعلم صدقة لا تنقطع.'];
  const today = iso(Q.TODAY);
  db.students.forEach((s, i) => {
    if (s.done.includes('s1')) db.subs.push({ id: 'sub' + i, sid: s.id, st: 's1', status: 'ok', at: '2026-11-2' + (i % 4 + 1), answers: { mission: missions[i % 4], scale: s.happyBefore },
      quiz: { ok: 2 + (i % 2), total: 3 }, grade: 7 + (i % 4), rubric: { c0: 3 + (i % 2), c1: 3, c2: 3 + (i % 2), c3: 3 }, comment: 'ما شاء الله، رسالتك صادقة وواضحة. حاول أن تربطها بعمل يومي صغير.' });
    db.listens[s.id] = { '2:195': (i * 7) % 23 + 2 }; db.recites[s.id] = { '2:195': i % 6 };
    if (i) { const days = {}; for (let k = 1; k <= 7; k++) if ((i + k) % 3) { const x = new Date(Q.TODAY); x.setDate(x.getDate() - k); days[iso(x)] = 1; } (db.review ||= {})[s.id] = { time: '19:00', box: {}, next: {}, days }; }
    if (i) { // sample challenge progress for the first week of the current challenge
      const d = {}; for (let k = 16; k <= 27; k++) { const day = `2026-11-${k}`; if (day > today) break; d[day] = Q.HABITS.filter((h, j) => (i + j + k) % 4).map(h => h.id); }
      db.ch[s.id] = { nov2: { d, wk: { 0: i % 3 ? 'yes' : 'retry' }, ps: { 0: 3 + (i % 3) }, ts: { 0: 3 + ((i + 1) % 3) }, refl: {}, goal: '' } };
      if (i % 4) { const m = Q.MIRRORS[s.virtue]; const sc = m.groups.flatMap(g => g[1]).map((_, j) => (i + j) % 4);
        db.mirrors[s.id] = { start: { v: s.virtue, sc, total: sc.reduce((a, b) => a + b, 0), strong: [0, 4, 8], improve: [1, 5], reasons: [m.reasons[0]], ideas: [m.ideas[0]], sentence: 'أكون من ' + m.people + ' عندما أبدأ بخطوة صغيرة كل يوم.', plan: { item: 1, will: m.ideas[0], steps: [[m.ideas[0], 'كل صباح'], ['', ''], ['', '']] }, track: {}, done: true, at: '2026-11-24' } }; }
    }
  });
  [[2, 'أن أنشر التفاؤل في فصلي، وأكون أول من يشجّع زملائي.'], [10, 'أن أكون صادقًا في كل كلمة، وأن أبتسم في وجه كل من أقابله.'], [5, 'أن أُحسن إلى والديّ وأساعد في البيت دون أن يُطلب مني.'], [8, 'أن أُتقن دراستي وأساعد زملائي في الرياضيات.']].forEach(([i, m]) =>
    db.subs.push({ id: 'subp' + i, sid: db.students[i].id, st: 's1', status: 'sub', at: '2026-11-27', late: i === 10 ? 2 : 0, quiz: { ok: 2, total: 3 }, answers: { mission: m, scale: db.students[i].happyBefore, q6: 'أنسى الوقت عندما ألعب كرة القدم مع أصدقائي، وعندما أرسم في غرفتي.', pillars: ['O', 'A'] } }));
  db.subs = db.subs.filter(x => x.sid !== 'st1'); db.students[0].done = [];
  db.files.push({ id: 'f1', sid: 'st1', st: 's1', name: 'جدار-الامتنان.jpg', type: 'image/jpeg', size: 482000, at: '2026-11-24' });
  for (let d = 13; d >= 0; d--) db.moods.push(...db.students.slice(0, 12 + (d % 5)).map((s, k) => ({ sid: s.id, d, v: 3 + ((k + d) % 3) })));
  db.audit.push({ at: '2026-11-25 09:02', who: 'admin', what: 'Imported roster: 20 students, 5 supervisors (sample)' });
  return db;
}
let db; if (LIVE) db = baseDb(); else { try { db = JSON.parse(localStorage.getItem(KEY)); } catch {} if (!db) { db = seed(); try { localStorage.setItem(KEY, JSON.stringify(db)); } catch {} } }
let previewNote = 0;
const inPreview = () => { if (!session?.viewAs) return false; if (Date.now() - previewNote > 4000) { previewNote = Date.now(); toast(tx('وضع المعاينة — لا يُحفظ أي تغيير', 'Preview mode — nothing is saved')); } return true; }; // owner previewing as someone: nothing reaches their data
const save = () => { if (inPreview()) return; if (LIVE) Q.live.sync(db); else try { localStorage.setItem(KEY, JSON.stringify(db)); } catch {} };
const log = (what) => { db.audit.unshift({ at: new Date().toISOString().slice(0, 16).replace('T', ' '), who: me()?.name || '—', what }); if (LIVE) Q.api.log(what); else save(); };
let liveReady = false;
const applyVirtues = () => { Object.entries(db.stuVirtue || {}).forEach(([sid, v]) => { const s = db.students.find(x => x.id === sid); if (s && v) s.virtue = v; });
  /* groups are editable by the project leader: their list lives with the content, the built-in three are the default */
  if (Array.isArray(db.teams) && db.teams.length) Q.TEAMS.splice(0, Q.TEAMS.length, ...db.teams); };
if (!LIVE) applyVirtues();
async function liveLoad() {
  const out = await Q.live.load(baseDb()); if (!out) return false;
  db = out.db; db.staff = out.staff; applyVirtues(); const st = out.staff[out.me.id]; if (st?.role === 'principal') Q.PRINCIPAL = st; if (st?.role === 'owner') Q.OWNER = st;
  liveReady = true; return true;
}

let session; try { session = JSON.parse(localStorage.getItem('q_session') || sessionStorage.getItem('q_session')); } catch {}
/* sign-in link from the welcome email: #login?u=…&p=… fills the form, then the details are wiped from the address bar */
let prefill = null; { const m = location.hash.match(/^#login\?(.*)$/); if (m) { const q = new URLSearchParams(m[1]); prefill = { u: q.get('u') || '', p: q.get('p') || '' }; history.replaceState(null, '', location.pathname + location.search); } }
if (session?.role === 'lead') session = { role: 'owner' };
const me = () => !session ? null : session.role === 'student' ? db.students.find(s => s.id === session.id) : session.role === 'sup' ? db.sups.find(s => s.id === session.id)
  : session.role === 'principal' ? Q.PRINCIPAL : Q.OWNER;
const ST = () => db.content;
const team = (id) => Q.TEAMS.find(x => x.id === id);
const station = (id) => ST().find(s => s.id === id);
const virtue = (id) => Q.VIRTUES.find(v => v.id === id);
const subOf = (sid, st) => db.subs.find(x => x.sid === sid && x.st === st);
const sharedSt = () => ST().filter(s => s.track === 'shared');
const trackSt = (tid) => ST().filter(s => s.track === tid);
/* personal tasks: a station whose track is "p:<student id>" is seen by that one student only */
const isPersonal = (s) => String(s?.track || '').startsWith('p:');
const personalSt = (sid) => trackSt('p:' + sid);
const myStations = (stu) => [...sharedSt(), ...trackSt(stu.team), ...personalSt(stu.id)];
const lateBy = (due, at = new Date()) => { if (!due) return 0; const d = Math.ceil((at - new Date(due + 'T23:59:59')) / 864e5); return d > 0 ? d : 0; };
const lateChip = (n) => n ? `<span class="chip red">${I('calendar', 'width=13')} ${tx(`متأخر ${N(n)} يوم`, `${n} day${n > 1 ? 's' : ''} late`)}</span>` : '';
const daysTo = (d) => Math.floor((new Date(d + 'T23:59:00') - Q.TODAY) / 864e5);
const initials = (n) => n.replace(/^أ\/\s*/, '').trim()[0];
const gradeSum = (sid) => db.subs.filter(x => x.sid === sid && x.status === 'ok').reduce((a, x) => a + (x.grade || 0), 0);
const gradeMax = (stu) => db.subs.filter(x => x.sid === stu.id && x.status === 'ok').reduce((a, x) => a + (station(x.st)?.points || 10), 0);
const listensOf = (sid) => Object.values(db.listens[sid] || {}).reduce((a, b) => a + b, 0);
const recitesOf = (sid) => Object.values(db.recites[sid] || {}).reduce((a, b) => a + b, 0);
const criteria = (track) => (db.criteria[track] || db.criteria.shared).map((ar, i) => ({ id: 'c' + i, ar, en: ar }));

function status(stu, s) {
  const sub = subOf(stu.id, s.id); if (sub) return sub.status;
  if (s.forceOpen) return db.drafts[stu.id]?.[s.id] ? 'draft' : 'open';
  const list = s.track === 'shared' ? sharedSt() : trackSt(s.track);
  const prev = isPersonal(s) ? null : list[list.indexOf(s) - 1] || (s.track !== 'shared' ? sharedSt().at(-1) : null); // personal tasks open on their own
  const prevOk = !prev || subOf(stu.id, prev.id)?.status === 'ok';
  if (!prevOk || (s.opens && new Date(s.opens) > Q.TODAY)) return 'locked';
  return db.drafts[stu.id]?.[s.id] ? 'draft' : 'open';
}
const stChip = (st) => ({ locked: `<span class="chip gray">${I('lock')} ${t('st_locked')}</span>`, open: `<span class="chip o">${t('st_open')}</span>`,
  draft: `<span class="chip o">${t('st_draft')}</span>`, sub: `<span class="chip blue">${t('st_sub')}</span>`, ok: `<span class="chip">${I('check')} ${t('st_ok')}</span>`,
  back: `<span class="chip red">${t('st_back')}</span>` }[st]);

/* ---------------- ui helpers ---------------- */
function toast(msg) { const d = document.createElement('div'); d.className = 'toast'; d.textContent = msg; document.body.append(d); setTimeout(() => d.remove(), 2800); }
function sheet(html, onMount, wide) {
  const s = document.createElement('div'); s.className = 'scrim'; s.innerHTML = `<div class="sheet ${wide ? 'wide' : ''}" role="dialog" aria-modal="true"><div class="grab"></div>${html}</div>`;
  s.addEventListener('click', e => { if (e.target === s || e.target.closest('[data-close]')) s.remove(); });
  document.body.append(s); onMount && onMount(s); return s;
}
/* ---------------- project leader's AI assistant (Gemini via the "ai" edge function) ---------------- */
const cite = (html, docs = []) => html.replace(/\[(P|D\d+)(?:\s*[,،]\s*(?:P|D\d+))*\]/g, (m) => m.slice(1, -1).split(/\s*[,،]\s*/).map(id => { const d = docs.find(x => x.id === id);
  return id === 'P' ? `<span class="cite" title="${tx('من محتوى المنصة', 'From the app content')}">${tx('المنصة', 'App')}</span>` : d ? (d.url ? `<a class="cite" href="${esc(d.url)}" target="_blank" rel="noopener" title="${esc(d.title)}">${esc(id.slice(1))}</a>` : `<span class="cite" title="${esc(d.title)}">${esc(id.slice(1))}</span>`) : ''; }).join(''));
const mdLite = (src) => { // small, safe markdown: everything is escaped first
  const blocks = String(src).split(/```/); return blocks.map((b, i) => i % 2 ? `<pre><code>${esc(b.replace(/^[a-z]*\n/, ''))}</code></pre>` : esc(b)
    .replace(/^### (.*)$/gm, '<h4>$1</h4>').replace(/^## (.*)$/gm, '<h3>$1</h3>').replace(/^# (.*)$/gm, '<h3>$1</h3>')
    .replace(/\*\*(.+?)\*\*/g, '<b>$1</b>').replace(/(^|[^*])\*(?!\s)(.+?)\*(?!\*)/g, '$1<i>$2</i>').replace(/`([^`]+)`/g, '<code>$1</code>')
    .replace(/\[([^\]]+)\]\((https?:\/\/[^\s)]+)\)/g, '<a href="$2" target="_blank" rel="noopener">$1</a>')
    .replace(/^(?:[-*•] .*(?:\n|$))+/gm, m => `<ul>${m.trim().split('\n').map(l => `<li>${l.replace(/^[-*•] /, '')}</li>`).join('')}</ul>`)
    .replace(/^(?:\d+[.)] .*(?:\n|$))+/gm, m => `<ol>${m.trim().split('\n').map(l => `<li>${l.replace(/^\d+[.)] /, '')}</li>`).join('')}</ol>`)
    .split(/\n{2,}/).map(p => /^<(h\d|ul|ol|pre)/.test(p.trim()) ? p : `<p>${p.replace(/\n/g, '<br>')}</p>`).join('')).join('');
};
function aiBox() {
  const KEYH = 'q_ai_chat2'; let hist = []; try { hist = JSON.parse(localStorage.getItem(KEYH)) || []; } catch {}
  let busy = null; const waits = {};
  const chips = [[tx('نظرة عامة', 'Overview'), tx('أعطني نظرة عامة على المشروع الآن', 'Give me an overview of the project right now')], [tx('بانتظار التقييم', 'To review'), tx('ما الأعمال التي تنتظر التقييم؟', 'What work is waiting for review?')], [tx('مهمة لطالب', 'Task for a student'), tx('أضف مهمة خاصة للطالب ', 'Add a personal task for the student ')], [tx('مواعيد المحطات', 'Station dates'), tx('اعرض لي مواعيد المحطات', 'Show me the station dates')], [tx('أفكار', 'Ideas'), tx('اقترح ٥ أنشطة تفاعلية لصفة ', 'Suggest 5 interactive activities for the virtue of ')], [tx('من الوثائق', 'From the documents'), tx('ما مراحل رحلة القيم حسب سياسة برنامج القيم؟', 'What are the stages of the values journey in the values programme policy?')]];
  const sc = sheet(`<div class="aibox"><div class="row between aihead"><div class="row" style="gap:10px"><span class="badge sm aibadge">${I('sparkle')}</span><div class="grow" style="min-width:0"><b>${tx('المساعد الذكي', 'AI assistant')}</b><div class="tiny muted aisub">${tx('يعرض بيانات المنصة، ينفّذ ما تطلب بعد تأكيدك، ويذكر المصدر', 'Shows app data, does things after you confirm, cites sources')}</div></div></div>
    <div class="row" style="gap:6px">${Q.api.drive ? `<a class="iconbtn" href="${esc(window.QCONFIG.DRIVE_WEBAPP_URL)}?kb=1" target="_blank" rel="noopener" title="${tx('تحديث مصادر المساعد من درايف', 'Refresh the assistant’s sources from Drive')}" aria-label="${tx('تحديث مصادر المساعد', 'Refresh sources')}">${I('book')}</a>` : ''}<button class="iconbtn" data-ainew title="${tx('محادثة جديدة', 'New chat')}" aria-label="${tx('محادثة جديدة', 'New chat')}">${I('refresh')}</button><button class="iconbtn" data-close aria-label="close">${I('x')}</button></div></div>
    <div class="aimsgs" id="aim"></div>
    <div class="aichips" id="aic">${chips.map(([l, p]) => `<button class="chip" data-aip="${esc(p)}">${l}</button>`).join('')}</div>
    <form class="aiform" id="aif"><textarea id="aiq" rows="1" dir="auto" placeholder="${tx('اسأل أو اطلب أي شيء…', 'Ask or tell me anything…')}"></textarea><button class="btn aisend" id="ais" aria-label="${tx('إرسال', 'Send')}">${I('send')}</button></form>
    <p class="tiny muted aifoot">${tx('Gemini من جوجل · لا يغيّر شيئًا دون موافقتك · راجع المهم', 'Google Gemini · changes nothing without your OK · check what matters')}</p></div>`, null, true);
  sc.querySelector('.sheet').classList.add('aisheet');
  const box = $('#aim', sc), q = $('#aiq', sc), btn = $('#ais', sc);
  const persist = () => { let h = hist.slice(-40); const k = h.findIndex(x => x.role === 'user' && x.parts?.[0]?.text); h = k > 0 ? h.slice(k) : h; try { localStorage.setItem(KEYH, JSON.stringify(h)); } catch {} };
  const used = (m) => (m.docs || []).filter(d => new RegExp('\\b' + d.id + '\\b').test(m.text || ''));
  const textOf = (m) => (m.parts || []).filter(p => typeof p.text === 'string').map(p => p.text).join('');
  const bubble = (m, idx) => { if (m.role === 'user') { const tt = textOf(m); return tt ? `<div class="aimsg user"><div class="aibub" dir="auto">${esc(tt).replace(/\n/g, '<br>')}</div></div>` : ''; }
    const tt = textOf(m), cards = (m.ui || []).join('');
    return `<div class="aimsg model">${tt || (!cards && !m.err) ? `<div class="aibub" dir="auto">${tt ? cite(mdLite(tt), m.docs) : '<span class="aidots"><i></i><i></i><i></i></span>'}${used({ ...m, text: tt }).length ? `<div class="aisrc"><b>${tx('من مصادر المشروع', 'From the project sources')}</b>${used({ ...m, text: tt }).map(d => d.url ? `<a href="${esc(d.url)}" target="_blank" rel="noopener"><span class="cite">${esc(d.id.slice(1))}</span> ${esc(d.title)}</a>` : `<span><span class="cite">${esc(d.id.slice(1))}</span> ${esc(d.title)}</span>`).join('')}</div>` : ''}</div>` : ''}${cards}${m.err ? `<p class="aierr">${esc(m.err)}</p>` : ''}${tt && !m.live ? `<button class="aicopy" data-aicopy="${idx}">${tx('نسخ', 'Copy')}</button>` : ''}</div>`; };
  const draw = () => { box.innerHTML = hist.length ? hist.map(bubble).join('') : `<div class="aiempty">${I('sparkle', 'width=28')}<p><b>${tx('أهلًا! أنا مساعدك في المشروع.', 'Hi! I’m your project assistant.')}</b><br>${tx('اسألني أو اطلب مني أي شيء تفعله في التطبيق — أعرض البيانات، وأنفّذ بعد موافقتك، وأجيب من مصادر المشروع.', 'Ask me, or tell me to do anything you do in the app — I show the data, act after you OK it, and answer from the project sources.')}</p></div>`;
    $('#aic', sc).style.display = hist.length ? 'none' : ''; box.scrollTop = box.scrollHeight;
    $$('[data-aicopy]', sc).forEach(b => b.onclick = () => navigator.clipboard?.writeText(textOf(hist[+b.dataset.aicopy])).then(() => toast(t('copied'))));
    $$('[data-aiok],[data-aino]', sc).forEach(b => b.onclick = () => { const id = b.dataset.aiok || b.dataset.aino; waits[id]?.(!!b.dataset.aiok); });
    $$('[data-aiopen]', sc).forEach(b => b.onclick = () => { sc.remove(); Q.openAdminTab?.(b.dataset.aiopen); });
    $$('[data-ainotify]', sc).forEach(b => b.onclick = () => Q.notifyStation?.(b.dataset.ainotify, 'manual'));
    $$('[data-aiall],[data-ainone]', sc).forEach(b => b.onclick = () => { const yes = 'aiall' in b.dataset; Object.values(waits).forEach(w => w(yes)); });
    $$('[data-aiview]', sc).forEach(b => b.onclick = () => { const [role, id] = b.dataset.aiview.split('|'); sc.remove(); startViewAs(role, id); });
    $$('[data-aicopytxt]', sc).forEach(b => b.onclick = () => navigator.clipboard?.writeText(b.dataset.aicopytxt).then(() => toast(t('copied')))); };
  const grow = () => { q.style.height = 'auto'; q.style.height = Math.min(q.scrollHeight, 140) + 'px'; };
  const setBusy = (b) => { busy = b; btn.innerHTML = b ? I('x') : I('send'); btn.setAttribute('aria-label', b ? tx('إيقاف', 'Stop') : tx('إرسال', 'Send')); };
  const confirmCard = (id, c, state, err) => `<div class="aicard aiconfirm ${state || ''}"><div class="row" style="gap:8px;margin-bottom:8px"><span class="badge sm">${I(state === 'done' ? 'check' : 'pen')}</span><b>${esc(c.title)}</b></div>${c.lines.map(([k, v]) => `<div class="ailine"><span class="tiny muted" style="min-width:70px">${esc(k)}</span><span class="grow small">${esc(String(v))}</span></div>`).join('')}
    ${state === 'done' ? `<p class="small" style="color:var(--g);margin:8px 0 0">✓ ${tx('تم التنفيذ', 'Done')}</p>` : state === 'err' ? `<p class="small" style="color:var(--red);margin:8px 0 0">${tx('تعذّر التنفيذ', 'Could not do it')}${err ? ' — ' + esc(err) : ''}</p>` : state === 'no' ? `<p class="small muted" style="margin:8px 0 0">${tx('أُلغي — لم يتغيّر شيء', 'Cancelled — nothing changed')}</p>` : `<div class="row" style="gap:8px;margin-top:10px"><button class="btn sm" data-aiok="${id}">${I('check', 'width=14')} ${tx('نفّذ', 'Do it')}</button><button class="btn ghost sm" data-aino="${id}">${tx('إلغاء', 'Cancel')}</button></div>`}</div>`;
  async function prep(call, m) { const fn = Q.aiTools?.[call.name], args = call.args || {};
    if (call.name === 'web_search') { const r = await Q.api.aiSearch(args.query || ''); if (r.sources?.length) m.ui.push(`<div class="aicard"><div class="aisrc" style="border:0;margin:0;padding:0"><b>${tx('بحث في الإنترنت', 'Web search')}: ${esc(args.query || '')}</b>${r.sources.slice(0, 5).map((x, i) => `<a href="${esc(x.uri)}" target="_blank" rel="noopener">${N(i + 1)}. ${esc(x.title)}</a>`).join('')}</div></div>`); return { out: r }; }
    if (!fn) return { out: { error: 'unknown tool ' + call.name } };
    let res; try { res = fn(args); } catch (e) { return { out: { error: String(e.message || e) } }; }
    if (res.card) m.ui.push(res.card);
    if (!res.confirm) return { out: res.data ?? { ok: true } };
    const id = 'c' + Date.now().toString(36) + Math.random().toString(36).slice(2, 6), at = m.ui.length; m.ui.push(confirmCard(id, res.confirm));
    const wait = new Promise(r => { waits[id] = r; });
    return { id, at, c: res.confirm, wait };
  }
  async function settle(p, m) { if (!p.c) return p.out;
    const yes = await p.wait; delete waits[p.id];
    let out = { ok: false, cancelled: true, note: 'the leader pressed cancel — nothing changed' }; if (yes) { try { out = await p.c.apply(); } catch (e) { out = { ok: false, error: String(e.message || e) }; } }
    m.ui[p.at] = confirmCard(p.id, p.c, yes && out?.ok ? 'done' : yes ? 'err' : 'no', out?.error) + (yes && out?.ok && p.c.after ? p.c.after() : ''); draw(); return out; }
  const cairoToday = () => { const d = new Date(); try { return new Intl.DateTimeFormat('en-CA', { timeZone: 'Africa/Cairo' }).format(d) + ' ' + d.toLocaleDateString('en-GB', { weekday: 'long', timeZone: 'Africa/Cairo' }); } catch { return iso(d); } };
  async function ask(text) {
    if (!text.trim() || busy) return; if (!LIVE) return toast(tx('المساعد يعمل في النسخة الحقيقية فقط', 'The assistant works in the live app only'));
    hist.push({ role: 'user', parts: [{ text: text.trim() }] }); q.value = ''; grow();
    const ctl = new AbortController(); setBusy(ctl);
    try {
      for (let step = 0; step < 10; step++) {
        const m = { role: 'model', parts: [], ui: [], live: true }; hist.push(m); draw(); let last = 0;
        const call = (lite) => Q.api.ai({ contents: hist.filter(x => x !== m && x.parts?.length).map(x => ({ role: x.role, parts: x.parts })), guide: Q.aiGuide?.() || '', tools: Q.aiDecl, today: cairoToday(), signal: ctl.signal, lite },
          (txt, docs) => { m.parts = [{ text: txt }]; m.docs = docs; if (Date.now() - last > 50) { last = Date.now(); draw(); } });
        let r; try { r = await call(false); } catch (e) { if (e.message !== 'stall' || ctl.signal.aborted) throw e; m.parts = []; draw(); r = await call(true); } // stalled: retry once with the faster model
        m.parts = r.parts; m.docs = r.docs; delete m.live;
        if (!r.calls.length) { if (!r.text) m.err = tx('لم يصل رد. جرّب مرة أخرى.', 'No answer came back. Try again.'); break; }
        const ps = []; for (const c of r.calls) ps.push(await prep(c, m)); // all cards (and every confirmation) appear together
        const asks = ps.filter(p => p.c); if (asks.length > 1) m.ui.push(`<div class="row" style="gap:8px" data-aiallrow><button class="btn sm" data-aiall>${I('check', 'width=14')} ${tx('نفّذ الكل', 'Do all')} (${N(asks.length)})</button><button class="btn ghost sm" data-ainone>${tx('ألغِ الكل', 'Cancel all')}</button></div>`); draw();
        const responses = []; for (let k = 0; k < ps.length; k++) responses.push({ functionResponse: { name: r.calls[k].name, response: { result: await settle(ps[k], m) } } });
        m.ui = m.ui.filter(u => !u.includes('data-aiallrow'));
        hist.push({ role: 'user', parts: responses }); draw();
      }
    } catch (e) { const m = hist.at(-1)?.role === 'model' ? hist.at(-1) : (hist.push({ role: 'model', parts: [], ui: [] }), hist.at(-1)); delete m.live;
      if (e.name !== 'AbortError') m.err = e.message === 'no_key' ? tx('المساعد لم يُفعَّل بعد — ينقصه مفتاح Gemini.', 'The assistant isn’t switched on yet — the Gemini key is missing.') : e.status === 429 ? tx('وصلنا للحد المجاني مؤقتًا. انتظر دقيقة ثم أعد المحاولة.', 'Free limit reached for now. Wait a minute and try again.') : e.message === 'not_allowed' ? tx('المساعد متاح لقائد المشروع فقط.', 'Only the project leader can use the assistant.') : e.message === 'stall' ? tx('تأخّر الرد هذه المرة. أعد إرسال سؤالك.', 'The answer took too long this time. Please send your question again.') : tx('تعذّر الاتصال بالمساعد. تحقق من الإنترنت وحاول مرة أخرى.', 'Couldn’t reach the assistant. Check the internet and try again.'); }
    hist = hist.filter(x => !(x.role === 'model' && !x.parts?.length && !x.ui?.length && !x.err));
    setBusy(null); persist(); draw();
  }
  $('#aif', sc).onsubmit = (e) => { e.preventDefault(); if (busy) { busy.abort(); Object.values(waits).forEach(w => w(false)); return; } ask(q.value); };
  q.onkeydown = (e) => { if (e.key === 'Enter' && !e.shiftKey && !e.isComposing) { e.preventDefault(); $('#aif', sc).requestSubmit(); } };
  q.oninput = grow;
  $$('[data-aip]', sc).forEach(b => b.onclick = () => { q.value = b.dataset.aip; grow(); q.focus(); q.setSelectionRange(q.value.length, q.value.length); });
  $('[data-ainew]', sc).onclick = () => { if (busy) busy.abort(); Object.values(waits).forEach(w => w(false)); hist = []; persist(); draw(); q.focus(); };
  draw(); setTimeout(() => q.focus(), 50);
}
function confetti() {
  if (matchMedia('(prefers-reduced-motion: reduce)').matches) return;
  const c = document.createElement('canvas'); c.className = 'confetti'; c.width = innerWidth; c.height = innerHeight; document.body.append(c);
  const x = c.getContext('2d'), cols = ['#F39523', '#18873B', '#2B7BB9', '#D2453B', '#ffd27a'];
  const ps = Array.from({ length: 120 }, () => ({ x: innerWidth / 2, y: innerHeight * .35, vx: (Math.random() - .5) * 14, vy: Math.random() * -14 - 4, r: Math.random() * 6 + 4, c: cols[Math.random() * 5 | 0], a: Math.random() * 6 }));
  let f = 0; (function loop() { x.clearRect(0, 0, c.width, c.height); ps.forEach(p => { p.x += p.vx; p.y += p.vy; p.vy += .45; p.a += .2; x.save(); x.translate(p.x, p.y); x.rotate(p.a); x.fillStyle = p.c; x.fillRect(-p.r / 2, -p.r / 4, p.r, p.r / 2); x.restore(); });
    if (++f < 110) requestAnimationFrame(loop); else c.remove(); })();
}
function setLang(l) { Q.lang = l; document.documentElement.lang = l; document.documentElement.dir = l === 'ar' ? 'rtl' : 'ltr'; try { localStorage.setItem('q_lang', l); } catch {} render(); }
const chev = (w = 16) => I('chev', `width=${w} style="transform:scaleX(var(--flip,1))"`);
const backI = (w = 16) => I('back', `width=${w} style="transform:scaleX(var(--flip,1))"`);
const roleName = (r) => ({ student: tx('طالب', 'Student'), sup: tx('مشرف', 'Supervisor'), principal: tx('إدارة المشروع', 'Management'), owner: tx('قائد المشروع', 'Project leader') }[r] || r);
/* Owner only: open the app exactly as one specific person sees it (read-only preview) */
let ownerSession = null;
function viewAsPicker() {
  const staff = Object.values(db.staff || {}).filter(x => x.role === 'principal');
  if (!LIVE && !staff.length) staff.push({ id: 'principal', name: Q.PRINCIPAL.name, role: 'principal' });
  const row = (role, x, sub) => `<button class="pick" data-va="${role}|${x.id}" data-q="${esc((x.name + ' ' + (x.email || '') + ' ' + (sub || '')).toLowerCase())}"><span class="av" style="background:${role === 'student' ? team(x.team)?.color : role === 'sup' ? '#2B7BB9' : '#F39523'}">${esc(initials(x.name))}</span><span class="grow"><b class="small">${esc(x.name)}</b><span class="tiny muted" style="display:block">${esc(sub || '')}</span></span>${chev(16)}</button>`;
  const sec = (title, items) => items.length ? `<div class="pickgrp"><p class="tiny muted">${title}</p>${items.join('')}</div>` : '';
  const html = sec(tx('إدارة المشروع', 'Management'), staff.map(x => row('principal', x, tx('لوحة إدارة المشروع', 'Management dashboard'))))
    + sec(tx('المشرفون', 'Supervisors'), db.sups.map(x => row('sup', x, [x.team && team(x.team) ? L(team(x.team)) : '', `${N(db.students.filter(s => s.sup === x.id || (x.team && s.team === x.team)).length)} ${tx('طلاب', 'students')}`].filter(Boolean).join(' · '))))
    + Q.TEAMS.map(tm => sec(L(tm), db.students.filter(s => s.team === tm.id).map(x => row('student', x, db.sups.filter(p => p.id === x.sup || (p.team && p.team === x.team)).map(p => p.name).join(' و '))))).join('');
  sheet(`<div class="stack"><div class="row between"><h2>${tx('عرض التطبيق كشخص', 'View the app as someone')}</h2><button class="iconbtn" data-close>${I('x')}</button></div>
    <p class="small muted">${tx('اختر أي شخص لترى التطبيق كما يراه تمامًا. المعاينة للعرض فقط ولا تُغيّر بياناته.', 'Pick anyone to see the app exactly as they do. Preview is read-only and changes nothing.')}</p>
    <input class="input" data-vq placeholder="${t('search')}"><div class="picklist">${html}</div></div>`, sc => {
    $('[data-vq]', sc).oninput = (e) => { const q = e.target.value.trim().toLowerCase(); $$('.pick', sc).forEach(b => b.hidden = q && !b.dataset.q.includes(q)); $$('.pickgrp', sc).forEach(g => g.hidden = ![...g.querySelectorAll('.pick')].some(b => !b.hidden)); };
    $$('[data-va]', sc).forEach(b => b.onclick = () => { const [role, id] = b.dataset.va.split('|'); sc.remove(); startViewAs(role, id); });
  });
}
function startViewAs(role, id) {
  if (session?.role !== 'owner' || session.viewAs) return;
  ownerSession = session; ownerSession.ownerPrincipal = Q.PRINCIPAL;
  if (role === 'principal' && db.staff?.[id]) Q.PRINCIPAL = db.staff[id];
  session = { role, id, token: ownerSession.token, viewAs: true };
  log(`Previewed the app as ${role} ${id}`);
  location.hash = { student: 'home', sup: 'review', principal: 'dash' }[role]; render(); scrollTo(0, 0);
}
async function exitViewAs() {
  if (!ownerSession) return; Q.PRINCIPAL = ownerSession.ownerPrincipal || Q.PRINCIPAL; session = ownerSession; ownerSession = null; delete session.ownerPrincipal;
  if (LIVE) await liveLoad().catch(() => {}); else { try { db = JSON.parse(localStorage.getItem(KEY)) || db; } catch {} }
  location.hash = 'admin'; render(); scrollTo(0, 0);
}
/* phone push: every role can turn it on; the subscription is saved so the leader's announcements reach this device even when the app is closed */
const b64u8 = (k) => Uint8Array.from(atob(k.replace(/-/g, '+').replace(/_/g, '/') + '==='.slice((k.length + 3) % 4)), c => c.charCodeAt(0));
const pushOk = () => LIVE && 'serviceWorker' in navigator && 'PushManager' in window && 'Notification' in window;
const standalone = () => matchMedia('(display-mode: standalone)').matches || navigator.standalone === true;
async function ensurePush() { if (!pushOk() || session?.viewAs || Notification.permission !== 'granted') return false;
  try { const reg = await Promise.race([navigator.serviceWorker.ready, new Promise(r => setTimeout(() => r(null), 8000))]); if (!reg) return false; let sub = await reg.pushManager.getSubscription();
    if (!sub) { const key = await Q.api.pushKey(); if (!key) return false; sub = await reg.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: b64u8(key) }); }
    const mark = (session.id || session.role) + '|' + sub.endpoint; let done = ''; try { done = localStorage.getItem('q_push') || ''; } catch {}
    if (done !== mark && await Q.api.pushSub(sub.toJSON())) try { localStorage.setItem('q_push', mark); } catch {}
    return true; } catch { return false; } }
async function turnOnPush() { const r = await Notification.requestPermission(); log(`Notifications ${r} for ${me()?.name || session.role}`);
  if (r !== 'granted') { toast(tx('لم تُفعَّل الإشعارات — يمكنك تفعيلها من إعدادات المتصفح', 'Notifications not allowed — you can turn them on in browser settings')); return false; }
  const ok = await ensurePush(); toast(ok ? tx('تم ✓ ستصلك إشعارات المحطات والمهام الجديدة', 'Done ✓ You’ll get new stations and tasks') : tx('تم السماح، لكن تعذّر ربط هذا الجهاز — حاول لاحقًا', 'Allowed, but this device could not be linked — try later')); render(); return ok; }
const pushBanner = () => { if (!pushOk() || session?.viewAs) return ''; let off = ''; try { off = localStorage.getItem('q_pushoff') || ''; } catch {}
  if (off && Date.now() - +off < 7 * 864e5) return '';
  const ios = /iPhone|iPad/.test(navigator.userAgent);
  if (ios && !standalone()) return `<div class="pushbar">${I('bell', 'width=18')}<span class="grow small">${tx('لتصلك إشعارات المحطات الجديدة على الآيفون: اضغط زر المشاركة ثم «إضافة إلى الشاشة الرئيسية»، وافتح التطبيق من هناك.', 'To get new-station alerts on iPhone: tap Share → “Add to Home Screen”, then open the app from there.')}</span><button class="iconbtn sm" data-pushoff aria-label="${tx('إغلاق', 'Close')}">${I('x', 'width=14')}</button></div>`;
  if (Notification.permission !== 'default') return '';
  return `<div class="pushbar">${I('bell', 'width=18')}<span class="grow small">${tx('فعّل الإشعارات لتصلك المحطات والمهام الجديدة ومواعيد التسليم.', 'Turn on notifications to hear about new stations, tasks and deadlines.')}</span><button class="btn sm" data-pushon>${tx('تفعيل', 'Turn on')}</button><button class="iconbtn sm" data-pushoff aria-label="${tx('لاحقًا', 'Later')}">${I('x', 'width=14')}</button></div>`; };
const topbar = (extra = '') => `${session?.viewAs ? `<div class="viewbar">${I('eye', 'width=16')} <span class="grow">${tx('معاينة كـ', 'Viewing as')} <b>${esc(me()?.name || '')}</b> · ${esc(roleName(session.role))} · ${tx('للعرض فقط', 'read-only')}</span><button data-exitview>${tx('إنهاء المعاينة', 'Exit preview')}</button></div>` : ''}<header class="top"><img class="seal" src="icons/gpis-logo.png" alt="GPIS"><div class="grow"><div class="t1">${t('appName')}</div><div class="t2">${t('appSub')}</div></div>
  ${extra}${session?.role === 'owner' && !session.viewAs ? `<button class="iconbtn aibtn" data-ai aria-label="${tx('المساعد الذكي', 'AI assistant')}" title="${tx('المساعد الذكي', 'AI assistant')}">${I('sparkle')}</button>` : ''}${session ? `<button class="iconbtn" data-howto aria-label="${t('howTo')}">${I('help')}</button>` : ''}${session && ['student', 'sup'].includes(session.role) ? `<button class="iconbtn" data-account aria-label="${t('account')}">${I('lock')}</button>` : ''}<button class="langbtn" data-lang><span class="lgl">${t('lang')}</span><span class="lgs" aria-hidden="true">${AR() ? 'EN' : 'ع'}</span></button><button class="iconbtn" data-logout aria-label="${t('logout')}">${I('logout')}</button></header>${pushBanner()}`;
const tabsBar = (list, on, attr) => `<div class="tabs">${list.map(([k, label, ic]) => `<button data-${attr}="${k}" class="${k === on ? 'on' : ''}">${ic ? I(ic) + ' ' : ''}${label}</button>`).join('')}</div>`;
/* tiny IndexedDB store for videos uploaded in demo mode */
Q.idb = { db: null, open() { return this.db ||= new Promise((res, rej) => { const r = indexedDB.open('qualities', 1); r.onupgradeneeded = () => r.result.createObjectStore('blobs'); r.onsuccess = () => res(r.result); r.onerror = () => rej(r.error); }); },
  async put(k, v) { const d = await this.open(); return new Promise((res, rej) => { const tr = d.transaction('blobs', 'readwrite'); tr.objectStore('blobs').put(v, k); tr.oncomplete = res; tr.onerror = () => rej(tr.error); }); },
  async get(k) { const d = await this.open(); return new Promise((res) => { const r = d.transaction('blobs').objectStore('blobs').get(k); r.onsuccess = () => res(r.result); r.onerror = () => res(null); }); } };

/* ---------------- login ---------------- */
const DEMO = [['student', 'asStudent'], ['sup', 'asSup'], ['principal', 'asPrin'], ['owner', 'asAdmin']];
let deferredPrompt = null; addEventListener('beforeinstallprompt', e => { e.preventDefault(); deferredPrompt = e; $('[data-install]')?.classList.add('pulse'); });
function viewLogin() {
  root.className = ''; root.innerHTML = `<div class="login">
  <div class="cover"><div class="seal" style="margin:auto"><img src="icons/gpis-logo.png" alt="GPIS"></div><h1>${t('appName')}</h1><p>${t('appSub')}</p><p class="tiny" style="opacity:.8;margin-top:4px">${t('school')}</p>${window.QCONFIG?.SUPABASE_URL ? '' : `<p class="tiny" style="opacity:.7;margin-top:10px">${t('demoBanner')}</p>`}</div>
  <form class="panel card stack" id="lf" autocomplete="on">
    <label class="field"><span>${t('user')}</span><input class="input" name="u" autocomplete="username" autocapitalize="none" required></label>
    <label class="field"><span>${t('pass')}</span><input class="input" name="p" type="password" autocomplete="current-password" required></label>
    <label class="row small"><input type="checkbox" name="k" checked style="width:20px;height:20px;accent-color:var(--g)"> ${t('keep')}</label>
    <p id="lerr" class="small" style="color:var(--red)" hidden>${t('wrong')}</p>
    <button class="btn block">${t('signIn')}</button>
    <div class="row between small"><button type="button" class="muted" data-forgot>${t('trouble')}</button><button type="button" class="langbtn" data-lang>${t('lang')}</button></div>
    <hr style="border:0;border-top:1px solid var(--line);margin:16px 0">
    <p class="tiny muted" style="text-align:center">${t('demo')}</p>
    <div class="seg">${DEMO.map(([r, k]) => `<button type="button" data-demo="${r}">${t(k)}</button>`).join('')}</div>
    <div class="row between small" style="margin-top:6px"><button type="button" class="muted row" data-howto>${I('help', 'width=16')} ${t('howTo')}</button><button type="button" class="muted row ${deferredPrompt ? 'pulse' : ''}" data-install>${I('phone', 'width=16')} ${t('install')}</button></div>
  </form></div>`;
  if (prefill && !session) { const f = $('#lf'); f.u.value = prefill.u; f.p.value = prefill.p; f.k.checked = true;
    f.insertAdjacentHTML('afterbegin', `<p class="small prefill">${I('check', 'width=16 style="vertical-align:-3px"')} ${tx('أهلًا بك! بياناتك جاهزة — اضغط «دخول».', 'Welcome! Your details are filled in — tap “Sign in”.')}</p>`); $('#lf .btn').focus({ preventScroll: true }); }
  prefill = null;
  if (LIVE) { $('.seg', root)?.previousElementSibling?.previousElementSibling?.remove(); $('.seg', root)?.previousElementSibling?.remove(); $('.seg', root)?.remove(); }
  $('#lf').onsubmit = async (e) => { e.preventDefault(); const f = new FormData(e.target), u = f.get('u').trim().toLowerCase(), p = f.get('p');
    if (LIVE) { const btn = $('#lf .btn'); btn.disabled = true; btn.textContent = '…';
      try { const r = await Q.api.login(u, p); if (!r) { $('#lerr').hidden = false; return; }
        session = { role: r.role, id: r.id, token: r.token }; try { (f.get('k') ? localStorage : sessionStorage).setItem('q_session', JSON.stringify(session)); } catch {}
        if (!await liveLoad()) throw 0; login(session, f.get('k')); }
      catch { $('#lerr').hidden = false; $('#lerr').textContent = tx('تعذّر الاتصال — تأكد من الإنترنت وحاول مرة أخرى.', 'Could not connect — check the internet and try again.'); }
      finally { btn.disabled = false; btn.textContent = t('signIn'); } return; }
    const st = db.students.find(x => x.user === u && x.pass === p), sp = db.sups.find(x => (x.email.split('@')[0] === u || x.email === u) && x.pass === p);
    const s = st ? { role: 'student', id: st.id } : sp ? { role: 'sup', id: sp.id } : u === Q.PRINCIPAL.user && p === Q.PRINCIPAL.pass ? { role: 'principal' } : u === Q.OWNER.user && p === Q.OWNER.pass ? { role: 'owner' } : null;
    if (!s) { $('#lerr').hidden = false; return; } login(s, f.get('k')); };
  $('[data-forgot]').onclick = forgot;
  $$('[data-demo]').forEach(b => b.onclick = () => login({ role: b.dataset.demo, id: b.dataset.demo === 'student' ? 'st1' : b.dataset.demo === 'sup' ? 'sup1' : undefined }, true));
}
function login(s, keep) { session = s; try { localStorage.removeItem('q_session'); sessionStorage.removeItem('q_session'); (keep ? localStorage : sessionStorage).setItem('q_session', JSON.stringify(s)); } catch {}
  location.hash = { student: 'home', sup: 'review', principal: 'dash', owner: 'admin' }[s.role]; render(); }
function forgot() {
  const live = !!window.QCONFIG?.SUPABASE_URL;
  if (live) return sheet(`<div class="stack"><h2>${t('trouble')}</h2><p class="small muted">${tx('اكتب بريدك المدرسي، وسيصل طلبك فورًا إلى قائد المشروع ليعطيك كلمة مرور جديدة.', 'Type your school email; your request goes straight to the project leader, who will give you a new password.')}</p>
    <label class="field"><span>${tx('البريد المدرسي', 'School email')}</span><input class="input" id="fe" type="email" autocomplete="email" style="direction:ltr"></label>
    <button class="btn block" data-send>${tx('أرسل الطلب', 'Send request')}</button><p class="small" id="fm"></p></div>`, s => {
    $('[data-send]', s).onclick = async () => { const e = $('#fe', s).value.trim(); if (!e) return; try { await Q.api.forgot(e); $('#fm', s).textContent = tx('وصل طلبك ✓ — ستصلك كلمة المرور الجديدة من قائد المشروع.', 'Request sent ✓ — the project leader will give you a new password.'); } catch { $('#fm', s).textContent = tx('تعذّر الإرسال — حاول مرة أخرى.', 'Could not send — try again.'); } }; });
  sheet(`<div class="stack"><h2>${t('trouble')}</h2><p class="small muted">${tx('اكتب بريدك الإلكتروني المسجّل وسنرسل لك رابطًا لتعيين كلمة مرور جديدة.', 'Enter your registered email and we will send you a link to set a new password.')}</p>
    <label class="field"><span>${tx('البريد الإلكتروني', 'Email')}</span><input class="input" id="fe" type="email" autocomplete="email" style="direction:ltr"></label>
    <button class="btn block" data-send>${tx('أرسل رابط الاستعادة', 'Send reset link')}</button><p class="small" id="fm"></p></div>`, s => {
    $('[data-send]', s).onclick = async () => { const e = $('#fe', s).value.trim(); if (!/.+@.+\..+/.test(e)) return toast(tx('اكتب بريدًا صحيحًا', 'Enter a valid email'));
      if (live && Q.api?.resetPassword) { await Q.api.resetPassword(e); $('#fm', s).textContent = tx('إن كان البريد مسجّلًا فستصلك رسالة خلال دقائق.', 'If that email is registered, a message is on its way.'); }
      else $('#fm', s).innerHTML = `<span class="chip o">${tx('وضع العرض', 'Demo mode')}</span> ${tx('إرسال البريد يعمل بعد ربط قاعدة البيانات وحسابات الطلاب. الآن: كلّم قائد المشروع ليعيد ضبطها فورًا.', 'Email reset turns on once the database and real accounts are connected. For now, the project leader can reset it instantly.')}`; };
  });
}
function account() {
  const u = me();
  sheet(`<div class="stack"><h2>${t('account')}</h2><p class="small muted">${esc(u.name)}</p>
    <label class="field"><span>${tx('كلمة المرور الحالية', 'Current password')}</span><input class="input" id="p0" type="password" autocomplete="current-password"></label>
    <label class="field"><span>${tx('كلمة المرور الجديدة (٦ أحرف على الأقل)', 'New password (6+ characters)')}</span><input class="input" id="p1" type="password" autocomplete="new-password"></label>
    <label class="field"><span>${tx('أعد كتابة كلمة المرور الجديدة', 'Repeat new password')}</span><input class="input" id="p2" type="password" autocomplete="new-password"></label>
    <button class="btn block" data-ch>${tx('غيّر كلمة المرور', 'Change password')}</button>
    <p class="tiny muted">${tx('ملاحظة: قائد المشروع يستطيع رؤية كلمة المرور وإعادة ضبطها إن نسيتها.', 'Note: the project leader can see and reset your password if you forget it.')}</p></div>`, s => {
    $('[data-ch]', s).onclick = async () => { const [a, b, c] = ['#p0', '#p1', '#p2'].map(q => $(q, s).value);
      if (LIVE) { if (b.length < 6) return toast(tx('٦ أحرف على الأقل', 'At least 6 characters')); if (b !== c) return toast(tx('كلمتا المرور غير متطابقتين', 'Passwords do not match'));
        if (inPreview()) return; const ok = await Q.api.password(a, b).catch(() => false); if (!ok) return toast(tx('كلمة المرور الحالية غير صحيحة', 'Current password is wrong'));
        s.remove(); return toast(tx('تم تغيير كلمة المرور ✓', 'Password changed ✓')); }
      if (a !== u.pass) return toast(tx('كلمة المرور الحالية غير صحيحة', 'Current password is wrong'));
      if (b.length < 6) return toast(tx('٦ أحرف على الأقل', 'At least 6 characters')); if (b !== c) return toast(tx('كلمتا المرور غير متطابقتين', 'Passwords do not match'));
      u.pass = b; log(`Password changed by ${u.name}`); s.remove(); toast(tx('تم تغيير كلمة المرور ✓', 'Password changed ✓')); };
  });
}

/* ---------------- student ---------------- */
const tabs = [['home', 'home'], ['journey', 'map'], ['challenges', 'flame'], ['quran', 'book'], ['library', 'search'], ['portfolio', 'folder'], ['team', 'users']];
const tabbar = (on) => `<nav class="tabbar" aria-label="main"><div class="in"><div class="brand"><img src="icons/icon-192.png" alt=""><b>${t('appName')}</b></div>${tabs.map(([k, ic]) => `<a class="tab ${on === k ? 'on' : ''}" href="#${k}">${I(ic)}<span>${t(k)}</span>${on === k ? '<i class="dot"></i>' : ''}</a>`).join('')}</div></nav>`;
const stuShell = (inner, on) => { root.className = 'app stu'; root.innerHTML = `${topbar()}${inner}${tabbar(on)}`; };
function currentStation(stu) { return myStations(stu).find(s => ['open', 'draft', 'back'].includes(status(stu, s))); }
const omarCards = () => `<div class="flips">${Q.OMAR.map(o => `<button class="flip" style="--c:${o.c}"><div class="in"><div class="f"><b>${o.k}</b><span>${esc(L(o))}</span></div><div class="b">${esc(L(o, 'd'))}</div></div></button>`).join('')}</div>`;

function viewHome() {
  const stu = me(), cur = currentStation(stu), doneN = db.subs.filter(x => x.sid === stu.id && x.status === 'ok').length, total = myStations(stu).length;
  const tm = team(stu.team), todayMood = db.moods.find(m => m.sid === stu.id && m.d === 0 && m.mine), pc = Math.round(doneN / total * 100), first = stu.name.split(' ')[0];
  const gs = gradeSum(stu.id), gm = gradeMax(stu);
  stuShell(`<main class="stack-lg dgrid">
  <section class="card hero stack span2">
    <div class="row between"><div><p class="muted small">${t('hello')} ${esc(first)}</p><h1>${tx('كل يوم أحسن من اللي فات', 'Better than yesterday, every day')}</h1></div>
      <div class="ring" style="--p:${pc}"><b>${N(doneN)}/${N(total)}</b></div></div>
    <div class="row wrap"><span class="chip o">${I('flame')} ${N(stu.streak)} ${t('streak')}</span><span class="chip glass">${esc(L(tm))}</span>${gm ? `<span class="chip glass">${I('star')} ${t('grades')}: ${N(gs)}/${N(gm)}</span>` : ''}</div>
    ${cur ? `<a href="#station-${cur.id}" class="card nextcard">
      <span class="badge" style="background:var(--o3);color:var(--o2)">${I(cur.icon)}</span><span class="grow"><span class="tiny muted">${t('next')}</span><b style="display:block">${esc(L(cur))}</b>
      ${cur.due ? `<span class="tiny" style="color:var(--o2);font-weight:700">${t('daysLeft', { n: N(Math.max(0, daysTo(cur.due))) })}</span>` : ''}</span><span class="btn o sm">${t(db.drafts[stu.id]?.[cur.id] ? 'continue' : 'start')}</span></a>` : ''}
  </section>
  ${Q.V.mirrorBanner(stu)}${deadlineCard(stu)}${reviewCard(stu)}${Q.V.challengeToday(stu)}
  <section class="card stack"><h3>${t('mood')}</h3><div class="moods">${['😔', '😐', '🙂', '😊', '🤩'].map((e, i) => `<button class="${todayMood?.v === i + 1 ? 'on' : ''}" data-mood="${i + 1}" aria-label="${i + 1}">${e}</button>`).join('')}</div></section>
  <section class="card stack"><div class="row between"><div><h3>${t('daily3')}</h3><p class="small muted">${t('daily3Sub')}</p></div><span class="badge">${I('sparkle')}</span></div><button class="btn ghost block" data-recall>${t('start')}</button></section>
  <section class="stack span2"><div class="row between"><h2>${t('pillars')}</h2><span class="tiny muted">${t('tapFlip')}</span></div>${omarCards()}</section>
  <a class="card libcard span2" href="#library"><span class="badge" style="background:#E1ECF7;color:#2B7BB9">${I('search')}</span><span class="grow"><b style="display:block">${tx('مكتبة المصادر', 'Resource library')}</b><span class="small muted">${tx('كتيّبات المشروع، مهارات البحث، ومواقع موثوقة', 'Booklets, research skills and trusted websites')}</span></span>${chev(18)}</a>
  <section class="card stack span2"><div class="row between"><h3>${esc(L(tm))}</h3><a class="small link" href="#team">${t('team')} ${chev(14)}</a></div><p class="small muted">${esc(L(tm, 'mission'))}</p></section>
  <div class="span2"><div class="gpis"><img src="icons/gpis-logo.png" alt=""> Green Land – Pré Vert International Schools</div>
  <p class="tiny muted" style="text-align:center">${tx('رسالة المدرسة: أن نساهم في جعل العالم مكانًا أسعد من خلال إحسان الأقوال والأفعال.', 'Our mission: to make the world a happier place through excellence in words and deeds.')}</p></div>
  </main>`, 'home');
  $$('.flip').forEach(f => f.onclick = () => f.classList.toggle('on'));
  $$('[data-mood]').forEach(b => b.onclick = () => { db.moods = db.moods.filter(m => !(m.sid === stu.id && m.d === 0)); db.moods.push({ sid: stu.id, d: 0, at: iso(new Date()), v: +b.dataset.mood, mine: true }); save(); toast(t('moodSaved')); viewHome(); });
  $('[data-recall]').onclick = recall;
  Q.V.bindHome?.(stu);
  if (session.viewAs) {} else if (!db.toured?.[stu.id]) setTimeout(() => location.hash.slice(1) === 'home' || !location.hash ? tour(stu) : 0, 400); else remind(stu);
}
/* ---------- deadlines, reminders and the welcome tour ---------- */
function deadlines(stu) {
  const out = [];
  myStations(stu).forEach(s => { const st = status(stu, s); if (!['open', 'draft', 'back'].includes(st)) return;
    if (s.due) out.push({ key: s.id, s, title: L(s), due: s.due });
    s.steps.forEach((x, k) => { if (x.due && x.due !== s.due) out.push({ key: s.id + ':' + k, s, title: `${L(s)} — ${L(x) || tx('مهمة', 'task')}`, due: x.due }); }); });
  return out.map(d => ({ ...d, left: daysTo(d.due) })).sort((a, b) => a.left - b.left);
}
function deadlineCard(stu) { const ds = deadlines(stu).filter(d => d.left <= 7); if (!ds.length) return '';
  return `<section class="card stack span2"><h3>${I('calendar', 'width=18 style="vertical-align:-3px;color:var(--o2)"')} ${tx('مواعيد التسليم', 'Deadlines')}</h3>${ds.slice(0, 4).map(d => `<a class="row between link" href="#station-${d.s.id}"><span class="small">${esc(d.title)}</span>
    <span class="chip ${d.left < 0 ? 'red' : d.left <= 2 ? 'o' : 'gray'}">${d.left < 0 ? tx(`متأخر ${N(-d.left)} يوم`, `${-d.left}d late`) : d.left === 0 ? tx('اليوم!', 'Today!') : tx(`باقي ${N(d.left)} يوم`, `${d.left}d left`)}</span></a>`).join('')}</section>`; }
async function notify(title, body, url) {
  try { if (!('Notification' in window) || Notification.permission !== 'granted') return false;
    const reg = await navigator.serviceWorker?.getRegistration(); const o = { body, icon: 'icons/icon-192.png', badge: 'icons/icon-192.png', data: { url }, lang: 'ar', dir: 'rtl', tag: url };
    if (reg) await reg.showNotification(title, o); else new Notification(title, o); return true; } catch { return false; } }
/* ---------- daily Quran review: spaced repetition + a daily reminder ---------- */
const stuVerses = (stu) => { const own = Q.expandAyat(db.stuAyat?.[stu.id] || []); return own.length ? own : [virtue(stu.virtue).ayah]; };
const myVerses = (stu) => [...new Set([...stuVerses(stu), ...Q.expandAyat(db.ayat.shared || [])])];
const revOf = (sid) => (db.review ||= {})[sid] ||= { time: '19:00', box: {}, next: {}, days: {} };
const addDays = (d, n) => { const x = new Date(d + 'T12:00'); x.setDate(x.getDate() + n); return iso(x); };
function dueVerses(stu) { const r = revOf(stu.id), d = iso(Q.TODAY); return myVerses(stu).filter(k => (r.next[k] || d) <= d); }
function markReviewed(stu, key) { const r = revOf(stu.id), d = iso(Q.TODAY), b = Math.min((r.box[key] || 0) + 1, Q.REVIEW_GAPS.length - 1);
  r.box[key] = b; r.next[key] = addDays(d, Q.REVIEW_GAPS[b]); r.days[d] = (r.days[d] || 0) + 1; save(); }
const revStreak = (sid) => { const r = revOf(sid); let n = 0, d = iso(Q.TODAY); if (!r.days[d]) d = addDays(d, -1); while (r.days[d]) { n++; d = addDays(d, -1); } return n; };
const revWeek = (sid) => { const r = revOf(sid); let n = 0; for (let i = 0; i < 7; i++) if (r.days[addDays(iso(Q.TODAY), -i)]) n++; return n; };
function reviewCard(stu) {
  const due = dueVerses(stu), r = revOf(stu.id), doneToday = !!r.days[iso(Q.TODAY)], st = revStreak(stu.id);
  return `<section class="card stack revcard"><div class="row between"><div><h3>${I('book', 'width=18 style="vertical-align:-3px;color:var(--g)"')} ${tx('مراجعة القرآن اليومية', 'Daily Quran review')}</h3>
    <p class="small muted">${due.length ? tx(`${N(due.length)} آية تحتاج مراجعة اليوم — المراجعة المتكررة تثبّت الحفظ`, `${due.length} verse(s) to review today — spaced review makes it stick`) : tx('أحسنت! لا مراجعة متبقية اليوم ✓', 'Well done! Nothing left to review today ✓')}</p></div>
    <span class="chip ${st ? 'o' : 'gray'}">${I('flame')} ${N(st)}</span></div>
    ${due.length ? `<div class="row wrap">${due.slice(0, 6).map(k => `<a class="chip" href="#quran-${k.replace(':', '-')}">${esc(Q.rangeLabel(k))}</a>`).join('')}</div><a class="btn block" href="#quran-${due[0].replace(':', '-')}">${tx('ابدأ المراجعة', 'Start reviewing')}</a>` : doneToday ? '' : ''}
    <p class="tiny muted">${I('sparkle', 'width=12')} ${tx('تذكير يومي الساعة', 'Daily reminder at')} ${esc(r.time)} — ${tx('غيّره من صفحة القرآن', 'change it on the Quran page')}</p></section>`;
}
let reminded = false;
function remindReview(stu) { const r = revOf(stu.id), d = iso(Q.TODAY), sent = (db.notified ||= {})[stu.id] ||= {}, now = new Date(), [hh, mm] = r.time.split(':').map(Number);
  if (r.days[d] || sent['rev|' + d] || now.getHours() * 60 + now.getMinutes() < hh * 60 + mm || !dueVerses(stu).length) return;
  notify(t('appName'), tx('حان وقت مراجعة القرآن 📖 — دقائق قليلة تثبّت حفظك.', 'Time for your Quran review 📖 — a few minutes make it stick.'), location.pathname + '#quran').then(ok => { if (ok) { sent['rev|' + d] = 1; save(); } }); }
setInterval(() => { if (session?.role === 'student' && me()) remindReview(me()); }, 60000);
function remind(stu) { // runs when a student opens the app; server push will reuse the same rules once the database is live
  remindReview(stu); if (reminded) return; reminded = true; const sent = (db.notified ||= {})[stu.id] ||= {};
  deadlines(stu).forEach(d => { const lvl = d.left < 0 ? 'late' : d.left === 0 ? 'd0' : d.left <= 2 ? 'd2' : null; if (!lvl || sent[d.key + '|' + lvl]) return;
    const body = lvl === 'late' ? tx(`فات موعد «${d.title}» — سلّمه الآن وسيعرف مشرفك أنه متأخر.`, `“${d.title}” is overdue — submit now; your supervisor will see it is late.`)
      : lvl === 'd0' ? tx(`اليوم آخر موعد لـ«${d.title}» 🌟`, `Today is the deadline for “${d.title}” 🌟`) : tx(`باقي ${N(d.left)} يوم على تسليم «${d.title}»`, `${d.left} day(s) left for “${d.title}”`);
    notify(t('appName'), body, location.pathname + '#station-' + d.s.id).then(ok => { if (ok) { sent[d.key + '|' + lvl] = 1; save(); } }); });
}
/* Welcome tour: a spotlight walks over the real screen, like a coach. Step 1 shows the intro video. */
const TOUR = [
  ['main .hero', 'لوحتك', 'Your dashboard', 'هنا تقدّمك في الرحلة، شعلة أيامك المتتالية، ودرجاتك.', 'Your journey progress, your streak flame and your grades.'],
  ['.nextcard', 'محطتك القادمة', 'Your next station', 'اضغط هنا لتكمل من حيث توقفت. تحتها موعد التسليم — لا تتأخر!', 'Tap to continue where you stopped. The deadline is right under it — don’t be late!'],
  ['@deadlines', 'مواعيد التسليم', 'Deadlines', 'كل مهمة لها موعد. سنذكّرك قبلها بيومين وفي يومها.', 'Every task has a deadline. We remind you 2 days before and on the day.'],
  ['.revcard', 'مراجعة القرآن اليومية', 'Daily Quran review', 'كل يوم نذكّرك بالآيات التي حان وقت مراجعتها، حتى يثبت الحفظ.', 'Every day we remind you of the verses due for review, so they stick.'],
  ['@challenges', 'التحديات الشهرية', 'Monthly challenges', 'كل يوم لوّن دائرة كل عبادة أديتها، ولكل أسبوع تحدٍّ جديد.', 'Each day colour a circle for every worship you did; a new challenge every week.'],
  ['@mood', 'كيف قلبك اليوم؟', 'How is your heart today?', 'اختر وجهًا يعبّر عن شعورك — يراه مشرفك ليطمئن عليك.', 'Pick the face that matches how you feel — your supervisor sees it.'],
  ['.tab[href="#library"]', 'المصادر', 'Resources', 'كل ما تحتاجه لبحثك: كتيّبات المشروع، كيف توثّق مصادرك، ومواقع موثوقة.', 'Everything for your research: booklets, how to cite, trusted websites.'],
  ['.flips', 'أركان السعادة OMAR FLOW', 'The OMAR FLOW pillars', 'اضغط أي بطاقة لتقلبها وتعرف معناها.', 'Tap any card to flip it and learn what it means.'],
  ['.tab[href="#journey"]', 'رحلتي', 'My journey', 'كل المحطات بالترتيب. كل محطة فيها عدة مهام، والتقييم الذاتي يظهر على الطريق.', 'All stations in order; each has several tasks. Self-assessments appear on the road.'],
  ['.tab[href="#quran"]', 'القرآن', 'Quran', 'استمع للشيخ الحصري والكلمة تُلوَّن أثناء التلاوة، ثم احفظ وسمّع بصوتك.', 'Listen to Al-Husary as each word lights up, then memorize and recite aloud.'],
  ['.tab[href="#portfolio"]', 'أعمالي', 'My work', 'ارفع صورك وفيديوهاتك — تُحفظ في مجلدك على درايف المدرسة.', 'Upload photos and videos — saved to your folder in the school Drive.'],
  ['.tab[href="#team"]', 'فريقي', 'My team', 'تقدّم فريقك، لوحة الشرف، وأوسمتك.', 'Team progress, the leaderboard and your badges.'],
  ['[data-account]', 'حسابي', 'My account', 'من هنا تغيّر كلمة المرور.', 'Change your password here.'],
  ['[data-howto]', 'تحتاج مساعدة؟', 'Need help?', '', '']
];
const tourTarget = (sel) => { const pick = (q) => [...document.querySelectorAll(q)].find(e => e.offsetParent && e.getBoundingClientRect().width);
  if (sel === '@deadlines') return [...document.querySelectorAll('main section')].find(x => !x.classList.contains('hero') && x.querySelector('a[href^="#station-"]'));
  if (sel === '@challenges') return pick('main a[href="#challenges"]')?.closest('section');
  if (sel === '@mood') return pick('.moods')?.closest('section');
  return pick(sel); };
const tourVideo = () => db.settings?.tourVideo || 'media/intro.mp4';
function tour(stu, replay) {
  if (document.querySelector('.ctour')) return;
  const steps = TOUR.filter(x => tourTarget(x[0])); let k = -1;
  const ov = document.createElement('div'); ov.className = 'ctour'; document.body.append(ov);
  const done = () => { (db.toured ||= {})[stu.id] = 1; save(); ov.remove(); scrollTo({ top: 0, behavior: 'smooth' }); if (!replay) remind(stu); };
  const vid = tourVideo(), yid = ytId(vid), drv = /^[\w-]{20,}$/.test(vid) ? vid : null;
  const media = yid ? `<iframe src="https://www.youtube-nocookie.com/embed/${yid}?rel=0&playsinline=1" allowfullscreen style="width:100%;aspect-ratio:16/9;border:0;border-radius:16px;margin:8px 0 12px"></iframe>`
    : drv ? `<iframe src="https://drive.google.com/file/d/${drv}/preview" allowfullscreen style="width:100%;aspect-ratio:16/9;border:0;border-radius:16px;margin:8px 0 12px"></iframe>` : `<video src="${esc(vid)}" controls playsinline preload="metadata" poster="icons/icon-512.png"></video>`;
  const center = (html) => { ov.innerHTML = `<div class="scrim0"></div><div class="center stack">${html}</div>`; };
  const intro = () => center(`<img src="icons/gpis-logo.png" alt="" style="width:58px;margin:auto"><h2>${tx('أهلًا بك في Qualities', 'Welcome to Qualities')}</h2><p class="muted small">${tx('شاهد الفيديو القصير، ثم نأخذك في جولة سريعة داخل التطبيق.', 'Watch the short video, then we’ll take you on a quick tour of the app.')}</p>${media}
    <div class="row"><button class="btn ghost" data-sk>${tx('تخطَّ', 'Skip')}</button><button class="btn grow" data-go>${tx('ابدأ الجولة', 'Start the tour')} ${chev(16)}</button></div>`);
  const finale = () => { const ios = /iPhone|iPad/.test(navigator.userAgent), standalone = matchMedia('(display-mode: standalone)').matches || navigator.standalone, perm = 'Notification' in window ? Notification.permission : 'none';
    center(`<div class="tourart">${I('sparkle', 'width=56 height=56')}</div><h2>${tx('لا تفوّتك المواعيد', 'Never miss a deadline')}</h2><p class="muted">${tx('اسمح بالإشعارات لنذكّرك قبل موعد التسليم بيومين وفي يوم الموعد.', 'Allow notifications so we remind you 2 days before and on the deadline day.')}</p>
      ${perm === 'granted' ? `<span class="chip" style="margin:auto">${I('check')} ${tx('الإشعارات مفعّلة', 'Notifications on')}</span>` : ios && !standalone ? `<p class="small" style="color:var(--o2)">${tx('على الآيفون: أضف التطبيق للشاشة الرئيسية أولًا (زر المشاركة ← إضافة إلى الشاشة الرئيسية)، ثم افتحه من الأيقونة واسمح بالإشعارات.', 'On iPhone: add the app to your Home Screen first (Share → Add to Home Screen), open it from the icon, then allow notifications.')}</p>`
        : perm === 'denied' ? `<p class="small muted">${tx('الإشعارات مرفوضة — يمكنك تفعيلها من إعدادات المتصفح.', 'Notifications are blocked — enable them in browser settings.')}</p>` : perm === 'none' ? '' : `<button class="btn o block" data-np>${I('sparkle')} ${tx('اسمح بالإشعارات', 'Allow notifications')}</button>`}
      <button class="btn block" data-sk>${tx('ابدأ رحلتي', 'Start my journey')}</button>`);
    $('[data-np]', ov) && ($('[data-np]', ov).onclick = async () => { const r = await Notification.requestPermission(); log(`Notifications ${r} for ${stu.name}`);
      if (r === 'granted') { ensurePush(); notify(t('appName'), tx('تم! سنذكّرك بمواعيد التسليم والتحديات 🌟', "Done! We'll remind you about deadlines and challenges 🌟"), location.pathname + '#home'); } finale(); }); };
  const spot = () => { const [sel, ar, en, dAr, dEn] = steps[k], el = tourTarget(sel); if (!el) { k++; return draw(); }
    if (!el.closest('.tabbar')) { const r0 = el.getBoundingClientRect(); if (r0.top < 70 || r0.bottom > innerHeight - 200) window.scrollTo({ top: Math.max(0, scrollY + r0.top + r0.height / 2 - innerHeight * .4), behavior: 'instant' }); }
    const r = el.getBoundingClientRect(), pad = 6, h = { top: r.top - pad, left: r.left - pad, width: r.width + pad * 2, height: r.height + pad * 2 };
    const help = sel === '[data-howto]';
    ov.innerHTML = `<div class="hole" style="top:${h.top}px;left:${h.left}px;width:${h.width}px;height:${h.height}px"></div><div class="tip"><h3>${AR() ? ar : en}</h3><p>${help ? tx('من صفحة الدخول أو زر «كيف أستخدمه؟» تجد الأسئلة الشائعة ويمكنك إعادة هذه الجولة.', 'From “How to use” you find FAQs and can replay this tour.') : AR() ? dAr : dEn}</p>
      <div class="row between"><span class="count">${N(k + 1)} / ${N(steps.length)}</span><span class="row"><button class="btn ghost sm" data-sk>${tx('تخطَّ', 'Skip')}</button>${k ? `<button class="btn ghost sm" data-bk>${t('back')}</button>` : ''}<button class="btn sm" data-nx>${t('nextBtn')}</button></span></div></div>`;
    const tip = $('.tip', ov), tw = tip.offsetWidth, th = tip.offsetHeight, below = innerHeight - (h.top + h.height) > th + 20;
    tip.style.top = (below ? h.top + h.height + 12 : Math.max(12, h.top - th - 12)) + 'px';
    tip.style.left = Math.min(innerWidth - tw - 12, Math.max(12, r.left + r.width / 2 - tw / 2)) + 'px';
    $('[data-bk]', ov) && ($('[data-bk]', ov).onclick = () => { k--; draw(); }); $('[data-nx]', ov).onclick = () => { k++; draw(); }; };
  const draw = () => { if (k < 0) intro(); else if (k >= steps.length) finale(); else spot();
    $$('[data-sk]', ov).forEach(b => b.onclick = done); $('[data-go]', ov) && ($('[data-go]', ov).onclick = () => { $('video', ov)?.pause(); k = 0; draw(); }); };
  draw();
  addEventListener('resize', () => ov.isConnected && k >= 0 && k < steps.length && spot(), { passive: true });
}
function recall() {
  const pool = ST().flatMap(s => s.steps.filter(x => x.t === 'quiz' && x.opts?.length)).sort(() => Math.random() - .5).slice(0, 3); let i = 0, score = 0;
  const s = sheet(`<div id="rc"></div>`);
  const draw = () => { const q = pool[i], box = $('#rc', s);
    if (!q) { box.innerHTML = `<div class="stack" style="text-align:center"><h2>${N(score)} / ${N(pool.length)}</h2><p class="muted">${tx('سنعيد عليك ما نسيته بعد يومين — هكذا يثبت الحفظ.', "We'll bring back what you missed in 2 days — that's how memory sticks.")}</p><button class="btn block" data-close>${tx('تم', 'Done')}</button></div>`; if (score === pool.length) confetti(); return; }
    box.innerHTML = `<p class="tiny muted">${t('stepOf', { a: N(i + 1), b: N(pool.length) })}</p><h3 style="margin:6px 0 14px">${esc(L(q))}</h3>${q.opts.map((o, k) => `<button class="opt" data-k="${k}">${esc(AR() ? o[0] : o[1] || o[0])}</button>`).join('')}<div id="ex"></div>`;
    $$('.opt', box).forEach(b => b.onclick = () => { if (box.dataset.done) return; box.dataset.done = 1; const k = +b.dataset.k, ok = k === q.ok; if (ok) score++;
      b.classList.add(ok ? 'ok' : 'no'); $$('.opt', box)[q.ok].classList.add('ok');
      $('#ex', box).innerHTML = `<div class="explain stack"><b>${ok ? t('correct') : t('notQuite')}</b><p>${esc(L(q, 'why'))}</p><button class="btn block" data-n>${t('nextBtn')}</button></div>`;
      $('[data-n]', box).onclick = () => { i++; delete box.dataset.done; draw(); }; }); };
  draw();
}

function viewJourney() {
  const stu = me(), tm = team(stu.team);
  const road = (list) => `<div class="road">${list.map(s => { const st = status(stu, s), cur = ['open', 'draft', 'back'].includes(st), sb = subOf(stu.id, s.id);
    return `<div class="stop ${st === 'ok' ? 'ok' : ''} ${cur ? 'now' : ''} ${st === 'locked' ? 'locked' : ''}"><span class="pin">${st === 'ok' ? I('check', 'width=15') : N(s.n)}</span>
    <button class="card" data-st="${s.id}"><span class="badge">${I(s.icon)}</span><span class="grow"><b style="display:block;line-height:1.35">${esc(L(s))}</b>
    <span class="row wrap" style="gap:6px;margin-top:5px">${stChip(st)}${sb?.status === 'ok' && sb.grade != null ? `<span class="chip o">${I('star')} ${N(sb.grade)}/${N(s.points || 10)}</span>` : ''}${s.due ? `<span class="tiny muted">${st === 'locked' && s.opens ? t('opensOn', { d: Q.date(s.opens) }) : t('dueOn', { d: Q.date(s.due) })}</span>` : ''}</span></span></button></div>${Q.V.mirrorStops(stu, s.id)}`; }).join('')}</div>`;
  const done = db.subs.filter(x => x.sid === stu.id && x.status === 'ok').length, total = myStations(stu).length;
  stuShell(`<main class="stack-lg dgrid"><section class="card stack span2"><div class="row between"><h2>${t('journey')}</h2><b>${N(done)}/${N(total)}</b></div><div class="bar"><i style="width:${done / total * 100}%"></i></div></section>
  <section class="stack"><h3>${t('shared')}</h3>${(m0 => m0 ? `<div class="road">${m0}</div>` : '')(Q.V.mirrorStops(stu, null))}${road(sharedSt())}</section>
  ${personalSt(stu.id).length ? `<section class="stack"><h3>${I('star', 'width=18 style="vertical-align:-3px;color:var(--o)"')} ${tx('مهام خاصة بك', 'Tasks just for you')}</h3>${road(personalSt(stu.id))}</section>` : ''}
  <section class="stack"><h3>${t('teamTrack')}: <span style="color:${tm.color}">${esc(L(tm))}</span></h3>${road(trackSt(stu.team))}</section></main>`, 'journey');
  $$('[data-st]').forEach(b => b.onclick = () => { const s = station(b.dataset.st), st = status(stu, s);
    if (st === 'locked') return sheet(`<div class="stack" style="text-align:center"><span class="badge" style="margin:auto">${I('lock')}</span><h3>${esc(L(s))}</h3><p class="muted">${s.opens && new Date(s.opens) > Q.TODAY ? t('opensOn', { d: Q.date(s.opens) }) : tx('تُفتح بعد اعتماد المحطة السابقة.', 'Opens after the previous station is approved.')}</p><button class="btn block" data-close>OK</button></div>`);
    location.hash = 'station-' + s.id; });
}

/* ---------- station player ---------- */
function reviewSteps(stu, s) { // spaced retrieval: 2 questions from earlier approved stations
  const list = myStations(stu), before = list.slice(0, list.indexOf(s)).filter(x => subOf(stu.id, x.id)?.status === 'ok');
  return before.flatMap(x => x.steps.filter(q => q.t === 'quiz' && q.opts?.length)).slice(-2).map(q => ({ ...q, review: true }));
}
function viewStation(id) {
  const stu = me(), s = station(id); if (!s) return go('journey');
  const st = status(stu, s), sub = subOf(stu.id, s.id), readOnly = st === 'ok' || st === 'sub';
  const steps = [{ t: 'goals' }, ...s.steps, ...reviewSteps(stu, s)];
  db.drafts[stu.id] ||= {}; const ans = db.drafts[stu.id][s.id] ||= (sub ? structuredClone(sub.answers) : {});
  let i = readOnly ? steps.length : Math.min(ans._i || 0, steps.length - 1);
  const draw = () => {
    if (i >= steps.length) return summary();
    const step = steps[i]; ans._i = i; save();
    root.className = 'app stu player'; root.innerHTML = `<main class="stack"><div class="row between"><button class="iconbtn" data-x aria-label="${t('back')}">${I('x')}</button><span class="tiny muted">${t('stepOf', { a: N(i + 1), b: N(steps.length) })}</span><span class="chip o">${I(s.icon)} ${N(s.n)}</span></div>
    <div class="stepbar">${steps.map((_, k) => `<i class="${k < i ? 'done' : k === i ? 'on' : ''}"></i>`).join('')}</div>
    <p class="tiny" style="color:var(--o2);font-weight:700">${step.review ? tx('مراجعة سريعة مما سبق', 'Quick review of earlier stations') : esc(L(s))}</p><div id="sb" class="stack"></div></main>
    <div class="sticky-actions"><div class="in"><button class="btn ghost" data-prev ${i ? '' : 'disabled'}>${t('back')}</button><button class="btn grow" data-next>${i === steps.length - 1 ? t('submit') : t('nextBtn')}</button></div></div>`;
    renderStep(step, $('#sb'), ans, stu, s, 'q' + (i - 1));
    if (step.t in WRITTEN && step.t !== 'text' && minW(step)) { const ta = $('#sb textarea[data-t]'), mw = minW(step);
      ta.insertAdjacentHTML('afterend', `<div class="wc"><div class="bar"><i data-cb></i></div><p class="tiny muted"><span data-c></span> · ${tx(`على الأقل ${N(mw)} كلمة`, `at least ${mw} words`)}</p></div>`);
      const c = $('#sb [data-c]'), cb = $('#sb [data-cb]'), cnt = () => { const n = wordsIn(ta.value); c.textContent = tx('عدد الكلمات: ', 'Words: ') + N(n); c.style.color = n < mw ? 'var(--o2)' : 'var(--g)'; cb.style.width = Math.min(100, n / mw * 100) + '%'; };
      cnt(); ta.addEventListener('input', cnt); }
    if (step.due) $('#sb').insertAdjacentHTML('afterbegin', `<span class="chip ${lateBy(step.due) ? 'red' : 'o'}" style="align-self:flex-start">${I('calendar', 'width=13')} ${tx('موعد هذه المهمة', 'This task is due')} ${Q.date(step.due)}</span>`);
    $('[data-x]').onclick = () => go('journey');
    $('[data-prev]').onclick = () => { i--; draw(); scrollTo(0, 0); };
    $('[data-next]').onclick = () => {
      const k = 'q' + (i - 1);
      if (step.t === 'quiz' && ans[k] == null) return toast(tx('اختر إجابة أولًا', 'Pick an answer first'));
      if (step.t in WRITTEN) { const n = wordsIn(step.t === 'text' ? ans[k] : ans[WRITTEN[step.t]]), mw = minW(step);
        if (mw && n < mw) { $('textarea[data-t]')?.focus(); return toast(tx(`اكتب ${N(mw)} كلمة على الأقل — كتبت ${N(n)}`, `Write at least ${mw} words — you wrote ${n}`)); }
        if (step.maxWords && n > step.maxWords) return toast(tx(`الحد الأقصى ${N(step.maxWords)} كلمة`, `Maximum ${step.maxWords} words`)); }
      i++; if (i === steps.length) submit(); else { draw(); scrollTo(0, 0); } };
  };
  const submit = () => { const a = structuredClone(ans); delete a._i;
    const qs = s.steps.map((x, k) => [x, k]).filter(([x]) => x.t === 'quiz' && x.opts?.length);
    const quiz = { ok: qs.filter(([x, k]) => a['q' + k] === x.ok).length, total: qs.length };
    db.subs = db.subs.filter(x => !(x.sid === stu.id && x.st === s.id)); const late = Math.max(lateBy(s.due), ...s.steps.map(x => lateBy(x.due)));
    db.subs.push({ id: 'sub' + Date.now(), sid: stu.id, st: s.id, status: 'sub', at: iso(new Date()), answers: a, quiz, late });
    if (a.virtue) stu.virtue = a.virtue; stu.streak++; save(); confetti(); toast(t('submitted')); summary(); };
  const summary = () => { const sb = subOf(stu.id, s.id), crit = criteria(s.track);
    stuShell(`<main class="stack-lg narrow"><button class="row small link" data-back>${backI()} ${t('journey')}</button>
    <section class="card hero stack"><span class="chip o" style="align-self:flex-start">${tx('المحطة', 'Station')} ${N(s.n)}</span><h1>${esc(L(s))}</h1><div class="row wrap">${stChip(sb?.status || st)}${lateChip(sb?.late)}${sb?.status === 'ok' && sb.grade != null ? `<span class="chip o">${I('star')} ${t('gradeOf')}: ${N(sb.grade)}/${N(s.points || 10)}</span>` : ''}</div></section>
    ${sb?.quiz?.total ? `<section class="card row between"><b>${tx('أسئلة الفهم', 'Quiz')}</b><span class="chip">${N(sb.quiz.ok)}/${N(sb.quiz.total)}</span></section>` : ''}
    ${sb?.status === 'ok' || sb?.status === 'back' ? `<section class="card stack"><h3>${t('feedback')}</h3>${crit.map(r => `<div class="hbar"><span class="small">${esc(r.ar)}</span><div class="bar"><i style="width:${(sb.rubric?.[r.id] || 0) * 25}%"></i></div><b class="small">${N(sb.rubric?.[r.id] || 0)}/${N(4)}</b></div>`).join('')}
      <div class="paper">${esc(sb.comment || '')}</div></section>` : ''}
    ${sb?.answers?.mission ? `<section class="card stack"><h3>${tx('رسالتي في الحياة', 'My life mission')}</h3><div class="paper" style="font-size:18px">${esc(sb.answers.mission)}</div></section>` : ''}
    ${sb?.status === 'back' ? `<button class="btn o block" data-edit>${tx('عدّل وأعد التسليم', 'Edit & resubmit')}</button>` : ''}</main>`, 'journey');
    $('[data-back]').onclick = () => go('journey');
    $('[data-edit]') && ($('[data-edit]').onclick = () => { db.subs = db.subs.filter(x => x !== sb); i = 1; save(); draw(); });
  };
  draw();
}
const WRITTEN = { text: null, scale: 'scaleWhy', self: 'scaleWhy', pillars: 'missing', mission: 'mission' };
const minW = (step) => step.t in WRITTEN ? (step.minWords ?? 50) : 0;
const wordsIn = (v) => String(v || '').trim().split(/\s+/).filter(Boolean).length;
const ytId = (u) => (String(u || '').match(/(?:youtu\.be\/|v=|embed\/|shorts\/)([\w-]{11})/) || [])[1];
function renderStep(step, box, ans, stu, s, k) {
  const upd = () => save(), head = (txt) => `<h2 style="margin:4px 0 6px">${esc(txt)}</h2>`, opt = (o) => AR() ? o[0] : (o[1] || o[0]);
  const again = () => renderStep(step, box, ans, stu, s, k);
  switch (step.t) {
    case 'goals': box.innerHTML = `<section class="card hero stack"><h1>${esc(L(s))}</h1><p class="muted">${tx('خذ نفسًا عميقًا. لا توجد إجابة خاطئة حين تكتب عن نفسك — الخطأ الوحيد ألّا تكون صادقًا.', "Take a breath. There's no wrong answer when you write about yourself — only not being honest.")}</p></section>
      ${(s.goalsAr || []).length ? `<section class="card stack"><h3>${t('goals')}</h3>${(AR() || !s.goalsEn?.length ? s.goalsAr : s.goalsEn).map(g => `<p class="row" style="align-items:flex-start">${I('target', 'width=18 style="flex:none;margin-top:4px;color:var(--o2)"')} ${esc(g)}</p>`).join('')}</section>` : ''}
      <p class="small muted">${t('saved')} · ${tx('درجة المحطة', 'Station points')}: ${N(s.points || 10)} · ${tx('عدد المهام', 'Tasks')}: ${N(s.steps.length)}</p>`; break;
    case 'video': { const yid = ytId(step.url); if (!step.driveId && /drive\.google\.com/.test(step.url || '')) step = { ...step, driveId: (step.url.match(/\/d\/([\w-]{20,})/) || [])[1] };
      box.innerHTML = `${head(L(step))}${step.driveId ? `<div class="video" style="padding:0;overflow:hidden"><iframe src="https://drive.google.com/file/d/${esc(step.driveId)}/preview" allow="autoplay" allowfullscreen style="width:100%;height:100%;border:0"></iframe></div>`
        : step.videoId ? `<div class="video" style="padding:0;overflow:hidden;background:#000"><video controls playsinline preload="metadata" style="width:100%;height:100%" data-vid></video></div>`
        : yid ? `<div class="video" style="padding:0;overflow:hidden"><iframe src="https://www.youtube-nocookie.com/embed/${yid}?rel=0&modestbranding=1&playsinline=1" title="video" allow="accelerometer; encrypted-media; picture-in-picture" allowfullscreen style="width:100%;height:100%;border:0"></iframe></div>`
        : `<div class="video"><div class="stack">${I('play', 'width=46 height=46 style="margin:auto"')}<p>${t('videoNote')}</p></div></div>`}<button class="btn ghost block" data-w>${ans[k] ? I('check') + ' ' : ''}${t('watched')}</button>`;
      if (step.videoId) Q.idb.get('vid_' + step.videoId).then(b => { const v = $('[data-vid]', box); if (b && v) v.src = URL.createObjectURL(b); else if (v) v.parentElement.innerHTML = `<p style="color:#fff;padding:20px">${tx('الفيديو محفوظ على جهاز قائد المشروع فقط في وضع العرض.', 'In demo mode this video is stored only on the lead’s device.')}</p>`; });
      $('[data-w]', box).onclick = () => { ans[k] = true; upd(); again(); }; break; }
    case 'quiz': box.innerHTML = `${head(L(step))}<p class="tiny muted">${tx('إجابتك الأولى هي التي تُحسب — فكّر قبل أن تختار.', 'Your first answer counts — think before you tap.')}</p>${step.opts.map((o, j) => `<button class="opt ${ans[k] != null ? (j === step.ok ? 'ok' : j === ans[k] ? 'no' : '') : ''}" data-j="${j}">${esc(opt(o))}</button>`).join('')}
      ${ans[k] != null ? `<div class="explain"><b>${ans[k] === step.ok ? t('correct') : t('notQuite')}</b> ${esc(L(step, 'why'))}</div>` : ''}`;
      $$('[data-j]', box).forEach(b => b.onclick = () => { if (ans[k] != null) return; ans[k] = +b.dataset.j; if (ans[k] === step.ok) confetti(); upd(); again(); }); break;
    case 'scale': case 'self': box.innerHTML = `${head(L(step))}<div class="scale">${Array.from({ length: 10 }, (_, j) => `<button class="${ans.scale === j + 1 ? 'on' : ''}" data-v="${j + 1}">${N(j + 1)}</button>`).join('')}</div>
      <div class="row between tiny muted"><span>${tx('قليلًا', 'A little')}</span><span>${tx('جدًّا', 'Very')}</span></div>
      <label class="field"><span>${t('why')}</span><textarea data-t placeholder="${t('writeHere')}">${esc(ans.scaleWhy || '')}</textarea></label>`;
      $$('[data-v]', box).forEach(b => b.onclick = () => { ans.scale = +b.dataset.v; upd(); $$('[data-v]', box).forEach(x => x.classList.toggle('on', x === b)); });
      $('[data-t]', box).oninput = (e) => { ans.scaleWhy = e.target.value; upd(); }; break;
    case 'pillars': ans.pillars ||= []; box.innerHTML = `${head(L(step))}<div class="ltr-row">${Q.OMAR.map(o => `<button class="pill ${ans.pillars.includes(o.k) ? 'on' : ''}" style="--c:${o.c}" data-p="${o.k}"><b style="color:${o.c}">${o.k}</b> <span>${esc(L(o))}</span></button>`).join('')}</div>
      <label class="field"><span>${tx('أيّ ركن ينقصك؟ وكيف تقوّيه؟', 'Which pillar is missing? How will you grow it?')}</span><textarea data-t placeholder="${t('writeHere')}">${esc(ans.missing || '')}</textarea></label>`;
      $$('[data-p]', box).forEach(b => b.onclick = () => { const p = b.dataset.p; ans.pillars = ans.pillars.includes(p) ? ans.pillars.filter(x => x !== p) : [...ans.pillars, p]; b.classList.toggle('on'); upd(); });
      $('[data-t]', box).oninput = (e) => { ans.missing = e.target.value; upd(); }; break;
    case 'text': { const mw0 = minW(step); const lim = [mw0 && tx(`على الأقل ${N(mw0)} كلمة`, `at least ${mw0} words`), step.maxWords && tx(`وحد أقصى ${N(step.maxWords)}`, `max ${step.maxWords}`)].filter(Boolean).join(' ');
      box.innerHTML = `${head(L(step))}<textarea data-t placeholder="${t('writeHere')}" style="min-height:220px">${esc(ans[k] || '')}</textarea><div class="wc"><div class="bar"><i data-cb></i></div><p class="tiny muted"><span data-c></span>${lim ? ' · ' + lim : ''}</p></div>`;
      const ta = $('[data-t]', box), c = $('[data-c]', box), cb = $('[data-cb]', box), cnt = () => { const n = ta.value.trim().split(/\s+/).filter(Boolean).length; c.textContent = tx('عدد الكلمات: ', 'Words: ') + N(n);
        c.style.color = mw0 && n < mw0 ? 'var(--o2)' : 'var(--g)'; cb.style.width = Math.min(100, mw0 ? n / mw0 * 100 : 100) + '%'; };
      cnt(); ta.oninput = () => { ans[k] = ta.value; cnt(); upd(); }; break; }
    case 'mission': ans.mission ??= L(step, 'draft'); box.innerHTML = `${head(L(step))}<p class="small muted">${tx('هذه مسودّة لتبدأ منها. غيّر فيها حتى تصبح رسالتك أنت.', 'A draft to start from. Change it until it is truly yours.')}</p><div class="paper"><textarea data-t style="border:0;background:transparent;font-size:19px;min-height:150px">${esc(ans.mission)}</textarea></div>`;
      $('[data-t]', box).oninput = (e) => { ans.mission = e.target.value; upd(); }; break;
    case 'upload': { const mine = db.files.filter(f => f.sid === stu.id && f.st === s.id);
      box.innerHTML = `${head(L(step))}${dropZone()}<p class="tiny muted">${t('filesTo', { p: drivePath(stu, s) })}</p><div class="list">${mine.map(fileRow).join('')}</div>`;
      bindDrop(box, stu, () => s.id, again); break; }
    case 'cards': box.innerHTML = `${head(L(step))}${omarCards()}`; $$('.flip', box).forEach(f => f.onclick = () => f.classList.toggle('on')); break;
    case 'cards-virtues': box.innerHTML = `${head(L(step))}${Q.VIRTUES.map(v => `<details class="card flat"><summary>${esc(v.ar)} — ${esc(v.people)}</summary><p class="small"><b>${tx('لغةً', 'Literally')}:</b> ${esc(v.lugha)}</p><p class="small"><b>${tx('اصطلاحًا', 'Meaning')}:</b> ${esc(v.istilah)}</p>
      <p class="tiny muted">${tx('آيات الحب', 'Love verses')}: ${v.love.map(a => esc(Q.rangeLabel(a))).join(' · ')}</p><a class="small link" href="#quran-${v.ayah.replace(':', '-')}">${I('book', 'width=15')} ${tx('استمع للآية', 'Listen')}</a></details>`).join('')}`; break;
    case 'recite': { const key = step.ayah === 'virtue' || !step.ayah ? virtue(stu.virtue).ayah : Q.expandAyat([step.ayah])[0] || '2:195';
      box.innerHTML = `${head(L(step))}<div class="mushaf"><p class="ayah" data-a></p></div><a class="btn o block" href="#quran-${key.replace(':', '-')}">${I('book')} ${t('q_title')}</a>`;
      Q.Quran.fill($('[data-a]', box), key); break; }
    case 'choose-team': box.innerHTML = `${head(L(step))}${Q.TEAMS.map(tm => `<button class="opt ${(ans.team || stu.team) === tm.id ? 'ok' : ''}" data-tm="${tm.id}"><b style="color:${tm.color}">${esc(L(tm))}</b><span class="small muted" style="display:block;font-weight:400">${esc(L(tm, 'mission'))}</span></button>`).join('')}`;
      $$('[data-tm]', box).forEach(b => b.onclick = () => { ans.team = b.dataset.tm; upd(); again(); }); break;
    case 'choose-virtue': box.innerHTML = `${head(L(step))}<div>${Q.VIRTUES.map(v => `<button class="pill ${(ans.virtue || stu.virtue) === v.id ? 'on' : ''}" style="--c:var(--g)" data-v="${v.id}">${esc(v.ar)}</button>`).join('')}</div>`;
      $$('[data-v]', box).forEach(b => b.onclick = () => { ans.virtue = b.dataset.v; upd(); again(); }); break;
    case 'challenge': box.innerHTML = `${head(L(step))}<p class="small muted">${tx('التحديات الشهرية لها قسم خاص في التطبيق.', 'Monthly challenges have their own section.')}</p><a class="btn o block" href="#challenges">${I('flame')} ${t('challenges')}</a>`; break;
    default: box.innerHTML = head(L(step));
  }
}
const drivePath = (stu, s) => `Qualities / ${L(team(stu.team))} / ${stu.name}${s ? ' / ' + tx('المحطة ', 'Station ') + N(s.n) : ''}`;
const dropZone = () => LIVE ? `<a class="drop" href="#" data-up>${I('upload')}<b>${tx('ارفع إلى درايف المدرسة', 'Upload to the school Drive')}</b><span class="tiny">${Q.api.drive ? tx('تُفتح صفحة جوجل — ادخل بحساب المدرسة، ثم ارجع هنا', 'A Google page opens — use your school account, then come back') : tx('الرفع يُفعَّل قريبًا', 'Uploads open soon')}</span></a>` : `<label class="drop">${I('upload')}<b>${t('uploadHint')}</b><span class="tiny">JPG · PNG · MP4 · PDF · DOCX · MP3</span><input type="file" multiple hidden accept="image/*,video/*,audio/*,.pdf,.doc,.docx,.ppt,.pptx"></label>`;
const fileRow = (f) => `<div><span class="badge">${I(f.type.startsWith('image') ? 'sun' : f.type.startsWith('audio') ? 'mic' : f.type.startsWith('video') ? 'play' : 'file')}</span><span class="grow"><b class="small" style="display:block;overflow-wrap:anywhere">${esc(f.name)}</b><span class="tiny muted">${(f.size / 1024 / 1024).toFixed(1)} MB · ${esc(f.at)}${f.st && station(f.st) ? ' · ' + tx('المحطة ', 'Station ') + N(station(f.st).n) : ''}</span> ${lateChip(f.late)}</span>${f.url?.startsWith('blob:') ? `<audio controls src="${f.url}" style="height:34px;max-width:150px"></audio>` : f.rec ? `<button class="btn ghost sm" data-recplay="${f.rec}">${I('play')}</button>` : f.url ? `<a class="chip" href="${esc(f.url)}" target="_blank" rel="noopener">${I('drive')} ${tx('افتح', 'Open')}</a>` : `<span class="chip">${I('drive')} Drive</span>`}</div>`;
function bindDrop(box, stu, stId, after) {
  if (LIVE) { const a = $('[data-up]', box); if (a) a.onclick = (e) => { e.preventDefault(); if (inPreview()) return; if (!Q.api.drive) return toast(tx('الرفع يُفعَّل قريبًا', 'Uploads open soon')); open(Q.api.uploadUrl(station(stId())), '_blank', 'noopener'); }; return; }
  $('input[type=file]', box).onchange = async (e) => { if (inPreview()) { e.target.value = ''; return; } const sid = stId(); for (const f of e.target.files) {
    const stn = station(sid), upStep = stn?.steps.find(x => x.t === 'upload' && x.due);
    db.files.push({ id: 'f' + Date.now() + Math.random(), sid: stu.id, st: sid || 'general', name: f.name, type: f.type || 'application/octet-stream', size: f.size, at: iso(new Date()), late: lateBy(upStep?.due || stn?.due) });
    Q.api?.upload?.(f, { student: stu, team: team(stu.team), station: station(sid) }); }
    save(); toast(tx('رُفع الملف إلى درايف ✓', 'Uploaded to Drive ✓')); after(); };
}

/* ---------- Quran studio ---------- */
let player = null, recog = null;
function viewQuran(pre) {
  const stu = me(); const keys = [...new Set([...(pre ? [pre] : []), ...myVerses(stu)])];
  let mode = pre ? 'mem' : 'listen', sel = 0, level = 0, opts = { speed: 1, repeat: 1, gap: false, teacher: false }, verses = [], showText = false;
  db.listens[stu.id] ||= {}; db.recites[stu.id] ||= {}; db.reps[stu.id] ||= {};
  player?.pause(); recog?.stop(); recog = null;
  const counts = () => { const tl = $('[data-tl]'), tr = $('[data-tr]'); if (tl) tl.textContent = N(listensOf(stu.id)); if (tr) tr.textContent = N(recitesOf(stu.id)); };
  player = Q.Quran.player(st => { $$('.ayah-row').forEach((r, k) => r.classList.toggle('playing', st.playing && k === st.i)); const pb = $('[data-play]'); pb && (pb.innerHTML = I(st.playing ? 'pause' : 'play') + ' ' + t(st.playing ? 'q_pause' : 'q_play')); },
    key => { db.listens[stu.id][key] = (db.listens[stu.id][key] || 0) + 1; save(); const c = $(`[data-lc="${key}"]`); if (c) c.textContent = N(db.listens[stu.id][key]); counts(); },
    (vi, wi) => { $$('.ayah .w.cur').forEach(w => w.classList.remove('cur')); if (wi < 0) return; const el = $(`[data-vw="${vi}-${wi}"]`); if (el) { el.classList.add('cur'); const r = el.getBoundingClientRect(); if (r.top < 70 || r.bottom > innerHeight - 90) el.scrollIntoView({ block: 'center', behavior: 'smooth' }); } });
  stuShell(`<main class="stack-lg narrow"><section class="card hero stack"><h1>${t('q_title')}</h1><p class="muted">${t('q_sub')}</p>
    <div class="row wrap"><span class="chip glass">${I('play')} <b data-tl>${N(listensOf(stu.id))}</b> ${tx('مرة استماع', 'listens')}</span><span class="chip glass">${I('mic')} <b data-tr>${N(recitesOf(stu.id))}</b> ${tx('مرة تسميع', 'recitations')}</span></div></section>
  <div class="seg3" role="tablist">${['listen', 'mem', 'recite'].map(m => `<button data-m="${m}" class="${m === mode ? 'on' : ''}">${t('q_' + m)}</button>`).join('')}</div>
  <div class="row wrap" id="keys"></div><div id="qb" class="stack"><p class="muted">${t('q_loading')}</p></div>
  <p class="tiny muted" style="text-align:center">${tx('النص القرآني والتلاوة والتوقيت من Quran.com (مؤسسة القرآن) — تلاوة الشيخ محمود خليل الحصري من QuranicAudio.com.', 'Quran text, recitation and word timings from Quran.com (Quran Foundation) — Al-Husary audio via QuranicAudio.com.')}</p></main>`, 'quran');
  $$('[data-m]').forEach(b => b.onclick = () => { mode = b.dataset.m; $$('[data-m]').forEach(x => x.classList.toggle('on', x === b)); player.pause(); recog?.stop(); recog = null; draw(); });
  Promise.all(keys.map(k => Q.Quran.text(k).catch(() => null))).then(vs => { verses = vs.filter(Boolean); if (!verses.length) { $('#qb').innerHTML = `<p class="card">${t('q_offline')}</p>`; return; } player.set(verses.map(v => v.key)); draw(); });
  const sname = (v) => v.surah;
  function keyChips() { $('#keys').innerHTML = mode === 'listen' ? '' : verses.map((v, k) => `<button class="chip ${k === sel ? 'o' : 'gray'}" data-k="${k}">${esc(AR() ? sname(v) : v.surahEn)} ${N(v.n)}</button>`).join('');
    $$('[data-k]').forEach(b => b.onclick = () => { sel = +b.dataset.k; player.pause(); recog?.stop(); recog = null; draw(); }); }
  function draw() {
    keyChips(); const qb = $('#qb'), lc = db.listens[stu.id], rc = db.recites[stu.id];
    if (mode === 'listen') {
      qb.innerHTML = `<div class="mushaf">${verses.map((v, k) => `<div class="ayah-row" data-row="${k}"><p class="ayah">${v.words.map((w, j) => `<span class="w" data-vw="${k}-${j}">${esc(w)}</span>`).join(' ')} <span class="num">${N(v.n)}</span></p>
        <p class="tiny muted row between wrap"><span>${esc(AR() ? sname(v) : v.surahEn)} ${N(v.n)}</span><span>${I('play', 'width=12')} <b data-lc="${v.key}">${N(lc[v.key] || 0)}</b> ${t('listened')} · ${I('mic', 'width=12')} ${N(rc[v.key] || 0)} ${t('recited')}</span></p></div>`).join('')}</div>
      <section class="card stack"><button class="btn block" data-play>${I('play')} ${t('q_play')}</button>
        <div class="row between wrap"><b class="small">${t('q_speed')}</b><div class="speeds">${[0.5, 0.75, 1, 1.25, 1.5].map(x => `<button data-sp="${x}" class="${opts.speed === x ? 'on' : ''}">${x}×</button>`).join('')}</div></div>
        <div class="row between"><b class="small">${t('q_repeat')}</b><div class="row"><button class="iconbtn" data-rp="-1" aria-label="-">${I('minus')}</button><b style="min-width:28px;text-align:center" data-rpv>${N(opts.repeat)}</b><button class="iconbtn" data-rp="1" aria-label="+">${I('plus')}</button></div></div>
        <div class="row between"><b class="small">${t('q_gap')}</b><button class="toggle ${opts.gap ? 'on' : ''}" data-tg="gap" aria-label="${t('q_gap')}"></button></div>
        <div class="row between"><b class="small">${t('q_teacher')}</b><button class="toggle ${opts.teacher ? 'on' : ''}" data-tg="teacher" aria-label="${t('q_teacher')}"></button></div>
        <p class="tiny muted">${tx('الكلمة التي يقرؤها الشيخ تُلوَّن أثناء التلاوة.', 'The word being recited is highlighted as you listen.')}</p></section>`;
      $('[data-play]').onclick = () => player.playing ? player.pause() : player.play();
      $$('[data-row]').forEach(r => r.onclick = () => player.play(+r.dataset.row));
      $$('[data-sp]').forEach(b => b.onclick = () => { opts.speed = +b.dataset.sp; player.opt(opts); $$('[data-sp]').forEach(x => x.classList.toggle('on', x === b)); });
      $$('[data-rp]').forEach(b => b.onclick = () => { opts.repeat = Math.min(10, Math.max(1, opts.repeat + +b.dataset.rp)); player.opt(opts); $('[data-rpv]').textContent = N(opts.repeat); });
      $$('[data-tg]').forEach(b => b.onclick = () => { opts[b.dataset.tg] = !opts[b.dataset.tg]; b.classList.toggle('on'); player.opt({ ...opts }); });
    } else if (mode === 'mem') {
      const v = verses[sel], tk = v.words, reps = db.reps[stu.id][v.key] || 0, goal = 10;
      qb.innerHTML = `<div class="seg3">${t('q_lv').map((l, k) => `<button data-lv="${k}" class="${k === level ? 'on' : ''}">${l}</button>`).join('')}</div>
      <div class="mushaf"><p class="ayah">${tk.map((w, k) => `<span class="w ${level === 2 ? 'hid' : ''}" data-w="${k}" data-vw="${sel}-${k}">${level === 1 ? esc(Q.Quran.firstLetters(w)) : esc(w)}</span>`).join(' ')} <span class="num">${N(v.n)}</span></p></div>
      <p class="tiny muted" style="text-align:center">${t('q_tapPeek')}</p>
      <section class="card row between wrap"><div class="row"><div class="ring sm" style="--p:${Math.min(100, reps / goal * 100)}"><b>${N(reps)}</b></div><div><b>${tx('عدّاد التكرار', 'Repetition counter')}</b><p class="tiny muted">${tx(`الهدف ${N(goal)} مرات لتثبيت الآية`, `Goal: ${goal} times to lock it in`)}</p></div></div><button class="btn o sm" data-rep>+${N(1)} ${tx('كرّرتها', 'Repeated')}</button></section>
      <button class="btn ghost block" data-hear>${I('play')} ${t('q_listen')}</button>
      <section class="card stack"><div class="row between wrap"><div><b>${tx('المراجعة اليومية', 'Daily review')}</b><p class="tiny muted">${(revOf(stu.id).next[v.key] || iso(Q.TODAY)) <= iso(Q.TODAY) ? tx('هذه الآية تحتاج مراجعة اليوم', 'This verse is due today') : tx('المراجعة القادمة: ', 'Next review: ') + Q.date(revOf(stu.id).next[v.key])}</p></div><button class="btn sm" data-revd>${I('check')} ${tx('راجعتها اليوم', 'Reviewed today')}</button></div>
        <div class="row between"><span class="small">${tx('تذكير يومي بالمراجعة', 'Daily review reminder')}</span><input type="time" class="input" data-rt value="${esc(revOf(stu.id).time)}" style="max-width:130px"></div></section>`;
      $$('[data-lv]').forEach(b => b.onclick = () => { level = +b.dataset.lv; draw(); });
      $$('[data-w]').forEach(w => w.onclick = () => { w.textContent = tk[+w.dataset.w]; w.classList.remove('hid'); w.classList.add('peek'); });
      $('[data-hear]').onclick = () => player.play(sel);
      $('[data-revd]').onclick = () => { markReviewed(stu, v.key); confetti(); toast(tx('أحسنت! سنذكّرك بها في موعدها ✓', "Well done! We'll remind you when it's due ✓")); const nx = dueVerses(stu).find(k => k !== v.key); if (nx) { sel = verses.findIndex(x => x.key === nx); if (sel < 0) sel = 0; } draw(); };
      $('[data-rt]').onchange = (e) => { revOf(stu.id).time = e.target.value || '19:00'; save(); toast(tx('تم ضبط التذكير ✓', 'Reminder set ✓')); if ('Notification' in window && Notification.permission === 'default') Notification.requestPermission(); };
      $('[data-rep]').onclick = () => { db.reps[stu.id][v.key] = reps + 1; save(); if (reps + 1 === goal) confetti(); draw(); };
    } else recitePane();
  }
  function recitePane() {
    const v = verses[sel], tk = v.words, clean = Q.Quran.words(v.clean), useClean = clean.length === tk.length, qb = $('#qb');
    qb.innerHTML = `<div class="mushaf"><div class="row between" style="margin-bottom:8px"><span class="tiny muted">${tx('أظهر نص الآية', 'Show the verse text')}</span><button class="toggle ${showText ? 'on' : ''}" data-show aria-label="show"></button></div>
      <p class="ayah" data-rv>${tk.map((w, k) => `<span class="w ${showText ? '' : 'hid'}" data-w="${k}">${esc(w)}</span>`).join(' ')} <span class="num">${N(v.n)}</span></p>
      <p class="tiny muted">${I('mic', 'width=12')} ${tx('سمّعت هذه الآية', 'You recited this verse')} <b data-rcv>${N(db.recites[stu.id][v.key] || 0)}</b> ${tx('مرة', 'times')}</p></div>
      <section class="card stack" style="text-align:center">
        <button class="mic" data-mic aria-label="${t('q_mic')}">${I('mic')}</button><b data-ms>${Q.Quran.hasSR ? t('q_mic') : tx('التسميع الصوتي غير مدعوم في هذا المتصفح', 'Voice checking is not supported in this browser')}</b>
        <button class="btn red sm hide" data-stop style="margin:auto">${I('x')} ${tx('إيقاف', 'Stop')}</button>
        <div class="heard hide" data-hbox><span class="tiny muted">${tx('ما سمعته:', 'What I heard:')}</span><p data-heard></p></div>
        <p class="small" data-err style="color:var(--red)"></p>
        <p class="tiny muted">${t('q_note')}</p></section>
      <section class="card stack"><div class="row between"><div><b>${tx('سجّل تلاوتك للمشرف', 'Record for your supervisor')}</b><p class="tiny muted">${tx('ليستمع إليها ويقيّم التجويد', 'So they can grade your tajweed')}</p></div><button class="btn ghost sm" data-rec>${I('mic')} ${tx('سجّل', 'Record')}</button></div></section>`;
    const paint = (heard, final) => { const res = Q.Quran.check(useClean ? clean.join(' ') : tk.join(' '), heard); let got = 0;
      $$('[data-w]').forEach((w, k) => { w.classList.remove('hid', 'ok', 'no'); if (res[k]) { w.classList.add('ok'); got++; } else if (final) w.classList.add('no'); else if (!showText) w.classList.add('hid'); });
      return got; };
    $('[data-show]').onclick = () => { showText = !showText; recitePane(); };
    const setLive = (on) => { $('[data-mic]').classList.toggle('live', on); $('[data-stop]').classList.toggle('hide', !on); if (on) $('[data-ms]').textContent = t('q_listening'); };
    const finish = (final) => { setLive(false); recog = null; if (!final) { $('[data-ms]').textContent = tx('لم أسمع شيئًا — جرّب مرة أخرى بصوت أوضح.', "I didn't catch anything — try again a bit louder."); return; }
      const got = paint(final, true); $('[data-ms]').textContent = t('q_score', { a: N(got), b: N(tk.length) });
      db.recites[stu.id][v.key] = (db.recites[stu.id][v.key] || 0) + 1; save(); $('[data-rcv]').textContent = N(db.recites[stu.id][v.key]); counts(); if (got / tk.length >= .9) confetti(); };
    $('[data-mic]').onclick = () => {
      if (!Q.Quran.hasSR) return;
      if (recog) { recog.stop(); return; }
      $('[data-err]').textContent = ''; $('[data-hbox]').classList.remove('hide'); $('[data-heard]').textContent = '…';
      $$('[data-w]').forEach(w => { w.className = 'w' + (showText ? '' : ' hid'); });
      setLive(true);
      recog = Q.Quran.listen(txt => { $('[data-heard]').textContent = txt; paint(txt, false); }, finish, (err) => {
        setLive(false); recog = null;
        $('[data-err]').textContent = err === 'not-allowed' ? tx('اسمح للتطبيق باستخدام الميكروفون (إعدادات Safari ← الميكروفون).', 'Allow microphone access in your browser settings.')
          : err === 'service-not-allowed' ? tx('على الآيفون: الإعدادات ← عام ← لوحة المفاتيح ← فعّل «الإملاء»، ثم أعد المحاولة.', 'On iPhone: Settings → General → Keyboard → turn on Dictation, then try again.')
          : err === 'network' ? tx('التسميع يحتاج اتصالًا بالإنترنت.', 'Voice checking needs an internet connection.') : tx('تعذّر تشغيل التسميع: ', 'Could not start: ') + err; });
    };
    $('[data-stop]').onclick = () => recog?.stop();
    let rec = null;
    $('[data-rec]').onclick = async (e) => { const b = e.currentTarget;
      if (rec) { const blob = await rec.stop(); rec = null; b.innerHTML = I('mic') + ' ' + tx('سجّل', 'Record'); b.classList.remove('red');
        const rf = { id: 'r' + Date.now(), sid: stu.id, st: 'quran', name: `${tx('تسميع', 'Recitation')} ${sname(v)} ${v.n}.webm`, type: 'audio/webm', size: blob.size, at: iso(new Date()), url: URL.createObjectURL(blob) };
        if (inPreview()) return; if (LIVE) { const rid = await Q.api.recAdd(blob, rf.name).catch(() => null); if (!rid) return toast(tx('تعذّر إرسال التسجيل — حاول مرة أخرى', 'Could not send the recording — try again')); rf.rec = rid; }
        db.files.push(rf);
        Q.api?.upload?.(blob, { student: stu, team: team(stu.team), station: null, name: `recite-${v.key}.webm` }); save(); toast(t('q_rec')); return; }
      if (recog) recog.stop();
      try { rec = await Q.Quran.recorder(); } catch { rec = null; }
      if (!rec) return toast(tx('لا يمكن التسجيل — اسمح بالميكروفون.', 'Cannot record — allow the microphone.'));
      b.innerHTML = I('x') + ' ' + tx('إيقاف وإرسال', 'Stop & send'); b.classList.add('red'); };
  }
}

/* ---------- portfolio & team ---------- */
/* ---------- resource library ---------- */
const libIcon = { pdf: 'file', video: 'play', sheet: 'grid', web: 'globe' };
const driveUrl = (id, preview) => `https://drive.google.com/file/d/${id}/${preview ? 'preview' : 'view'}`;
function viewLibrary() {
  const L2 = db.library || Q.LIBRARY;
  stuShell(`<main class="stack-lg dgrid"><section class="card hero stack span2"><span class="badge" style="background:#ffffff22;color:#fff">${I('search')}</span><h1>${tx('مكتبة المصادر', 'Resource library')}</h1><p class="muted">${tx('كل ما تحتاجه لبحثك في مكان واحد. تأكد دائمًا من صحة الحديث قبل أن تكتبه، واكتب مصدر كل معلومة.', 'Everything for your research in one place. Always check a hadith before you write it, and cite every source.')}</p></section>
  ${L2.map(c => `<section class="card stack"><h3>${I(c.icon, 'width=18 style="vertical-align:-3px;color:var(--o2)"')} ${esc(AR() ? c.ar : c.en || c.ar)}</h3><div class="list">${c.items.map((x, j) => `<button data-li="${c.id}|${j}"><span class="badge">${I(libIcon[x.type] || 'file')}</span><span class="grow"><b class="small" style="display:block">${esc(x.t)}</b><span class="tiny muted">${esc(x.d || '')}</span></span>${x.type === 'web' ? I('share', 'width=16') : chev(16)}</button>`).join('')}</div></section>`).join('')}
  <section class="card stack span2"><h3>${I('sparkle', 'width=18 style="vertical-align:-3px;color:var(--o2)"')} ${tx('معاني الصفات السبع', 'The seven virtues')}</h3>${Q.VIRTUES.map(v => `<details class="card flat"><summary>${esc(v.ar)} — ${esc(v.people)}</summary><p class="small"><b>${tx('لغةً', 'Literally')}:</b> ${esc(v.lugha)}</p><p class="small"><b>${tx('اصطلاحًا', 'Meaning')}:</b> ${esc(v.istilah)}</p><p class="tiny muted">${tx('آيات الحب', 'Love verses')}: ${v.love.map(a => `<a class="link" href="#quran-${a.replace(':', '-')}">${esc(Q.rangeLabel(a))}</a>`).join(' · ')}</p></details>`).join('')}</section></main>`, 'library');
  $$('[data-li]').forEach(b => b.onclick = () => { const [cid, j] = b.dataset.li.split('|'), x = L2.find(c => c.id === cid).items[+j];
    if (x.type === 'web' || !x.drive) return open(x.url, '_blank', 'noopener');
    sheet(`<div class="stack"><div class="row between"><h3>${esc(x.t)}</h3><button class="iconbtn" data-close>${I('x')}</button></div><div style="position:relative;width:100%;aspect-ratio:${x.type === 'video' ? '16/9' : '3/4'};max-height:72dvh;border-radius:14px;overflow:hidden;background:#eee"><iframe src="${driveUrl(x.drive, true)}" allow="autoplay" allowfullscreen style="position:absolute;inset:0;width:100%;height:100%;border:0"></iframe></div>
      <a class="btn ghost block" href="${driveUrl(x.drive)}" target="_blank" rel="noopener">${I('drive')} ${tx('افتح في درايف', 'Open in Drive')}</a></div>`, null, true); });
}
function viewPortfolio() {
  const stu = me(), mine = db.files.filter(f => f.sid === stu.id);
  const needed = myStations(stu).filter(s => ['open', 'draft', 'back'].includes(status(stu, s)) && s.steps.some(x => x.t === 'upload') && !db.files.some(f => f.sid === stu.id && f.st === s.id));
  stuShell(`<main class="stack-lg dgrid"><section class="card hero stack span2"><h1>${t('myFiles')}</h1><p class="muted">${t('filesTo', { p: drivePath(stu) })}</p><a class="btn o sm" href="#library" style="align-self:flex-start">${I('search')} ${tx('مكتبة المصادر', 'Resource library')}</a></section>
  ${needed.length ? `<section class="card stack span2"><h3>${tx('مطلوب منك رفعه', 'Waiting for your upload')}</h3>${needed.map(s => `<a class="row between link" href="#station-${s.id}"><span class="row">${I(s.icon, 'width=18')} ${esc(L(s))}</span>${chev()}</a>`).join('')}</section>` : ''}
  <section class="stack"><h3>${t('uploadNew')}</h3><label class="field"><span>${t('stations')}</span><select id="pst">${myStations(stu).map(s => `<option value="${s.id}">${N(s.n)} · ${esc(L(s))}</option>`).join('')}</select></label><div id="dz">${dropZone()}</div></section>
  <section class="card"><h3>${t('myFiles')}</h3><div class="list">${mine.length ? mine.slice().reverse().map(fileRow).join('') : `<p class="muted">${t('noFiles')}</p>`}</div></section></main>`, 'portfolio');
  bindDrop($('#dz'), stu, () => $('#pst').value, viewPortfolio);
}
const BADGES = [
  ['star', 'أول محطة', 'First station', 'أتممت أول محطة واعتمدها مشرفك.', 'Your first station was approved.', (s) => db.subs.some(x => x.sid === s.id && x.status === 'ok')],
  ['flame', '٧ أيام متتالية', '7-day streak', 'فتحت التطبيق وعملت شيئًا ٧ أيام متتالية — الاستمرار سرّ النجاح.', 'You showed up 7 days in a row — consistency wins.', (s) => s.streak >= 7],
  ['book', 'صوت الإحسان', 'Voice of Ihsan', 'سمّعت آية بصوتك لأول مرة.', 'You recited a verse aloud for the first time.', (s) => recitesOf(s.id) > 0],
  ['heart', 'قلب ممتن', 'Grateful heart', 'سجّلت مشاعرك في «كيف قلبك اليوم؟».', 'You checked in with “How is your heart today?”.', (s) => db.moods.some(m => m.sid === s.id && m.mine)],
  ['users', 'روح الفريق', 'Team spirit', 'وصل فريقك إلى نصف الرحلة معًا.', 'Your team reached the halfway point together.', (s) => teamPct(s.team) >= 50],
  ['sparkle', 'حافظ الآيات', 'Verse keeper', 'كرّرت آية ١٠ مرات أو استمعت ٣٠ مرة.', 'You repeated a verse 10 times or listened 30 times.', (s) => Object.values(db.reps[s.id] || {}).some(n => n >= 10) || listensOf(s.id) >= 30]
];
function teamPct(tid) { const m = db.students.filter(s => s.team === tid); return Math.round(m.reduce((a, s) => a + db.subs.filter(x => x.sid === s.id && x.status === 'ok').length, 0) / Math.max(1, m.length * (sharedSt().length + trackSt(tid).length)) * 100); }
function honorBoard(kind, list = db.students) {
  const rows = list.map(s => ({ s, v: kind === 'grades' ? gradeSum(s.id) : listensOf(s.id) + recitesOf(s.id) * 3 })).filter(x => x.v > 0).sort((a, b) => b.v - a.v).slice(0, 5);
  return rows.length ? `<div class="list">${rows.map((x, i) => `<div><span class="rank r${i + 1}">${N(i + 1)}</span><span class="grow"><b class="small">${esc(x.s.name)}</b><span class="tiny muted" style="display:block">${esc(L(team(x.s.team)))}</span></span><b>${N(x.v)}</b></div>`).join('')}</div>` : `<p class="muted small">${tx('ابدأ الرحلة لتظهر هنا!', 'Start your journey to appear here!')}</p>`;
}
const honorCard = (list) => `<section class="card stack"><h3>${I('star', 'width=18 style="vertical-align:-3px;color:var(--o2)"')} ${t('honor')}</h3>${tabsBar([['grades', t('topGrades')], ['readers', t('topReaders')]], 'grades', 'hb')}<div class="hbx">${honorBoard('grades', list)}</div></section>`;
const bindHonor = (scope = document, list) => $$('[data-hb]', scope).forEach(b => b.onclick = () => { const card = b.closest('.card'); $$('[data-hb]', card).forEach(x => x.classList.toggle('on', x === b)); $('.hbx', card).innerHTML = honorBoard(b.dataset.hb, list); });
function viewTeam() {
  const stu = me(), tm = team(stu.team), mates = db.students.filter(s => s.team === tm.id), tp = teamPct(tm.id);
  stuShell(`<main class="stack-lg dgrid"><section class="card hero stack span2" style="background-color:${tm.color}"><span class="badge" style="background:#ffffff22;color:#fff">${I(tm.icon)}</span><h1>${esc(L(tm))}</h1><p class="muted">${esc(L(tm, 'mission'))}</p>
    <div><div class="row between small"><span>${t('teamProg')}</span><b>${pct(tp)}</b></div><div class="bar"><i style="width:${tp}%"></i></div></div></section>
  <section class="card"><h3>${t('members')}</h3><div class="list">${mates.map(s => `<div><span class="av" style="background:${tm.color}">${esc(initials(s.name))}</span><span class="grow"><b class="small">${esc(s.name)}${s.id === stu.id ? tx(' (أنت)', ' (you)') : ''}</b><span class="tiny muted" style="display:block">${esc(virtue(s.virtue).ar)}</span></span><span class="chip o">${I('flame')} ${N(s.streak)}</span></div>`).join('')}</div></section>
  ${honorCard()}
  <section class="stack span2"><div class="row between"><h3>${t('badges')}</h3><span class="tiny muted">${tx('اضغط على الوسام لتعرف معناه', 'Tap a badge to see what it means')}</span></div><div class="badges">${BADGES.map(([ic, ar, en, , , test], i) => { const on = test(stu);
    return `<button class="card flat bdg ${on ? 'on' : ''}" data-bd="${i}"><span class="badge">${I(ic)}</span><b class="tiny">${AR() ? ar : en}</b></button>`; }).join('')}</div></section></main>`, 'team');
  bindHonor();
  $$('[data-bd]').forEach(b => b.onclick = () => { const [ic, ar, en, dAr, dEn, test] = BADGES[+b.dataset.bd], on = test(stu);
    sheet(`<div class="stack" style="text-align:center"><span class="badge" style="margin:auto;width:64px;height:64px;${on ? 'background:var(--o3);color:var(--o2)' : ''}">${I(ic)}</span><h2>${AR() ? ar : en}</h2><p>${AR() ? dAr : dEn}</p><span class="chip ${on ? '' : 'gray'}" style="margin:auto">${on ? tx('حصلت عليه ✓', 'Earned ✓') : tx('لم تحصل عليه بعد', 'Not earned yet')}</span><button class="btn block" data-close>OK</button></div>`); });
}

/* ---------------- help & install ---------------- */
const HELP = {
  student: [['كيف أدخل؟', 'باسم المستخدم (أو بريدك المدرسي) وكلمة المرور التي وصلتك. غيّر كلمة المرور من زر القفل 🔒 أعلى الشاشة.'],
    ['كيف أحل محطة؟', 'من «رحلتي» افتح المحطة المتاحة. كل محطة فيها عدة مهام، كل مهمة في صفحة، وكل ما تكتبه يُحفظ تلقائيًا. الإجابة المكتوبة لا تقل عن ٥٠ كلمة. في النهاية اضغط «سلّم للمشرف».'],
    ['ماذا لو تأخرت؟', 'لكل محطة موعد تسليم يظهر تحتها، ونذكّرك قبله بيومين وفي يومه. إن سلّمت بعده يُكتب للمشرف «متأخر».'],
    ['التقييم الذاتي (المرآة)', 'تقيّم نفسك في صفتك ٣ مرات: في بداية المشروع، وفي منتصف الرحلة، وفي نهايتها — لترى كيف تغيّرت. يظهر لك زر في الرئيسية حين يحين موعده.'],
    ['كيف أحفظ الآيات؟', 'من «القرآن»: استمع للحصري والكلمة تُضاء أثناء التلاوة، ثم «احفظ» مع عدّاد التكرار، ثم «سمّع» بالميكروفون. ونذكّرك كل يوم بمراجعة آياتك.'],
    ['التسميع لا يسمعني على الآيفون', 'فعّل «الإملاء»: الإعدادات ← عام ← لوحة المفاتيح ← تفعيل الإملاء، واسمح لـ Safari بالميكروفون.'],
    ['التحديات الشهرية', 'كل يوم لوّن دائرة كل عبادة أديتها، ولكل أسبوع تحدٍّ جديد، وفي آخر الشهر حصادك وشهادة البطل.'],
    ['كيف أرفع أعمالي؟', 'من مهمة الرفع أو «أعمالي» تُفتح صفحة جوجل — ادخل بحسابك المدرسي واختر الملفات، فتُحفظ في مجلدك ويراها مشرفك.'],
    ['أين المصادر؟', 'من تبويب «المصادر»: كتيّبات المشروع، كيف توثّق مصادرك، ومواقع موثوقة للقرآن والحديث.'],
    ['نسيت كلمة المرور', 'اضغط «نسيت كلمة المرور؟» في صفحة الدخول، فيصل طلبك لقائد المشروع.']],
  sup: [['ماذا أرى؟', 'طلاب مجموعتك فقط: تسليماتهم، درجاتهم، القرآن، التحديات والتقييم الذاتي.'],
    ['كيف أقيّم محطة؟', 'من «بانتظار التقييم» افتح التسليم، اقرأ الإجابات، أعطِ كل معيار من ١ إلى ٤ (المعايير من مؤشرات أداء الفريق)، تظهر درجة مقترحة، اكتب ملاحظة ثم «اعتمد» أو «أعِد للتعديل».'],
    ['التسليم المتأخر', 'أي تسليم بعد موعده عليه علامة حمراء «متأخر X يوم» في الصندوق وصفحة التقييم.'],
    ['لوحتي', 'نظرة على كل طالب: المحطات، الدرجات، الاستماع والتسميع، المراجعة اليومية، التحديات، والتقييم الذاتي. اضغط اسم الطالب لترى ملفه كاملًا.'],
    ['التقييم الذاتي', 'يقيّم كل طالب نفسه ٣ مرات (البداية والمنتصف والنهاية)، وترى المقارنة بينها في تبويب «التقييم الذاتي».'],
    ['ملفات الطلاب', 'مجلدات طلابك مشاركة معك على درايف المدرسة، وفيها كل ما يرفعونه.'],
    ['كلمة المرور', 'غيّرها من زر القفل 🔒. نسيتها؟ «نسيت كلمة المرور؟» في صفحة الدخول.']],
  principal: [['ماذا أرى؟', 'لوحة المشروع كاملة: المشاركة، الإنجاز، التحديات، القرآن، تقدّم كل فريق، والسعادة قبل وبعد.'],
    ['الدرجات ولوحة الشرف', 'من التبويبات أعلى اللوحة: سجل الدرجات لكل الطلاب، ولوحة الشرف لكل فريق.'],
    ['هل أحتاج لفعل شيء؟', 'لا — اللوحة للمتابعة فقط، وتتحدّث تلقائيًا كلما عمل الطلاب والمشرفون.']],
  owner: [['مهمة خاصة لطالب', 'من «المحطات» ← «مهمة لطالب»، أو من بطاقة الطالب ← «أضف مهمة خاصة بهذا الطالب». يراها هذا الطالب وحده في «رحلتي» تحت «مهام خاصة بك»، وتُسلَّم وتُقيَّم كأي محطة.'],
    ['المجموعات والمشرفون', 'من «المجموعات»: غيّر اسم المجموعة ولونها، أضف مجموعة، وانقل الطلاب والمشرفين بينها. كل مشرف يتابع كل طلاب مجموعته، فمشرفان في مجموعة واحدة يتشاركان طلابها.'],
    ['إشعار الطلاب والمشرفين 🔔', 'عند حفظ محطة جديدة أو مهمة خاصة أو تغيير موعدها، تظهر لك نافذة «إرسال إشعار»: راجع العنوان والرسالة، واختر الهاتف و/أو البريد، ثم اضغط «أرسل». يصل إشعار الهاتف فورًا لمن فعّل الإشعارات، ويُرسل البريد من بريدك خلال دقائق. يمكنك أيضًا الإعلان عن أي محطة لاحقًا من زر «إشعار» داخل المحطة.'],
    ['المساعد الذكي ✨', 'اضغط ✨ أعلى الصفحة واكتب ما تريد بكلامك. يستطيع فعل كل ما تفعله في التطبيق: إضافة طلاب ومشرفين وتعديلهم ونقلهم، عرض كلمات المرور أو تغييرها، إنشاء المحطات وأسئلتها وتعديلها ومواعيدها وترتيبها، المهام الخاصة بطالب، تقييم الأعمال واعتمادها أو إعادتها، الآيات والصفات، معايير التقييم، التحديات الشهرية، مواعيد التقييم الذاتي، المصادر، فيديو الجولة، وصلاحيات درايف. يعرض بطاقات من بيانات المنصة، ولا يغيّر شيئًا قبل أن تضغط «نفّذ» (أو «نفّذ الكل» لعدة تغييرات)، ويجيب من مصادر المشروع بالمعنى مع ذكر المصدر. زر الكتاب داخله يحدّث مصادره من درايف.'],
    ['المحطات والمواعيد', 'من «المحطات»: حدّد موعد فتح وتسليم كل محطة، اسحب ⠿ للترتيب، وعدّل المهام. لكل مهمة يمكن وضع موعد خاص.'],
    ['فيديو وأسئلة في محطة', 'في تعديل المحطة أضف مهمة «فيديو» والصق رابط يوتيوب أو رابط ملف من درايف (مجلد ٠٢)، ثم أضف بعدها مهام «اختيار من متعدد» أو «سؤال مفتوح» — تظهر للطالب بعد الفيديو مباشرة.'],
    ['آيات كل طالب', 'من «الآيات»: اختر صفة كل طالب وآياته الخاصة، وآيات مشتركة للجميع إن أردت.'],
    ['معايير التقييم', 'مؤشرات الأداء لكل مسار تصبح معايير يقيّم بها المشرفون.'],
    ['التحديات والتقييم الذاتي', 'أضف تحدي كل شهر، وحدّد مواعيد التقييم الذاتي الثلاثة (البداية، المنتصف، النهاية).'],
    ['الحسابات وكلمات المرور', 'من «الطلاب» و«المشرفون»: أضف أشخاصًا، اعرض كلمة المرور أو أنشئ جديدة، وتظهر طلبات «نسيت كلمة المرور» أعلى الصفحة.'],
    ['عرض كـ 👁', 'افتح التطبيق كما يراه أي طالب أو مشرف أو إدارة — للعرض فقط.'],
    ['المصادر والجولة', 'عدّل مكتبة المصادر وفيديو الجولة التعريفية من تبويبيهما.']]
};
function howTo(forRole) {
  const role = forRole || session?.role || 'student', roles = [['student', tx('طالب', 'Student')], ['sup', tx('مشرف', 'Supervisor')], ['principal', tx('إدارة', 'Management')], ['owner', tx('قائد المشروع', 'Leader')]];
  sheet(`<div class="stack"><div class="row between"><h2>${t('howTo')}</h2><button class="iconbtn" data-close>${I('x')}</button></div>
    ${!session ? `<div class="seg">${roles.map(([r, l]) => `<button data-hr="${r}" class="${r === role ? 'on' : ''}">${l}</button>`).join('')}</div>` : `<p class="small muted">${tx('دليل', 'Guide for')}: <b>${roleName(role)}</b></p>`}
    ${HELP[role].map(([q, a]) => `<details class="card flat"><summary>${q}</summary><p class="small muted">${a}</p></details>`).join('')}
    ${role === 'student' && session?.role === 'student' ? `<button class="btn ghost block" data-tour>${I('sparkle')} ${tx('أعد الجولة التعريفية', 'Replay the welcome tour')}</button>` : ''}<button class="btn o block" data-ins>${I('phone')} ${t('install')}</button></div>`, s => {
    $$('[data-hr]', s).forEach(b => b.onclick = () => { s.remove(); howTo(b.dataset.hr); });
    $('[data-ins]', s).onclick = () => { s.remove(); install(); };
    $('[data-tour]', s) && ($('[data-tour]', s).onclick = () => { s.remove(); if (location.hash !== '#home') { location.hash = 'home'; setTimeout(() => tour(me(), true), 500); } else tour(me(), true); }); });
}
function install() {
  if (deferredPrompt) { deferredPrompt.prompt(); deferredPrompt.userChoice.finally(() => { deferredPrompt = null; }); return; }
  const ua = navigator.userAgent, android = /Android/i.test(ua), samsung = /SamsungBrowser/i.test(ua);
  sheet(`<div class="stack"><h2>${t('install')}</h2><p class="small muted">${tx('يعمل كتطبيق حقيقي بملء الشاشة، بدون متجر تطبيقات.', 'Works like a real full-screen app — no app store needed.')}</p>
  ${!android ? `<h3>iPhone (Safari)</h3><ol class="steps-ios"><li>${tx('افتح الرابط في Safari', 'Open the link in Safari')}</li><li>${tx('اضغط زر المشاركة', 'Tap the Share button')} <span class="ios-share">${I('share', 'width=16')}</span></li><li>${tx('مرّر لأسفل واختر «إضافة إلى الشاشة الرئيسية»', 'Scroll and choose “Add to Home Screen”')}</li><li>${tx('اضغط «إضافة»', 'Tap “Add”')}</li></ol>` : ''}
  <h3>Android — Chrome</h3><ol class="steps-ios"><li>${tx('افتح الرابط في Chrome (وليس داخل واتساب)', 'Open the link in Chrome (not inside WhatsApp)')}</li><li>${tx('اضغط القائمة ⋮ أعلى يمين الشاشة', 'Tap the ⋮ menu (top right)')}</li><li>${tx('اختر «تثبيت التطبيق» أو «إضافة إلى الشاشة الرئيسية»', 'Choose “Install app” or “Add to Home screen”')}</li><li>${tx('اضغط «تثبيت»', 'Tap “Install”')}</li></ol>
  <h3>Android — Samsung Internet</h3><ol class="steps-ios"><li>${tx('اضغط القائمة ☰ أسفل الشاشة', 'Tap the ☰ menu at the bottom')}</li><li>${tx('اختر «إضافة الصفحة إلى» ← «الشاشة الرئيسية»', 'Choose “Add page to” → “Home screen”')}</li></ol>
  ${android && !samsung ? `<p class="tiny muted">${tx('إن لم يظهر خيار التثبيت، أعد تحميل الصفحة مرة واحدة ثم انتظر ثوانٍ.', 'If “Install” does not appear, reload the page once and wait a few seconds.')}</p>` : ''}<button class="btn block" data-close>OK</button></div>`);
}

/* ---------------- router ---------------- */
function go(h) { location.hash = h; }
let pushChecked = false;
function render() {
  if (!pushChecked && session && !session.viewAs && (!LIVE || liveReady)) { pushChecked = true; setTimeout(ensurePush, 1500); }
  document.documentElement.style.setProperty('--flip', AR() ? -1 : 1);
  const h = location.hash.slice(1) || '';
  if (!session || (LIVE && !liveReady) || !me()) return viewLogin();
  if (player && !h.startsWith('quran')) player.pause(); if (recog && !h.startsWith('quran')) { recog.stop(); recog = null; }
  const r = session.role;
  if (r === 'student') {
    if (h.startsWith('station-')) viewStation(h.slice(8));
    else if (h.startsWith('mirror-')) Q.V.viewMirror(h.slice(7));
    else if (h.startsWith('quran')) viewQuran(h.length > 6 ? h.slice(6).replace('-', ':') : null);
    else if (h === 'challenges') Q.V.viewChallenges();
    else if (h === 'library') viewLibrary();
    else ({ journey: viewJourney, portfolio: viewPortfolio, team: viewTeam }[h] || viewHome)();
  } else if (r === 'sup' || (r === 'owner' && h.startsWith('review'))) Q.V.viewReview(h.startsWith('review-') ? h.slice(7) : null);
  else if (r === 'principal' || (r === 'owner' && h === 'dash')) Q.V.viewDash();
  else Q.V.viewAdmin();
}
document.addEventListener('click', e => {
  if (e.target.closest('[data-pushon]')) { turnOnPush(); return; }
  if (e.target.closest('[data-pushoff]')) { try { localStorage.setItem('q_pushoff', String(Date.now())); } catch {} e.target.closest('.pushbar')?.remove(); return; }
  if (e.target.closest('[data-lang]')) setLang(AR() ? 'en' : 'ar');
  const rp = e.target.closest('[data-recplay]'); if (rp) { rp.disabled = true; Q.api.recGet(rp.dataset.recplay).then(r => { if (!r) return toast('—'); const a = new Audio(`data:${r.mime};base64,${r.data}`); a.play(); }).finally(() => { rp.disabled = false; }); }
  if (e.target.closest('[data-exitview]') || (session?.viewAs && e.target.closest('[data-logout]'))) { exitViewAs(); return; }
  if (e.target.closest('[data-viewas]')) viewAsPicker();
  if (e.target.closest('[data-ai]')) aiBox();
  if (e.target.closest('[data-logout]')) { if (LIVE) { Q.api.logout(); liveReady = false; db = baseDb(); } session = null; try { localStorage.removeItem('q_session'); sessionStorage.removeItem('q_session'); } catch {} location.hash = ''; render(); }
  if (e.target.closest('[data-howto]')) howTo();
  if (e.target.closest('[data-install]')) install();
  if (e.target.closest('[data-account]')) account();
});
addEventListener('hashchange', () => { render(); scrollTo(0, 0); });
try { const l = localStorage.getItem('q_lang'); if (l) Q.lang = l; } catch {}
document.documentElement.lang = Q.lang; document.documentElement.dir = AR() ? 'rtl' : 'ltr';

/* shared core for js/panels.js */
Q.V = Q.V || {};
const helpText = (role) => (HELP[role] || []).map(([h, b]) => `- ${h}: ${b}`).join('\n');
Q.C = { helpText, LIVE, baseDb, $, $$, esc, t, L, I, N, AR, tx, pct, root, iso, get db() { return db; }, set db(v) { db = v; }, seed, save, log, get session() { return session; }, me, ST, team, station, virtue, subOf, sharedSt, trackSt, myStations, isPersonal, personalSt,
  daysTo, lateBy, lateChip, revWeek, revStreak, initials, gradeSum, gradeMax, listensOf, recitesOf, criteria, status, stChip, toast, sheet, confetti, chev, backI, topbar, tabsBar, stuShell, tabbar, honorBoard, honorCard, bindHonor, fileRow, go, render, renderStep, teamPct };
async function refresh() { if (!LIVE || !session?.token || Q.live.pending() || document.querySelector('.scrim,.ctour') || /INPUT|TEXTAREA|SELECT/.test(document.activeElement?.tagName || '')) return;
  if (await liveLoad().catch(() => false)) render(); }
document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'visible') refresh(); });
setInterval(() => { if (session && session.role !== 'student') refresh(); }, 120000);
Q.live && (Q.live.onSaved = (ok) => { if (!ok) toast(tx('تعذّر الحفظ — تأكد من الإنترنت، سنحاول مرة أخرى.', 'Could not save — check the internet; we will retry.')); });
Q.boot = async () => {
  if (LIVE && session?.token) { root.innerHTML = `<div class="login"><div class="cover"><div class="seal" style="margin:auto"><img src="icons/gpis-logo.png" alt=""></div><h1>${t('appName')}</h1><p>…</p></div></div>`;
    try { if (!await liveLoad()) { session = null; try { localStorage.removeItem('q_session'); sessionStorage.removeItem('q_session'); } catch {} } }
    catch { root.innerHTML = `<div class="login"><div class="cover"><h1>${t('appName')}</h1><p>${tx('لا يوجد اتصال بالإنترنت', 'No internet connection')}</p><button class="btn o" onclick="location.reload()">${tx('أعد المحاولة', 'Retry')}</button></div></div>`; return; } }
  render(); if ('serviceWorker' in navigator && (location.protocol === 'https:' || location.hostname === 'localhost')) navigator.serviceWorker.register('sw.js', { updateViaCache: 'none' }).then(reg => {
    /* always run the newest version: check for an update whenever the app comes back to the screen, and reload once when a new one takes over */
    const had = !!navigator.serviceWorker.controller; let done = false;
    navigator.serviceWorker.addEventListener('controllerchange', () => { if (had && !done) { done = true; location.reload(); } });
    document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'visible') reg.update().catch(() => {}); });
    setInterval(() => reg.update().catch(() => {}), 30 * 60 * 1000);
  }).catch(() => {}); };
}
