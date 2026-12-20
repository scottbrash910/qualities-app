/* Qualities — monthly challenges, self-assessment mirrors, supervisor/owner portals, management dashboard and owner control panel. */
{
const C = Q.C;
const { $, $$, esc, t, L, I, N, AR, tx, pct, root, iso, save, log, me, ST, team, station, virtue, subOf, sharedSt, trackSt, myStations, isPersonal, personalSt, initials, gradeSum, gradeMax,
  listensOf, recitesOf, criteria, lateChip, revWeek, revStreak, toast, sheet, confetti, chev, backI, topbar, tabsBar, stuShell, honorCard, bindHonor, fileRow, go, teamPct } = C;
const D = () => C.db, S = () => C.session;
const today = () => iso(Q.TODAY);
const moodE = ['😔', '😐', '🙂', '😊', '🤩'];
const fillAyat = (scope) => $$('[data-ayah]', scope).forEach(el => el.dataset.ayah && Q.Quran.fill(el, el.dataset.ayah));
const avg = (a) => a.length ? a.reduce((x, y) => x + y, 0) / a.length : 0;
const f1 = (v) => N((+v).toFixed(1));
/* a supervisor looks after every student in their team, plus anyone assigned to them directly (co-supervision) */
const supOf = (sp, s) => !!sp && (s.sup === sp.id || (!!sp.team && s.team === sp.team));
const supsOf = (s) => D().sups.filter(sp => supOf(sp, s));
const supNames = (s) => supsOf(s).map(sp => sp.name).join(' و ') || '—';
const students = () => S().role === 'sup' ? D().students.filter(s => supOf(D().sups.find(x => x.id === S().id), s)) : D().students;

/* ===================== monthly challenges (student) ===================== */
const chList = () => D().challenges;
const chNow = () => { const d = today(), L2 = chList(); return L2.find(c => c.start <= d && d <= c.end) || L2.filter(c => c.start > d).sort((a, b) => a.start < b.start ? -1 : 1)[0] || L2.at(-1); };
const days = (a, b) => { const out = []; for (let d = new Date(a + 'T12:00'); iso(d) <= b; d.setDate(d.getDate() + 1)) out.push(iso(d)); return out; };
const chData = (sid, cid) => { const all = D().ch[sid] ||= {}; return all[cid] ||= { d: {}, wk: {}, ps: {}, ts: {}, refl: {}, goal: '' }; };
const weekOf = (c, d) => Math.max(0, c.weeks.findIndex(w => w.from <= d && d <= w.to));
const habitsOf = (c) => Q.HABITS.filter(h => c.habits.includes(h.id));
function chRate(sid, c, upto = today()) { const ds = days(c.start, c.end < upto ? c.end : upto); if (!ds.length) return 0; const d = chData(sid, c.id).d;
  return Math.round(ds.reduce((a, x) => a + (d[x] || []).length, 0) / (ds.length * habitsOf(c).length) * 100); }
const dayName = (d) => new Date(d + 'T12:00').toLocaleDateString(AR() ? 'ar-EG' : 'en-GB', { weekday: 'short' });
const dayNum = (d) => N(+d.slice(8));

Q.V = Q.V || {};
Q.V.challengeToday = (stu) => { const c = chNow(); if (!c) return '';
  const d = today(), live = c.start <= d && d <= c.end, done = (chData(stu.id, c.id).d[d] || []).length, n = habitsOf(c).length, w = c.weeks[weekOf(c, d)];
  return `<section class="card stack"><div class="row between"><div><h3>${I('flame', 'width=18 style="vertical-align:-3px;color:var(--o2)"')} ${t('challenges')}</h3><p class="small muted">${esc(live ? w?.title || c.title : c.title)}</p></div>${live ? `<div class="ring sm" style="--p:${done / n * 100}"><b>${N(done)}/${N(n)}</b></div>` : ''}</div>
    <a class="btn ${live ? 'o' : 'ghost'} block" href="#challenges">${live ? tx('لوّن دوائر اليوم', "Colour today's circles") : tx('يبدأ ', 'Starts ') + Q.date(c.start)}</a></section>`; };

let chSel = null, chDay = null;
Q.V.viewChallenges = () => {
  const stu = me(), cs = chList(); const c = cs.find(x => x.id === chSel) || chNow(); chSel = c.id;
  const d0 = today(), dd = chData(stu.id, c.id), H = habitsOf(c), started = c.start <= d0;
  const wi = weekOf(c, d0 > c.end ? c.end : d0 < c.start ? c.start : d0), w = c.weeks[wi];
  const wdays = days(w.from, w.to);
  chDay = chDay && wdays.includes(chDay) && chDay <= d0 ? chDay : (wdays.includes(d0) ? d0 : wdays.filter(x => x <= d0).at(-1) || wdays[0]);
  const ended = d0 > c.end;
  const groupTot = Object.entries(Q.HABIT_GROUPS).map(([g, ar]) => [ar, Object.values(dd.d).reduce((a, arr) => a + arr.filter(h => Q.HABITS.find(x => x.id === h)?.g === g).length, 0)]).filter(([, v], i) => H.some(h => h.g === Object.keys(Q.HABIT_GROUPS)[i]));
  const rate = chRate(stu.id, c), reflDone = c.reflection.every((_, i) => (dd.refl[i] || '').trim()) && (dd.goal || '').trim();
  stuShell(`<main class="stack-lg dgrid">
  <section class="card hero stack span2"><div class="row between wrap"><div><h1>${esc(c.title)}</h1><p class="muted">${esc(c.tagline)}</p></div>${started ? `<div class="ring" style="--p:${rate}"><b>${pct(rate)}</b></div>` : ''}</div>
    ${cs.length > 1 ? `<div class="row wrap">${cs.map(x => `<button class="chip ${x.id === c.id ? 'o' : 'glass'}" data-cs="${x.id}">${esc(x.title)}</button>`).join('')}</div>` : ''}
    <p class="tiny" style="opacity:.85">${Q.date(c.start)} — ${Q.date(c.end)}</p></section>
  <section class="card stack span2"><div class="row between"><span class="chip o">${tx('الأسبوع', 'Week')} ${N(wi + 1)}</span><span class="tiny muted">${Q.date(w.from)} — ${Q.date(w.to)}</span></div>
    <h2>${esc(w.title)}</h2>${w.ayah ? `<div class="mushaf"><p class="ayah" style="font-size:24px" data-ayah="${w.ayah}"></p></div>` : ''}
    <p><b>${tx('مهمتي:', 'My mission:')}</b> ${esc(w.mission)}</p>${w.idea ? `<p class="small muted"><b>${tx('فكرة:', 'Idea:')}</b> ${esc(w.idea)}</p>` : ''}
    <b class="small">${tx('هل نجحت في التحدي؟', 'Did you succeed in the challenge?')}</b><div><div class="seg">${[['yes', tx('نعم ✓', 'Yes ✓')], ['retry', tx('سأحاول مرة أخرى', "I'll try again")]].map(([k, l]) => `<button data-wk="${k}" class="${dd.wk[wi] === k ? 'on' : ''}" ${started ? '' : 'disabled'}>${l}</button>`).join('')}</div></div></section>
  ${started ? `<section class="card stack span2"><div class="row between wrap"><h3>${tx('دوائر اليوم', "Today's circles")}</h3><span class="tiny muted">${tx('اضغط الدائرة عندما تؤدي العبادة', 'Tap a circle when you do it')}</span></div>
    <div class="daypick">${wdays.map(x => `<button data-day="${x}" class="${x === chDay ? 'on' : ''}" ${x > d0 ? 'disabled' : ''}><span>${dayName(x)}</span><b>${dayNum(x)}</b><i>${N((dd.d[x] || []).length)}</i></button>`).join('')}</div>
    <div class="habits">${H.map(h => { const on = (dd.d[chDay] || []).includes(h.id); return `<button class="habit ${on ? 'on' : ''} g-${h.g}" data-h="${h.id}"><span class="dotc">${on ? I('check', 'width=18') : ''}</span>${esc(h.ar)}</button>`; }).join('')}</div>
    <div class="row between"><span class="small">${tx('مجموع الأسبوع', 'Week total')}</span><b>${N(wdays.reduce((a, x) => a + (dd.d[x] || []).length, 0))} / ${N(wdays.length * H.length)}</b></div></section>
  <section class="card stack span2"><h3>${tx('حصادي', 'My harvest')}</h3>${groupTot.map(([ar, v]) => `<div class="row between small"><span>${esc(ar)}</span><b>${N(v)}</b></div>`).join('')}
    ${c.files?.length ? `<hr style="border:0;border-top:1px solid var(--line)"><p class="tiny muted">${tx('ملفات التحدي', 'Challenge files')}</p>${c.files.map(f => `<a class="row link small" href="${esc(f.url)}" target="_blank" rel="noopener">${I('file', 'width=16')} ${esc(f.name)}</a>`).join('')}` : ''}</section>
  <section class="card stack span2"><h3>${tx('وقفة تأمل', 'Reflection')}</h3><p class="tiny muted">${ended || wi >= c.weeks.length - 2 ? '' : tx('تُكتب في نهاية التحدي — يمكنك البدء الآن.', 'Written at the end of the challenge — you can start now.')}</p>
    ${c.reflection.map((q, i) => `<label class="field"><span>${esc(q)}</span><textarea data-rf="${i}" style="min-height:70px">${esc(dd.refl[i] || '')}</textarea></label>`).join('')}
    <label class="field"><span>${esc(c.goalLabel)}</span><input class="input" data-goal value="${esc(dd.goal || '')}"></label>
    <button class="btn block" data-cert ${reflDone ? '' : 'disabled'}>${I('star')} ${tx('شهادتي', 'My certificate')}</button></section>` : `<p class="card muted span2">${tx('يبدأ هذا التحدي يوم ', 'This challenge starts on ')}${Q.date(c.start)}</p>`}
  </main>`, 'challenges');
  fillAyat(root);
  $$('[data-cs]').forEach(b => b.onclick = () => { chSel = b.dataset.cs; chDay = null; Q.V.viewChallenges(); });
  { const dp = $('.daypick'), on = $('.daypick .on'); if (dp && on) { const a = on.getBoundingClientRect(), c = dp.getBoundingClientRect(); dp.scrollLeft += (a.left + a.width / 2) - (c.left + c.width / 2); } }
  $$('[data-wk]').forEach(b => b.onclick = () => { dd.wk[wi] = b.dataset.wk; save(); if (b.dataset.wk === 'yes') confetti(); Q.V.viewChallenges(); });
  $$('[data-day]').forEach(b => b.onclick = () => { chDay = b.dataset.day; Q.V.viewChallenges(); });
  $$('[data-h]').forEach(b => b.onclick = () => { const a = dd.d[chDay] ||= [], h = b.dataset.h; dd.d[chDay] = a.includes(h) ? a.filter(x => x !== h) : [...a, h]; save();
    if (dd.d[chDay].length === H.length) confetti(); Q.V.viewChallenges(); });
  $$('[data-rf]').forEach(el => el.oninput = () => { dd.refl[el.dataset.rf] = el.value; save(); $('[data-cert]').disabled = !(c.reflection.every((_, i) => (dd.refl[i] || '').trim()) && (dd.goal || '').trim()); });
  $('[data-goal]') && ($('[data-goal]').oninput = (e) => { dd.goal = e.target.value; save(); $('[data-cert]').disabled = !(c.reflection.every((_, i) => (dd.refl[i] || '').trim()) && dd.goal.trim()); });
  $('[data-cert]') && ($('[data-cert]').onclick = () => { confetti(); sheet(`<div class="cert stack"><img src="icons/gpis-logo.png" alt="" style="width:64px;margin:auto"><h2>${esc(c.cert)}</h2><p>${tx('تُمنح للبطل/ة', 'Awarded to')}</p><h1>${esc(stu.name)}</h1><p>${esc(c.certText)}</p>
    <p class="ayah" style="font-size:22px;text-align:center" data-ayah="${c.certAyah}"></p><p class="tiny muted">${tx('نسبة الالتزام', 'Commitment')}: ${pct(rate)}</p><button class="btn block" data-close>OK</button></div>`, s => fillAyat(s)); });
};

/* ===================== self-assessment mirrors (student) ===================== */
const rounds = () => D().saRounds;
const roundDue = (stu, r) => r.mode === 'date' ? !!r.date && r.date <= today() : !!r.after && subOf(stu.id, r.after)?.status === 'ok';
const mirrorOf = (sid, rid) => (D().mirrors[sid] ||= {})[rid];
const items = (m) => m.groups.flatMap(g => g[1]);
Q.V.mirrorBanner = (stu) => { const r = rounds().find(r => roundDue(stu, r) && !mirrorOf(stu.id, r.id)?.done); if (!r) return '';
  const m = Q.MIRRORS[stu.virtue];
  return `<a class="card banner span2" href="#mirror-${r.id}"><span class="badge" style="background:#fff;color:var(--g)">${I('mirror')}</span><span class="grow"><b style="display:block">${tx('حان وقت التقييم الذاتي', 'Time for your self-assessment')} — ${esc(AR() ? r.ar : r.en)}</b><span class="small">${esc(m.title)}: ${esc(m.q)}</span></span>${chev(18)}</a>`; };
Q.V.mirrorStops = (stu, afterId) => rounds().filter(r => afterId == null ? r.mode === 'date' : r.mode === 'after' && r.after === afterId).map(r => {
  const due = roundDue(stu, r), done = mirrorOf(stu.id, r.id)?.done;
  return `<div class="stop milestone ${done ? 'ok' : ''} ${due && !done ? 'now' : ''} ${due ? '' : 'locked'}"><span class="pin">${I(done ? 'check' : 'mirror', 'width=15')}</span>
    <a class="card" href="${due ? '#mirror-' + r.id : '#journey'}"><span class="badge">${I('mirror')}</span><span class="grow"><b style="display:block">${tx('التقييم الذاتي', 'Self-assessment')} — ${esc(AR() ? r.ar : r.en)}</b>
    <span class="tiny muted">${done ? tx('تم ✓ المجموع ', 'Done ✓ total ') + N(mirrorOf(stu.id, r.id).total) + '/' + N(45) : due ? tx('متاح الآن', 'Open now') : r.mode === 'date' ? tx('يُفتح ', 'Opens ') + Q.date(r.date) : tx('يُفتح بعد اعتماد المحطة ', 'Opens after station ') + N(station(r.after)?.n ?? '')}</span></span></a></div>`; }).join('');
Q.V.bindHome = () => {};

let mp = 0;
Q.V.viewMirror = (rid) => {
  const stu = me(), r = rounds().find(x => x.id === rid); if (!r || !roundDue(stu, r)) return go('journey');
  const vid = mirrorOf(stu.id, rid)?.v || stu.virtue, m = Q.MIRRORS[vid], its = items(m);
  const M = (D().mirrors[stu.id] ||= {})[rid] ||= { v: vid, sc: Array(its.length).fill(null), strong: [], improve: [], reasons: [], ideas: [], sentence: '', plan: { item: null, will: '', steps: [['', ''], ['', ''], ['', '']], obstacle: '', solution: '', helper: '', reminder: '' }, track: {}, endRefl: ['', '', ''], done: false };
  const prev = rounds().slice(0, rounds().indexOf(r)).map(x => mirrorOf(stu.id, x.id)).filter(x => x?.done).at(-1);
  const total = () => M.sc.reduce((a, b) => a + (b || 0), 0);
  const P = M.done ? ['result', 'track'] : ['intro', ...m.groups.map((_, g) => 'g' + g), 'result', 'plan'];
  mp = Math.min(mp, P.length - 1);
  const draw = () => {
    const page = P[mp];
    root.className = 'app stu player';
    root.innerHTML = `<main class="stack"><div class="row between"><button class="iconbtn" data-x aria-label="${t('back')}">${I('x')}</button><span class="tiny muted">${N(mp + 1)} / ${N(P.length)}</span><span class="chip">${I('mirror')} ${esc(AR() ? r.ar : r.en)}</span></div>
    <div class="stepbar">${P.map((_, k) => `<i class="${k < mp ? 'done' : k === mp ? 'on' : ''}"></i>`).join('')}</div><div id="mb" class="stack"></div></main>
    <div class="sticky-actions"><div class="in"><button class="btn ghost" data-prev ${mp ? '' : 'disabled'}>${t('back')}</button><button class="btn grow" data-next>${page === 'plan' ? tx('احفظ تقييمي', 'Save my assessment') : mp === P.length - 1 ? tx('تم', 'Done') : t('nextBtn')}</button></div></div>`;
    const box = $('#mb'); let k0 = 0;
    if (page === 'intro') box.innerHTML = `<section class="card hero stack"><h1>${esc(m.title)}</h1><p style="font-size:19px">${esc(m.q)}</p></section>
      <div class="mushaf"><p class="ayah" data-ayah="${m.ayah}"></p></div><section class="card stack"><h3>${tx('ما معنى هذه الصفة؟', 'What does it mean?')}</h3><p>${esc(m.def)}</p>${m.defAyah ? `<p class="ayah" style="font-size:22px" data-ayah="${m.defAyah}"></p>` : ''}</section>
      <section class="card stack"><h3>${tx('كيف أُجيب؟', 'How to answer')}</h3><p class="small">${tx('اقرأ كل عبارة وكن صادقًا مع نفسك — لا أحد يحكم عليك. هذه مرآتك أنت.', 'Read each line and be honest — nobody is judging. This is your own mirror.')}</p>
      <div class="row wrap">${Q.SCALE.map(([l, v]) => `<span class="chip ${v === 3 ? '' : v === 0 ? 'gray' : 'o'}">${esc(l)} = ${N(v)}</span>`).join('')}</div></section>`;
    else if (page[0] === 'g') { const g = +page.slice(1); k0 = m.groups.slice(0, g).reduce((a, x) => a + x[1].length, 0);
      box.innerHTML = `<h2>${esc(m.groups[g][0])}</h2>${m.groups[g][1].map((it, j) => { const k = k0 + j; return `<div class="card mitem stack"><div class="row" style="align-items:flex-start"><span class="rank">${N(k + 1)}</span><b class="grow">${esc(it.t)}</b></div><span class="tiny muted">${tx('الدليل:', 'Evidence:')} ${esc(it.ref)}</span>
        <div class="mscale">${Q.SCALE.map(([l, v]) => `<button data-k="${k}" data-v="${v}" class="${M.sc[k] === v ? 'on v' + v : ''}">${esc(l)}</button>`).join('')}</div></div>`; }).join('')}`;
      $$('[data-k]', box).forEach(b => b.onclick = () => { M.sc[+b.dataset.k] = +b.dataset.v; save(); $$(`[data-k="${b.dataset.k}"]`, box).forEach(x => x.className = x === b ? 'on v' + b.dataset.v : ''); }); }
    else if (page === 'result') { const n = total(), [band, cls] = Q.band(n);
      const strongPool = its.map((it, k) => [it, k]).filter(([, k]) => M.sc[k] >= 2), weakPool = its.map((it, k) => [it, k]).filter(([, k]) => M.sc[k] != null && M.sc[k] <= 1);
      box.innerHTML = `<section class="card hero stack" style="text-align:center"><p class="muted">${esc(m.title)}</p><h1 style="font-size:46px">${N(n)} / ${N(45)}</h1><span class="chip ${cls === 'g' ? '' : cls === 'o' ? 'o' : 'red'}" style="margin:auto">${esc(band)}</span>
        ${prev ? `<p class="small">${tx('في التقييم السابق: ', 'Last time: ')}${N(prev.total)} ← ${tx('الآن: ', 'now: ')}${N(n)} ${n > prev.total ? '🌱' : ''}</p>` : ''}</section>
        <p class="tiny muted">${tx('٣٦ فأكثر: واصل وارتقِ · ٢٣–٣٥: أنت على الطريق · أقل من ٢٣: ابدأ بخطوة صغيرة', '36+: keep rising · 23–35: on the way · under 23: start small')}</p>
        ${M.done ? `<section class="card stack"><h3>${tx('خطتي', 'My plan')}</h3><p><b>${esc(its[M.plan.item]?.t || '')}</b></p><p class="paper">${tx('سوف ', 'I will ')}${esc(M.plan.will)}</p></section>` : `
        <section class="card stack"><h3>${tx('اختر ٣ أعمال أنت قوي فيها', 'Pick 3 things you are strong at')} <span class="tiny muted">(${N(M.strong.length)}/${N(3)})</span></h3>${strongPool.length ? strongPool.map(([it, k]) => `<button class="opt sm ${M.strong.includes(k) ? 'ok' : ''}" data-st="${k}">${esc(it.t)}</button>`).join('') : `<p class="small muted">${tx('لا بأس — كل رحلة تبدأ بخطوة.', 'That is fine — every journey starts with a step.')}</p>`}</section>
        <section class="card stack"><h3>${tx('اختر عملين تحتاج أن تحسّنهما', 'Pick 2 things to improve')} <span class="tiny muted">(${N(M.improve.length)}/${N(2)})</span></h3>${(weakPool.length ? weakPool : its.map((it, k) => [it, k])).map(([it, k]) => `<button class="opt sm ${M.improve.includes(k) ? 'ok' : ''}" data-im="${k}">${esc(it.t)}</button>`).join('')}</section>
        <section class="card stack"><h3>${tx('لماذا لا أفعلها دائمًا؟', 'Why don’t I always do it?')}</h3><div>${m.reasons.map(x => `<button class="pill ${M.reasons.includes(x) ? 'on' : ''}" style="--c:var(--o)" data-rs="${esc(x)}">${esc(x)}</button>`).join('')}</div></section>
        <section class="card stack"><h3>${tx('بنك الأفكار — اختر ما يناسبك', 'Idea bank — pick what suits you')}</h3><div>${m.ideas.map(x => `<button class="pill ${M.ideas.includes(x) ? 'on' : ''}" style="--c:var(--g)" data-id="${esc(x)}">${esc(x)}</button>`).join('')}</div></section>
        <label class="field"><span>${tx('أكمل: أكون من ', 'Complete: I am one of ')}${esc(m.people)} ${tx('عندما…', 'when…')}</span><textarea data-sen style="min-height:70px">${esc(M.sentence)}</textarea></label>`}`;
      const tog = (arr, v, max) => { const i = arr.indexOf(v); if (i >= 0) arr.splice(i, 1); else if (arr.length < max) arr.push(v); else toast(tx(`${N(max)} فقط`, `Only ${max}`)); save(); draw(); };
      $$('[data-st]', box).forEach(b => b.onclick = () => tog(M.strong, +b.dataset.st, 3));
      $$('[data-im]', box).forEach(b => b.onclick = () => tog(M.improve, +b.dataset.im, 2));
      $$('[data-rs]', box).forEach(b => b.onclick = () => tog(M.reasons, b.dataset.rs, 5));
      $$('[data-id]', box).forEach(b => b.onclick = () => tog(M.ideas, b.dataset.id, 5));
      $('[data-sen]', box) && ($('[data-sen]', box).oninput = (e) => { M.sentence = e.target.value; save(); }); }
    else if (page === 'plan') { const pl = M.plan; if (pl.item == null && M.improve.length) pl.item = M.improve[0];
      box.innerHTML = `<h2>${tx('خطتي خلال رحلة المشروع', 'My plan for the project journey')}</h2><p class="small muted">${tx('مثال: ', 'Example: ')}${esc(m.example)}</p>
        <label class="field"><span>${tx('العمل الذي سأعمل عليه', 'What I will work on')}</span><select class="sel" data-pi>${(M.improve.length ? M.improve : its.map((_, k) => k)).map(k => `<option value="${k}" ${pl.item === k ? 'selected' : ''}>${esc(its[k].t)}</option>`).join('')}</select></label>
        <p class="tiny muted">${tx('دليله: ', 'Evidence: ')}${esc(its[pl.item]?.ref || '')}</p>
        <label class="field"><span>${tx('سوف…', 'I will…')}</span><textarea data-pf="will" style="min-height:70px">${esc(pl.will)}</textarea></label>
        <h3>${tx('خطواتي', 'My steps')}</h3>${pl.steps.map((s, j) => `<div class="grid g2 m1"><input class="input" data-ps="${j}|0" value="${esc(s[0])}" placeholder="${tx('الخطوة', 'Step')} ${N(j + 1)}"><input class="input" data-ps="${j}|1" value="${esc(s[1])}" placeholder="${tx('متى؟', 'When?')}"></div>`).join('')}
        <div class="grid g2 m1"><label class="field"><span>${tx('ما قد يعيقني', 'What may stop me')}</span><input class="input" data-pf="obstacle" value="${esc(pl.obstacle)}"></label><label class="field"><span>${tx('وحلّي', 'My solution')}</span><input class="input" data-pf="solution" value="${esc(pl.solution)}"></label>
        <label class="field"><span>${tx('من يساعدني؟', 'Who helps me?')}</span><input class="input" data-pf="helper" value="${esc(pl.helper)}"></label><label class="field"><span>${tx('ما يذكّرني', 'My reminder')}</span><input class="input" data-pf="reminder" value="${esc(pl.reminder)}"></label></div>`;
      $('[data-pi]', box).onchange = (e) => { pl.item = +e.target.value; save(); draw(); };
      $$('[data-pf]', box).forEach(el => el.oninput = () => { pl[el.dataset.pf] = el.value; save(); });
      $$('[data-ps]', box).forEach(el => el.oninput = () => { const [j, q] = el.dataset.ps.split('|').map(Number); pl.steps[j][q] = el.value; save(); }); }
    else if (page === 'track') { const steps = M.plan.steps.filter(s => s[0].trim()), got = Object.values(M.track).filter(Boolean).length, [ok] = [got >= 15];
      box.innerHTML = `<h2>${tx('متابعة خطتي', 'Tracking my plan')}</h2><p class="small muted">${tx('اضغط كل يوم نفّذت فيه الخطوة', 'Tap each day you did the step')}</p>
        <div class="card scroll"><table class="trk"><thead><tr><th></th>${Array.from({ length: 7 }, (_, d) => `<th>${N(d + 1)}</th>`).join('')}</tr></thead><tbody>${(steps.length ? steps : [[tx('خطتي', 'My plan')]]).map((s, j) => `<tr><th class="small">${esc(s[0])}</th>${Array.from({ length: 7 }, (_, d) => `<td><button class="dotc ${M.track[j + '-' + d] ? 'on' : ''}" data-tk="${j}-${d}">${M.track[j + '-' + d] ? I('check', 'width=14') : ''}</button></td>`).join('')}</tr>`).join('')}</tbody></table></div>
        <section class="card row between"><b>${tx('المجموع', 'Total')}: ${N(got)} / ${N(21)}</b><span class="chip ${ok ? '' : 'o'}">${ok ? tx('أحسنت!', 'Well done!') : tx('أعدّل خطتي إن احتجت', 'Adjust my plan if needed')}</span></section>
        ${[tx('ماذا تعلمت هذا الأسبوع؟', 'What did I learn this week?'), tx('كيف شعرت؟', 'How did I feel?'), tx('ماذا سأفعل الأسبوع القادم؟', 'What will I do next week?')].map((q, i) => `<label class="field"><span>${q}</span><textarea data-er="${i}" style="min-height:60px">${esc(M.endRefl?.[i] || '')}</textarea></label>`).join('')}
        <section class="card stack" style="text-align:center"><b>${tx('دعاء', 'Dua')}</b>${m.dua.ayah ? `<p class="ayah" style="font-size:22px;text-align:center" data-ayah="${m.dua.ayah}"></p>` : `<p style="font:22px/2 var(--q)">${esc(m.dua.text)}</p><p class="tiny muted">${esc(m.dua.src)}</p>`}</section>`;
      $$('[data-tk]', box).forEach(b => b.onclick = () => { M.track[b.dataset.tk] = !M.track[b.dataset.tk]; save(); draw(); });
      $$('[data-er]', box).forEach(el => el.oninput = () => { (M.endRefl ||= ['', '', ''])[+el.dataset.er] = el.value; save(); }); }
    fillAyat(box);
    $('[data-x]').onclick = () => { mp = 0; go('journey'); };
    $('[data-prev]').onclick = () => { mp--; draw(); scrollTo(0, 0); };
    $('[data-next]').onclick = () => {
      if (page[0] === 'g') { const g = +page.slice(1), n = m.groups[g][1].length; if (M.sc.slice(k0, k0 + n).some(v => v == null)) return toast(tx('أجب عن كل العبارات', 'Answer every line')); }
      if (page === 'result' && !M.done) { if (M.improve.length < 1) return toast(tx('اختر عملًا واحدًا على الأقل لتحسّنه', 'Pick at least one thing to improve')); }
      if (page === 'plan') { if (!M.plan.will.trim()) return toast(tx('اكتب «سوف…»', 'Write “I will…”'));
        M.done = true; M.total = total(); M.at = today(); save(); log(`Self-assessment ${rid} done by ${stu.name} (${M.total}/45)`); confetti(); mp = 0; toast(tx('حُفظ تقييمك ✓', 'Saved ✓')); return Q.V.viewMirror(rid); }
      if (mp === P.length - 1) { mp = 0; return go('home'); }
      mp++; draw(); scrollTo(0, 0); };
  };
  draw();
};

/* ===================== staff: shared pieces ===================== */
function gradebook(list) {
  const sh = sharedSt();
  const cell = (sid, s) => { const x = subOf(sid, s.id); return !x ? '<span class="muted">—</span>' : (x.status === 'ok' ? `<b>${N(x.grade ?? '✓')}</b>` : x.status === 'sub' ? `<span class="chip blue">${tx('مُسلَّمة', 'In')}</span>` : `<span class="chip red">↩</span>`) + (x.late ? `<sup title="${tx('متأخر', 'late')}" style="color:var(--red)">⏰</sup>` : ''); };
  const rows = list.map(st => { const tg = trackSt(st.team).reduce((a, s) => a + (subOf(st.id, s.id)?.status === 'ok' ? subOf(st.id, s.id).grade || 0 : 0), 0), gs = gradeSum(st.id), gm = gradeMax(st);
    return `<tr><th class="sticky"><b>${esc(st.name)}</b><br><span class="tiny muted">${esc(L(team(st.team)))}</span></th>${sh.map(s => `<td class="num">${cell(st.id, s)}</td>`).join('')}<td class="num">${N(tg)}</td><td class="num"><b>${N(gs)}</b>/${N(gm || 0)}</td><td class="num">${gm ? pct(Math.round(gs / gm * 100)) : '—'}</td></tr>`; }).join('');
  if (PHONE()) return `<div class="card"><div class="row between wrap" style="margin-bottom:6px"><h3>${t('grades')}</h3><span class="tiny muted">${tx('المحطات المشتركة', 'Shared stations')}: ${sh.map(s => N(s.n)).join(' ')}</span></div><div class="gbm">${list.map(st => { const gs = gradeSum(st.id), gm = gradeMax(st);
    return `<div class="gbr"><div class="row between"><span class="grow" style="min-width:0"><b class="small">${esc(st.name)}</b><span class="tiny muted" style="display:block">${esc(L(team(st.team)))}</span></span><span class="small"><b>${N(gs)}</b>/${N(gm || 0)}</span><span class="chip ${gm ? '' : 'gray'}" style="min-width:48px;justify-content:center">${gm ? pct(Math.round(gs / gm * 100)) : '—'}</span></div>
      <div class="gbc">${sh.map(s => `<span title="${esc(L(s))}"><i>${N(s.n)}</i>${cell(st.id, s)}</span>`).join('')}</div></div>`; }).join('')}</div></div>`;
  return `<div class="card"><div class="row between wrap" style="margin-bottom:10px"><h3>${t('grades')}</h3><span class="tiny muted">${tx('درجة كل محطة يحددها قائد المشروع (الافتراضي ١٠)', 'Station points are set by the project leader (default 10)')}</span></div>
    <div class="scroll gb"><table><thead><tr><th class="sticky">${tx('الطالب', 'Student')}</th>${sh.map(s => `<th class="num" title="${esc(L(s))}">${N(s.n)}</th>`).join('')}<th class="num">${tx('مسار الفريق', 'Team track')}</th><th class="num">${t('total')}</th><th class="num">%</th></tr></thead><tbody>${rows}</tbody></table></div></div>`;
}
const saCell = (sid, rid) => { const x = mirrorOf(sid, rid); if (!x?.done) return '<span class="muted">—</span>'; const [, c] = Q.band(x.total); return `<span class="chip ${c === 'g' ? '' : c === 'o' ? 'o' : 'red'}">${N(x.total)}</span>`; };
function studentSheet(s) {
  const c = chNow(), dd = c ? chData(s.id, c.id) : null, lv = D().listens[s.id] || {}, rc = D().recites[s.id] || {}, keys = [...new Set([...Object.keys(lv), ...Object.keys(rc)])];
  sheet(`<div class="stack"><div class="row"><span class="av" style="background:${team(s.team).color}">${esc(initials(s.name))}</span><div class="grow"><h2>${esc(s.name)}</h2><p class="tiny muted">${esc(L(team(s.team)))} · ${esc(virtue(s.virtue).ar)} · ${esc(D().sups.find(p => p.id === s.sup)?.name || '')}</p></div><button class="iconbtn" data-close>${I('x')}</button></div>
    <div class="grid g4">${[[t('grades'), `${N(gradeSum(s.id))}/${N(gradeMax(s))}`], [tx('استماع', 'Listens'), N(listensOf(s.id))], [tx('تسميع', 'Recitations'), N(recitesOf(s.id))], [tx('مراجعة متتالية', 'Review streak'), N(revStreak(s.id))]].map(([a, b]) => `<div class="card flat kpi"><p class="tiny muted">${a}</p><b style="font-size:24px">${b}</b></div>`).join('')}</div>
    <h3>${tx('المحطات', 'Stations')}</h3><div class="list">${myStations(s).map(st => { const x = subOf(s.id, st.id); return `<div><span class="badge">${I(st.icon)}</span><span class="grow small">${N(st.n)}. ${esc(L(st))}</span>${x ? (x.late ? lateChip(x.late) : '') + (x.status === 'ok' ? `<b>${N(x.grade ?? '✓')}/${N(st.points || 10)}</b>` : x.status === 'sub' ? `<a class="chip blue" href="#review-${x.id}">${tx('للمراجعة', 'Review')}</a>` : '<span class="chip red">↩</span>') : (st.due && C.lateBy(st.due) ? lateChip(C.lateBy(st.due)) : '<span class="muted">—</span>')}</div>`; }).join('')}</div>
    <h3>${tx('القرآن لكل آية', 'Quran per verse')}</h3>${keys.length ? `<div class="list">${keys.map(k => `<div><span class="grow small">${esc(Q.rangeLabel(k))}</span><span class="tiny">${I('play', 'width=12')} ${N(lv[k] || 0)} · ${I('mic', 'width=12')} ${N(rc[k] || 0)}</span></div>`).join('')}</div>` : `<p class="small muted">${tx('لم يبدأ بعد', 'Not started yet')}</p>`}
    ${c ? `<h3>${esc(c.title)}</h3><div class="hbar"><span class="small">${tx('الالتزام', 'Commitment')}</span><div class="bar"><i style="width:${chRate(s.id, c)}%"></i></div><b class="small">${pct(chRate(s.id, c))}</b></div>` : ''}
    <h3>${t('mirrors')}</h3><div class="row wrap">${rounds().map(r => `<span class="chip gray">${esc(AR() ? r.ar : r.en)}: ${mirrorOf(s.id, r.id)?.done ? N(mirrorOf(s.id, r.id).total) + '/' + N(45) : '—'}</span>`).join('')}</div>
    ${rounds().map(r => { const x = mirrorOf(s.id, r.id); if (!x?.done) return ''; const its = items(Q.MIRRORS[x.v]);
      return `<details class="card flat"><summary>${esc(AR() ? r.ar : r.en)} — ${esc(Q.MIRRORS[x.v].title)}</summary><p class="small"><b>${tx('نقاط القوة', 'Strengths')}:</b> ${x.strong.map(k => esc(its[k]?.t)).join(' · ')}</p><p class="small"><b>${tx('للتحسين', 'To improve')}:</b> ${x.improve.map(k => esc(its[k]?.t)).join(' · ')}</p>
        <p class="small"><b>${tx('السبب', 'Reasons')}:</b> ${x.reasons.map(esc).join('، ')}</p><p class="small"><b>${tx('الخطة', 'Plan')}:</b> ${tx('سوف ', 'I will ')}${esc(x.plan?.will || '')}</p><p class="small"><b>${tx('المتابعة', 'Tracking')}:</b> ${N(Object.values(x.track || {}).filter(Boolean).length)}/${N(21)}</p></details>`; }).join('')}
  </div>`, null, true);
}

/* ===================== supervisor & owner (owner is also the lead supervisor) ===================== */
let supTab = 'in';
Q.V.viewReview = (subId) => {
  const owner = S().role === 'owner', u = me(), mine = students(), ids = new Set(mine.map(s => s.id)), pending = D().subs.filter(x => x.status === 'sub' && ids.has(x.sid));
  if (subId) return reviewOne(D().subs.find(x => x.id === subId));
  root.className = 'app wide';
  const T = [['in', `${t('inbox')} (${N(pending.length)})`, 'inbox'], ['db', tx('لوحتي', 'My dashboard'), 'chart'], ['st', `${t(owner ? 'students' : 'myStudents')}`, 'users'], ['gr', t('grades'), 'star'], ['lb', t('honor'), 'sparkle'], ['ch', t('challenges'), 'flame'], ['sa', t('mirrors'), 'mirror'], ...(owner ? [['sp', t('supervisors'), 'shield']] : [])];
  root.innerHTML = `${topbar(owner ? `<a class="langbtn" href="#admin">${t('admin')}</a>` : '')}<main class="stack-lg"><section class="card hero stack"><p class="muted">${t('hello')} ${esc(u.name)}</p><h1>${N(pending.length)} ${t('inbox')}</h1><p class="muted small">${owner ? tx('أنت قائد المشروع والمشرف العام: ترى كل الطلاب وكل المشرفين.', 'You are the project leader and lead supervisor: you see every student and supervisor.') : tx(`${N(mine.length)} طالبًا في مجموعتك`, `${mine.length} students in your group`)}</p></section>
  ${tabsBar(T, supTab, 'tb')}<section id="sv"></section></main>`;
  const stuLine = (s) => { const n = D().subs.filter(x => x.sid === s.id && x.status === 'ok').length, mood = D().moods.filter(m => m.sid === s.id).at(-1);
    return `<button data-sd="${s.id}"><span class="av" style="background:${team(s.team).color}">${esc(initials(s.name))}</span><span class="grow"><b class="small">${esc(s.name)}</b><span class="tiny muted" style="display:block">${esc(L(team(s.team)))} · ${N(n)} ${tx('محطات', 'stations')} · ${N(gradeSum(s.id))} ${tx('درجة', 'pts')} · ${N(listensOf(s.id))} ${t('listened')} · ${N(recitesOf(s.id))} ${t('recited')}</span></span><span style="font-size:22px">${moodE[(mood?.v || 3) - 1]}</span></button>`; };
  const c = chNow();
  const panes = {
    in: () => pending.length ? `<div class="card"><div class="list">${pending.map(x => { const s = D().students.find(y => y.id === x.sid);
      return `<a href="#review-${x.id}"><span class="av" style="background:${team(s.team).color}">${esc(initials(s.name))}</span><span class="grow"><b class="small">${esc(s.name)}</b><span class="tiny muted" style="display:block">${esc(L(station(x.st)))} · ${esc(x.at)}${owner ? ' · ' + esc(D().sups.find(p => p.id === s.sup)?.name) : ''}</span></span>${lateChip(x.late)}${chev(18)}</a>`; }).join('')}</div></div>` : `<p class="card muted">${t('empty')}</p>`,
    db: () => { const ok = D().subs.filter(x => x.status === 'ok' && ids.has(x.sid)), H = c ? habitsOf(c) : [];
      const sa = rounds().map(r => { const v = mine.map(s => mirrorOf(s.id, r.id)).filter(x => x?.done).map(x => x.total); return [r, v.length, avg(v)]; });
      return `<div class="stack-lg"><section class="grid g4">${[[tx('الطلاب', 'Students'), N(mine.length), tx('في مجموعتك', 'in your group')], [tx('محطات معتمدة', 'Approved'), N(ok.length), `${N(pending.length)} ${tx('بانتظارك', 'waiting')}`],
        [tx('متوسط الدرجات', 'Average grade'), f1(avg(ok.map(x => x.grade || 0))), `${N(D().subs.filter(x => ids.has(x.sid) && x.late).length + D().files.filter(f => ids.has(f.sid) && f.late).length)} ${tx('تسليم متأخر', 'late hand-ins')}`], [tx('استماع وتسميع', 'Listens & recitations'), N(mine.reduce((a, s) => a + listensOf(s.id) + recitesOf(s.id), 0)), tx('مرة', 'times')]]
        .map(([a, b, d]) => `<div class="card kpi"><p class="small muted">${a}</p><b>${b}</b><span class="delta">${d}</span></div>`).join('')}</section>
      <section class="grid g2 m1">${c ? `<div class="card stack"><h3>${esc(c.title)} — ${tx('الالتزام بكل عبادة', 'Per habit')}</h3>${H.map(h => { const ds = days(c.start, c.end < today() ? c.end : today()), tot = mine.length * ds.length || 1, got = mine.reduce((a, s) => a + ds.filter(d => (chData(s.id, c.id).d[d] || []).includes(h.id)).length, 0);
        return `<div class="hbar"><span class="small">${esc(h.ar)}</span><div class="bar"><i style="width:${got / tot * 100}%"></i></div><b class="small">${pct(Math.round(got / tot * 100))}</b></div>`; }).join('')}</div>` : ''}
        <div class="card stack"><h3>${t('mirrors')} — ${tx('متوسط المجموع', 'Average total')}</h3>${sa.map(([r, n, a]) => `<div class="hbar"><span class="small">${esc(AR() ? r.ar : r.en)} (${N(n)})</span><div class="bar"><i style="width:${a / 45 * 100}%"></i></div><b class="small">${n ? f1(a) : '—'}/${N(45)}</b></div>`).join('')}
        <h3 style="margin-top:8px">${tx('كيف قلوبهم هذا الأسبوع', 'How their hearts are this week')}</h3><p style="font-size:26px">${moodE.map((e, i) => `${e}<sub class="tiny">${N(D().moods.filter(m => ids.has(m.sid) && m.d <= 6 && m.v === i + 1).length)}</sub>`).join(' ')}</p></div></section>
      <div class="card scroll"><table class="rt"><thead><tr>${[tx('الطالب', 'Student'), tx('محطات', 'Stations'), t('grades'), tx('استماع', 'Listens'), tx('تسميع', 'Recites'), tx('مراجعة (٧ أيام)', 'Review (7 days)'), t('challenges'), ...rounds().map(r => AR() ? r.ar : r.en)].map(h => `<th>${h}</th>`).join('')}</tr></thead><tbody>
        ${mine.map(s => { const H2 = [tx('محطات', 'Stations'), t('grades'), tx('استماع', 'Listens'), tx('تسميع', 'Recites'), t('challenges')];
          return `<tr data-sd="${s.id}" style="cursor:pointer"><td data-l="${tx('الطالب', 'Student')}"><b>${esc(s.name)}</b></td><td class="num" data-l="${H2[0]}">${N(D().subs.filter(x => x.sid === s.id && x.status === 'ok').length)}/${N(myStations(s).length)}</td><td class="num" data-l="${H2[1]}">${N(gradeSum(s.id))}</td><td class="num" data-l="${H2[2]}">${N(listensOf(s.id))}</td><td class="num" data-l="${H2[3]}">${N(recitesOf(s.id))}</td><td class="num" data-l="${tx('مراجعة (٧ أيام)', 'Review (7 days)')}">${N(revWeek(s.id))}/${N(7)}</td><td class="num" data-l="${H2[4]}">${c ? pct(chRate(s.id, c)) : '—'}</td>${rounds().map(r => `<td class="num" data-l="${esc(AR() ? r.ar : r.en)}">${saCell(s.id, r.id)}</td>`).join('')}</tr>`; }).join('')}</tbody></table></div></div>`; },
    st: () => owner ? D().sups.map(p => `<div class="card" style="margin-bottom:12px"><h3>${esc(p.name)}</h3><div class="list">${D().students.filter(s => supOf(p, s)).map(stuLine).join('')}</div></div>`).join('') : `<div class="card"><div class="list">${mine.map(stuLine).join('')}</div></div>`,
    gr: () => gradebook(mine),
    lb: () => `<div class="grid g2 m1">${honorCard(mine)}${Q.TEAMS.map(tm => `<div class="card stack"><h3 style="color:${tm.color}">${esc(L(tm))}</h3><div class="hbar"><span class="small">${t('teamProg')}</span><div class="bar"><i style="width:${teamPct(tm.id)}%;background:${tm.color}"></i></div><b class="small">${pct(teamPct(tm.id))}</b></div></div>`).join('')}</div>`,
    ch: () => { if (!c) return `<p class="card muted">${t('empty')}</p>`; const wi = weekOf(c, today() > c.end ? c.end : today());
      return `<div class="card stack"><div class="row between wrap"><h3>${esc(c.title)}</h3><span class="chip o">${tx('الأسبوع', 'Week')} ${N(wi + 1)}: ${esc(c.weeks[wi].title)}</span></div><p class="tiny muted">${tx('نسبة التزام كل طالب بعبادات الشهر، وهل نجح في تحدي هذا الأسبوع.', 'Each student’s commitment this month and whether they met this week’s challenge.')}</p>
        <div class="scroll"><table class="rt"><thead><tr><th>${tx('الطالب', 'Student')}</th><th>${tx('الالتزام', 'Commitment')}</th><th>${tx('نجح في التحدي؟', 'Succeeded?')}</th></tr></thead><tbody>
        ${mine.map(s => { const dd = chData(s.id, c.id); return `<tr><td data-l="${tx('الطالب', 'Student')}"><b>${esc(s.name)}</b></td><td class="num" data-l="${tx('الالتزام', 'Commitment')}">${pct(chRate(s.id, c))}</td><td data-l="${tx('نجح؟', 'Succeeded?')}">${dd.wk[wi] === 'yes' ? '<span class="chip">✓</span>' : dd.wk[wi] === 'retry' ? `<span class="chip o">${tx('سيحاول', 'Retry')}</span>` : '—'}</td></tr>`; }).join('')}</tbody></table></div></div>`; },
    sa: () => `<div class="card stack"><h3>${t('mirrors')}</h3><p class="tiny muted">${tx('المجموع من ٤٥ — اضغط الطالب لترى تفاصيل مرآته وخطته.', 'Total out of 45 — tap a student to see the mirror details and plan.')}</p><div class="scroll"><table class="rt"><thead><tr><th>${tx('الطالب', 'Student')}</th><th>${tx('الصفة', 'Virtue')}</th>${rounds().map(r => `<th>${esc(AR() ? r.ar : r.en)}</th>`).join('')}</tr></thead><tbody>
      ${mine.map(s => `<tr data-sd="${s.id}" style="cursor:pointer"><td data-l="${tx('الطالب', 'Student')}"><b>${esc(s.name)}</b></td><td data-l="${tx('الصفة', 'Virtue')}">${esc(virtue(s.virtue).ar)}</td>${rounds().map(r => `<td class="num" data-l="${esc(AR() ? r.ar : r.en)}">${saCell(s.id, r.id)}</td>`).join('')}</tr>`).join('')}
      <tr><td data-l=""><b>${tx('المتوسط', 'Average')}</b></td><td></td>${rounds().map(r => { const v = mine.map(s => mirrorOf(s.id, r.id)).filter(x => x?.done).map(x => x.total); return `<td class="num" data-l="${esc(AR() ? r.ar : r.en)}"><b>${v.length ? f1(avg(v)) : '—'}</b></td>`; }).join('')}</tr></tbody></table></div></div>`,
    sp: () => `<div class="card"><div class="scroll"><table class="rt"><thead><tr><th>${tx('المشرف', 'Supervisor')}</th><th class="num">${t('students')}</th><th class="num">${t('inbox')}</th><th class="num">${tx('معتمدة', 'Approved')}</th><th class="num">${tx('متوسط الدرجات', 'Avg grade')}</th></tr></thead><tbody>
      ${D().sups.map(sp => { const sids = D().students.filter(s => supOf(sp, s)).map(s => s.id), ok = D().subs.filter(x => x.status === 'ok' && sids.includes(x.sid));
        return `<tr><td data-l="${tx('المشرف', 'Supervisor')}"><b>${esc(sp.name)}</b></td><td class="num" data-l="${t('students')}">${N(sids.length)}</td><td class="num" data-l="${t('inbox')}">${N(D().subs.filter(x => x.status === 'sub' && sids.includes(x.sid)).length)}</td><td class="num" data-l="${tx('معتمدة', 'Approved')}">${N(ok.length)}</td><td class="num" data-l="${tx('متوسط الدرجات', 'Avg grade')}">${f1(avg(ok.map(x => x.grade || 0)))}</td></tr>`; }).join('')}</tbody></table></div></div>`
  };
  const show = () => { const sv = $('#sv'); sv.innerHTML = (panes[supTab] || panes.in)(); bindHonor(sv, mine);
    $$('[data-sd]', sv).forEach(b => b.onclick = () => studentSheet(D().students.find(s => s.id === b.dataset.sd))); };
  $$('[data-tb]').forEach(b => b.onclick = () => { supTab = b.dataset.tb; $$('[data-tb]').forEach(x => x.classList.toggle('on', x === b)); show(); }); show();
};
function reviewOne(x) {
  if (!x) return go('review'); const s = D().students.find(y => y.id === x.sid), stn = station(x.st), a = x.answers || {}, max = stn?.points || 10, crit = criteria(stn?.track); x.rubric ||= {};
  const qa = (stn?.steps || []).map((st, k) => { const key = 'q' + k; const v = st.t === 'quiz' ? (a[key] != null && st.opts?.[a[key]] ? (a[key] === st.ok ? '✓ ' : '✗ ') + st.opts[a[key]][0] : null)
    : st.t === 'scale' || st.t === 'self' ? (a.scale ? N(a.scale) + ' / ' + N(10) + (a.scaleWhy ? ' — ' + a.scaleWhy : '') : null) : st.t === 'pillars' ? (a.pillars || []).join(' · ') + (a.missing ? ' — ' + a.missing : '')
    : st.t === 'mission' ? a.mission : st.t === 'text' ? a[key] : null;
    const wc = st.t === 'text' && v ? ` <span class="chip gray">${N(String(v).trim().split(/\s+/).length)} ${tx('كلمة', 'words')}</span>` : '';
    return v ? `<div class="qa"><p class="tiny muted">${esc(L(st))}${wc}</p><p>${esc(v)}</p></div>` : ''; }).join('');
  const files = D().files.filter(f => f.sid === s.id && (f.st === x.st || f.st === 'quran'));
  const suggest = () => { const r = crit.map(c => x.rubric[c.id]).filter(v => v != null), rAvg = r.length ? avg(r) / 4 : 0;
    const qz = x.quiz?.total ? x.quiz.ok / x.quiz.total : null; return Math.round(max * (qz == null ? rAvg : qz * .3 + rAvg * .7)); };
  root.className = 'app wide'; root.innerHTML = `${topbar()}<main class="stack-lg narrow"><button class="row small link" data-back>${backI()} ${t('inbox')}</button>
  <section class="card stack"><div class="row"><span class="av" style="background:${team(s.team).color}">${esc(initials(s.name))}</span><div><h3>${esc(s.name)}</h3><p class="tiny muted">${esc(L(team(s.team)))} · ${esc(L(stn))} · ${tx('سُلّمت', 'Submitted')} ${esc(x.at)}${stn?.due ? ' · ' + tx('الموعد', 'Due') + ' ' + Q.date(stn.due) : ''}</p></div></div>${x.late ? `<div class="explain" style="background:#FBE5E2">${lateChip(x.late)} ${tx('سُلّمت هذه المحطة بعد موعدها.', 'This station was submitted after its deadline.')}</div>` : ''}
  ${x.quiz?.total ? `<div class="row between"><b class="small">${tx('أسئلة الفهم (تُصحَّح تلقائيًا)', 'Quiz (auto-marked)')}</b><span class="chip">${N(x.quiz.ok)}/${N(x.quiz.total)}</span></div>` : ''}${qa}
  ${files.length ? `<div class="list">${files.map(fileRow).join('')}</div>` : ''}</section>
  <section class="card stack"><h3>${t('grade')}</h3><p class="tiny muted">${tx('المعايير مأخوذة من مؤشرات الأداء (KPIs) لهذا المسار — يعدّلها قائد المشروع.', 'Criteria come from this track’s KPIs — the project leader can edit them.')}</p>
  ${crit.map(r => `<div class="row between wrap"><b class="small">${esc(r.ar)}</b><div class="stars">${[1, 2, 3, 4].map(n => `<button data-r="${r.id}" data-n="${n}" class="${x.rubric[r.id] >= n ? 'on' : ''}">${N(n)}</button>`).join('')}</div></div>`).join('')}
  <div class="row between wrap gradebox"><b>${t('gradeOf')}</b><div class="row"><input class="input" id="gr" type="number" min="0" max="${max}" inputmode="numeric" value="${x.grade ?? ''}" placeholder="${suggest() || ''}" style="width:96px;text-align:center;font-weight:700"><b>/ ${N(max)}</b></div><span class="tiny muted" data-sg>${tx('المقترح', 'Suggested')}: ${N(suggest())}</span></div>
  <label class="field"><span>${t('comment')}</span><textarea id="cm" placeholder="${tx('ابدأ بما أحسن فيه، ثم خطوة واحدة للتحسين…', 'Start with what they did well, then one step to grow…')}">${esc(x.comment || '')}</textarea></label>
  <div class="grid g2 m1"><button class="btn ghost" data-sb>${t('sendBack')}</button><button class="btn" data-ap>${t('approve')}</button></div></section></main>`;
  $('[data-back]').onclick = () => go('review');
  $$('[data-r]').forEach(b => b.onclick = () => { x.rubric[b.dataset.r] = +b.dataset.n; $$(`[data-r="${b.dataset.r}"]`).forEach(y => y.classList.toggle('on', +y.dataset.n <= +b.dataset.n)); save();
    $('#gr').placeholder = suggest(); $('[data-sg]').textContent = tx('المقترح', 'Suggested') + ': ' + N(suggest()); });
  const done = (stt) => { x.comment = $('#cm').value; const g = $('#gr').value === '' ? suggest() : Math.max(0, Math.min(max, +$('#gr').value));
    if (stt === 'ok') x.grade = g; x.status = stt; x.by = me().name; x.byAt = new Date().toISOString().slice(0, 16).replace('T', ' '); save(); log(`${stt === 'ok' ? 'Approved' : 'Returned'} ${stn.id} for ${s.name}${stt === 'ok' ? ` (${g}/${max})` : ''}`); toast(stt === 'ok' ? `✓ ${N(g)}/${N(max)}` : '↩'); go('review'); };
  $('[data-ap]').onclick = () => done('ok'); $('[data-sb]').onclick = () => done('back');
}

/* ===================== project management dashboard ===================== */
let dashTab = 'ov';
Q.V.viewDash = () => {
  root.className = 'app wide'; const St = D().students, n = St.length, owner = S().role === 'owner';
  root.innerHTML = `${topbar(owner ? `<a class="langbtn" href="#admin">${t('admin')}</a>` : '')}<main class="stack-lg">${tabsBar([['ov', t('overview'), 'chart'], ['gr', t('grades'), 'star'], ['lb', t('honor'), 'sparkle']], dashTab, 'dt')}<div id="dv"></div></main>`;
  $$('[data-dt]').forEach(b => b.onclick = () => { dashTab = b.dataset.dt; Q.V.viewDash(); });
  if (dashTab === 'gr') { $('#dv').innerHTML = gradebook(St); return; }
  if (dashTab === 'lb') { $('#dv').innerHTML = `<div class="grid g2 m1">${honorCard(St)}${Q.TEAMS.map(tm => `<div class="card stack"><h3 style="color:${tm.color}">${esc(L(tm))}</h3><div class="hbar"><span class="small">${t('teamProg')}</span><div class="bar"><i style="width:${teamPct(tm.id)}%;background:${tm.color}"></i></div><b class="small">${pct(teamPct(tm.id))}</b></div>${C.honorBoard('grades', St.filter(s => s.team === tm.id))}</div>`).join('')}</div>`; bindHonor($('#dv'), St); return; }
  const active = new Set([...D().subs.map(x => x.sid), ...D().moods.filter(m => m.d <= 6).map(m => m.sid)]).size;
  const okSubs = D().subs.filter(x => x.status === 'ok'), pend = D().subs.filter(x => x.status === 'sub').length;
  const hb = avg(St.map(s => s.happyBefore)), hn = avg(St.map(s => s.happyNow)), lis = St.reduce((a, s) => a + listensOf(s.id) + recitesOf(s.id), 0);
  const c = chNow(), chAvg = c ? avg(St.map(s => chRate(s.id, c))) : 0, saStart = St.map(s => mirrorOf(s.id, 'start')).filter(x => x?.done);
  const byTeam = Q.TEAMS.map(tm => ({ tm, p: teamPct(tm.id) }));
  const act = Array.from({ length: 14 }, (_, k) => new Set(D().moods.filter(m => m.d === 13 - k).map(m => m.sid)).size);
  const spots = okSubs.filter(x => x.answers?.mission).slice(0, 3);
  $('#dv').innerHTML = `<div class="stack-lg">
  <section class="stack"><p class="small muted">${t('dash')} · ${Q.date(today())}</p><h1 style="max-width:30ch">${AR() ? `${N(Math.round(active / n * 100))}٪ من الطلاب بدأوا رحلتهم، والسعادة ارتفعت من ${f1(hb)} إلى ${f1(hn)}` : `${Math.round(active / n * 100)}% of students have started, and happiness rose from ${hb.toFixed(1)} to ${hn.toFixed(1)}`}</h1></section>
  <section class="grid g4">${[[t('participation'), pct(Math.round(active / n * 100)), `${N(active)}/${N(n)}`], [t('completion'), N(okSubs.length), `${N(pend)} ${tx('بانتظار المراجعة', 'awaiting review')}`],
    [t('challenges'), pct(Math.round(chAvg)), c ? esc(c.title) : ''], [t('recitation'), N(lis), tx('مرة استماع وتسميع', 'listens & recitations')]]
    .map(([a, b, d]) => `<div class="card kpi"><p class="small muted">${a}</p><b>${b}</b><span class="delta">${d}</span></div>`).join('')}</section>
  <section class="grid g2 m1"><div class="card stack"><h3>${t('byTeam')}</h3>${byTeam.map(b => `<div class="hbar"><span class="small"><b style="color:${b.tm.color}">●</b> ${esc(L(b.tm))}</span><div class="bar"><i style="width:${b.p}%;background:${b.tm.color}"></i></div><b class="small">${pct(b.p)}</b></div>`).join('')}
    <div class="hbar"><span class="small">${t('happiness')}</span><div class="bar"><i style="width:${hn * 10}%"></i></div><b class="small">${f1(hn)}</b></div>
    <div class="hbar"><span class="small">${t('mirrors')}</span><div class="bar"><i style="width:${avg(saStart.map(x => x.total)) / 45 * 100}%"></i></div><b class="small">${saStart.length ? f1(avg(saStart.map(x => x.total))) : '—'}/${N(45)}</b></div></div>
    <div class="card stack"><h3>${t('activity')}</h3><div class="fig" style="min-height:130px"><svg class="spark" id="sp"></svg></div><p class="tiny muted">${tx('عدد الطلاب النشطين يوميًا', 'Daily active students')}</p></div></section>
  <section class="grid g2 m1"><div class="card stack"><h3>${t('kpis')}</h3>${[[tx('مبادرات ناجحة (الهدف ٣)', 'Successful initiatives (target 3)'), 1, 3], [tx('رضا المستفيدين (الهدف ٨٠٪)', 'Beneficiary satisfaction (target 80%)'), 0, 80], [tx('المحطات المشتركة المنجزة', 'Shared stations completed'), 1, sharedSt().length]]
      .map(([l, v, g]) => `<div class="hbar wide-l"><span class="small">${l}</span><div class="bar"><i style="width:${v / g * 100}%"></i></div><b class="small">${N(v)}/${N(g)}</b></div>`).join('')}
      <p class="tiny muted">${tx('أرقام تجريبية للعرض.', 'Sample figures for the demo.')}</p></div>
    <div class="card stack"><h3>${t('spotlight')}</h3>${spots.map(x => { const s = St.find(y => y.id === x.sid); return `<div class="paper"><p>«${esc(x.answers.mission)}»</p><p class="tiny muted" style="margin-top:6px">— ${esc(s.name)} · ${esc(L(team(s.team)))}</p></div>`; }).join('')}</div></section>
  ${window.QCONFIG?.SUPABASE_URL ? '' : `<p class="tiny muted" style="text-align:center">${t('demoBanner')}</p>`}</div>`;
  const sp = $('#sp'), drawSp = () => { const W = sp.clientWidth, Hh = sp.clientHeight, mx = Math.max(...act, 1), px = (k) => 8 + k * (W - 16) / 13, py = (v) => Hh - 14 - v / mx * (Hh - 30);
    const d = act.map((v, k) => `${k ? 'L' : 'M'}${px(k)},${py(v)}`).join('');
    sp.innerHTML = `<path d="${d} L${px(13)},${Hh - 14} L${px(0)},${Hh - 14}Z" fill="#F3952322"/><path d="${d}" fill="none" stroke="#F39523" stroke-width="3" stroke-linejoin="round"/><circle cx="${px(13)}" cy="${py(act[13])}" r="5" fill="#18873B"/><text x="${px(13) - 8}" y="${py(act[13]) - 10}" font-size="13" font-weight="700" fill="#18873B" text-anchor="end">${N(act[13])}</text>`; };
  new ResizeObserver(drawSp).observe(sp);
};

/* ===================== owner control panel ===================== */
/* drag to reorder (mouse + touch): items carry data-id, the handle is .grip */
function sortable(list, onDone) {
  $$('.grip', list).forEach(h => h.onpointerdown = (e) => {
    const item = h.closest('[data-id]'); if (!item) return; e.preventDefault(); item.classList.add('dragging');
    const move = (ev) => { const sibs = [...list.children].filter(x => x !== item && x.dataset.id); const next = sibs.find(s => { const r = s.getBoundingClientRect(); return ev.clientY < r.top + r.height / 2; });
      next ? list.insertBefore(item, next) : list.append(item); };
    const up = () => { removeEventListener('pointermove', move); removeEventListener('pointerup', up); removeEventListener('pointercancel', up); item.classList.remove('dragging'); onDone([...list.children].map(x => x.dataset.id).filter(Boolean)); };
    addEventListener('pointermove', move); addEventListener('pointerup', up); addEventListener('pointercancel', up);
  });
}
let adminTab = 'students', adminHub = true;
const PHONE = () => matchMedia('(max-width:600px)').matches;
let _admMq; 
const STEP_TYPES = [['text', 'سؤال مفتوح (كتابة)', 'Open question'], ['quiz', 'اختيار من متعدد', 'Multiple choice'], ['video', 'فيديو (رابط أو رفع)', 'Video (link or upload)'], ['upload', 'رفع ملف / صورة', 'File / photo upload'],
  ['scale', 'مقياس ١–١٠', 'Scale 1–10'], ['pillars', 'أركان السعادة', 'Happiness pillars'], ['mission', 'رسالتي في الحياة', 'Life mission'], ['recite', 'آية للاستماع والتسميع', 'Verse to listen & recite'],
  ['cards', 'بطاقات OMAR FLOW', 'OMAR FLOW cards'], ['cards-virtues', 'بطاقات الصفات', 'Virtue cards'], ['challenge', 'رابط التحديات الشهرية', 'Monthly challenges link'], ['choose-team', 'اختيار الفريق', 'Choose team'], ['choose-virtue', 'اختيار الصفة', 'Choose virtue']];
const ICONS = ['compass', 'sun', 'heart', 'users', 'shield', 'star', 'target', 'flame', 'globe', 'file', 'book', 'chart', 'pen', 'search', 'megaphone', 'sprout'];
const randPass = () => ['Rose', 'Palm', 'Nile', 'Star', 'Moon'][Math.random() * 5 | 0] + (1000 + Math.random() * 9000 | 0);
Q.V.viewAdmin = () => {
  root.className = 'app wide adm';
  if (!_admMq) { _admMq = matchMedia('(max-width:600px)'); _admMq.addEventListener('change', () => { if (location.hash.startsWith('#admin') && !$('.viewbar')) Q.V.viewAdmin(); }); }
  const tabsA = [['students', t('students'), 'users'], ['teams', tx('المجموعات', 'Groups'), 'flag'], ['supervisors', t('supervisors'), 'shield'], ['stations', t('stations'), 'map'], ['ayat', t('ayat'), 'book'], ['criteria', tx('معايير التقييم', 'Criteria (KPIs)'), 'target'],
    ['challenges', t('challenges'), 'flame'], ['mirrors', t('mirrors'), 'mirror'], ['drive', t('drive'), 'drive'], ['library', tx('المصادر', 'Library'), 'search'], ['settings', tx('الجولة التعريفية', 'Welcome tour'), 'play'], ['audit', t('audit'), 'file']];
  const topX = `<button class="langbtn vabtn" data-viewas title="${tx('عرض التطبيق كشخص', 'View as someone')}">${I('eye', 'width=16 style="vertical-align:-3px"')}<span> ${tx('عرض كـ', 'View as')}</span></button><a class="langbtn" href="#review">${t('inbox')}</a><a class="langbtn" href="#dash">${tx('اللوحة', 'Dashboard')}</a>`;
  const render = { students: adminStudents, teams: adminTeams, supervisors: adminSups, stations: adminStations, ayat: adminAyat, criteria: adminCriteria, challenges: adminChallenges, mirrors: adminMirrors, drive: adminDrive, library: adminLibrary, settings: adminSettings, audit: adminAudit };
  if (PHONE()) {
    const pend = D().subs.filter(x => x.status === 'sub').length;
    const cnt = { students: D().students.length, supervisors: D().sups.length, stations: ST().length, challenges: (D().challenges || []).length, mirrors: (D().saRounds || []).length };
    if (adminHub) {
      root.innerHTML = `${topbar()}<main class="stack-lg"><section class="stack"><h1 class="ph1">${t('admin')}</h1><p class="muted small">${tx('اختر ما تريد إدارته.', 'Pick what you want to manage.')}</p></section>
      <section class="qacts"><a class="qact hot" href="#review">${I('inbox')}<b>${t('inbox')}</b>${pend ? `<span class="qn">${N(pend)}</span>` : ''}</a><a class="qact" href="#dash">${I('chart')}<b>${tx('اللوحة', 'Dashboard')}</b></a><button class="qact" data-viewas>${I('eye')}<b>${tx('عرض كـ', 'View as')}</b></button></section>
      <section class="hub">${tabsA.map(([k, label, ic]) => `<button class="hubt" data-at="${k}"><span class="badge">${I(ic)}</span><b>${label}</b>${cnt[k] != null ? `<span class="tiny muted">${N(cnt[k])}</span>` : ''}</button>`).join('')}</section></main>`;
      $$('[data-at]').forEach(b => b.onclick = () => { adminTab = b.dataset.at; adminHub = false; Q.V.viewAdmin(); scrollTo(0, 0); });
      return;
    }
    const cur = tabsA.find(x => x[0] === adminTab) || tabsA[0];
    root.innerHTML = `${topbar()}<main class="stack"><div class="secbar"><button class="iconbtn" data-hub aria-label="${tx('رجوع', 'Back')}">${backI(20)}</button><span class="badge sm">${I(cur[2])}</span><h2 class="grow">${cur[1]}</h2></div><section id="ap"></section></main>`;
    $('[data-hub]').onclick = () => { adminHub = true; Q.V.viewAdmin(); scrollTo(0, 0); };
    (render[adminTab] || adminStudents)($('#ap'));
    return;
  }
  root.innerHTML = `${topbar(`<button class="langbtn vabtn" data-viewas title="${tx('عرض التطبيق كشخص', 'View as someone')}">${I('eye', 'width=16 style="vertical-align:-3px"')}<span> ${tx('عرض كـ', 'View as')}</span></button><a class="langbtn" href="#review">${t('inbox')}</a><a class="langbtn" href="#dash">${tx('اللوحة', 'Dashboard')}</a>`)}<main class="stack-lg"><section class="stack"><h1>${t('admin')}</h1><p class="muted small">${tx('أنت قائد المشروع والمشرف العام. كل عرض أو تغيير لكلمة مرور يُسجَّل في السجلّ.', 'You are the project leader and lead supervisor. Every password view or change is written to the audit log.')}</p>
  <details class="card flat guide"><summary>${I('help', 'width=18 style="vertical-align:-3px"')} ${tx('ماذا يمكنك التحكم فيه؟', 'What can you control?')}</summary><ul class="small">
    <li><b>${t('students')} / ${t('supervisors')}:</b> ${tx('الفريق والمشرف والبريد، عرض كلمة المرور أو إعادة ضبطها.', 'team, supervisor, email; view or reset passwords.')}</li>
    <li><b>${t('stations')}:</b> ${tx('اسحب ⠿ لترتيب المحطات، وعدّل كل مهامها: نوع السؤال، الإجابة الصحيحة، الحد الأدنى للكلمات (الافتراضي ٥٠)، فيديو برابط أو برفع ملف.', 'drag ⠿ to reorder; edit every task: type, correct answer, minimum words (default 50), video by link or upload.')}</li>
    <li><b>${tx('معايير التقييم', 'Criteria')}:</b> ${tx('مؤشرات الأداء لكل مسار تصبح معايير يقيّم بها المشرف الطالب.', "each track's KPIs become the criteria supervisors grade with.")}</li>
    <li><b>${t('challenges')}:</b> ${tx('أضف تحدي كل شهر وعدّل أسابيعه وآياته وأسئلته وملفاته.', "add each month's challenge; edit its weeks, verses, questions and files.")}</li>
    <li><b>${t('mirrors')}:</b> ${tx('حدّد متى يظهر التقييم الذاتي: بداية ومنتصف ونهاية المشروع.', 'choose when the self-assessment appears: start, middle, end.')}</li></ul></details></section>
  ${tabsBar(tabsA, adminTab, 'at')}<section id="ap"></section></main>`;
  $$('[data-at]').forEach(b => b.onclick = () => { adminTab = b.dataset.at; Q.V.viewAdmin(); });
  const ap = $('#ap');
  ({ students: adminStudents, teams: adminTeams, supervisors: adminSups, stations: adminStations, ayat: adminAyat, criteria: adminCriteria, challenges: adminChallenges, mirrors: adminMirrors, drive: adminDrive, library: adminLibrary, settings: adminSettings, audit: adminAudit }[adminTab] || adminStudents)(ap);
};
function pwCell(obj, key) { return `<span class="row" style="gap:4px"><span class="mono" data-pw="${key}">••••••••</span><button class="iconbtn sm" data-eye="${key}" aria-label="${t('show')}">${I('eye')}</button><button class="iconbtn sm" data-rs="${key}" aria-label="${t('reset')}">${I('refresh')}</button></span>`; }
function bindPw(scope, find, again) {
  $$('[data-eye]', scope).forEach(b => b.onclick = () => { const o = find(b.dataset.eye), el = $(`[data-pw="${b.dataset.eye}"]`, scope), on = el.textContent.startsWith('•');
    el.textContent = on ? o.pass : '••••••••'; b.innerHTML = I(on ? 'eyeoff' : 'eye'); if (on) log(`Viewed password of ${o.name}`); });
  $$('[data-rs]', scope).forEach(b => b.onclick = () => { const o = find(b.dataset.rs); o.pass = randPass(); log(`Reset password of ${o.name}`);
    sheet(`<div class="stack" style="text-align:center"><h3>${esc(o.name)}</h3><p>${t('newPass', { p: `<b class="mono" style="font-size:22px">${esc(o.pass)}</b>` })}</p><button class="btn block" data-cp>${t('copy')}</button><button class="btn ghost block" data-close>OK</button></div>`,
      sc => $('[data-cp]', sc).onclick = () => navigator.clipboard?.writeText(o.pass).then(() => toast(t('copied'))).catch(() => {})); again(); });
}
function pickStudent(title, done) {
  const sc = sheet(`<div class="stack"><h2>${title}</h2><input class="input" id="pk" placeholder="${tx('ابحث بالاسم', 'Search by name')}"><div class="plist" id="pkl"></div></div>`);
  const draw = (q = '') => { $('#pkl', sc).innerHTML = Q.TEAMS.map(tm => { const k = D().students.filter(x => x.team === tm.id && x.name.toLowerCase().includes(q.toLowerCase()));
    return k.length ? `<p class="tiny muted" style="margin:10px 0 2px;color:${tm.color}">${esc(L(tm))}</p>` + k.map(x => `<button class="prow" data-pk="${x.id}"><span class="av" style="background:${tm.color}">${esc(initials(x.name))}</span><span class="grow"><b>${esc(x.name)}</b></span>${chev(16)}</button>`).join('') : ''; }).join('');
    $$('[data-pk]', sc).forEach(b => b.onclick = () => { sc.remove(); done(b.dataset.pk); }); };
  draw(); $('#pk', sc).oninput = (e) => draw(e.target.value);
}
const saveTeams = (what) => { D().teams = structuredClone(Q.TEAMS); save(); log(what); toast('✓'); };
function adminTeams(ap) {
  const opts = (cur) => Q.TEAMS.map(tm => `<option value="${tm.id}" ${tm.id === cur ? 'selected' : ''}>${esc(L(tm))}</option>`).join('');
  ap.innerHTML = `<div class="stack"><p class="small muted">${tx('غيّر أسماء المجموعات وألوانها، وانقل الطلاب والمشرفين بينها. كل مشرف يتابع كل طلاب مجموعته، فإذا وضعت مشرفَين في مجموعة واحدة يشتركان في طلابها.', 'Rename groups, change colours, and move students and supervisors between them. A supervisor follows every student in their group, so two supervisors in one group share its students.')}</p>
    <div class="grid g2 m1">${Q.TEAMS.map((tm, i) => { const kids = D().students.filter(x => x.team === tm.id), sps = D().sups.filter(x => x.team === tm.id), sts = trackSt(tm.id).length;
      return `<div class="card stack" style="border-top:4px solid ${tm.color}"><div class="row"><input type="color" data-tc="${i}" value="${tm.color}" style="width:42px;height:42px;border:0;background:none;padding:0;flex:none" aria-label="${tx('اللون', 'Colour')}"><input class="input grow" data-tar="${i}" value="${esc(tm.ar)}" placeholder="${tx('اسم المجموعة', 'Group name')}"></div>
        <input class="input" data-ten="${i}" value="${esc(tm.en || '')}" placeholder="English name" style="direction:ltr">
        <div class="stack" style="gap:6px"><b class="small">${tx('المشرفون', 'Supervisors')} (${N(sps.length)})</b>${sps.map(sp => `<div class="row"><span class="grow small">${esc(sp.name)}</span><select class="sel" style="max-width:52%" data-mvs="${sp.id}">${opts(tm.id)}</select></div>`).join('') || `<span class="tiny muted">${tx('لا يوجد مشرف — الطلاب هنا يتابعهم قائد المشروع.', 'No supervisor — the project leader follows these students.')}</span>`}</div>
        <div class="stack" style="gap:6px"><b class="small">${tx('الطلاب', 'Students')} (${N(kids.length)})</b>${kids.map(st => `<div class="row"><span class="grow small">${esc(st.name)}</span><select class="sel" style="max-width:52%" data-mvt="${st.id}">${opts(tm.id)}</select></div>`).join('') || `<span class="tiny muted">—</span>`}</div>
        <p class="tiny muted">${N(sts)} ${tx('محطة خاصة بالمجموعة', 'group stations')}</p>
        ${!kids.length && !sps.length && !sts && Q.TEAMS.length > 1 ? `<button class="btn ghost sm" data-tdel="${i}" style="color:var(--red);align-self:flex-start">${tx('حذف المجموعة', 'Delete group')}</button>` : ''}</div>`; }).join('')}</div>
    <button class="btn ghost" data-tadd style="align-self:flex-start">${I('plus')} ${tx('أضف مجموعة', 'Add group')}</button>
    <p class="tiny muted">${tx('بعد نقل طلاب أو مشرفين، افتح سكربت درايف وشغّل setupFolders لتحديث مشاركة المجلدات.', 'After moving people, run setupFolders in the Drive script to update folder sharing.')}</p></div>`;
  const again = () => adminTeams(ap);
  $$('[data-tar]', ap).forEach(el => el.onchange = () => { const tm = Q.TEAMS[+el.dataset.tar]; tm.ar = el.value.trim() || tm.ar; saveTeams(`Renamed group ${tm.id}`); again(); });
  $$('[data-ten]', ap).forEach(el => el.onchange = () => { const tm = Q.TEAMS[+el.dataset.ten]; tm.en = el.value.trim(); saveTeams(`Renamed group ${tm.id} (EN)`); });
  $$('[data-tc]', ap).forEach(el => el.onchange = () => { Q.TEAMS[+el.dataset.tc].color = el.value; saveTeams('Group colour'); again(); });
  $$('[data-mvt]', ap).forEach(el => el.onchange = () => { const st = D().students.find(x => x.id === el.dataset.mvt); st.team = el.value; const sp = D().sups.find(x => x.team === el.value); st.sup = sp ? sp.id : null; save(); log(`Moved ${st.name} → ${el.value}`); toast('✓'); again(); });
  $$('[data-mvs]', ap).forEach(el => el.onchange = () => { const sp = D().sups.find(x => x.id === el.dataset.mvs); sp.team = el.value; D().students.filter(x => x.sup === sp.id && x.team !== sp.team).forEach(x => { const o = D().sups.find(y => y.team === x.team && y.id !== sp.id); x.sup = o ? o.id : null; }); save(); log(`Moved supervisor ${sp.name} → ${el.value}`); toast('✓'); again(); });
  $$('[data-tdel]', ap).forEach(el => el.onclick = () => { const tm = Q.TEAMS[+el.dataset.tdel]; Q.TEAMS.splice(+el.dataset.tdel, 1); saveTeams(`Deleted group ${tm.id}`); again(); });
  $('[data-tadd]', ap).onclick = () => { const cols = ['#7B5EA7', '#2E9E83', '#D9534F', '#5B8DEF', '#C27C0E'], n = Q.TEAMS.length; Q.TEAMS.push({ id: 'g' + Date.now().toString(36), ar: tx('مجموعة جديدة', 'New group'), en: 'New group', color: cols[n % cols.length], icon: 'users', focusAr: '', focusEn: '', missionAr: '', missionEn: '' }); saveTeams('Added group'); again(); };
}
function stuSheet(id, after) {
  const s = D().students.find(x => x.id === id); if (!s) return;
  sheet(`<div class="stack"><div class="row"><span class="av lg" style="background:${team(s.team)?.color || 'var(--g)'}">${esc(s.name.trim()[0] || '?')}</span><div class="grow"><h2>${esc(s.name)}</h2><p class="tiny muted">${esc(s.grade || '')} · ${N(gradeSum(s.id))} ${tx('درجة', 'pts')}</p></div></div>
    <label class="field"><span>${t('team')}</span><select data-f="team" class="sel">${Q.TEAMS.map(tm => `<option value="${tm.id}" ${tm.id === s.team ? 'selected' : ''}>${esc(L(tm))}</option>`).join('')}</select></label>
    <div class="kv"><span class="muted small">${tx('المشرفون (كل مشرفي المجموعة)', 'Supervisors (all of the group’s)')}</span><b class="small" data-supn>${esc(supNames(s))}</b></div>
    <div class="kv"><span class="muted small">${t('user')}</span><b class="mono">${esc(s.user)}</b></div>
    <div class="kv"><span class="muted small">${t('pass')}</span>${pwCell(s, s.id)}</div>
    <button class="btn ghost block" data-ptask>${I('star')} ${tx('أضف مهمة خاصة بهذا الطالب', 'Add a task just for this student')}</button>
    <button class="btn ghost block" data-close>${tx('تم', 'Done')}</button></div>`, sc => {
    $('[data-ptask]', sc).onclick = () => { sc.querySelector('[data-close]')?.click(); editStation(null, 'p:' + s.id); };
    $$('[data-f]', sc).forEach(sel => sel.onchange = () => { s[sel.dataset.f] = sel.value; if (sel.dataset.f === 'team') { s.sup = D().sups.find(x => x.team === s.team)?.id || null; const n = $('[data-supn]', sc); if (n) n.textContent = supNames(s); } save(); log(`Changed ${sel.dataset.f} of ${s.name} → ${sel.value}`); toast('✓'); after(); });
    bindPw(sc, (k) => D().students.find(x => x.id === k), after); });
}
function supSheet(id, after) {
  const sp = D().sups.find(x => x.id === id); if (!sp) return;
  const kids = D().students.filter(s => supOf(sp, s));
  sheet(`<div class="stack"><h2>${esc(sp.name)}</h2>
    <label class="field"><span>${tx('الاسم', 'Name')}</span><input class="input" data-sn value="${esc(sp.name)}"></label>
    <label class="field"><span>${tx('البريد (حساب جوجل المدرسي)', 'Email (school Google account)')}</span><input class="input" data-se value="${esc(sp.email || '')}" style="direction:ltr" type="email"></label>
    <label class="field"><span>${tx('المجموعة', 'Group')}</span><select class="sel" data-sg>${Q.TEAMS.map(tm => `<option value="${tm.id}" ${tm.id === sp.team ? 'selected' : ''}>${esc(L(tm))}</option>`).join('')}</select></label>
    <div class="kv"><span class="muted small">${t('pass')}</span>${pwCell(sp, sp.id)}</div>
    <div class="stack" style="gap:6px"><span class="muted small">${t('students')} (${N(kids.length)})</span><div class="row wrap">${kids.map(k => `<span class="chip">${esc(k.name)}</span>`).join('') || '—'}</div></div>
    <button class="btn ghost block" data-close>${tx('تم', 'Done')}</button></div>`, sc => {
    $('[data-sn]', sc).onchange = (e) => { sp.name = e.target.value.trim() || sp.name; save(); log(`Renamed supervisor ${sp.id}`); toast('✓'); after(); };
    $('[data-se]', sc).onchange = (e) => { if (!/.+@.+\..+/.test(e.target.value)) return toast(tx('بريد غير صحيح', 'Invalid email')); sp.email = e.target.value.trim().toLowerCase(); save(); log(`Email of ${sp.name} → ${sp.email}`); toast('✓'); after(); };
    $('[data-sg]', sc).onchange = (e) => { sp.team = e.target.value; save(); log(`Moved supervisor ${sp.name} → ${sp.team}`); toast('✓'); after(); sc.querySelector('[data-close]')?.click(); };
    bindPw(sc, (k) => D().sups.find(x => x.id === k), after); });
}
function addPerson(kind, after) {
  sheet(`<div class="stack"><h2>${kind === 'student' ? tx('إضافة طالب', 'Add a student') : tx('إضافة مشرف', 'Add a supervisor')}</h2>
    <label class="field"><span>${tx('الاسم', 'Name')}</span><input class="input" id="an"></label>
    <label class="field"><span>${tx('البريد المدرسي (يصبح اسم المستخدم)', 'School email (becomes the username)')}</span><input class="input" id="ae" type="email" style="direction:ltr"></label>
    <label class="field"><span>${t('team')}</span><select class="sel" id="at">${Q.TEAMS.map(tm => `<option value="${tm.id}">${esc(L(tm))}</option>`).join('')}</select></label>
    ${kind === 'student' ? `<p class="tiny muted">${tx('يتابعه تلقائيًا كل مشرفي المجموعة التي تختارها.', 'All supervisors of the chosen group follow this student automatically.')}</p>` : ''}
    <button class="btn block" data-ok>${t('add')}</button></div>`, sc => {
    $('[data-ok]', sc).onclick = () => { const name = $('#an', sc).value.trim(), email = $('#ae', sc).value.trim().toLowerCase();
      if (!name || !/.+@.+\..+/.test(email)) return toast(tx('اكتب الاسم والبريد', 'Add the name and email'));
      const id = email.split('@')[0]; if ([...D().students, ...D().sups].some(x => x.id === id)) return toast(tx('هذا الحساب موجود', 'This account already exists'));
      const o = { id, name, email, user: id, pass: randPass(), team: $('#at', sc).value };
      if (kind === 'student') D().students.push({ ...o, sup: D().sups.find(x => x.team === o.team)?.id || null, grade: 'MYP4', virtue: 'ihsan', streak: 0, done: [], happyBefore: null, happyNow: null }); else D().sups.push(o);
      save(); log(`Added ${kind} ${name}`); sc.remove(); toast(tx(`تمت الإضافة — كلمة المرور: ${o.pass}`, `Added — password: ${o.pass}`)); after(); }; });
}
function adminStudents(ap) {
  const H = [tx('الطالب', 'Student'), t('team'), tx('المشرف', 'Supervisor'), t('user'), t('pass'), t('grades')];
  const req = D().audit.filter(a => /PASSWORD RESET REQUESTED/.test(a.what)).slice(0, 5);
  ap.innerHTML = `${req.length ? `<div class="card stack" style="border:1.5px solid var(--o);margin-bottom:12px"><h3>${I('lock', 'width=18 style="vertical-align:-3px"')} ${tx('طلبات كلمة مرور جديدة', 'Password reset requests')}</h3>${req.map(a => `<p class="small">${esc(a.who)} <span class="tiny muted">${esc(a.at)}</span></p>`).join('')}<p class="tiny muted">${tx('اضغط ↻ بجانب اسم الطالب لإنشاء كلمة مرور جديدة، ثم أرسلها له.', 'Tap ↻ next to the student to create a new password, then send it to them.')}</p></div>` : ''}<div class="card stack"><div class="row wrap"><input class="input grow" id="q" placeholder="${t('search')}" style="max-width:320px"><button class="btn sm" data-addstu>${I('plus')} ${tx('طالب', 'Student')}</button><button class="btn ghost sm" data-csv>${I('copy')} CSV</button></div><div class="scroll"><table class="rt"><thead><tr>${H.map(h => `<th>${h}</th>`).join('')}</tr></thead><tbody id="tb"></tbody></table></div></div>`;
  const rows = (q = '') => { $('#tb').innerHTML = D().students.filter(s => s.name.includes(q)).map(s => `<tr><td data-l="${H[0]}"><span><b>${esc(s.name)}</b> <span class="tiny muted">${esc(s.grade)}</span></span></td>
    <td data-l="${H[1]}"><select data-f="team" data-id="${s.id}" class="sel">${Q.TEAMS.map(tm => `<option value="${tm.id}" ${tm.id === s.team ? 'selected' : ''}>${esc(L(tm))}</option>`).join('')}</select></td>
    <td data-l="${H[2]}"><span class="small" data-supn="${s.id}">${esc(supNames(s))}</span></td>
    <td data-l="${H[3]}"><span class="mono">${esc(s.user)}</span></td><td data-l="${H[4]}">${pwCell(s, s.id)}</td><td class="num" data-l="${H[5]}">${N(gradeSum(s.id))}</td></tr>`).join('');
    $$('[data-f]', ap).forEach(sel => sel.onchange = () => { const s = D().students.find(x => x.id === sel.dataset.id); s[sel.dataset.f] = sel.value; if (sel.dataset.f === 'team') { s.sup = D().sups.find(x => x.team === s.team)?.id || null; const n = $(`[data-supn="${s.id}"]`, ap); if (n) n.textContent = supNames(s); } save(); log(`Changed ${sel.dataset.f} of ${s.name} → ${sel.value}`); toast('✓'); });
    bindPw(ap, (id) => D().students.find(x => x.id === id), () => rows($('#q').value)); };
  if (PHONE()) { $('.scroll', ap).outerHTML = `<div class="plist" id="pl"></div>`; $('#q', ap).style.maxWidth = 'none';
    const prow = (q = '') => { $('#pl').innerHTML = D().students.filter(s => s.name.includes(q)).map(s => `<button class="prow" data-ps="${s.id}"><span class="av" style="background:${team(s.team)?.color || 'var(--g)'}">${esc(s.name.trim()[0] || '?')}</span><span class="grow"><b>${esc(s.name)}</b><span class="tiny muted">${esc(L(team(s.team)) || '')} · ${esc(supNames(s))}</span></span><span class="tiny num">${N(gradeSum(s.id))}</span>${I('chev', 'width=16 class="chv"')}</button>`).join('') || `<p class="tiny muted">${tx('لا نتائج', 'No results')}</p>`;
      $$('[data-ps]', ap).forEach(b => b.onclick = () => stuSheet(b.dataset.ps, () => prow($('#q').value))); };
    prow(); $('#q').oninput = (e) => prow(e.target.value);
  } else { rows(); $('#q').oninput = (e) => rows(e.target.value); }
  $('[data-addstu]', ap).onclick = () => addPerson('student', () => adminStudents(ap));
  $('[data-csv]').onclick = () => { const csv = ['name,grade,team,supervisor,username,password,points', ...D().students.map(s => [s.name, s.grade, L(team(s.team)), supNames(s), s.user, s.pass, gradeSum(s.id)].join(','))].join('\n');
    navigator.clipboard?.writeText(csv).then(() => toast(t('copied'))).catch(() => {}); log('Copied roster CSV'); };
}
function adminSups(ap) {
  const H = [tx('المشرف', 'Supervisor'), tx('البريد (حساب جوجل المدرسي)', 'Email (school Google account)'), tx('المجموعة', 'Group'), t('pass'), t('students')];
  ap.innerHTML = `<div class="card stack"><p class="small muted">${tx('البريد هو ما يُستخدم لتسجيل الدخول ولمشاركة مجلدات درايف الخاصة بطلاب كل مشرف تلقائيًا.', "The email is used to sign in and to share each supervisor's student folders in Drive automatically.")}</p>
    <div class="scroll"><table class="rt"><thead><tr>${H.map(h => `<th>${h}</th>`).join('')}</tr></thead><tbody>${D().sups.map(sp => `<tr><td data-l="${H[0]}"><input class="input" data-sn="${sp.id}" value="${esc(sp.name)}"></td><td data-l="${H[1]}"><input class="input" data-se="${sp.id}" value="${esc(sp.email)}" style="direction:ltr" type="email"></td><td data-l="${H[2]}"><select class="sel" data-sgt="${sp.id}">${Q.TEAMS.map(tm => `<option value="${tm.id}" ${tm.id === sp.team ? 'selected' : ''}>${esc(L(tm))}</option>`).join('')}</select></td><td data-l="${H[3]}">${pwCell(sp, sp.id)}</td><td class="num" data-l="${H[4]}">${N(D().students.filter(s => supOf(sp, s)).length)}</td></tr>`).join('')}
    <tr><td data-l="${H[0]}"><b>${esc(Q.OWNER.name)}</b> <span class="chip">${tx('المشرف العام', 'Lead supervisor')}</span></td><td data-l="${H[1]}" class="mono">${esc(Q.OWNER.user)}</td><td data-l="${H[2]}"><span class="tiny muted">${tx('كل المجموعات', 'All groups')}</span></td><td data-l="${H[3]}"><span class="tiny muted">${tx('أنت', 'You')}</span></td><td class="num" data-l="${H[4]}">${N(D().students.length)}</td></tr></tbody></table></div>
    <button class="btn ghost sm" data-addsup style="align-self:flex-start">${I('plus')} ${tx('أضف مشرفًا', 'Add supervisor')}</button></div>`;
  if (PHONE()) { $('.scroll', ap).outerHTML = `<div class="plist">${D().sups.map(sp => `<button class="prow" data-pp="${sp.id}"><span class="av" style="background:${team(sp.team)?.color || 'var(--g)'}">${esc(sp.name.replace(/^أ\/\s*/, '').trim()[0] || '?')}</span><span class="grow"><b>${esc(sp.name)}</b><span class="tiny muted" style="direction:ltr;text-align:start">${esc(sp.email || '')}</span></span><span class="tiny num">${N(D().students.filter(s => supOf(sp, s)).length)}</span>${I('chev', 'width=16 class="chv"')}</button>`).join('')}
      <div class="prow static"><span class="av">${esc(Q.OWNER.name.trim()[0] || '?')}</span><span class="grow"><b>${esc(Q.OWNER.name)}</b><span class="tiny muted">${tx('المشرفة العامة — أنت', 'Lead supervisor — you')}</span></span><span class="tiny num">${N(D().students.length)}</span></div></div>`;
    $$('[data-pp]', ap).forEach(b => b.onclick = () => supSheet(b.dataset.pp, () => adminSups(ap))); $('[data-addsup]').onclick = () => addPerson('sup', () => adminSups(ap)); return; }
  $$('[data-sgt]', ap).forEach(el => el.onchange = () => { const sp = D().sups.find(x => x.id === el.dataset.sgt); sp.team = el.value; save(); log(`Moved supervisor ${sp.name} → ${sp.team}`); toast('✓'); adminSups(ap); });
  $$('[data-sn]', ap).forEach(el => el.onchange = () => { const sp = D().sups.find(x => x.id === el.dataset.sn); sp.name = el.value.trim() || sp.name; save(); log(`Renamed supervisor ${sp.id}`); toast('✓'); });
  $$('[data-se]', ap).forEach(el => el.onchange = () => { const sp = D().sups.find(x => x.id === el.dataset.se); if (!/.+@.+\..+/.test(el.value)) return toast(tx('بريد غير صحيح', 'Invalid email')); sp.email = el.value.trim().toLowerCase(); save(); log(`Email of ${sp.name} → ${sp.email}`); toast('✓'); });
  bindPw(ap, (id) => D().sups.find(x => x.id === id), () => adminSups(ap));
  $('[data-addsup]').onclick = () => addPerson('sup', () => adminSups(ap));
}
function renumber() { [...new Set(['shared', ...Q.TEAMS.map(x => x.id), ...ST().map(s => s.track)])].forEach(tr => trackSt(tr).forEach((s, i) => s.n = i + 1)); }
function adminStations(ap) {
  const block = (tr, name, color) => { const list = trackSt(tr);
    return `<div class="card stack"><div class="row between"><h3 style="color:${color || 'inherit'}">${esc(name)} <span class="tiny muted">(${N(list.length)})</span></h3><button class="btn sm" data-new="${tr}">${I('plus')} ${tx('محطة', 'Station')}</button></div>
    <div class="list sortable" data-tr="${tr}">${list.map(s => `<div class="strow" data-id="${s.id}"><button class="grip" aria-label="${tx('اسحب للترتيب', 'Drag to reorder')}">${I('grip')}</button><span class="badge">${I(s.icon)}</span><span class="grow"><b class="small">${N(s.n)}. ${esc(L(s))}</b><span class="tiny muted" style="display:block">${N(s.steps.length)} ${tx('مهام', 'tasks')} · ${N(s.points || 10)} ${tx('درجة', 'pts')}${s.due ? ' · ' + Q.date(s.due) : ''}${s.forceOpen ? ' · ' + tx('مفتوحة يدويًا', 'force-open') : ''}</span></span>
      <span class="row acts"><button class="btn ghost sm" data-ed="${s.id}">${I('pen', 'width=15')}<span class="hm"> ${tx('تعديل', 'Edit')}</span></button></span></div>`).join('')}</div></div>`; };
  const mineP = D().students.filter(st => personalSt(st.id).length);
  const personal = `<div class="card stack span2"><div class="row between wrap"><h3>${I('star', 'width=18 style="vertical-align:-3px;color:var(--o)"')} ${tx('مهام خاصة بطالب', 'Tasks for one student')}</h3><button class="btn sm" data-newp>${I('plus')} ${tx('مهمة لطالب', 'Task for a student')}</button></div>
    <p class="tiny muted">${tx('مهمة يراها طالب واحد فقط، في «رحلتي» تحت «مهام خاصة بك». تُسلَّم وتُقيَّم مثل أي محطة.', 'Seen by one student only, under “Tasks just for you” in their journey. Submitted and graded like any station.')}</p>
    ${mineP.length ? mineP.map(st => `<div class="stack" style="gap:6px"><b class="small">${esc(st.name)} <span class="tiny muted">· ${esc(L(team(st.team)) || '')}</span></b><div class="list">${personalSt(st.id).map(x => { const sb = subOf(st.id, x.id);
      return `<div class="strow"><span class="badge">${I(x.icon)}</span><span class="grow"><b class="small">${esc(L(x) || tx('بدون عنوان', 'Untitled'))}</b><span class="tiny muted" style="display:block">${N(x.steps.length)} ${tx('مهام', 'tasks')} · ${N(x.points || 10)} ${tx('درجة', 'pts')}${x.due ? ' · ' + Q.date(x.due) : ''}${sb ? ' · ' + (sb.status === 'ok' ? tx('مُقيَّمة', 'graded') : sb.status === 'back' ? tx('أُعيدت للتعديل', 'sent back') : tx('سُلِّمت', 'submitted')) : ''}</span></span><span class="row acts"><button class="btn ghost sm" data-ed="${x.id}">${I('pen', 'width=15')}<span class="hm"> ${tx('تعديل', 'Edit')}</span></button></span></div>`; }).join('')}</div></div>`).join('') : `<p class="small muted">${tx('لا توجد مهام خاصة بعد.', 'No personal tasks yet.')}</p>`}</div>`;
  ap.innerHTML = `<p class="small muted" style="margin-bottom:10px">${I('grip', 'width=16 style="vertical-align:-3px"')} ${tx('اسحب من المقبض لتغيير ترتيب المحطات — يُحفظ فورًا.', 'Drag the handle to reorder stations — saved instantly.')}</p><div class="grid g2 m1">${block('shared', t('shared'))}${Q.TEAMS.map(tm => block(tm.id, L(tm), tm.color)).join('')}${personal}</div>`;
  $('[data-newp]', ap).onclick = () => pickStudent(tx('مهمة خاصة لمن؟', 'A task for whom?'), (sid) => editStation(null, 'p:' + sid));
  $$('[data-ed]', ap).forEach(b => b.onclick = () => editStation(b.dataset.ed));
  $$('[data-new]', ap).forEach(b => b.onclick = () => editStation(null, b.dataset.new));
  $$('.sortable', ap).forEach(list => sortable(list, (order) => { const tr = list.dataset.tr, all = ST(), idx = all.map((s, i) => s.track === tr ? i : -1).filter(i => i >= 0), objs = order.map(id => all.find(s => s.id === id));
    idx.forEach((pos, k) => { all[pos] = objs[k]; }); renumber(); save(); log(`Reordered ${tr} stations`); toast(tx('تم حفظ الترتيب ✓', 'Order saved ✓')); adminStations(ap); }));
}
/* ---------- announce a new station or task: phone push + email to its students and their supervisors (leader confirms every send) ---------- */
const mailHtml = (name, head, text, btn, url) => `<div dir="rtl" style="font-family:Tahoma,Arial,sans-serif;max-width:520px;margin:auto;color:#1D2A22;line-height:1.8">
  <p style="font-size:16px">أهلًا ${esc(String(name || '').split(' ')[0])} 👋</p><h2 style="color:#17723A;margin:6px 0 10px;font-size:20px">${esc(head)}</h2>
  <p style="font-size:15px;white-space:pre-line">${esc(text)}</p>
  <p style="margin:22px 0"><a href="${esc(url)}" style="background:#17723A;color:#fff;text-decoration:none;padding:12px 24px;border-radius:24px;font-weight:bold">${esc(btn)}</a></p>
  <p style="font-size:12px;color:#7b867f">مشروع الصفات والسعادة · GPIS</p></div>`;
function notifyStation(id, why = 'new') {
  const s = station(id); if (!s) return;
  const tr = s.track, studs = D().students.filter(x => tr === 'shared' || x.team === tr || tr === 'p:' + x.id), sups = D().sups.filter(sp => studs.some(st => supOf(sp, st)));
  const personal = isPersonal(s), who = personal ? studs[0]?.name : (tr === 'shared' ? 'كل الطلاب' : L(team(tr)) || tr);
  const when = [s.opens && `تُفتح ${Q.date(s.opens)}`, s.due && `آخر موعد للتسليم ${Q.date(s.due)}`].filter(Boolean).join(' · ');
  const defT = personal ? `مهمة جديدة خاصة بك: ${s.ar}` : why === 'dates' ? `موعد محدَّث: ${s.ar}` : `محطة جديدة: ${s.ar}`;
  const defB = `${when || 'متاحة الآن في التطبيق'}.\nافتح «رحلتي» في التطبيق لتبدأ — بالتوفيق 🌟`;
  const sc = sheet(`<div class="stack nsheet"><h2>${I('bell', 'width=20 style="vertical-align:-3px;color:var(--o)"')} ${why === 'manual' ? tx('إرسال إشعار', 'Send an announcement') : tx('حُفظت ✓ — هل ترسل إشعارًا؟', 'Saved ✓ — send an announcement?')}</h2>
    <p class="small muted" style="margin:0">${esc(personal ? tx('مهمة خاصة لـ ', 'Task for ') + who : who)} · <b>${esc(s.ar)}</b></p>
    <label class="small"><b>${tx('العنوان', 'Title')}</b><input class="input" data-nt value="${esc(defT)}"></label>
    <label class="small"><b>${tx('الرسالة للطلاب', 'Message to students')}</b><textarea class="input" data-nb>${esc(defB)}</textarea></label>
    <div class="card" style="padding:4px 14px">
      <label class="nrow"><input type="checkbox" data-np checked> <span class="grow small">${tx('إشعار على الهاتف', 'Phone notification')}</span></label>
      <label class="nrow"><input type="checkbox" data-ne checked> <span class="grow small">${tx('رسالة بريد إلكتروني', 'Email')}</span></label>
      <label class="nrow"><input type="checkbox" data-ns ${sups.length ? 'checked' : 'disabled'}> <span class="grow small">${tx('المشرفون أيضًا', 'Supervisors too')} <span class="muted">(${N(sups.length)})</span></span></label>
    </div>
    <p class="small" style="margin:0">${tx('يصل إلى', 'Goes to')} <b>${N(studs.length)}</b> ${tx(studs.length === 1 ? 'طالب' : studs.length <= 10 ? 'طلاب' : 'طالبًا', studs.length === 1 ? 'student' : 'students')}${sups.length ? ` + <b data-nsc>${N(sups.length)}</b> ${tx(sups.length === 1 ? 'مشرف' : sups.length <= 10 ? 'مشرفين' : 'مشرفًا', sups.length === 1 ? 'supervisor' : 'supervisors')}` : ''}</p>
    <div class="row" style="gap:8px"><button class="btn grow" data-nsend>${I('send', 'width=16')} ${tx('أرسل', 'Send')}</button><button class="btn ghost" data-close>${tx('لاحقًا', 'Later')}</button></div>
    <p class="tiny muted" style="margin:0">${tx('تصل إشعارات الهاتف فورًا لمن فعّلها، ويُرسل البريد من بريدك خلال دقائق.', 'Phone alerts arrive at once for people who turned them on; emails go from your Gmail within minutes.')}</p></div>`);
  $('[data-nsend]', sc).onclick = async (e) => {
    const title = $('[data-nt]', sc).value.trim(), body = $('[data-nb]', sc).value.trim(), P = $('[data-np]', sc).checked, E = $('[data-ne]', sc).checked, withSups = $('[data-ns]', sc).checked;
    if (!title || !body) return toast(tx('اكتب العنوان والرسالة', 'Write a title and a message')); if (!P && !E) return toast(tx('اختر الهاتف أو البريد', 'Choose phone or email'));
    if (!Q.api?.live || !Q.api.notify) return toast(tx('الإرسال يعمل في النسخة الحقيقية فقط', 'Sending works in the live app only'));
    const b = e.currentTarget; b.disabled = true; b.innerHTML = tx('جارٍ الإرسال…', 'Sending…');
    const base = location.origin + location.pathname, oneLine = body.split('\n')[0];
    const supBody = `${personal ? `لطالبك ${who}` : `لطلابك في ${who}`}: ${s.ar}${when ? ' — ' + when : ''}.`;
    const sends = [Q.api.notify({ title, body: oneLine, url: base + '#station-' + s.id, tag: 'st-' + s.id, ids: P ? studs.map(x => x.id) : [],
      emails: E ? studs.filter(x => x.email).map(x => ({ to: x.email, name: x.name, subject: title, html: mailHtml(x.name, title, body, 'افتح المحطة', base + '#station-' + s.id) })) : [] })];
    if (withSups && sups.length) sends.push(Q.api.notify({ title, body: supBody, url: base + '#review', tag: 'st-' + s.id, ids: P ? sups.map(x => x.id) : [],
      emails: E ? sups.filter(x => x.email).map(x => ({ to: x.email, name: x.name, subject: title, html: mailHtml(x.name, title, supBody + '\nستصلك أعمالهم للتقييم في التطبيق.', 'افتح التطبيق', base + '#review') })) : [] }));
    const rs = await Promise.all(sends.map(p => p.catch(() => ({ error: 'network' }))));
    if (rs.some(r => r.error)) { b.disabled = false; b.innerHTML = I('send', 'width=16') + ' ' + tx('أعد المحاولة', 'Try again'); return toast(tx('تعذّر الإرسال — حاول مرة أخرى', 'Could not send — try again')); }
    const people = rs.reduce((a, r) => a + (r.people || 0), 0), reached = rs.reduce((a, r) => a + (r.reachedByPush || 0), 0), mails = rs.reduce((a, r) => a + (r.emailsQueued || 0), 0);
    log(`Announced "${title}" — push ${reached}/${people}, emails ${mails}`);
    $('.nsheet', sc).innerHTML = `<h2>✓ ${tx('تم الإرسال', 'Sent')}</h2>
      ${P ? `<div class="ailine"><span class="grow small">${tx('وصل إشعار الهاتف إلى', 'Phone alert reached')}</span><b>${N(reached)}/${N(people)}</b></div>${people - reached > 0 ? `<p class="tiny muted" style="margin:0 0 6px">${tx(`${N(people - reached)} لم يفعّلوا الإشعارات بعد — يصلهم البريد، ويظهر لهم زر «تفعيل» عند فتح التطبيق.`, `${people - reached} haven't turned on notifications yet — they get the email, and see a “Turn on” button in the app.`)}</p>` : ''}` : ''}
      ${E ? `<div class="ailine"><span class="grow small">${tx('رسائل بريد تُرسل من بريدك خلال دقائق', 'Emails going out from your Gmail within minutes')}</span><b>${N(mails)}</b></div>` : ''}
      <button class="btn" data-close style="margin-top:12px">${tx('تم', 'Done')}</button>`;
  };
}
Q.notifyStation = notifyStation;
function editStation(id, track) {
  const isNew = !id, s = isNew ? { id: 'c' + Date.now().toString(36), track, n: trackSt(track).length + 1, ar: '', en: '', icon: 'star', opens: '', due: '', points: 10, forceOpen: false, goalsAr: [], steps: [{ t: 'text', ar: '', minWords: 50 }] } : structuredClone(station(id));
  const used = !isNew && D().subs.some(x => x.st === id);
  const sc = sheet(`<div id="ed" class="stack"></div>`, null, true), box = $('#ed', sc);
  const typeSel = (st, j) => `<select class="sel" data-sf="t" data-j="${j}">${STEP_TYPES.map(([v, ar, en]) => `<option value="${v}" ${v === st.t ? 'selected' : ''}>${AR() ? ar : en}</option>`).join('')}</select>`;
  const extra = (st, j) => {
    if (st.t === 'quiz') { st.opts ||= [['', ''], ['', ''], ['', ''], ['', '']]; while (st.opts.length < 4) st.opts.push(['', '']); st.ok ??= 0;
      return `<div class="stack">${st.opts.map((o, q) => `<label class="row"><input type="radio" name="ok${j}" data-ok="${j}" value="${q}" ${st.ok === q ? 'checked' : ''} style="width:22px;height:22px;accent-color:var(--g);flex:none"><input class="input" data-opt="${j}|${q}" value="${esc(o[0])}" placeholder="${tx('الاختيار', 'Option')} ${N(q + 1)}"></label>`).join('')}
      <p class="tiny muted">${tx('حدّد الدائرة بجانب الإجابة الصحيحة', 'Select the circle next to the correct answer')}</p><input class="input" data-sf="whyAr" data-j="${j}" value="${esc(st.whyAr || '')}" placeholder="${tx('شرح الإجابة الصحيحة (يظهر بعد الإجابة)', 'Why it is correct (shown after answering)')}"></div>`; }
    if (st.t === 'text') return `<div class="row"><label class="field grow"><span>${tx('أقل عدد كلمات', 'Min words')}</span><input class="input" type="number" min="0" data-sf="minWords" data-j="${j}" value="${st.minWords ?? 50}"></label><label class="field grow"><span>${tx('أقصى عدد كلمات', 'Max words')}</span><input class="input" type="number" min="0" data-sf="maxWords" data-j="${j}" value="${st.maxWords || ''}"></label></div>`;
    if (st.t === 'video') return `<div class="stack"><input class="input" data-sf="url" data-j="${j}" value="${esc(st.url || '')}" placeholder="${tx('رابط يوتيوب', 'YouTube link')} https://youtu.be/…" style="direction:ltr">
      <label class="btn ghost sm" style="align-self:flex-start">${I('upload')} ${st.videoId || st.driveId ? tx('استبدل الفيديو المرفوع', 'Replace uploaded video') : tx('أو ارفع فيديو من جهازك', 'Or upload a video file')}<input type="file" accept="video/*" hidden data-vup="${j}"></label>
      ${st.videoId || st.driveId ? `<span class="chip">${I('check')} ${esc(st.videoName || tx('فيديو مرفوع', 'Uploaded video'))}</span>` : ''}<span class="tiny muted" data-vst="${j}"></span></div>`;
    if (st.t === 'recite') return `<input class="input" data-sf="ayah" data-j="${j}" value="${esc(st.ayah === 'virtue' ? '' : st.ayah || '')}" placeholder="${tx('مثال 2:195 — اتركه فارغًا لآية صفة الطالب', 'e.g. 2:195 — leave empty for the student’s virtue verse')}" style="direction:ltr">`;
    const mwBox = `<label class="field"><span>${tx('أقل عدد كلمات للإجابة المكتوبة (الافتراضي ٥٠ — اكتب ٠ لإلغائه)', 'Min words for the written answer (default 50 — 0 to turn off)')}</span><input class="input" type="number" min="0" data-sf="minWords" data-j="${j}" value="${st.minWords ?? 50}" style="max-width:140px"></label>`;
    if (st.t === 'scale' || st.t === 'pillars') return mwBox;
    if (st.t === 'mission') return `<textarea class="input" data-sf="draftAr" data-j="${j}" placeholder="${tx('المسودّة المقترحة', 'Suggested draft')}" style="min-height:80px">${esc(st.draftAr || '')}</textarea>${mwBox}`;
    return '';
  };
  const draw = () => {
    box.innerHTML = `<div class="row between"><h2>${isPersonal(s) ? (isNew ? tx('مهمة خاصة جديدة', 'New personal task') : tx('تعديل المهمة الخاصة', 'Edit personal task')) : isNew ? tx('محطة جديدة', 'New station') : tx('تعديل المحطة', 'Edit station')}${isPersonal(s) ? `<span class="tiny muted" style="display:block;font-weight:500">${tx('لـ', 'For')} ${esc(D().students.find(x => 'p:' + x.id === s.track)?.name || '')}</span>` : ''}</h2><button class="iconbtn" data-close aria-label="close">${I('x')}</button></div>
    <div class="grid g2 m1"><label class="field"><span>${tx('العنوان بالعربية', 'Title (Arabic)')}</span><input class="input" data-s="ar" value="${esc(s.ar)}"></label><label class="field"><span>${tx('العنوان بالإنجليزية (اختياري)', 'Title (English, optional)')}</span><input class="input" data-s="en" value="${esc(s.en || '')}" style="direction:ltr"></label>
      <label class="field"><span>${tx('تُفتح يوم', 'Opens on')}</span><input class="input" type="date" data-s="opens" value="${s.opens || ''}"></label><label class="field"><span>${tx('موعد التسليم', 'Due date')}</span><input class="input" type="date" data-s="due" value="${s.due || ''}"></label>
      <label class="field"><span>${tx('درجة المحطة', 'Station points')}</span><input class="input" type="number" min="1" max="100" data-s="points" value="${s.points || 10}"></label>
      <label class="field"><span>${tx('الأيقونة', 'Icon')}</span><select class="sel" data-s="icon">${ICONS.map(ic => `<option ${ic === s.icon ? 'selected' : ''}>${ic}</option>`).join('')}</select></label></div>
    <div class="row between"><b class="small">${tx('افتحها الآن لكل الطلاب (تتخطى المواعيد)', 'Open now for everyone (ignore dates)')}</b><button class="toggle ${s.forceOpen ? 'on' : ''}" data-fo aria-label="force open"></button></div>
    <label class="field"><span>${tx('أهداف المحطة (هدف في كل سطر)', 'Goals (one per line)')}</span><textarea class="input" data-s="goals" style="min-height:90px">${esc((s.goalsAr || []).join('\n'))}</textarea></label>
    <h3>${tx('مهام المحطة', 'Station tasks')} <span class="tiny muted">(${N(s.steps.length)}) — ${tx('اسحب ⠿ للترتيب', 'drag ⠿ to reorder')}</span></h3>
    <div class="stack" data-steps>${s.steps.map((st, j) => `<div class="card flat stack stepcard" data-id="${j}"><div class="row between wrap"><span class="row"><button class="grip" aria-label="drag">${I('grip')}</button><b>${N(j + 1)}.</b></span>${typeSel(st, j)}<button class="iconbtn sm" data-sdel="${j}" aria-label="delete">${I('x')}</button></div>
      <input class="input" data-sf="ar" data-j="${j}" value="${esc(st.ar || '')}" placeholder="${tx('نص السؤال أو التعليمات', 'Question or instruction')}">${extra(st, j)}<label class="row small"><span class="muted">${I('calendar', 'width=15')} ${tx('موعد خاص لهذه المهمة (اختياري)', 'Own deadline for this task (optional)')}</span><input class="input" type="date" data-sf="due" data-j="${j}" value="${st.due || ''}" style="max-width:180px"></label></div>`).join('')}</div>
    <button class="btn ghost block" data-add>${I('plus')} ${tx('أضف مهمة / سؤالًا', 'Add a task / question')}</button>
    <div class="row wrap"><button class="btn grow" data-save>${tx('حفظ', 'Save')}</button>${isNew ? '' : `<button class="btn ghost" data-ntf>${I('bell', 'width=16')} ${tx('إشعار', 'Announce')}</button><button class="btn ghost" data-del style="color:var(--red)">${tx('حذف المحطة', 'Delete station')}</button>`}</div>
    ${used ? `<p class="tiny muted">${tx('تنبيه: بعض الطلاب سلّموا هذه المحطة. تعديل الأسئلة لا يمسح إجاباتهم.', 'Note: some students already submitted this station. Editing questions keeps their answers.')}</p>` : ''}`;
    $$('[data-s]', box).forEach(el => el.oninput = el.onchange = () => { const k = el.dataset.s; if (k === 'goals') s.goalsAr = el.value.split('\n').map(x => x.trim()).filter(Boolean); else if (k === 'points') s.points = Math.max(1, +el.value || 10); else s[k] = el.value; });
    $$('[data-sf]', box).forEach(el => el.oninput = el.onchange = () => { const st = s.steps[+el.dataset.j], k = el.dataset.sf;
      if (k === 't') { if (st.t !== el.value) { st.t = el.value; if (st.t === 'text' && st.minWords == null) st.minWords = 50; draw(); } } else if (k === 'minWords' || k === 'maxWords') st[k] = el.value === '' ? undefined : +el.value; else st[k] = el.value; });
    $$('[data-opt]', box).forEach(el => el.oninput = () => { const [j, q] = el.dataset.opt.split('|').map(Number); s.steps[j].opts[q] = [el.value, el.value]; });
    $$('[data-ok]', box).forEach(el => el.onchange = () => { s.steps[+el.dataset.ok].ok = +el.value; });
    $$('[data-vup]', box).forEach(inp => inp.onchange = async () => { const f = inp.files[0], j = +inp.dataset.vup, st = s.steps[j]; if (!f) return; const msg = $(`[data-vst="${j}"]`, box);
      msg.textContent = tx('جارٍ الرفع…', 'Uploading…');
      if (C.LIVE) { msg.innerHTML = tx('ارفع الفيديو إلى مجلد «02 فيديوهات وملفات المحطات» في درايف، ثم الصق رابطه في خانة الرابط أعلاه (مشاركة: أي شخص في المدرسة لديه الرابط).', 'Upload the video to the “02” folder in Drive, then paste its link in the link box above.'); return; }
      try { if (Q.api?.live && Q.api.uploadVideo) { const r = await Q.api.uploadVideo(f); if (!r?.id) throw 0; st.driveId = r.id; delete st.videoId; }
        else { const vid = 'v' + Date.now().toString(36); await Q.idb.put('vid_' + vid, f); st.videoId = vid; delete st.driveId; }
        st.videoName = f.name; st.url = ''; log(`Uploaded video ${f.name} for station ${s.id}`); draw(); }
      catch { msg.textContent = tx('تعذّر الرفع — جرّب ملفًا أصغر.', 'Upload failed — try a smaller file.'); } });
    $('[data-fo]', box).onclick = (e) => { s.forceOpen = !s.forceOpen; e.currentTarget.classList.toggle('on'); };
    sortable($('[data-steps]', box), (order) => { s.steps = order.map(j => s.steps[+j]); draw(); });
    $$('[data-sdel]', box).forEach(b => b.onclick = () => { s.steps.splice(+b.dataset.sdel, 1); draw(); });
    $('[data-add]', box).onclick = () => { s.steps.push({ t: 'text', ar: '', minWords: 50 }); draw(); box.parentElement.scrollTo({ top: 1e5, behavior: 'smooth' }); };
    const nb = $('[data-ntf]', box); if (nb) nb.onclick = () => { sc.remove(); notifyStation(s.id, 'manual'); };
    $('[data-save]', box).onclick = () => { if (!s.ar.trim()) return toast(tx('اكتب عنوان المحطة', 'Add a title'));
      s.steps = s.steps.map(st => { if (st.t !== 'quiz') return st.t === 'recite' && !st.ayah ? { ...st, ayah: 'virtue' } : st;
        const keep = st.opts.map((o, q) => [o, q]).filter(([o]) => o[0].trim()); if (keep.length < 2) return null;
        return { ...st, opts: keep.map(([o]) => o), ok: Math.max(0, keep.findIndex(([, q]) => q === st.ok)) }; }).filter(Boolean);
      if (!s.steps.length) return toast(tx('أضف مهمة واحدة على الأقل (سؤال الاختيار يحتاج اختيارين على الأقل)', 'Add at least one task (multiple choice needs 2+ options)'));
      const was = isNew ? null : station(s.id), redated = !!was && ((s.opens || '') !== (was.opens || '') || (s.due || '') !== (was.due || '') || (!!s.forceOpen && !was.forceOpen));
      if (isNew) ST().push(s); else ST()[ST().findIndex(x => x.id === s.id)] = s;
      const ask = (isNew || redated) && (s.due || s.opens || s.forceOpen || isPersonal(s));
      renumber(); log(`${isNew ? 'Created' : 'Edited'} station ${s.id} (${s.ar})`); save(); sc.remove(); if (!ask) toast('✓'); Q.V.viewAdmin();
      if (ask) setTimeout(() => notifyStation(s.id, isNew ? 'new' : 'dates'), 250); }; // saved — now ask before announcing
    $('[data-del]', box) && ($('[data-del]', box).onclick = (e) => { const b = e.currentTarget;
      if (!b.dataset.sure) { b.dataset.sure = 1; b.textContent = tx('اضغط مرة أخرى لتأكيد الحذف', 'Tap again to confirm'); b.classList.add('red'); b.style.color = '#fff'; return; }
      C.db.content = ST().filter(x => x.id !== s.id); renumber(); log(`Deleted station ${s.id} (${s.ar})`); save(); sc.remove(); toast('✓'); Q.V.viewAdmin(); });
  };
  draw();
}
function surahPicker(k) { return `<div class="picker"><label class="field"><span>${tx('السورة', 'Surah')}</span><select class="sel" data-su="${k}">${Q.SURAHS.map((s, i) => `<option value="${i + 1}" ${i === 1 ? 'selected' : ''}>${N(i + 1)} · ${AR() ? s[0] : s[1]}</option>`).join('')}</select></label>
  <label class="field"><span>${tx('من آية', 'From')}</span><select class="sel" data-fr="${k}"></select></label><label class="field"><span>${tx('إلى آية', 'To')}</span><select class="sel" data-to="${k}"></select></label>
  <button class="btn sm" data-ad="${k}">${I('plus')} ${t('add')}</button></div>`; }
function bindPicker(scope, k, onAdd, single) {
  const fill = () => { const n = Q.SURAHS[+$(`[data-su="${k}"]`, scope).value - 1][2], fr = $(`[data-fr="${k}"]`, scope), to = $(`[data-to="${k}"]`, scope), f = Math.min(+fr.value || 1, n);
    fr.innerHTML = Array.from({ length: n }, (_, i) => `<option value="${i + 1}" ${i + 1 === f ? 'selected' : ''}>${N(i + 1)}</option>`).join('');
    const tv = single ? f : Math.max(f, Math.min(+to.value || f, n)); to.innerHTML = Array.from({ length: (single ? 1 : n - f + 1) }, (_, i) => `<option value="${f + i}" ${f + i === tv ? 'selected' : ''}>${N(f + i)}</option>`).join(''); };
  fill(); $(`[data-su="${k}"]`, scope).onchange = () => { $(`[data-fr="${k}"]`, scope).innerHTML = ''; $(`[data-to="${k}"]`, scope).innerHTML = ''; fill(); }; $(`[data-fr="${k}"]`, scope).onchange = fill;
  $(`[data-ad="${k}"]`, scope).onclick = () => { const s = $(`[data-su="${k}"]`, scope).value, f = $(`[data-fr="${k}"]`, scope).value, to = $(`[data-to="${k}"]`, scope).value;
    if (+to - +f > 39) return toast(tx('حد أقصى ٤٠ آية في المرة', 'Max 40 verses at a time')); onAdd(f === to ? `${s}:${f}` : `${s}:${f}-${to}`); };
}
function adminAyat(ap) {
  const sa = D().stuAyat ||= {}, sv = D().stuVirtue ||= {}, shared = D().ayat.shared ||= [];
  const chips = (list, key) => list.map(a => `<span class="chip">${esc(Q.rangeLabel(a))} <button data-rm="${key}|${a}" aria-label="remove">${I('x', 'width=13')}</button></span>`).join('');
  ap.innerHTML = `<p class="small muted" style="margin-bottom:12px">${tx('لكل طالب صفته وآياته الخاصة. النص من Quran.com وصوت الحصري وتوقيت الكلمات يُضاف تلقائيًا. إن لم تُحدَّد آيات لطالب تظهر له آية صفته.', 'Each student has their own virtue and verses. Quran.com text, Al-Husary audio and word timings are added automatically. With no verses set, the student sees their virtue’s verse.')}</p>
  <div class="card stack" style="margin-bottom:14px"><h3>${tx('آيات مشتركة لكل الطلاب (اختياري)', 'Verses shared by all students (optional)')}</h3><div class="row wrap">${chips(shared, 'shared') || `<span class="tiny muted">${tx('لا آيات بعد', 'No verses yet')}</span>`}</div>${surahPicker('shared')}</div>
  ${Q.TEAMS.map(tm => { const list = D().students.filter(s => s.team === tm.id); if (!list.length) return '';
    return `<div class="card stack" style="margin-bottom:14px"><h3 style="color:${tm.color}">${esc(L(tm))}</h3><div class="list">${list.map(s => `<div class="sarow" style="display:block;padding:10px 0">
      <div class="row between wrap"><b class="small">${esc(s.name)}</b><span class="row"><span class="tiny muted">${tx('الصفة', 'Virtue')}</span><select class="sel" data-sv="${s.id}" style="width:auto">${Q.VIRTUES.map(v => `<option value="${v.id}" ${(sv[s.id] || s.virtue) === v.id ? 'selected' : ''}>${esc(v.ar)}</option>`).join('')}</select><button class="btn ghost sm" data-addv="${s.id}">${I('plus')} ${tx('آية', 'Verse')}</button></span></div>
      <div class="row wrap" style="margin-top:6px">${chips(sa[s.id] || [], s.id) || `<span class="tiny muted">${tx('آية الصفة:', 'Virtue verse:')} ${esc(Q.rangeLabel(C.virtue(sv[s.id] || s.virtue).ayah))}</span>`}</div></div>`).join('')}</div></div>`; }).join('')}`;
  bindPicker(ap, 'shared', (v) => { D().ayat.shared = [...new Set([...shared, v])]; log(`Added shared verse ${v}`); save(); toast(Q.rangeLabel(v) + ' ✓'); adminAyat(ap); });
  $$('[data-rm]', ap).forEach(b => b.onclick = () => { const [k, a] = b.dataset.rm.split('|'); if (k === 'shared') D().ayat.shared = shared.filter(x => x !== a); else sa[k] = (sa[k] || []).filter(x => x !== a); log(`Removed ${a} from ${k}`); save(); adminAyat(ap); });
  $$('[data-sv]', ap).forEach(el => el.onchange = () => { sv[el.dataset.sv] = el.value; const s = D().students.find(x => x.id === el.dataset.sv); if (s) s.virtue = el.value; log(`Virtue of ${s?.name} → ${el.value}`); save(); toast('✓'); adminAyat(ap); });
  $$('[data-addv]', ap).forEach(b => b.onclick = () => { const sid = b.dataset.addv, s = D().students.find(x => x.id === sid);
    sheet(`<div class="stack"><div class="row between"><h3>${tx('آيات', 'Verses for')} ${esc(s.name)}</h3><button class="iconbtn" data-close>${I('x')}</button></div>${surahPicker('st')}</div>`, sc =>
      bindPicker(sc, 'st', (v) => { sa[sid] = [...new Set([...(sa[sid] || []), v])]; log(`Added ${v} for ${s.name}`); save(); sc.remove(); toast(Q.rangeLabel(v) + ' ✓'); adminAyat(ap); })); });
}
function adminCriteria(ap) {
  const names = { shared: t('shared'), ...Object.fromEntries(Q.TEAMS.map(tm => [tm.id, L(tm)])) };
  ap.innerHTML = `<p class="small muted" style="margin-bottom:12px">${tx('مؤشرات الأداء (KPIs) لكل مسار تتحول إلى معايير يقيّم بها المشرف كل محطة من ١ إلى ٤. معيار في كل سطر.', "Each track's KPIs become the criteria a supervisor scores 1–4 on every station. One criterion per line.")}</p>
    <div class="grid g2 m1">${Object.keys(names).map(k => `<div class="card stack"><h3>${esc(names[k])}</h3><textarea class="input" data-cr="${k}" style="min-height:130px">${esc((D().criteria[k] || []).join('\n'))}</textarea></div>`).join('')}</div>
    <button class="btn" data-crs style="margin-top:12px">${tx('حفظ المعايير', 'Save criteria')}</button>`;
  $('[data-crs]', ap).onclick = () => { $$('[data-cr]', ap).forEach(el => { const v = el.value.split('\n').map(x => x.trim()).filter(Boolean); if (v.length) D().criteria[el.dataset.cr] = v.slice(0, 8); }); save(); log('Edited grading criteria'); toast('✓'); };
}
function adminChallenges(ap) {
  const cs = D().challenges;
  ap.innerHTML = `<div class="stack">${cs.map((c, i) => `<div class="card row between wrap"><div><h3>${esc(c.title)}</h3><p class="tiny muted">${Q.date(c.start)} — ${Q.date(c.end)} · ${N(c.weeks.length)} ${tx('أسابيع', 'weeks')} · ${N(c.files?.length || 0)} ${tx('ملفات', 'files')}</p></div><button class="btn ghost sm" data-ce="${i}">${tx('تعديل', 'Edit')}</button></div>`).join('')}
    <button class="btn" data-cn style="align-self:flex-start">${I('plus')} ${tx('تحدي شهر جديد', 'New monthly challenge')}</button></div>`;
  $$('[data-ce]', ap).forEach(b => b.onclick = () => editChallenge(+b.dataset.ce, ap));
  $('[data-cn]', ap).onclick = () => { const last = cs.at(-1), s = new Date(last.end + 'T12:00'); s.setDate(s.getDate() + 1); const e = new Date(s.getFullYear(), s.getMonth() + 1, 0, 12);
    cs.push({ ...structuredClone(last), id: 'ch' + Date.now().toString(36), title: tx('تحديات شهر جديد', 'New month challenges'), start: iso(s), end: iso(e), files: [],
      weeks: [0, 7, 14, 21].map(o => { const a = new Date(s); a.setDate(a.getDate() + o); const z = new Date(a); z.setDate(z.getDate() + 6); return { from: iso(a), to: iso(z > e ? e : z), title: '', ayah: '', mission: '', idea: '' }; }) });
    save(); log('Added a monthly challenge'); editChallenge(cs.length - 1, ap); };
}
function editChallenge(i, ap) {
  const c = structuredClone(D().challenges[i]);
  const sc = sheet(`<div id="ce" class="stack"></div>`, null, true), box = $('#ce', sc);
  const draw = () => {
    box.innerHTML = `<div class="row between"><h2>${tx('تعديل التحدي', 'Edit challenge')}</h2><button class="iconbtn" data-close>${I('x')}</button></div>
    <div class="grid g2 m1"><label class="field"><span>${tx('العنوان', 'Title')}</span><input class="input" data-c="title" value="${esc(c.title)}"></label><label class="field"><span>${tx('الشعار', 'Tagline')}</span><input class="input" data-c="tagline" value="${esc(c.tagline)}"></label>
      <label class="field"><span>${tx('من', 'From')}</span><input class="input" type="date" data-c="start" value="${c.start}"></label><label class="field"><span>${tx('إلى', 'To')}</span><input class="input" type="date" data-c="end" value="${c.end}"></label></div>
    <h3>${tx('العبادات اليومية (الدوائر)', 'Daily habits (circles)')}</h3><div>${Q.HABITS.map(h => `<button class="pill ${c.habits.includes(h.id) ? 'on' : ''}" style="--c:var(--g)" data-hb="${h.id}">${esc(h.ar)}</button>`).join('')}</div>
    <h3>${tx('الأسابيع', 'Weeks')}</h3>${c.weeks.map((w, j) => `<div class="card flat stack"><div class="row between"><b>${tx('الأسبوع', 'Week')} ${N(j + 1)}</b><button class="iconbtn sm" data-wdel="${j}">${I('x')}</button></div>
      <div class="grid g2 m1"><input class="input" type="date" data-w="${j}|from" value="${w.from}"><input class="input" type="date" data-w="${j}|to" value="${w.to}"></div>
      <input class="input" data-w="${j}|title" value="${esc(w.title)}" placeholder="${tx('عنوان التحدي', 'Challenge title')}">
      <div class="row wrap"><span class="chip ${w.ayah ? '' : 'gray'}">${w.ayah ? esc(Q.rangeLabel(w.ayah)) : tx('بدون آية', 'No verse')}</span>${w.ayah ? `<button class="chip gray" data-wa0="${j}">${I('x', 'width=12')}</button>` : ''}</div>
      ${surahPicker('w' + j)}<p class="ayah" style="font-size:20px" data-ayah="${w.ayah || ''}"></p>
      <textarea class="input" data-w="${j}|mission" placeholder="${tx('مهمتي', 'My mission')}" style="min-height:60px">${esc(w.mission)}</textarea><input class="input" data-w="${j}|idea" value="${esc(w.idea)}" placeholder="${tx('فكرة', 'Idea')}"></div>`).join('')}
    <button class="btn ghost sm" data-wadd>${I('plus')} ${tx('أسبوع', 'Week')}</button>
    <label class="field"><span>${tx('أسئلة وقفة التأمل (سؤال في كل سطر)', 'Reflection questions (one per line)')}</span><textarea class="input" data-c="reflection" style="min-height:120px">${esc(c.reflection.join('\n'))}</textarea></label>
    <label class="field"><span>${tx('سؤال الهدف', 'Goal prompt')}</span><input class="input" data-c="goalLabel" value="${esc(c.goalLabel)}"></label>
    <div class="grid g2 m1"><label class="field"><span>${tx('عنوان الشهادة', 'Certificate title')}</span><input class="input" data-c="cert" value="${esc(c.cert)}"></label><label class="field"><span>${tx('نص الشهادة', 'Certificate text')}</span><input class="input" data-c="certText" value="${esc(c.certText)}"></label></div>
    <h3>${tx('ملفات التحدي', 'Challenge files')}</h3>${(c.files || []).map((f, j) => `<div class="row between"><a class="link small" href="${esc(f.url)}" target="_blank" rel="noopener">${I('file', 'width=15')} ${esc(f.name)}</a><button class="iconbtn sm" data-fdel="${j}">${I('x')}</button></div>`).join('')}
    <div class="row wrap"><label class="btn ghost sm">${I('upload')} ${tx('ارفع ملفًا', 'Upload a file')}<input type="file" hidden data-fup accept=".pdf,image/*,.doc,.docx"></label><input class="input grow" data-flink placeholder="${tx('أو الصق رابط درايف', 'or paste a Drive link')}" style="direction:ltr"><button class="btn ghost sm" data-fadd>${t('add')}</button></div>
    <button class="btn block" data-csave>${tx('حفظ التحدي', 'Save challenge')}</button>`;
    fillAyat(box);
    $$('[data-c]', box).forEach(el => el.oninput = el.onchange = () => { const k = el.dataset.c; c[k] = k === 'reflection' ? el.value.split('\n').map(x => x.trim()).filter(Boolean) : el.value; });
    $$('[data-hb]', box).forEach(b => b.onclick = () => { const h = b.dataset.hb; c.habits = c.habits.includes(h) ? c.habits.filter(x => x !== h) : [...c.habits, h]; b.classList.toggle('on'); });
    $$('[data-w]', box).forEach(el => el.oninput = el.onchange = () => { const [j, k] = el.dataset.w.split('|'); c.weeks[+j][k] = el.value; });
    c.weeks.forEach((_, j) => bindPicker(box, 'w' + j, (v) => { c.weeks[j].ayah = v.split('-')[0]; draw(); }, true));
    $$('[data-wa0]', box).forEach(b => b.onclick = () => { c.weeks[+b.dataset.wa0].ayah = ''; draw(); });
    $$('[data-wdel]', box).forEach(b => b.onclick = () => { c.weeks.splice(+b.dataset.wdel, 1); draw(); });
    $('[data-wadd]', box).onclick = () => { const l = c.weeks.at(-1); c.weeks.push({ from: l?.to || c.start, to: c.end, title: '', ayah: '', mission: '', idea: '' }); draw(); };
    $$('[data-fdel]', box).forEach(b => b.onclick = () => { c.files.splice(+b.dataset.fdel, 1); draw(); });
    $('[data-fadd]', box).onclick = () => { const u = $('[data-flink]', box).value.trim(); if (!/^https:\/\//.test(u)) return toast(tx('الصق رابطًا يبدأ بـ https://', 'Paste a link starting with https://')); (c.files ||= []).push({ name: tx('ملف التحدي', 'Challenge file'), url: u }); draw(); };
    $('[data-fup]', box).onchange = async (e) => { const f = e.target.files[0]; if (!f) return;
      if (Q.api?.live && Q.api.uploadFile) { const r = await Q.api.uploadFile(f, 'challenges'); if (r?.url) (c.files ||= []).push({ name: f.name, url: r.url }); else toast(tx('تعذّر الرفع', 'Upload failed')); }
      else (c.files ||= []).push({ name: f.name, url: URL.createObjectURL(f) });
      draw(); };
    $('[data-csave]', box).onclick = () => { if (!c.title.trim() || !c.start || !c.end || c.start > c.end) return toast(tx('راجع العنوان والتواريخ', 'Check the title and dates'));
      if (!c.weeks.length) return toast(tx('أضف أسبوعًا واحدًا على الأقل', 'Add at least one week'));
      c.weeks.sort((a, b) => a.from < b.from ? -1 : 1); D().challenges[i] = c; D().challenges.sort((a, b) => a.start < b.start ? -1 : 1); save(); log(`Edited challenge ${c.title}`); sc.remove(); toast('✓'); adminChallenges(ap); };
  };
  draw();
}
function adminMirrors(ap) {
  const R = D().saRounds;
  ap.innerHTML = `<div class="card stack"><h3>${tx('مواعيد التقييم الذاتي (المرايا)', 'Self-assessment rounds (mirrors)')}</h3><p class="small muted">${tx('كل طالب يرى مرآة صفته (٧ مرايا من ملفاتك). اختر متى تُفتح: بتاريخ، أو بعد اعتماد محطة معيّنة. تظهر على طريق الرحلة وكزر في الصفحة الرئيسية حين يحين وقتها.', "Each student sees the mirror of their own virtue (7 mirrors from your files). Choose when it opens: on a date, or after a station is approved. It appears on the journey road and as a home banner when due.")}</p>
    ${R.map((r, i) => `<div class="card flat stack"><b>${esc(AR() ? r.ar : r.en)}</b><div class="grid g3 m1"><select class="sel" data-rm="${i}"><option value="date" ${r.mode === 'date' ? 'selected' : ''}>${tx('بتاريخ', 'On a date')}</option><option value="after" ${r.mode === 'after' ? 'selected' : ''}>${tx('بعد محطة', 'After a station')}</option></select>
      ${r.mode === 'date' ? `<input class="input" type="date" data-rd="${i}" value="${r.date || ''}">` : `<select class="sel" data-ra="${i}">${sharedSt().map(s => `<option value="${s.id}" ${s.id === r.after ? 'selected' : ''}>${N(s.n)} · ${esc(L(s))}</option>`).join('')}</select>`}
      <span class="tiny muted">${N(D().students.filter(s => mirrorOf(s.id, r.id)?.done).length)}/${N(D().students.length)} ${tx('أكملوا', 'done')}</span></div></div>`).join('')}</div>
    <div class="grid g2 m1" style="margin-top:12px">${Object.entries(Q.MIRRORS).map(([k, m]) => `<details class="card flat"><summary>${esc(m.title)} — ${N(items(m).length)} ${tx('عبارة', 'items')}</summary>${m.groups.map(g => `<p class="small"><b>${esc(g[0])}</b></p><ul class="small">${g[1].map(it => `<li>${esc(it.t)} <span class="tiny muted">(${esc(it.ref)})</span></li>`).join('')}</ul>`).join('')}</details>`).join('')}</div>`;
  $$('[data-rm]', ap).forEach(el => el.onchange = () => { const r = R[+el.dataset.rm]; r.mode = el.value; if (r.mode === 'after' && !r.after) r.after = sharedSt().at(-1).id; save(); log(`Mirror round ${r.id} → ${r.mode}`); adminMirrors(ap); });
  $$('[data-rd]', ap).forEach(el => el.onchange = () => { R[+el.dataset.rd].date = el.value; save(); log(`Mirror round date ${el.value}`); toast('✓'); });
  $$('[data-ra]', ap).forEach(el => el.onchange = () => { R[+el.dataset.ra].after = el.value; save(); log(`Mirror round after ${el.value}`); toast('✓'); });
}
function adminDrive(ap) {
  const cfg = window.QCONFIG || {}, F = cfg.DRIVE_FOLDERS || {}, link = (id) => `https://drive.google.com/drive/folders/${id}`;
  const rows = [[tx('المجلد الرئيسي', 'Root folder'), F.root, tx('أنت فقط (المالك)', 'You only (owner)')], [tx('٠١ أعمال الطلاب', '01 Student work'), F.students, tx('كل مشرف يرى فريق طلابه فقط', 'each supervisor sees only their students')],
    [tx('٠٢ فيديوهات وملفات المحطات', '02 Station videos & files'), F.stations, tx('للعرض داخل التطبيق', 'viewable inside the app')], [tx('٠٣ التحديات الشهرية', '03 Monthly challenges'), F.challenges, tx('للعرض داخل التطبيق', 'viewable inside the app')],
    [tx('٠٤ التقييم الذاتي', '04 Self-assessment'), F.mirrors, tx('أنت فقط', 'You only')], [tx('٠٥ تقارير وتصديرات', '05 Reports & exports'), F.reports, tx('أنت فقط', 'You only')]];
  const bySup = D().sups.map(sp => [sp, D().students.filter(s => supOf(sp, s))]);
  ap.innerHTML = `<div class="grid g2 m1"><div class="card stack"><h3>${tx('الربط بدرايف المدرسة', 'School Drive connection')}</h3>
    <p class="small">${cfg.DRIVE_WEBAPP_URL ? `<span class="chip">${I('check')} ${tx('الرفع متصل', 'Uploads connected')}</span>` : `<span class="chip o">${tx('المجلدات جاهزة — الرفع التلقائي يعمل بعد نشر سكربت المدرسة', 'Folders ready — automatic upload starts once the school script is deployed')}</span>`}</p>
    <div class="list">${rows.map(([n, id, who]) => `<div><span class="badge">${I('drive')}</span><span class="grow"><b class="small">${n}</b><span class="tiny muted" style="display:block">${who}</span></span>${id ? `<a class="btn ghost sm" href="${link(id)}" target="_blank" rel="noopener">${tx('افتح', 'Open')}</a>` : ''}</div>`).join('')}</div>
    <p class="tiny muted">${tx('كل ملف يرفعه الطالب يذهب تلقائيًا إلى: الفريق ← الطالب ← المحطة. يحفظ درايف تلقائيًا من رفع أو عدّل كل ملف ومتى (سجل النشاط والإصدارات).', 'Each upload is filed as Team → Student → Station. Drive keeps who uploaded or edited each file and when (activity and version history).')}</p></div>
    <div class="card stack"><h3>${tx('الصلاحيات', 'Permissions')}</h3><p class="small muted">${tx('عند الضغط، يُشارك مجلد كل طالب مع بريد مشرفه فقط (صلاحية محرر). الطالب لا يحتاج صلاحية على درايف — يرفع من التطبيق ويرى أعماله داخله.', "On tap, each student's folder is shared with their supervisor's email only (editor). Students need no Drive access — they upload in the app and see their work there.")}</p>
      ${bySup.map(([sp, list]) => `<div class="row between small"><span><b>${esc(sp.name)}</b> <span class="mono tiny">${esc(sp.email)}</span></span><span class="chip gray">${N(list.length)} ${tx('مجلد', 'folders')}</span></div>`).join('')}
      <button class="btn" data-share>${I('users')} ${tx('طبّق الصلاحيات على درايف', 'Apply permissions in Drive')}</button><p class="tiny" data-shm></p></div></div>`;
  $('[data-share]', ap).onclick = async () => { const m = $('[data-shm]', ap);
    if (D().sups.some(sp => /example|new@/.test(sp.email))) { m.innerHTML = `<span style="color:var(--red)">${tx('أدخل أولًا بريد كل مشرف الحقيقي من تبويب «المشرفون».', 'First enter each supervisor’s real email in the Supervisors tab.')}</span>`; return; }
    if (!Q.api?.live) { m.innerHTML = `<span class="chip o">${tx('وضع العرض', 'Demo')}</span> ${tx('سيعمل هذا الزر فور نشر سكربت المدرسة (خطوة واحدة).', 'This button works as soon as the school script is deployed (one step).')}`; return; }
    m.textContent = tx('جارٍ التطبيق…', 'Applying…');
    const r = await Q.api.share(D().students.flatMap(s => supsOf(s).map(p => ({ team: team(s.team).ar, student: s.name, email: p.email }))));
    m.textContent = r?.ok ? tx(`تمت مشاركة ${N(r.count)} مجلد ✓`, `Shared ${r.count} folders ✓`) : tx('تعذّر التطبيق — راجع السكربت.', 'Could not apply — check the script.'); log('Applied Drive permissions'); };
}
function adminLibrary(ap) {
  const lib = D().library ||= structuredClone(Q.LIBRARY), TY = [['pdf', 'PDF'], ['video', tx('فيديو', 'Video')], ['sheet', tx('جدول', 'Sheet')], ['web', tx('موقع', 'Website')]];
  ap.innerHTML = `<p class="small muted" style="margin-bottom:12px">${tx('هذه مكتبة المصادر التي يراها الطالب. ملفات درايف تُفتح داخل التطبيق، والمواقع تُفتح في صفحة جديدة. اسحب ⠿ للترتيب.', 'This is the library students see. Drive files open inside the app; websites open in a new page. Drag ⠿ to reorder.')}</p>
  <div class="grid g2 m1">${lib.map((c, ci) => `<div class="card stack"><input class="input" data-cn="${ci}" value="${esc(c.ar)}" style="font-weight:700">
    <div class="list sortable" data-ci="${ci}">${c.items.map((x, j) => `<div class="strow" data-id="${j}"><button class="grip" aria-label="drag">${I('grip')}</button><span class="badge">${I({ pdf: 'file', video: 'play', sheet: 'grid', web: 'globe' }[x.type] || 'file')}</span><span class="grow"><b class="small">${esc(x.t)}</b><span class="tiny muted" style="display:block">${esc(x.d || '')}</span></span><button class="iconbtn sm" data-ldel="${ci}|${j}" aria-label="delete">${I('x')}</button></div>`).join('')}</div>
    <details><summary class="small link">${I('plus', 'width=14')} ${tx('أضف مصدرًا', 'Add a resource')}</summary><div class="stack" style="margin-top:8px"><input class="input" data-nt="${ci}" placeholder="${tx('العنوان', 'Title')}"><input class="input" data-nd="${ci}" placeholder="${tx('وصف قصير', 'Short description')}">
      <div class="row"><select class="sel" data-ny="${ci}">${TY.map(([v, l]) => `<option value="${v}">${l}</option>`).join('')}</select><input class="input grow" data-nu="${ci}" placeholder="${tx('رابط الملف على درايف أو رابط الموقع', 'Drive file link or website link')}" style="direction:ltr"></div><button class="btn sm" data-nadd="${ci}">${t('add')}</button></div></details></div>`).join('')}</div>
  <button class="btn ghost sm" data-ncat style="margin-top:12px">${I('plus')} ${tx('قسم جديد', 'New section')}</button>
  <p class="tiny muted" style="margin-top:10px">${tx('مهم: ليفتح الطالب ملف درايف داخل التطبيق يجب أن تكون مشاركة الملف «أي شخص لديه الرابط» أو أن يكون الطالب مسجّلًا بحساب المدرسة.', 'Important: for a student to open a Drive file inside the app, the file must be shared “Anyone with the link”, or the student must be signed in with a school account.')}</p>`;
  const again = () => { save(); adminLibrary(ap); };
  $$('[data-cn]', ap).forEach(el => el.onchange = () => { lib[+el.dataset.cn].ar = el.value.trim() || lib[+el.dataset.cn].ar; log('Renamed library section'); again(); });
  $$('[data-ldel]', ap).forEach(b => b.onclick = () => { const [ci, j] = b.dataset.ldel.split('|').map(Number); log('Removed resource ' + lib[ci].items[j].t); lib[ci].items.splice(j, 1); again(); });
  $$('[data-nadd]', ap).forEach(b => b.onclick = () => { const ci = +b.dataset.nadd, tt = $(`[data-nt="${ci}"]`, ap).value.trim(), u = $(`[data-nu="${ci}"]`, ap).value.trim(), ty = $(`[data-ny="${ci}"]`, ap).value;
    if (!tt || !/^https?:\/\//.test(u)) return toast(tx('اكتب العنوان والرابط', 'Add a title and a link'));
    const d = (u.match(/\/d\/([\w-]{20,})/) || u.match(/[?&]id=([\w-]{20,})/) || [])[1];
    lib[ci].items.push({ t: tt, d: $(`[data-nd="${ci}"]`, ap).value.trim(), type: d && ty === 'web' ? 'pdf' : ty, ...(d ? { drive: d } : { url: u }) }); log('Added resource ' + tt); again(); });
  $('[data-ncat]', ap).onclick = () => { lib.push({ id: 'c' + Date.now().toString(36), ar: tx('قسم جديد', 'New section'), en: '', icon: 'folder', items: [] }); again(); };
  $$('.sortable', ap).forEach(list => sortable(list, (order) => { const c = lib[+list.dataset.ci]; c.items = order.map(j => c.items[+j]); log('Reordered library'); again(); }));
}
function adminSettings(ap) {
  const st = D().settings ||= {}, cur = st.tourVideo || 'media/intro.mp4';
  ap.innerHTML = `<div class="card stack"><h3>${tx('فيديو الجولة التعريفية', 'Welcome-tour video')}</h3><p class="small muted">${tx('يظهر للطالب أول مرة يدخل التطبيق، قبل الجولة التي تضيء كل قسم. ضع رابط يوتيوب أو درايف، أو ارفع فيديو.', 'Shown to each student on first sign-in, before the spotlight tour. Paste a YouTube or Drive link, or upload a video.')}</p>
    <p class="tiny">${tx('الحالي:', 'Current:')} <span class="mono">${esc(cur)}</span></p>
    <input class="input" data-tv value="${esc(/^media\//.test(cur) ? '' : cur)}" placeholder="https://youtu.be/…  /  https://drive.google.com/file/d/…" style="direction:ltr">
    <div class="row wrap"><button class="btn sm" data-tvs>${tx('حفظ الرابط', 'Save link')}</button><label class="btn ghost sm">${I('upload')} ${tx('ارفع فيديو (يُحفظ في درايف ٠٢)', 'Upload video (saved to Drive 02)')}<input type="file" accept="video/*" hidden data-tvu></label><button class="btn ghost sm" data-tvr>${tx('الفيديو الافتراضي', 'Default video')}</button></div><p class="tiny" data-tvm></p>
    <hr style="border:0;border-top:1px solid var(--line)"><p class="small muted">${tx('لتجربة الجولة بنفسك: ادخل كطالب ثم اضغط زر المساعدة ؟ ← «أعد الجولة التعريفية».', 'To try the tour: sign in as a student, tap the ? help button → “Replay the welcome tour”.')}</p></div>`;
  const setV = (v) => { st.tourVideo = v; save(); log('Tour video → ' + v); adminSettings(ap); toast('✓'); };
  $('[data-tvs]', ap).onclick = () => { const v = $('[data-tv]', ap).value.trim(), d = (v.match(/\/d\/([\w-]{20,})/) || [])[1]; if (!/^https:\/\//.test(v)) return toast(tx('الصق رابطًا صحيحًا', 'Paste a valid link')); setV(d || v); };
  $('[data-tvr]', ap).onclick = () => setV('media/intro.mp4');
  $('[data-tvu]', ap).onchange = async (e) => { const f = e.target.files[0]; if (!f) return; const m = $('[data-tvm]', ap);
    if (!Q.api?.live) { m.textContent = tx('الرفع يعمل بعد ربط درايف. الصق رابطًا الآن.', 'Upload works once Drive is connected. Paste a link for now.'); return; }
    m.textContent = tx('جارٍ الرفع…', 'Uploading…'); const r = await Q.api.uploadVideo(f); r?.id ? setV(r.id) : (m.textContent = tx('تعذّر الرفع', 'Upload failed')); };
}
function adminAudit(ap) {
  ap.innerHTML = `<div class="card scroll"><table class="rt"><thead><tr><th>${tx('الوقت', 'Time')}</th><th>${tx('من', 'Who')}</th><th>${tx('ماذا', 'What')}</th></tr></thead><tbody>${D().audit.slice(0, 150).map(a => `<tr><td class="mono tiny" data-l="${tx('الوقت', 'Time')}">${esc(a.at)}</td><td class="small" data-l="${tx('من', 'Who')}">${esc(a.who)}</td><td class="small" data-l="${tx('ماذا', 'What')}">${esc(a.what)}</td></tr>`).join('')}</tbody></table></div>
    ${C.LIVE ? '' : `<button class="btn ghost sm" style="margin-top:12px" data-wipe>${tx('إعادة بيانات العرض', 'Reset demo data')}</button>`}`;
  $('[data-wipe]', ap) && ($('[data-wipe]', ap).onclick = () => { C.db = C.seed(); save(); toast('✓'); Q.V.viewAdmin(); });
}
/* ---------- the leader's AI agent: every action she can take in the app (read actions run straight away and show a card; changes wait for her tap) ---------- */
{
  const norm = (x) => String(x || '').toLowerCase().replace(/[ً-ْـ]/g, '').replace(/[أإآ]/g, 'ا').replace(/ى/g, 'ي').replace(/ة/g, 'ه').replace(/^أ\/\s*|^ا\/\s*/, '').trim();
  const pick = (list, q, name) => { const n = norm(q); if (!n) return { err: 'empty' }; const exact = list.filter(x => norm(name(x)) === n); if (exact.length === 1) return { one: exact[0] };
    const hits = list.filter(x => norm(name(x)).includes(n) || n.split(/\s+/).every(w => norm(name(x)).includes(w)));
    return hits.length === 1 ? { one: hits[0] } : hits.length ? { many: hits.slice(0, 8).map(name) } : { none: true }; };
  const groupOf = (q) => { const n = norm(q); if (!n) return null; if (/مشترك|shared|common/.test(n)) return { id: 'shared', ar: t('shared'), en: 'Shared' };
    const ex = Q.TEAMS.find(tm => tm.id === q || norm(tm.ar) === n || norm(tm.en) === n); if (ex) return ex;
    const inside = Q.TEAMS.filter(tm => n.includes(norm(tm.ar)) || (norm(tm.en) && n.includes(norm(tm.en)))); if (inside.length === 1) return inside[0];
    const part = Q.TEAMS.filter(tm => norm(tm.ar).includes(n) || norm(tm.en).includes(n)); return part.length === 1 ? part[0] : null; }; // unclear → ask which group
  const stuQ = (q) => pick(D().students, q, x => x.name), supQ = (q) => pick(D().sups, q, x => x.name);
  const personQ = (q) => { const r = pick([...D().students.map(x => ({ ...x, _k: 'student' })), ...D().sups.map(x => ({ ...x, _k: 'sup' }))], q, x => x.name); if (r.one) r.one = (r.one._k === 'student' ? D().students : D().sups).find(x => x.id === r.one.id); return r; };
  const need = (what, r) => ({ error: r.many ? `more than one ${what} matches — ask which one` : `no ${what} matches — names are stored in English letters: find the right person in "known" and call the tool again with that name`, ...(r.many ? { candidates: r.many } : { known: (what === 'supervisor' ? D().sups : what === 'person' ? [...D().students, ...D().sups] : D().students).map(x => x.name) }) });
  const noGroup = () => ({ data: { error: 'no such group', groups: Q.TEAMS.map(x => x.ar) } });
  const virtueOf = (q) => { const n = norm(q); return Q.VIRTUES.find(v => v.id === q || norm(v.ar) === n || norm(v.en).includes(n) || norm(v.ar).includes(n)); };
  const DATE = /^\d{4}-\d{2}-\d{2}$/, okDate = (d) => !d || DATE.test(d), dateErr = { data: { error: 'dates must be YYYY-MM-DD' } };
  const VERSE = /^\d{1,3}:\d{1,3}(-\d{1,3})?$/, cleanVerses = (a) => (Array.isArray(a) ? a : String(a || '').split(/[,،\s]+/)).map(x => String(x).trim().replace(/[٠-٩]/g, d => '٠١٢٣٤٥٦٧٨٩'.indexOf(d))).filter(Boolean);
  const done = (sid) => D().subs.filter(x => x.sid === sid && x.status === 'ok');
  const bar = (p, c) => `<div class="bar" style="height:7px"><i style="width:${Math.max(2, Math.min(100, p))}%;${c ? 'background:' + c : ''}"></i></div>`;
  const card = (title, body, ic = 'chart') => `<div class="aicard"><div class="row" style="gap:8px;margin-bottom:8px"><span class="badge sm">${I(ic)}</span><b>${title}</b></div>${body}</div>`;
  const line = (a, b = '') => `<div class="ailine"><span class="grow small">${a}</span>${b ? `<span class="tiny muted">${b}</span>` : ''}</div>`;
  const empty = (m) => `<p class="small muted">${m || tx('لا نتائج', 'No results')}</p>`;
  const refresh = () => { if (location.hash.startsWith('#admin')) Q.V.viewAdmin(); };
  const commit = (what) => { save(); log('AI assistant: ' + what); refresh(); return { ok: true }; };
  const trackName = (tr) => tr === 'shared' ? t('shared') : String(tr).startsWith('p:') ? tx('مهمة خاصة لـ ', 'Task for ') + (D().students.find(x => 'p:' + x.id === tr)?.name || '') : L(team(tr)) || tr;
  const stnNum = (q) => { const n = String(q || '').trim().replace(/[٠-٩]/g, d => '٠١٢٣٤٥٦٧٨٩'.indexOf(d)), m = n.match(/^(?:ال)?(?:محطه|محطة|station|stn|رقم|no\.?|#)?\s*(?:رقم\s*)?(\d+)$/i); return m ? m[1] : n; };
  const stationFind = (q, g, stu) => { let tr = null; if (stu) { const r = stuQ(stu); if (!r.one) return { err: need('student', r) }; tr = 'p:' + r.one.id; } else if (g) { const gg = groupOf(g); if (!gg) return { err: noGroup().data }; tr = gg.id; }
    const pool = ST().filter(x => tr ? x.track === tr : !isPersonal(x)); let n = String(q || '').trim().replace(/[٠-٩]/g, d => '٠١٢٣٤٥٦٧٨٩'.indexOf(d));
    const num = n.match(/^(?:ال)?(?:محطه|محطة|station|stn|رقم|no\.?|#)?\s*(?:رقم\s*)?(\d+)$/i); if (num) n = num[1];
    if (/^\d+$/.test(n)) { const hit = pool.filter(x => x.n === +n); if (hit.length === 1) return { one: hit[0] }; if (hit.length > 1) return { err: { error: 'several tracks have this number — give the group', candidates: hit.map(x => `${trackName(x.track)} ${x.n}. ${x.ar}`) } }; }
    const r = pick(pool, n, x => x.ar + ' ' + (x.en || '')); return r.one ? { one: r.one } : { err: { error: r.many ? 'more than one station matches' : 'no station matches', candidates: r.many || pool.map(x => `${trackName(x.track)} ${x.n}. ${x.ar}`).slice(0, 30), hint: 'give the group and station number' } }; };
  const TYPES = STEP_TYPES.map(x => x[0]);
  const mkSteps = (list) => (Array.isArray(list) ? list : []).map(s => { const ty = TYPES.includes(s.type) ? s.type : 'text', o = { t: ty, ar: String(s.text || s.question || '').trim() };
    if (ty === 'text') { o.minWords = s.min_words ?? 50; if (s.max_words) o.maxWords = +s.max_words; }
    if (ty === 'quiz') { const opts = (s.options || []).map(String).filter(Boolean).slice(0, 6); if (opts.length < 2) return null; o.opts = opts.map(x => [x, x]); const c = typeof s.correct === 'number' ? s.correct : Math.max(0, opts.findIndex(x => norm(x) === norm(s.correct))); o.ok = Math.min(opts.length - 1, Math.max(0, c)); if (s.explanation) o.whyAr = s.explanation; }
    if (ty === 'video') o.url = s.video_url || s.url || ''; if (ty === 'recite') o.ayah = s.verse || 'virtue'; if ((ty === 'scale' || ty === 'pillars' || ty === 'mission') && s.min_words != null) o.minWords = +s.min_words;
    if (s.due && DATE.test(s.due)) o.due = s.due; return o; }).filter(Boolean);
  const stepLines = (steps) => steps.map((s, i) => [`${tx('مهمة', 'Task')} ${N(i + 1)}`, `${(STEP_TYPES.find(x => x[0] === s.t) || [, s.t, s.t])[AR() ? 1 : 2]}: ${s.ar || '—'}${s.opts ? ' — ' + s.opts.map((o, k) => (k === s.ok ? '✓' : '') + o[0]).join(' / ') : ''}`]);
  const pwCard = (o, label) => card(tx('كلمة المرور', 'Password'), `${line(`<b>${esc(o.name)}</b>`, esc(o.user || ''))}<div class="ailine"><span class="grow mono" style="font-size:18px;direction:ltr;text-align:start">${esc(o.pass || '—')}</span><button class="btn ghost sm" data-aicopytxt="${esc(o.pass || '')}">${tx('نسخ', 'Copy')}</button></div><p class="tiny muted">${label}</p>`, 'lock');
  const groupColor = ['#7B5EA7', '#2E9E83', '#D9534F', '#5B8DEF', '#C27C0E', '#0E7C86'];

  Q.aiTools = {
    /* ---------- read ---------- */
    overview() { const st = D().students, pend = D().subs.filter(x => x.status === 'sub');
      const groups = Q.TEAMS.map(tm => ({ group: tm.ar, color: tm.color, students: st.filter(x => x.team === tm.id).length, supervisors: D().sups.filter(x => x.team === tm.id).map(x => x.name), completion: C.teamPct ? C.teamPct(tm.id) : 0 }));
      const data = { students: st.length, supervisors: D().sups.length, stationsDone: D().subs.filter(x => x.status === 'ok').length, waitingForReview: pend.length, groups, recent: D().audit.slice(0, 5).map(a => `${a.at} ${a.who}: ${a.what}`) };
      return { data, card: card(tx('نظرة عامة على المشروع', 'Project overview'), `<div class="aistats"><div><b>${N(st.length)}</b><span>${t('students')}</span></div><div><b>${N(data.stationsDone)}</b><span>${tx('محطة مكتملة', 'stations done')}</span></div><div><b>${N(pend.length)}</b><span>${tx('بانتظار التقييم', 'to review')}</span></div></div>
        ${groups.map(g => `<div class="ailine"><span class="grow small" style="color:${g.color}"><b>${esc(g.group)}</b> <span class="tiny muted">· ${N(g.students)} ${t('students')}</span></span><span class="tiny">${pct(g.completion)}</span></div>${bar(g.completion, g.color)}`).join('')}
        ${pend.length ? `<a class="btn sm" href="#review" style="margin-top:10px">${tx('افتح التقييم', 'Open reviews')}</a>` : ''}`) }; },
    dashboard() { const St = D().students, avg2 = (a) => { const v = a.filter(x => x != null); return v.length ? Math.round(v.reduce((x, y) => x + y, 0) / v.length * 10) / 10 : null; };
      const lis = St.reduce((a, s) => a + listensOf(s.id), 0), rec = St.reduce((a, s) => a + recitesOf(s.id), 0), c = chNow();
      const data = { happinessAtStart: avg2(St.map(s => s.happyBefore)), happinessNow: avg2(St.map(s => s.happyNow)), quranListens: lis, quranRecitations: rec, currentChallenge: c?.title, challengeCommitment: c ? Math.round(avg(St.map(s => chRate(s.id, c)))) : null,
        groups: Q.TEAMS.map(tm => ({ group: tm.ar, completion: C.teamPct ? C.teamPct(tm.id) : 0 })), selfAssessment: rounds().map(r => ({ round: r.ar, done: St.filter(s => mirrorOf(s.id, r.id)?.done).length, of: St.length })) };
      return { data, card: card(tx('لوحة المشروع', 'Project dashboard'), `<div class="aistats"><div><b>${data.happinessNow ?? '—'}</b><span>${tx('السعادة الآن', 'happiness now')}</span></div><div><b>${N(lis)}</b><span>${tx('استماع', 'listens')}</span></div><div><b>${N(rec)}</b><span>${tx('تسميع', 'recitations')}</span></div></div>
        ${c ? line(esc(c.title), pct(data.challengeCommitment || 0)) : ''}${data.selfAssessment.map(r => line(esc(r.round), `${N(r.done)}/${N(r.of)}`)).join('')}<a class="btn ghost sm" href="#dash" style="margin-top:8px">${tx('افتح اللوحة', 'Open dashboard')}</a>`) }; },
    find_students({ query, group } = {}) { const g = group ? groupOf(group) : null; if (group && !g) return noGroup(); const list = D().students.filter(x => (!g || x.team === g.id) && (!query || norm(x.name).includes(norm(query))));
      const data = list.map(s => ({ name: s.name, group: team(s.team)?.ar, virtue: C.virtue(s.virtue)?.ar, done: done(s.id).length, of: myStations(s).length, points: gradeSum(s.id), username: s.user, email: s.email }));
      return { data, card: card(`${tx('الطلاب', 'Students')} (${N(list.length)})`, list.map(s => `<div class="ailine"><span class="av" style="width:28px;height:28px;font-size:12px;background:${team(s.team)?.color}">${esc(initials(s.name))}</span><span class="grow small"><b>${esc(s.name)}</b><span class="tiny muted" style="display:block">${esc(L(team(s.team)) || '')} · ${N(done(s.id).length)}/${N(myStations(s).length)} · ${N(gradeSum(s.id))} ${tx('درجة', 'pts')}</span></span></div>`).join('') || empty(), 'users') }; },
    student_progress({ student }) { const r = stuQ(student); if (!r.one) return { data: need('student', r) }; const s = r.one, st = myStations(s);
      const rows = st.map(x => ({ station: `${x.n}. ${x.ar}`, personal: isPersonal(x), status: subOf(s.id, x.id)?.status || 'not started', grade: subOf(s.id, x.id)?.grade ?? null }));
      const mood = D().moods.filter(m => m.sid === s.id).at(-1), files = D().files.filter(f => f.sid === s.id).length, d = done(s.id).length;
      const data = { name: s.name, group: team(s.team)?.ar, virtue: C.virtue(s.virtue)?.ar, supervisors: supsOf(s).map(p => p.name), points: gradeSum(s.id), done: d, of: st.length, files, lastMood: mood?.v ?? null, quranListens: listensOf(s.id), quranRecitations: recitesOf(s.id), reviewDaysThisWeek: revWeek(s.id), stations: rows };
      const lab = { ok: tx('مكتملة', 'done'), sub: tx('بانتظار التقييم', 'waiting'), back: tx('أُعيدت', 'sent back'), 'not started': tx('لم تبدأ', 'not started') };
      return { data, card: card(esc(s.name), `<p class="tiny muted">${esc(L(team(s.team)) || '')} · ${esc(data.supervisors.join(' و '))}</p><div class="aistats"><div><b>${N(d)}/${N(st.length)}</b><span>${tx('محطات', 'stations')}</span></div><div><b>${N(data.points)}</b><span>${tx('درجة', 'points')}</span></div><div><b>${N(files)}</b><span>${tx('ملفات', 'files')}</span></div></div>${bar(st.length ? d / st.length * 100 : 0, team(s.team)?.color)}
        <div style="margin-top:8px">${rows.map(x => `<div class="ailine"><span class="grow tiny">${x.personal ? '⭐ ' : ''}${esc(x.station)}</span><span class="chip ${x.status === 'ok' ? '' : x.status === 'sub' ? 'blue' : 'gray'}" style="font-size:11px">${lab[x.status] || esc(x.status)}${x.grade != null ? ' · ' + N(x.grade) : ''}</span></div>`).join('')}</div>`, 'users') }; },
    list_supervisors() { const data = D().sups.map(sp => ({ name: sp.name, email: sp.email, group: team(sp.team)?.ar || null, students: D().students.filter(s => supOf(sp, s)).length }));
      return { data, card: card(`${t('supervisors')} (${N(data.length)})`, data.map(x => line(`<b>${esc(x.name)}</b> <span class="tiny muted">· ${esc(x.group || '—')}</span>`, `${N(x.students)} ${t('students')}`)).join(''), 'shield') }; },
    list_groups() { const data = Q.TEAMS.map(tm => ({ id: tm.id, name: tm.ar, english: tm.en, color: tm.color, students: D().students.filter(s => s.team === tm.id).map(s => s.name), supervisors: D().sups.filter(s => s.team === tm.id).map(s => s.name), stations: trackSt(tm.id).length }));
      return { data, card: card(tx('المجموعات', 'Groups'), data.map(g => `${line(`<b style="color:${g.color}">${esc(g.name)}</b>`, `${N(g.students.length)} ${t('students')} · ${N(g.stations)} ${tx('محطة', 'stations')}`)}<p class="tiny muted" style="margin:0 0 6px">${esc(g.supervisors.join(' و ') || tx('بلا مشرف', 'no supervisor'))}</p>`).join(''), 'flag') }; },
    list_stations({ group, student } = {}) { let list; if (student) { const r = stuQ(student); if (!r.one) return { data: need('student', r) }; list = personalSt(r.one.id); } else { const g = group ? groupOf(group) : null; if (group && !g) return noGroup(); list = ST().filter(x => !isPersonal(x) && (!g || x.track === g.id)); }
      const data = list.map(x => ({ track: trackName(x.track), n: x.n, title: x.ar, opens: x.opens || null, due: x.due || null, points: x.points || 10, tasks: x.steps.length, openNow: !!x.forceOpen }));
      return { data, card: card(tx('المحطات', 'Stations'), list.map(x => `<div class="ailine"><span class="grow tiny"><b>${N(x.n)}.</b> ${esc(x.ar)} <span class="muted">· ${esc(trackName(x.track))}</span></span><span class="tiny muted">${x.opens ? Q.date(x.opens) : '—'} → ${x.due ? Q.date(x.due) : '—'}</span></div>`).join('') || empty(), 'map') }; },
    station_details({ station: q, group, student }) { const f = stationFind(q, group, student); if (!f.one) return { data: f.err }; const x = f.one;
      const data = { track: trackName(x.track), n: x.n, title: x.ar, title_en: x.en, opens: x.opens || null, due: x.due || null, points: x.points || 10, force_open: !!x.forceOpen, icon: x.icon, goals: x.goalsAr || [],
        tasks: x.steps.map((s, i) => ({ number: i + 1, type: s.t, text: s.ar, options: s.opts?.map(o => o[0]), correct: s.opts ? s.ok : undefined, min_words: s.minWords, max_words: s.maxWords, video: s.url || undefined, verse: s.ayah, due: s.due })),
        submitted: D().subs.filter(y => y.st === x.id).length, approved: D().subs.filter(y => y.st === x.id && y.status === 'ok').length };
      return { data, card: card(`${N(x.n)}. ${esc(x.ar)}`, `<p class="tiny muted">${esc(data.track)} · ${N(data.points)} ${tx('درجة', 'pts')} · ${x.opens ? Q.date(x.opens) : '—'} → ${x.due ? Q.date(x.due) : '—'}</p>${stepLines(x.steps).map(([a, b]) => line(esc(b), a)).join('')}<p class="tiny muted">${tx('سلّمها', 'Submitted')} ${N(data.submitted)} · ${tx('اعتُمدت', 'approved')} ${N(data.approved)}</p>`, 'map') }; },
    pending_reviews() { const p = D().subs.filter(x => x.status === 'sub'); const data = p.map(x => ({ student: D().students.find(s => s.id === x.sid)?.name, station: station(x.st)?.ar, at: x.at, late: x.late || 0 }));
      return { data, card: card(`${tx('بانتظار التقييم', 'Waiting for review')} (${N(p.length)})`, p.map(x => `<a class="ailine" href="#review-${x.id}"><span class="grow tiny"><b>${esc(D().students.find(s => s.id === x.sid)?.name || '')}</b> · ${esc(station(x.st)?.ar || '')}</span>${x.late ? lateChip(x.late) : ''}${chev(14)}</a>`).join('') || empty(tx('لا يوجد شيء بانتظارك ✨', 'Nothing waiting ✨')), 'inbox') }; },
    get_submission({ student, station: q }) { const r = stuQ(student); if (!r.one) return { data: need('student', r) }; const s = r.one, pool = myStations(s), n = stnNum(q);
      const x = /^\d+$/.test(n) ? pool.filter(y => y.n === +n) : pool.filter(y => norm(y.ar).includes(norm(n))); if (x.length !== 1) return { data: { error: x.length ? 'several stations match — be more specific' : 'no station matches', stations: pool.map(y => `${trackName(y.track)} ${y.n}. ${y.ar}`) } };
      const stn = x[0], sb = subOf(s.id, stn.id); if (!sb) return { data: { student: s.name, station: stn.ar, status: 'not submitted' } }; const a = sb.answers || {};
      const answers = stn.steps.map((st, k) => ({ task: st.ar, type: st.t, answer: st.t === 'quiz' ? (st.opts?.[a['q' + k]]?.[0] ?? null) : st.t === 'scale' ? a.scale : st.t === 'pillars' ? a.pillars : st.t === 'mission' ? a.mission : a['q' + k] ?? null })).filter(y => y.answer != null);
      const crit = criteria(stn.track).map(c => ({ criterion: c.ar, score: sb.rubric?.[c.id] ?? null }));
      const data = { student: s.name, station: stn.ar, status: sb.status, submittedAt: sb.at, late: sb.late || 0, quiz: sb.quiz, answers, criteria: crit, grade: sb.grade ?? null, max: stn.points || 10, comment: sb.comment || '', files: D().files.filter(f => f.sid === s.id && f.st === stn.id).map(f => f.name) };
      return { data, card: card(`${esc(s.name)} · ${esc(stn.ar)}`, `${answers.slice(0, 6).map(y => `<p class="tiny muted" style="margin:6px 0 0">${esc(y.task)}</p><p class="small" style="margin:0">${esc(Array.isArray(y.answer) ? y.answer.join(' · ') : String(y.answer)).slice(0, 400)}</p>`).join('')}<a class="btn ghost sm" href="#review-${sb.id}" style="margin-top:8px">${tx('افتح للتقييم', 'Open to grade')}</a>`, 'file') }; },
    grades_table({ group } = {}) { const g = group ? groupOf(group) : null; if (group && !g) return noGroup(); const list = D().students.filter(s => !g || s.team === g.id);
      const data = list.map(s => ({ name: s.name, group: team(s.team)?.ar, points: gradeSum(s.id), max: gradeMax(s), grades: Object.fromEntries(D().subs.filter(x => x.sid === s.id && x.status === 'ok').map(x => [station(x.st)?.ar || x.st, x.grade])) }));
      return { data, card: card(tx('الدرجات', 'Grades'), data.sort((a, b) => b.points - a.points).map(x => line(`<b>${esc(x.name)}</b> <span class="tiny muted">· ${esc(x.group || '')}</span>`, `${N(x.points)}/${N(x.max)}`)).join('') || empty(), 'star') }; },
    list_challenges() { const data = chList().map(c => ({ title: c.title, start: c.start, end: c.end, weeks: c.weeks.map(w => ({ from: w.from, to: w.to, title: w.title, verse: w.ayah })), habits: c.habits, files: (c.files || []).map(f => f.name), commitment: Math.round(avg(D().students.map(s => chRate(s.id, c)))) }));
      return { data, card: card(t('challenges'), data.map(c => line(`<b>${esc(c.title)}</b><span class="tiny muted" style="display:block">${Q.date(c.start)} — ${Q.date(c.end)} · ${N(c.weeks.length)} ${tx('أسابيع', 'weeks')}</span>`, pct(c.commitment))).join(''), 'flame') }; },
    self_assessment() { const data = rounds().map(r => ({ round: r.ar, id: r.id, opens: r.mode === 'date' ? `on ${r.date || '(no date)'}` : `after station ${station(r.after)?.ar || r.after}`, done: D().students.filter(s => mirrorOf(s.id, r.id)?.done).map(s => ({ name: s.name, total: mirrorOf(s.id, r.id).total })), notDone: D().students.filter(s => !mirrorOf(s.id, r.id)?.done).length }));
      return { data, card: card(t('mirrors'), data.map(r => line(`<b>${esc(r.round)}</b><span class="tiny muted" style="display:block">${esc(r.opens)}</span>`, `${N(r.done.length)}/${N(D().students.length)}`)).join(''), 'mirror') }; },
    list_verses({ student } = {}) { const sa = D().stuAyat || {}, sv = D().stuVirtue || {};
      if (student) { const r = stuQ(student); if (!r.one) return { data: need('student', r) }; const s = r.one, v = C.virtue(sv[s.id] || s.virtue);
        const data = { student: s.name, virtue: v?.ar, virtueVerse: v?.ayah, ownVerses: sa[s.id] || [], sharedVerses: D().ayat.shared || [] };
        return { data, card: card(`${tx('آيات', 'Verses of')} ${esc(s.name)}`, `${line(tx('الصفة', 'Virtue'), esc(v?.ar || ''))}${line(tx('آياته', 'Own verses'), esc((data.ownVerses.length ? data.ownVerses : [v?.ayah]).map(Q.rangeLabel).join(' · ')))}${line(tx('مشتركة', 'Shared'), esc(data.sharedVerses.map(Q.rangeLabel).join(' · ') || '—'))}`, 'book') }; }
      const data = { sharedVerses: D().ayat.shared || [], students: D().students.map(s => ({ name: s.name, virtue: C.virtue(sv[s.id] || s.virtue)?.ar, verses: sa[s.id] || [] })) };
      return { data, card: card(t('ayat'), `${line(tx('مشتركة', 'Shared'), esc(data.sharedVerses.map(Q.rangeLabel).join(' · ') || '—'))}${data.students.map(s => line(esc(s.name), esc(s.virtue + (s.verses.length ? ' · ' + s.verses.map(Q.rangeLabel).join('، ') : '')))).join('')}`, 'book') }; },
    list_criteria() { const data = Object.fromEntries(['shared', ...Q.TEAMS.map(x => x.id)].map(k => [trackName(k), D().criteria[k] || D().criteria.shared]));
      return { data, card: card(tx('معايير التقييم', 'Criteria'), Object.entries(data).map(([k, v]) => `<p class="small" style="margin:6px 0 2px"><b>${esc(k)}</b></p><p class="tiny muted" style="margin:0">${esc(v.join(' · '))}</p>`).join(''), 'target') }; },
    list_library() { const lib = D().library ||= structuredClone(Q.LIBRARY); const data = lib.map(c => ({ section: c.ar, items: c.items.map(x => ({ title: x.t, type: x.type, description: x.d })) }));
      return { data, card: card(tx('المصادر', 'Library'), data.map(c => `<p class="small" style="margin:6px 0 2px"><b>${esc(c.section)}</b></p>${c.items.map(x => `<p class="tiny muted" style="margin:0">• ${esc(x.title)}</p>`).join('')}`).join(''), 'search') }; },
    audit_log({ count, query } = {}) { const list = D().audit.filter(a => !query || norm(a.what + ' ' + a.who).includes(norm(query))).slice(0, Math.min(+count || 15, 60)); const data = list.map(a => `${a.at} · ${a.who}: ${a.what}`);
      return { data, card: card(t('audit'), list.map(a => line(esc(a.what), `${esc(a.at)}`)).join('') || empty(), 'file') }; },
    show_password({ person }) { const r = personQ(person); if (!r.one) return { data: need('person', r) }; const o = r.one; log(`Viewed password of ${o.name} (assistant)`);
      return { data: { shown_to_leader: true, name: o.name, username: o.user, note: 'the password is shown on the card only — do not repeat it' }, card: pwCard(o, tx('سُجّل هذا العرض في السجلّ.', 'This view was written to the audit log.')) }; },
    /* ---------- people ---------- */
    add_student({ name, email, group, virtue: vq }) { name = String(name || '').trim(); email = String(email || '').trim().toLowerCase(); const g = groupOf(group); if (!g || g.id === 'shared') return noGroup();
      if (!name || !/.+@.+\..+/.test(email)) return { data: { error: 'need the full name and the school email' } }; const id = email.split('@')[0]; if ([...D().students, ...D().sups].some(x => x.id === id)) return { data: { error: 'an account with this email already exists' } };
      const v = vq ? virtueOf(vq) : null, o = { id, name, email, user: id, pass: randPass(), team: g.id };
      return { confirm: { title: tx('إضافة طالب', 'Add a student'), lines: [[tx('الاسم', 'Name'), name], [tx('البريد', 'Email'), email], [tx('المجموعة', 'Group'), L(g)], ...(v ? [[tx('الصفة', 'Virtue'), v.ar]] : [])],
        apply() { D().students.push({ ...o, sup: D().sups.find(x => x.team === g.id)?.id || null, grade: 'MYP4', virtue: v?.id || 'ihsan', streak: 0, done: [], happyBefore: null, happyNow: null }); if (v) (D().stuVirtue ||= {})[id] = v.id;
          commit(`added student ${name}`); return { ok: true, username: id, note: 'the new password is shown to the leader on the card' }; }, after: () => pwCard(o, tx('أرسلها للطالب مع اسم المستخدم.', 'Send it to the student with the username.')) } }; },
    add_supervisor({ name, email, group }) { name = String(name || '').trim(); email = String(email || '').trim().toLowerCase(); const g = groupOf(group); if (!g || g.id === 'shared') return noGroup();
      if (!name || !/.+@.+\..+/.test(email)) return { data: { error: 'need the full name and the school email' } }; const id = email.split('@')[0]; if ([...D().students, ...D().sups].some(x => x.id === id)) return { data: { error: 'an account with this email already exists' } };
      const o = { id, name, email, user: id, pass: randPass(), team: g.id };
      return { confirm: { title: tx('إضافة مشرف', 'Add a supervisor'), lines: [[tx('الاسم', 'Name'), name], [tx('البريد', 'Email'), email], [tx('المجموعة', 'Group'), L(g)]],
        apply() { D().sups.push(o); commit(`added supervisor ${name}`); return { ok: true, username: id }; }, after: () => pwCard(o, tx('أرسلها للمشرف مع اسم المستخدم.', 'Send it to the supervisor with the username.')) } }; },
    update_student({ student, name, email, group, virtue: vq, grade_level }) { const r = stuQ(student); if (!r.one) return { data: need('student', r) }; const s = r.one, ch = [];
      const g = group ? groupOf(group) : null; if (group && (!g || g.id === 'shared')) return noGroup(); const v = vq ? virtueOf(vq) : null; if (vq && !v) return { data: { error: 'no such virtue', virtues: Q.VIRTUES.map(x => x.ar) } };
      if (email && !/.+@.+\..+/.test(email)) return { data: { error: 'invalid email' } };
      if (name) ch.push([tx('الاسم', 'Name'), `${s.name} ← ${name}`]); if (email) ch.push([tx('البريد', 'Email'), email]); if (g) ch.push([tx('المجموعة', 'Group'), `${L(team(s.team)) || '—'} ← ${L(g)}`]); if (v) ch.push([tx('الصفة', 'Virtue'), v.ar]); if (grade_level) ch.push([tx('الصف', 'Class'), grade_level]);
      if (!ch.length) return { data: { error: 'nothing to change' } };
      return { confirm: { title: tx('تعديل بيانات طالب', 'Edit a student'), lines: [[tx('الطالب', 'Student'), s.name], ...ch],
        apply() { if (name) s.name = String(name).trim(); if (email) s.email = String(email).trim().toLowerCase(); if (g) { s.team = g.id; s.sup = D().sups.find(x => x.team === g.id)?.id || null; } if (v) { s.virtue = v.id; (D().stuVirtue ||= {})[s.id] = v.id; } if (grade_level) s.grade = grade_level; return commit(`edited student ${s.name}`); } } }; },
    update_supervisor({ supervisor, name, email, group }) { const r = supQ(supervisor); if (!r.one) return { data: need('supervisor', r) }; const sp = r.one, ch = [];
      const g = group ? groupOf(group) : null; if (group && (!g || g.id === 'shared')) return noGroup(); if (email && !/.+@.+\..+/.test(email)) return { data: { error: 'invalid email' } };
      if (name) ch.push([tx('الاسم', 'Name'), `${sp.name} ← ${name}`]); if (email) ch.push([tx('البريد', 'Email'), email]); if (g) ch.push([tx('المجموعة', 'Group'), `${L(team(sp.team)) || '—'} ← ${L(g)}`]); if (!ch.length) return { data: { error: 'nothing to change' } };
      return { confirm: { title: tx('تعديل بيانات مشرف', 'Edit a supervisor'), lines: [[tx('المشرف', 'Supervisor'), sp.name], ...ch],
        apply() { if (name) sp.name = String(name).trim(); if (email) sp.email = String(email).trim().toLowerCase(); if (g) { sp.team = g.id; D().students.filter(x => x.sup === sp.id && x.team !== g.id).forEach(x => { x.sup = D().sups.find(y => y.team === x.team && y.id !== sp.id)?.id || null; }); } return commit(`edited supervisor ${sp.name}`); } } }; },
    move_students({ students, group }) { const g = groupOf(group); if (!g || g.id === 'shared') return noGroup(); const found = [], bad = [];
      (Array.isArray(students) ? students : [students]).forEach(q => { const r = stuQ(q); r.one ? found.push(r.one) : bad.push(q); }); if (bad.length) return { data: { error: 'some names did not match exactly one student', names: bad, known: D().students.map(x => x.name) } };
      return { confirm: { title: tx('نقل طلاب', 'Move students'), lines: [[tx('إلى', 'To'), L(g)], ...found.map(s => [tx('الطالب', 'Student'), `${s.name} (${L(team(s.team)) || '—'})`])],
        apply() { found.forEach(s => { s.team = g.id; s.sup = D().sups.find(x => x.team === g.id)?.id || null; }); return commit(`moved ${found.map(s => s.name).join(', ')} → ${g.id}`); } } }; },
    reset_password({ person, new_password }) { const r = personQ(person); if (!r.one) return { data: need('person', r) }; const o = r.one, pw = new_password && String(new_password).length >= 6 ? String(new_password) : randPass(), view = { ...o, pass: pw };
      return { confirm: { title: tx('كلمة مرور جديدة', 'New password'), lines: [[tx('الحساب', 'Account'), `${o.name} (${o.user})`], [tx('القديمة', 'Old'), tx('ستتوقف عن العمل', 'stops working')]],
        apply() { o.pass = pw; commit(`reset password of ${o.name}`); return { ok: true, note: 'the new password is shown to the leader on the card only' }; }, after: () => pwCard(view, tx('أرسلها لصاحب الحساب.', 'Send it to the account owner.')) } }; },
    /* ---------- groups ---------- */
    add_group({ name, english, color }) { name = String(name || '').trim(); if (!name) return { data: { error: 'need a name' } };
      return { confirm: { title: tx('مجموعة جديدة', 'New group'), lines: [[tx('الاسم', 'Name'), name], ...(english ? [['English', english]] : [])],
        apply() { Q.TEAMS.push({ id: 'g' + Date.now().toString(36), ar: name, en: english || name, color: /^#[0-9a-f]{6}$/i.test(color || '') ? color : groupColor[Q.TEAMS.length % groupColor.length], icon: 'users', focusAr: '', focusEn: '', missionAr: '', missionEn: '' }); D().teams = structuredClone(Q.TEAMS); return commit(`added group ${name}`); } } }; },
    update_group({ group, name, english, color, focus, mission }) { const g = groupOf(group); if (!g || g.id === 'shared') return noGroup(); const ch = [];
      if (name) ch.push([tx('الاسم', 'Name'), `${g.ar} ← ${name}`]); if (english) ch.push(['English', english]); if (color) ch.push([tx('اللون', 'Colour'), color]); if (focus) ch.push([tx('المحور', 'Focus'), focus]); if (mission) ch.push([tx('الرسالة', 'Mission'), mission]); if (!ch.length) return { data: { error: 'nothing to change' } };
      return { confirm: { title: tx('تعديل مجموعة', 'Edit a group'), lines: [[tx('المجموعة', 'Group'), g.ar], ...ch],
        apply() { if (name) g.ar = name; if (english) g.en = english; if (/^#[0-9a-f]{6}$/i.test(color || '')) g.color = color; if (focus) g.focusAr = focus; if (mission) g.missionAr = mission; D().teams = structuredClone(Q.TEAMS); return commit(`edited group ${g.id}`); } } }; },
    delete_group({ group }) { const g = groupOf(group); if (!g || g.id === 'shared') return noGroup(); const n = D().students.filter(s => s.team === g.id).length + D().sups.filter(s => s.team === g.id).length;
      if (n) return { data: { error: 'the group is not empty — move its students and supervisors first', students: D().students.filter(s => s.team === g.id).map(s => s.name), supervisors: D().sups.filter(s => s.team === g.id).map(s => s.name) } };
      return { confirm: { title: tx('حذف مجموعة', 'Delete a group'), lines: [[tx('المجموعة', 'Group'), g.ar], [tx('محطاتها', 'Its stations'), N(trackSt(g.id).length)]],
        apply() { Q.TEAMS.splice(Q.TEAMS.indexOf(g), 1); D().teams = structuredClone(Q.TEAMS); return commit(`deleted group ${g.id}`); } } }; },
    /* ---------- stations ---------- */
    create_station({ group, title, title_en, opens, due, points, goals, tasks, force_open, icon, position }) { const g = groupOf(group || 'shared'); if (!g) return noGroup(); if (!String(title || '').trim()) return { data: { error: 'need a title' } }; if (!okDate(opens) || !okDate(due)) return dateErr;
      const steps = mkSteps(tasks); if (!steps.length) steps.push({ t: 'text', ar: tx('اكتب ما تعلّمته في هذه المحطة', 'Write what you learned in this station'), minWords: 50 });
      const s = { id: 'c' + Date.now().toString(36), track: g.id, n: trackSt(g.id).length + 1, ar: String(title).trim(), en: title_en || '', icon: ICONS.includes(icon) ? icon : 'star', opens: opens || '', due: due || '', points: Math.max(1, +points || 10), forceOpen: !!force_open, goalsAr: (goals || []).map(String).filter(Boolean), steps };
      return { confirm: { title: tx('محطة جديدة', 'New station'), lines: [[tx('المسار', 'Track'), trackName(g.id)], [tx('العنوان', 'Title'), s.ar], ...(opens ? [[tx('تفتح', 'Opens'), Q.date(opens)]] : []), ...(due ? [[tx('التسليم', 'Due'), Q.date(due)]] : []), [tx('الدرجة', 'Points'), N(s.points)], ...stepLines(steps)],
        after: () => `<button class="btn sm" data-ainotify="${s.id}" style="margin-top:8px">${I('bell', 'width=14')} ${tx('أرسل إشعارًا للطلاب والمشرفين', 'Announce to students & supervisors')}</button>`,
        apply() { ST().push(s); if (position) { const all = ST(), list = trackSt(g.id).filter(x => x !== s), at = Math.max(0, Math.min(list.length, +position - 1)); all.splice(all.indexOf(s), 1); const ref = list[at]; ref ? all.splice(all.indexOf(ref), 0, s) : all.push(s); } renumber(); return commit(`created station ${s.ar}`); } } }; },
    update_station({ station: q, group, student, title, title_en, opens, due, points, goals, force_open, icon, add_tasks, remove_tasks, replace_tasks, edit_task }) {
      const f = stationFind(q, group, student); if (!f.one) return { data: f.err }; if (!okDate(opens) || !okDate(due)) return dateErr; const x = f.one, s = structuredClone(x), ch = [];
      if (title) { s.ar = String(title).trim(); ch.push([tx('العنوان', 'Title'), s.ar]); } if (title_en != null && title_en !== '') { s.en = title_en; ch.push(['English', title_en]); }
      if (opens) { s.opens = opens; ch.push([tx('تفتح', 'Opens'), Q.date(opens)]); } if (due) { s.due = due; ch.push([tx('التسليم', 'Due'), Q.date(due)]); }
      if (points) { s.points = Math.max(1, +points); ch.push([tx('الدرجة', 'Points'), N(s.points)]); } if (Array.isArray(goals)) { s.goalsAr = goals.map(String).filter(Boolean); ch.push([tx('الأهداف', 'Goals'), s.goalsAr.join(' · ')]); }
      if (force_open != null) { s.forceOpen = !!force_open; ch.push([tx('مفتوحة الآن للجميع', 'Open now for all'), s.forceOpen ? '✓' : '✗']); } if (icon && ICONS.includes(icon)) { s.icon = icon; ch.push([tx('الأيقونة', 'Icon'), icon]); }
      if (Array.isArray(replace_tasks) && replace_tasks.length) { s.steps = mkSteps(replace_tasks); ch.push([tx('المهام', 'Tasks'), tx('تُستبدل كلها', 'all replaced')], ...stepLines(s.steps)); }
      if (Array.isArray(remove_tasks) && remove_tasks.length) { const rm = new Set(remove_tasks.map(Number)); ch.push([tx('حذف المهام', 'Remove tasks'), [...rm].map(N).join('، ')]); s.steps = s.steps.filter((_, i) => !rm.has(i + 1)); }
      if (edit_task?.number) { const k = +edit_task.number - 1; if (!s.steps[k]) return { data: { error: 'no task with that number', tasks: s.steps.length } }; const nw = mkSteps([{ type: s.steps[k].t, text: s.steps[k].ar, options: s.steps[k].opts?.map(o => o[0]), correct: s.steps[k].ok, ...edit_task }])[0]; if (nw) { s.steps[k] = { ...s.steps[k], ...nw }; ch.push(...stepLines([s.steps[k]]).map(([a, b]) => [a.replace(/\d+|[٠-٩]+/, N(k + 1)), b])); } }
      if (Array.isArray(add_tasks) && add_tasks.length) { const add = mkSteps(add_tasks); s.steps.push(...add); ch.push(...stepLines(add).map(([a, b]) => ['+ ' + a, b])); }
      if (!ch.length) return { data: { error: 'nothing to change' } }; if (!s.steps.length) return { data: { error: 'a station needs at least one task' } };
      return { confirm: { title: tx('تعديل محطة', 'Edit a station'), lines: [[tx('المحطة', 'Station'), `${N(x.n)}. ${x.ar} · ${trackName(x.track)}`], ...ch],
        apply() { const i = ST().findIndex(y => y.id === x.id); if (i < 0) return { ok: false, error: 'station no longer exists' }; ST()[i] = s; renumber(); return commit(`edited station ${s.ar}`); } } }; },
    set_station_dates({ station: q, group, opens, due, changes }) { const list = Array.isArray(changes) && changes.length ? changes : [{ station: q, group, opens, due }], todo = [];
      for (const c of list) { if (!okDate(c.opens) || !okDate(c.due)) return dateErr; const f = stationFind(c.station, c.group, c.student); if (!f.one) return { data: { ...f.err, for: c.station } }; todo.push([f.one, c]); }
      return { confirm: { title: tx('مواعيد المحطات', 'Station dates'), lines: todo.map(([x, c]) => [`${N(x.n)}. ${x.ar}`, `${trackName(x.track)} · ${c.opens ? tx('تفتح ', 'opens ') + Q.date(c.opens) : ''}${c.opens && c.due ? ' · ' : ''}${c.due ? tx('التسليم ', 'due ') + Q.date(c.due) : ''}`]),
        apply() { todo.forEach(([x, c]) => { if (c.opens) x.opens = c.opens; if (c.due) x.due = c.due; }); return commit(`dates of ${todo.length} station(s)`); } } }; },
    move_station({ station: q, group, position }) { const f = stationFind(q, group); if (!f.one) return { data: f.err }; const x = f.one, list = trackSt(x.track), to = Math.max(1, Math.min(list.length, +position || 1));
      return { confirm: { title: tx('ترتيب المحطات', 'Reorder stations'), lines: [[tx('المحطة', 'Station'), x.ar], [tx('من', 'From'), N(x.n)], [tx('إلى', 'To'), N(to)]],
        apply() { const all = ST(), rest = list.filter(y => y !== x); rest.splice(to - 1, 0, x); const idx = all.map((s, i) => s.track === x.track ? i : -1).filter(i => i >= 0); idx.forEach((p, k) => { all[p] = rest[k]; }); renumber(); return commit(`moved station ${x.ar} to ${to}`); } } }; },
    delete_station({ station: q, group, student }) { const f = stationFind(q, group, student); if (!f.one) return { data: f.err }; const x = f.one, used = D().subs.filter(y => y.st === x.id).length;
      return { confirm: { title: tx('حذف محطة', 'Delete a station'), lines: [[tx('المحطة', 'Station'), `${N(x.n)}. ${x.ar}`], [tx('المسار', 'Track'), trackName(x.track)], ...(used ? [[tx('تنبيه', 'Warning'), tx(`سلّمها ${N(used)} طالب — ستختفي من رحلاتهم`, `${used} students submitted it — it disappears from their journeys`)]] : [])],
        apply() { C.db.content = ST().filter(y => y.id !== x.id); renumber(); return commit(`deleted station ${x.ar}`); } } }; },
    add_personal_task({ student, title, instructions, due, points, upload, tasks }) { const r = stuQ(student); if (!r.one) return { data: need('student', r) }; const s = r.one; if (!okDate(due)) return dateErr;
      const pid = 'c' + Date.now().toString(36), steps = mkSteps(tasks); if (!steps.length) steps.push({ t: 'text', ar: String(instructions || title || ''), minWords: 30 }); if (upload && !steps.some(x => x.t === 'upload')) steps.push({ t: 'upload', ar: tx('ارفع عملك هنا (صورة أو ملف)', 'Upload your work here') });
      return { confirm: { title: tx('مهمة خاصة جديدة', 'New personal task'), lines: [[tx('الطالب', 'Student'), s.name], [tx('العنوان', 'Title'), title], ...(due ? [[tx('الموعد', 'Due'), Q.date(due)]] : []), [tx('الدرجة', 'Points'), N(points || 10)], ...stepLines(steps)],
        after: () => `<button class="btn sm" data-ainotify="${pid}" style="margin-top:8px">${I('bell', 'width=14')} ${tx('أرسل إشعارًا للطالب ومشرفيه', 'Announce to the student & supervisors')}</button>`,
        apply() { const tr = 'p:' + s.id; ST().push({ id: pid, track: tr, n: trackSt(tr).length + 1, ar: title, en: '', icon: 'star', opens: '', due: due || '', points: +points || 10, forceOpen: false, goalsAr: [], steps }); commit(`personal task "${title}" for ${s.name}`); return { ok: true, student: s.name, task: title }; } } }; },
    /* ---------- grading ---------- */
    grade_submission({ student, station: q, decision, grade, comment, scores }) { const r = stuQ(student); if (!r.one) return { data: need('student', r) }; const s = r.one, pool = myStations(s), n = stnNum(q);
      const hits = /^\d+$/.test(n) ? pool.filter(y => y.n === +n) : pool.filter(y => norm(y.ar).includes(norm(n))); const subs = hits.map(y => subOf(s.id, y.id)).filter(Boolean);
      if (subs.length !== 1) return { data: { error: subs.length ? 'several submissions match — name the station exactly' : 'this student has no submission for that station', submitted: D().subs.filter(x => x.sid === s.id).map(x => `${station(x.st)?.ar} (${x.status})`) } };
      const x = subs[0], stn = station(x.st), max = stn.points || 10, crit = criteria(stn.track), back = /return|back|اعاد|ارجاع|رجوع/.test(norm(decision || ''));
      const rub = Array.isArray(scores) ? Object.fromEntries(crit.map((c, i) => [c.id, scores[i]]).filter(([, v]) => v >= 1 && v <= 4)) : {};
      const g = grade == null || grade === '' ? null : Math.max(0, Math.min(max, Math.round(+grade))); if (!back && g == null && !Object.keys(rub).length) return { data: { error: 'give a grade out of ' + max + ' or criteria scores', criteria: crit.map(c => c.ar) } };
      const sug = () => { const v = Object.values({ ...x.rubric, ...rub }).filter(y => y != null); return Math.round(max * (v.length ? avg(v) / 4 : 0)); }, final = g ?? sug();
      return { confirm: { title: back ? tx('إعادة للتعديل', 'Send back') : tx('اعتماد وتقييم', 'Approve & grade'), lines: [[tx('الطالب', 'Student'), s.name], [tx('المحطة', 'Station'), stn.ar], ...(back ? [] : [[tx('الدرجة', 'Grade'), `${N(final)}/${N(max)}`]]), ...crit.filter(c => rub[c.id]).map(c => [c.ar, `${N(rub[c.id])}/${N(4)}`]), ...(comment ? [[tx('التعليق', 'Comment'), comment]] : [])],
        apply() { x.rubric = { ...(x.rubric || {}), ...rub }; if (comment) x.comment = comment; if (!back) x.grade = final; x.status = back ? 'back' : 'ok'; x.by = me().name; x.byAt = new Date().toISOString().slice(0, 16).replace('T', ' '); commit(`${back ? 'returned' : 'approved'} ${stn.ar} for ${s.name}${back ? '' : ` (${final}/${max})`}`); return { ok: true, grade: back ? null : final, max }; } } }; },
    /* ---------- verses, virtues, criteria ---------- */
    set_student_virtue({ student, virtue: vq }) { const r = stuQ(student); if (!r.one) return { data: need('student', r) }; const s = r.one, v = virtueOf(vq); if (!v) return { data: { error: 'no such virtue', virtues: Q.VIRTUES.map(x => x.ar) } };
      return { confirm: { title: tx('صفة الطالب', 'Student virtue'), lines: [[tx('الطالب', 'Student'), s.name], [tx('الصفة', 'Virtue'), `${C.virtue(s.virtue)?.ar || '—'} ← ${v.ar}`]], apply() { (D().stuVirtue ||= {})[s.id] = v.id; s.virtue = v.id; return commit(`virtue of ${s.name} → ${v.id}`); } } }; },
    add_verses({ student, verses }) { const vs = cleanVerses(verses), bad = vs.filter(v => !VERSE.test(v)); if (!vs.length || bad.length) return { data: { error: 'verses must look like 2:195 or 2:195-197', bad } };
      const all = !student || /^(all|الكل|الجميع|مشترك|shared)$/i.test(String(student).trim()); let s = null; if (!all) { const r = stuQ(student); if (!r.one) return { data: need('student', r) }; s = r.one; }
      return { confirm: { title: tx('إضافة آيات', 'Add verses'), lines: [[tx('لمن', 'For'), all ? tx('كل الطلاب (مشتركة)', 'all students (shared)') : s.name], [tx('الآيات', 'Verses'), vs.map(Q.rangeLabel).join(' · ')]],
        apply() { if (all) D().ayat.shared = [...new Set([...(D().ayat.shared || []), ...vs])]; else { const sa = D().stuAyat ||= {}; sa[s.id] = [...new Set([...(sa[s.id] || []), ...vs])]; } return commit(`added verses ${vs.join(', ')} for ${all ? 'all' : s.name}`); } } }; },
    remove_verses({ student, verses }) { const vs = cleanVerses(verses); const all = !student || /^(all|الكل|الجميع|مشترك|shared)$/i.test(String(student).trim()); let s = null; if (!all) { const r = stuQ(student); if (!r.one) return { data: need('student', r) }; s = r.one; }
      const cur = all ? D().ayat.shared || [] : (D().stuAyat || {})[s.id] || [], gone = cur.filter(v => vs.includes(v)); if (!gone.length) return { data: { error: 'none of these verses are set', current: cur } };
      return { confirm: { title: tx('حذف آيات', 'Remove verses'), lines: [[tx('لمن', 'For'), all ? tx('كل الطلاب', 'all students') : s.name], [tx('الآيات', 'Verses'), gone.map(Q.rangeLabel).join(' · ')]],
        apply() { if (all) D().ayat.shared = cur.filter(v => !gone.includes(v)); else D().stuAyat[s.id] = cur.filter(v => !gone.includes(v)); return commit(`removed verses ${gone.join(', ')}`); } } }; },
    set_criteria({ track, criteria: list }) { const g = groupOf(track || 'shared'); if (!g) return noGroup(); const v = (Array.isArray(list) ? list : String(list || '').split('\n')).map(x => String(x).trim()).filter(Boolean).slice(0, 8); if (!v.length) return { data: { error: 'give 1–8 criteria' } };
      return { confirm: { title: tx('معايير التقييم', 'Grading criteria'), lines: [[tx('المسار', 'Track'), trackName(g.id)], ...v.map((c, i) => [N(i + 1), c])], apply() { D().criteria[g.id] = v; return commit(`criteria of ${g.id}`); } } }; },
    /* ---------- monthly challenges ---------- */
    create_challenge({ title, start, end, tagline, habits }) { if (!DATE.test(start || '') || !DATE.test(end || '') || start > end) return { data: { error: 'need start and end as YYYY-MM-DD' } }; const last = chList().at(-1);
      const s = new Date(start + 'T12:00'), e = new Date(end + 'T12:00'), weeks = []; for (let a = new Date(s); a <= e; a.setDate(a.getDate() + 7)) { const z = new Date(a); z.setDate(z.getDate() + 6); weeks.push({ from: iso(a), to: iso(z > e ? e : z), title: '', ayah: '', mission: '', idea: '' }); }
      const hb = Array.isArray(habits) && habits.length ? Q.HABITS.filter(h => habits.some(x => x === h.id || norm(h.ar).includes(norm(x)))).map(h => h.id) : (last?.habits || Q.HABITS.map(h => h.id));
      const c = { ...(last ? structuredClone(last) : {}), id: 'ch' + Date.now().toString(36), title: title || tx('تحديات شهر جديد', 'New month challenges'), tagline: tagline || last?.tagline || '', start, end, habits: hb, files: [], weeks, reflection: last?.reflection || [], goalLabel: last?.goalLabel || '', cert: last?.cert || '', certText: last?.certText || '' };
      return { confirm: { title: tx('تحدي شهر جديد', 'New monthly challenge'), lines: [[tx('العنوان', 'Title'), c.title], [tx('من', 'From'), Q.date(start)], [tx('إلى', 'To'), Q.date(end)], [tx('الأسابيع', 'Weeks'), N(weeks.length)], [tx('العبادات', 'Habits'), N(hb.length)]],
        apply() { D().challenges.push(c); D().challenges.sort((a, b) => a.start < b.start ? -1 : 1); return commit(`created challenge ${c.title}`); } } }; },
    update_challenge({ challenge, title, tagline, start, end, habits, reflection, goal_prompt, certificate_title, certificate_text, weeks, add_file, remove_file }) {
      const r = pick(chList(), challenge, x => x.title); if (!r.one) return { data: { error: r.many ? 'several challenges match' : 'no challenge matches', challenges: chList().map(x => x.title) } };
      if (!okDate(start) || !okDate(end)) return dateErr; const c = structuredClone(r.one), ch = [];
      if (title) { c.title = title; ch.push([tx('العنوان', 'Title'), title]); } if (tagline) { c.tagline = tagline; ch.push([tx('الشعار', 'Tagline'), tagline]); } if (start) { c.start = start; ch.push([tx('من', 'From'), Q.date(start)]); } if (end) { c.end = end; ch.push([tx('إلى', 'To'), Q.date(end)]); }
      if (Array.isArray(habits) && habits.length) { c.habits = Q.HABITS.filter(h => habits.some(x => x === h.id || norm(h.ar).includes(norm(x)))).map(h => h.id); ch.push([tx('العبادات', 'Habits'), Q.HABITS.filter(h => c.habits.includes(h.id)).map(h => h.ar).join('، ')]); }
      if (Array.isArray(reflection) && reflection.length) { c.reflection = reflection.map(String); ch.push([tx('أسئلة التأمل', 'Reflection'), N(c.reflection.length)]); } if (goal_prompt) { c.goalLabel = goal_prompt; ch.push([tx('سؤال الهدف', 'Goal prompt'), goal_prompt]); }
      if (certificate_title) { c.cert = certificate_title; ch.push([tx('الشهادة', 'Certificate'), certificate_title]); } if (certificate_text) { c.certText = certificate_text; ch.push([tx('نص الشهادة', 'Certificate text'), certificate_text]); }
      for (const w of (Array.isArray(weeks) ? weeks : [])) { const k = (+w.week || 0) - 1; if (!c.weeks[k]) { if (k === c.weeks.length && w.from && w.to) c.weeks.push({ from: w.from, to: w.to, title: '', ayah: '', mission: '', idea: '' }); else return { data: { error: `no week ${w.week}`, weeks: c.weeks.length } }; }
        if (!okDate(w.from) || !okDate(w.to)) return dateErr; if (w.verse && !VERSE.test(String(w.verse))) return { data: { error: 'verse must look like 2:195' } };
        ['from', 'to', 'title', 'mission', 'idea'].forEach(f => { if (w[f]) c.weeks[k][f] = w[f]; }); if (w.verse) c.weeks[k].ayah = String(w.verse).split('-')[0]; ch.push([`${tx('الأسبوع', 'Week')} ${N(k + 1)}`, [w.title, w.verse && Q.rangeLabel(String(w.verse)), w.mission].filter(Boolean).join(' · ') || tx('تواريخ', 'dates')]); }
      if (add_file?.url) { if (!/^https:\/\//.test(add_file.url)) return { data: { error: 'file link must start with https://' } }; (c.files ||= []).push({ name: add_file.name || tx('ملف التحدي', 'Challenge file'), url: add_file.url }); ch.push(['+ ' + tx('ملف', 'File'), add_file.name || add_file.url]); }
      if (remove_file) { const before = (c.files || []).length; c.files = (c.files || []).filter(f => !norm(f.name).includes(norm(remove_file))); if (c.files.length === before) return { data: { error: 'no file matches', files: (r.one.files || []).map(f => f.name) } }; ch.push(['− ' + tx('ملف', 'File'), remove_file]); }
      if (!ch.length) return { data: { error: 'nothing to change' } }; if (c.start > c.end) return { data: { error: 'start is after end' } };
      return { confirm: { title: tx('تعديل التحدي', 'Edit challenge'), lines: [[tx('التحدي', 'Challenge'), r.one.title], ...ch],
        apply() { const i = D().challenges.indexOf(r.one); if (i < 0) return { ok: false, error: 'challenge no longer exists' }; c.weeks.sort((a, b) => a.from < b.from ? -1 : 1); D().challenges[i] = c; D().challenges.sort((a, b) => a.start < b.start ? -1 : 1); return commit(`edited challenge ${c.title}`); } } }; },
    /* ---------- self-assessment, library, settings ---------- */
    set_self_assessment_round({ round, opens_on, after_station }) { const R = rounds(), n = norm(round); const r = R.find(x => x.id === round || norm(x.ar).includes(n) || norm(x.en).includes(n) || (/بدايه|start|اول/.test(n) && x.id === 'start') || (/منتصف|mid|وسط/.test(n) && x.id === 'mid') || (/نهايه|end|اخر/.test(n) && x.id === 'end'));
      if (!r) return { data: { error: 'no such round', rounds: R.map(x => x.ar) } }; if (opens_on && !DATE.test(opens_on)) return dateErr; let st = null; if (after_station) { const f = stationFind(after_station, 'shared'); if (!f.one) return { data: f.err }; st = f.one; }
      if (!opens_on && !st) return { data: { error: 'give opens_on (date) or after_station' } };
      return { confirm: { title: tx('موعد التقييم الذاتي', 'Self-assessment timing'), lines: [[tx('الجولة', 'Round'), r.ar], st ? [tx('تُفتح بعد', 'Opens after'), `${N(st.n)}. ${st.ar}`] : [tx('تُفتح يوم', 'Opens on'), Q.date(opens_on)]],
        apply() { if (st) { r.mode = 'after'; r.after = st.id; } else { r.mode = 'date'; r.date = opens_on; } return commit(`self-assessment ${r.id} timing`); } } }; },
    add_library_resource({ section, title, url, type, description }) { const lib = D().library ||= structuredClone(Q.LIBRARY); if (!title || !/^https?:\/\//.test(url || '')) return { data: { error: 'need a title and a link' } };
      const sec = section ? pick(lib, section, x => x.ar).one : lib[0]; if (!sec) return { data: { error: 'no such section', sections: lib.map(x => x.ar) } }; const d = (url.match(/\/d\/([\w-]{20,})/) || url.match(/[?&]id=([\w-]{20,})/) || [])[1], ty = ['pdf', 'video', 'sheet', 'web'].includes(type) ? type : d ? 'pdf' : 'web';
      return { confirm: { title: tx('مصدر جديد في المكتبة', 'New library resource'), lines: [[tx('القسم', 'Section'), sec.ar], [tx('العنوان', 'Title'), title], [tx('الرابط', 'Link'), url]], apply() { sec.items.push({ t: title, d: description || '', type: ty, ...(d ? { drive: d } : { url }) }); return commit('added resource ' + title); } } }; },
    remove_library_resource({ title }) { const lib = D().library ||= structuredClone(Q.LIBRARY), all = lib.flatMap(c => c.items.map(it => ({ c, it, t: it.t }))), r = pick(all, title, x => x.t); if (!r.one) return { data: { error: r.many ? 'several resources match' : 'no resource matches', candidates: r.many || all.map(x => x.t) } };
      return { confirm: { title: tx('حذف مصدر', 'Remove a resource'), lines: [[tx('المصدر', 'Resource'), r.one.t], [tx('القسم', 'Section'), r.one.c.ar]], apply() { r.one.c.items.splice(r.one.c.items.indexOf(r.one.it), 1); return commit('removed resource ' + r.one.t); } } }; },
    add_library_section({ name }) { if (!name) return { data: { error: 'need a name' } }; const lib = D().library ||= structuredClone(Q.LIBRARY);
      return { confirm: { title: tx('قسم جديد في المكتبة', 'New library section'), lines: [[tx('الاسم', 'Name'), name]], apply() { lib.push({ id: 'c' + Date.now().toString(36), ar: name, en: '', icon: 'folder', items: [] }); return commit('added library section ' + name); } } }; },
    set_tour_video({ url }) { const def = !url || /default|افتراض/.test(url); if (!def && !/^https:\/\//.test(url)) return { data: { error: 'need a YouTube or Drive link starting with https://' } }; const v = def ? 'media/intro.mp4' : ((url.match(/\/d\/([\w-]{20,})/) || [])[1] || url);
      return { confirm: { title: tx('فيديو الجولة التعريفية', 'Welcome-tour video'), lines: [[tx('الفيديو', 'Video'), def ? tx('الافتراضي', 'Default') : url]], apply() { (D().settings ||= {}).tourVideo = v; return commit('tour video → ' + v); } } }; },
    apply_drive_permissions() { if (D().sups.some(sp => /example|new@/.test(sp.email || ''))) return { data: { error: 'some supervisors still have placeholder emails', supervisors: D().sups.filter(sp => /example|new@/.test(sp.email || '')).map(s => s.name) } };
      return { confirm: { title: tx('صلاحيات درايف', 'Drive permissions'), lines: D().sups.map(sp => [sp.name, `${N(D().students.filter(s => supOf(sp, s)).length)} ${tx('مجلد', 'folders')}`]),
        async apply() { if (!Q.api?.live) return { ok: false, error: 'demo mode' }; const r = await Q.api.share(D().students.flatMap(s => supsOf(s).map(p => ({ team: team(s.team)?.ar, student: s.name, email: p.email })))); log('AI assistant: applied Drive permissions'); return r?.ok ? { ok: true, shared: r.count } : { ok: false, error: 'the Drive script did not answer' }; } } }; },
    /* ---------- navigation ---------- */
    open_page({ page }) { const names = { students: t('students'), teams: tx('المجموعات', 'Groups'), supervisors: t('supervisors'), stations: t('stations'), ayat: t('ayat'), criteria: tx('معايير التقييم', 'Criteria'), challenges: tx('التحديات', 'Challenges'), mirrors: tx('التقييم الذاتي', 'Self-assessment'), library: t('library'), drive: t('drive'), settings: tx('الجولة التعريفية', 'Welcome tour'), audit: t('audit'), review: t('inbox'), dash: tx('اللوحة', 'Dashboard') };
      if (!names[page]) return { data: { error: 'unknown page', pages: Object.keys(names) } };
      return { data: { ok: true }, card: `<button class="btn sm" data-aiopen="${esc(page)}">${chev(14)} ${tx('افتح', 'Open')} ${esc(names[page])}</button>` }; },
    view_as({ person }) { const r = personQ(person); if (!r.one) return { data: need('person', r) }; const o = r.one, role = D().students.includes(o) ? 'student' : 'sup';
      return { data: { ok: true, note: 'a button to preview the app as this person is shown' }, card: `<button class="btn sm" data-aiview="${role}|${esc(o.id)}">${I('eye', 'width=14')} ${tx('اعرض التطبيق كما يراه', 'See the app as')} ${esc(o.name)}</button>` }; },
  };
  /* what the model is told about each tool (sent with every request, so new tools need no server change) */
  const s_ = (d) => ({ type: 'string', description: d }), n_ = (d) => ({ type: 'number', description: d }), b_ = (d) => ({ type: 'boolean', description: d }), a_ = (d, items = { type: 'string' }) => ({ type: 'array', description: d, items });
  const F = (name, description, properties = {}, required = []) => ({ name, description, parameters: { type: 'object', properties, required } });
  const TASK = { type: 'object', properties: { type: { type: 'string', enum: TYPES, description: 'text = written answer, quiz = multiple choice, video, upload = file/photo, scale = 1–10, pillars, mission, recite = listen & recite a verse, cards, cards-virtues, challenge, choose-team, choose-virtue' }, text: s_('the question or instruction (Arabic)'), options: a_('multiple-choice options'), correct: s_('the correct option (its text or its number starting at 0)'), explanation: s_('why the answer is correct'), min_words: n_('minimum words (default 50)'), max_words: n_('maximum words'), video_url: s_('YouTube or Drive link'), verse: s_('e.g. 2:195; empty = the student’s virtue verse'), due: s_('own deadline YYYY-MM-DD') }, required: ['type', 'text'] };
  const grp = s_('group name, or "shared" for the shared stations'), stn = s_('station number (with group) or part of its title'), stu = s_('student name (part is fine)'), dt = (w) => s_(w + ' YYYY-MM-DD');
  Q.aiDecl = [
    F('overview', 'Live overview: students, completion per group, work waiting for review, recent activity.'),
    F('dashboard', 'Project dashboard numbers: happiness before/now, Quran listens and recitations (counts, not minutes), challenge commitment, self-assessment completion.'),
    F('find_students', 'List students (optionally by name or group) with progress, username and email.', { query: s_('part of a name (optional)'), group: s_('group (optional)') }),
    F('student_progress', "One student's full progress: every station's status and grade, points, files, Quran practice, mood.", { student: stu }, ['student']),
    F('list_supervisors', 'Supervisors with email, group and number of students.'),
    F('list_groups', 'Groups with their students, supervisors and number of stations.'),
    F('list_stations', 'Stations with dates, points and number of tasks — all, one group, "shared", or the personal tasks of one student.', { group: grp, student: s_('student name — to list that student’s personal tasks') }),
    F('station_details', 'Everything inside one station: its tasks/questions, options, goals, dates, how many submitted.', { station: stn, group: grp, student: s_('student name if it is a personal task') }, ['station']),
    F('pending_reviews', 'Submissions waiting for grading.'),
    F('get_submission', "Read one student's submission for a station: answers, quiz result, criteria scores, grade, comment, files.", { student: stu, station: stn }, ['student', 'station']),
    F('grades_table', 'Grades of every student (optionally one group), ranked.', { group: s_('group (optional)') }),
    F('list_challenges', 'Monthly challenges: dates, weeks, verses, habits, files, commitment rate.'),
    F('self_assessment', 'Self-assessment (mirror) rounds: when each opens, who finished and their totals.'),
    F('list_verses', 'Verses: shared ones, and each student’s virtue and own verses (or one student).', { student: s_('student (optional)') }),
    F('list_criteria', 'Grading criteria (KPIs) of every track.'),
    F('list_library', 'Library sections and resources students see.'),
    F('audit_log', 'Recent activity log (who did what, when).', { count: n_('how many (default 15)'), query: s_('filter words (optional)') }),
    F('show_password', 'Show the leader the username and password of a student or supervisor (on a card only).', { person: s_('student or supervisor name') }, ['person']),
    F('add_student', 'Create a student account (username = email before @, a password is generated).', { name: s_('full name'), email: s_('school email'), group: s_('group'), virtue: s_('virtue (optional)') }, ['name', 'email', 'group']),
    F('add_supervisor', 'Create a supervisor account.', { name: s_('full name'), email: s_('school email'), group: s_('group') }, ['name', 'email', 'group']),
    F('update_student', "Change a student's name, email, group, virtue or class.", { student: stu, name: s_('new name'), email: s_('new email'), group: s_('new group'), virtue: s_('new virtue'), grade_level: s_('class, e.g. MYP4') }, ['student']),
    F('update_supervisor', "Change a supervisor's name, email or group (a supervisor follows every student of their group).", { supervisor: s_('supervisor name'), name: s_('new name'), email: s_('new email'), group: s_('new group') }, ['supervisor']),
    F('move_students', 'Move one or more students to a group.', { students: a_('student names'), group: s_('target group') }, ['students', 'group']),
    F('reset_password', 'Give a student or supervisor a new password (shown to the leader on a card).', { person: s_('name'), new_password: s_('optional; generated if empty') }, ['person']),
    F('add_group', 'Create a group.', { name: s_('Arabic name'), english: s_('English name'), color: s_('#RRGGBB (optional)') }, ['name']),
    F('update_group', "Rename a group or change its English name, colour, focus or mission.", { group: s_('current group name'), name: s_('new Arabic name'), english: s_('English name'), color: s_('#RRGGBB'), focus: s_('focus'), mission: s_('mission') }, ['group']),
    F('delete_group', 'Delete an empty group.', { group: s_('group') }, ['group']),
    F('create_station', 'Create a station for all students ("shared") or one group, with its tasks/questions.', { group: grp, title: s_('Arabic title'), title_en: s_('English title'), opens: dt('opens'), due: dt('due'), points: n_('points (default 10)'), goals: a_('goals'), tasks: a_('tasks/questions in order', TASK), force_open: b_('open now for everyone'), icon: s_('compass, sun, heart, users, shield, star, target, flame, globe, file, book, chart, pen, search, megaphone, sprout'), position: n_('place in the order (optional)') }, ['group', 'title']),
    F('update_station', 'Edit a station or personal task: title, dates, points, goals, open-now, icon; add, remove, replace or edit tasks.', { station: stn, group: grp, student: s_('student name if it is a personal task'), title: s_('new title'), title_en: s_('English title'), opens: dt('opens'), due: dt('due'), points: n_('points'), goals: a_('goals (replaces)'), force_open: b_('open now for everyone'), icon: s_('icon name'), add_tasks: a_('tasks to add at the end', TASK), remove_tasks: a_('task numbers to remove (1 = first)', { type: 'number' }), replace_tasks: a_('replace all tasks with these', TASK), edit_task: { type: 'object', description: 'change one task', properties: { number: n_('task number (1 = first)'), ...TASK.properties }, required: ['number'] } }, ['station']),
    F('set_station_dates', 'Set opening and/or due dates of one or many stations in one go.', { station: stn, group: grp, opens: dt('opens'), due: dt('due'), changes: a_('several stations at once', { type: 'object', properties: { station: stn, group: grp, student: s_('student if personal task'), opens: dt('opens'), due: dt('due') }, required: ['station'] }) }),
    F('move_station', 'Change the order of a station inside its track.', { station: stn, group: grp, position: n_('new position (1 = first)') }, ['station', 'position']),
    F('delete_station', 'Delete a station or a personal task.', { station: stn, group: grp, student: s_('student name if it is a personal task') }, ['station']),
    F('add_personal_task', 'Create a task only one student sees (under “Tasks just for you”).', { student: stu, title: s_('title (Arabic)'), instructions: s_('what to do, if no tasks list is given'), due: dt('due'), points: n_('points, default 10'), upload: b_('also ask for a file/photo upload'), tasks: a_('tasks/questions (optional)', TASK) }, ['student', 'title']),
    F('grade_submission', "Grade a submission like a supervisor: approve with a grade (or criteria scores 1–4 → suggested grade), or send it back for edits, with a comment.", { student: stu, station: stn, decision: { type: 'string', enum: ['approve', 'return'] }, grade: n_('grade out of the station points'), scores: a_('criteria scores 1–4 in the order of the track criteria', { type: 'number' }), comment: s_('feedback for the student: start with what they did well, then one step to grow') }, ['student', 'station', 'decision']),
    F('set_student_virtue', "Change a student's virtue (sets their virtue verse and mirror).", { student: stu, virtue: s_('virtue name') }, ['student', 'virtue']),
    F('add_verses', 'Add verses for one student, or shared verses for all students.', { student: s_('student name, or "all" for shared verses'), verses: a_('verses like 2:195 or 2:195-197') }, ['verses']),
    F('remove_verses', 'Remove verses from a student or from the shared verses.', { student: s_('student name, or "all"'), verses: a_('verses') }, ['verses']),
    F('set_criteria', 'Replace the grading criteria (1–8) of a track.', { track: s_('group, or "shared"'), criteria: a_('criteria in order') }, ['track', 'criteria']),
    F('create_challenge', 'Create a new monthly challenge (weeks are made automatically; settings copied from the last month).', { title: s_('title'), start: dt('start'), end: dt('end'), tagline: s_('tagline'), habits: a_('daily habits to track (names); default = same as last month') }, ['start', 'end']),
    F('update_challenge', 'Edit a monthly challenge: title, dates, habits, reflection questions, certificate, weeks (title, verse, mission, idea, dates), files.', { challenge: s_('challenge title (part is fine)'), title: s_('title'), tagline: s_('tagline'), start: dt('start'), end: dt('end'), habits: a_('habits'), reflection: a_('reflection questions'), goal_prompt: s_('goal question'), certificate_title: s_('certificate title'), certificate_text: s_('certificate text'), weeks: a_('weeks to change', { type: 'object', properties: { week: n_('week number (1 = first; next number adds a week)'), from: dt('from'), to: dt('to'), title: s_('challenge title'), verse: s_('e.g. 2:195'), mission: s_('my mission'), idea: s_('idea') }, required: ['week'] }), add_file: { type: 'object', properties: { name: s_('file name'), url: s_('https link') }, required: ['url'] }, remove_file: s_('file name') }, ['challenge']),
    F('set_self_assessment_round', 'Set when a self-assessment (mirror) round opens: on a date or after a shared station is approved.', { round: s_('start / middle / end'), opens_on: dt('date'), after_station: s_('shared station number or title') }, ['round']),
    F('add_library_resource', 'Add a resource (Drive file or website) to the library students see.', { section: s_('section (default first)'), title: s_('title'), url: s_('link'), type: { type: 'string', enum: ['pdf', 'video', 'sheet', 'web'] }, description: s_('short description') }, ['title', 'url']),
    F('remove_library_resource', 'Remove a resource from the library.', { title: s_('resource title') }, ['title']),
    F('add_library_section', 'Add a section to the library.', { name: s_('section name') }, ['name']),
    F('set_tour_video', 'Set the welcome-tour video (YouTube/Drive link, or "default").', { url: s_('link or "default"') }, ['url']),
    F('apply_drive_permissions', "Share each student's Drive folder with their group's supervisors."),
    F('open_page', 'Give the leader a button that opens a page of the app.', { page: { type: 'string', enum: ['students', 'teams', 'supervisors', 'stations', 'ayat', 'criteria', 'challenges', 'mirrors', 'library', 'drive', 'settings', 'audit', 'review', 'dash'] } }, ['page']),
    F('view_as', 'Give the leader a button to preview the app exactly as a student or supervisor sees it.', { person: s_('name') }, ['person']),
    F('web_search', 'Search the internet (Google) for current or outside information. Use only when the project knowledge does not cover the question.', { query: s_('search query') }, ['query']),
  ];
  Q.openAdminTab = (tab) => { if (tab === 'review' || tab === 'dash') { go(tab); return; } adminTab = tab; adminHub = false; if (location.hash === '#admin') Q.V.viewAdmin(); else go('admin'); };
  Q.aiGuide = () => C.helpText ? C.helpText('owner') : '';
}

}
Q.boot();
