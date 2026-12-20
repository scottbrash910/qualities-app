/**
 * Qualities — school Drive helper (Google Apps Script), runs under the project lead's school account.
 *  1) Upload page: students open it from the app (signed in with their @greenlandschool.org account) and pick files.
 *     Files are saved to  01 أعمال الطلاب / <Team> / <Student> / <Station>  and the app is told about them.
 *  2) setupFolders(): creates every student's folder and shares it with the supervisors of that student's team only.
 *  3) sendWelcomeEmails(): sends each person their username, password and how to install the app.
 *
 * Deploy → Manage deployments → Edit → New version →  Execute as: Me · Who has access: Anyone within the school (EDU-ORG).
 * Fill SUPABASE_URL / SUPABASE_ANON_KEY / SUPABASE_SECRET below (the secret is in the private launch file, not in GitHub).
 */
const FOLDERS = { root: '19Yt4ZEnSEAhtf9jXlHI85Ob8WanJq3uY', students: '1TNFHrltnSQwcVkcO7W3SiBHyKqzknIvb', stations: '1p7TTfi9qRIT02uYyARpyK5_-4SmtgXwJ',
  challenges: '1STd1rgW6_PFq31rhJPfAPQihqO3Qy5nV', mirrors: '1JfyscNg7iYeY_aN8pFYoPjbh6XYdzFRM', reports: '1Y7soDNxycqkxOrTBg5dCiM0ojJYY6FgD' };
const TEAMS = { experts: 'خبراء الإحسان', ambassadors: 'سفراء الإحسان', action: 'إحسان الإحسان' };
const teamName_ = (u) => TEAMS[u.team] || u.teamName || 'بدون فريق'; // groups added later in the app carry their own name
function shareStudent_(folder, s, people) { // every supervisor of the student's group (and any assigned directly) can open the folder
  const has = folder.getEditors().map(x => x.getEmail().toLowerCase());
  people.filter(sp => sp.role === 'sup' && sp.email && (sp.id === s.sup || (sp.team && sp.team === s.team)) && has.indexOf(sp.email.toLowerCase()) < 0)
    .forEach(sp => folder.addEditor(sp.email));
}
const APP_URL = 'https://qualities-gpis.vercel.app';
const SUPABASE_URL = 'PASTE_SUPABASE_URL';
const SUPABASE_ANON_KEY = 'PASTE_SUPABASE_ANON_KEY';
const SUPABASE_SECRET = 'PASTE_DRIVE_SECRET';
const MAX_MB = 45;

function setup() { Object.keys(FOLDERS).forEach(k => Logger.log(k + ': ' + DriveApp.getFolderById(FOLDERS[k]).getName())); Logger.log('People: ' + roster_().length); }

/* ---------- database calls ---------- */
function rpc_(fn, args) {
  const r = UrlFetchApp.fetch(SUPABASE_URL.replace(/\/$/, '') + '/rest/v1/rpc/' + fn, { method: 'post', contentType: 'application/json', muteHttpExceptions: true,
    headers: { apikey: SUPABASE_ANON_KEY, Authorization: 'Bearer ' + SUPABASE_ANON_KEY }, payload: JSON.stringify(args) });
  if (r.getResponseCode() >= 300) throw new Error(fn + ' ' + r.getResponseCode() + ' ' + r.getContentText());
  const t = r.getContentText(); return t ? JSON.parse(t) : null;
}
function me_() { return (roster_().filter(p => p.role === 'owner')[0] || {}).email || ''; }
function roster_() { return rpc_('q_drive_roster', { secret: SUPABASE_SECRET }) || []; }
function path_(f, parts) { parts.forEach(p => { const it = f.getFoldersByName(p); f = it.hasNext() ? it.next() : f.createFolder(p); }); return f; }
function clean_(s) { return String(s || '').replace(/[\\/:*?"<>|]/g, '-').trim().slice(0, 120) || 'بدون اسم'; }

/* ---------- 1) upload page ---------- */
function doGet(e) {
  const email = Session.getActiveUser().getEmail().toLowerCase();
  if (e.parameter.kb) { // the project leader refreshes the assistant's knowledge from the app (✨ → «تحديث مصادر المساعد»)
    const page = (msg) => HtmlService.createHtmlOutput(`<meta name="viewport" content="width=device-width,initial-scale=1"><div dir="rtl" style="font-family:system-ui,sans-serif;max-width:460px;margin:60px auto;padding:24px;border-radius:18px;background:#f6f4ee;text-align:center;line-height:1.8">${msg}<p><a href="${APP_URL}" style="color:#18873B">العودة إلى التطبيق</a></p></div>`).setTitle('Qualities · مصادر المساعد');
    if (email !== me_().toLowerCase()) return page('<h2>غير مسموح</h2><p>تحديث مصادر المساعد متاح لقائد المشروع فقط.</p>');
    const r = buildKnowledge(); return page(`<h2>✓ تم تحديث مصادر المساعد</h2><p>قرأ المساعد ${r.docs} ملفًا (${r.withText} منها بنصّ كامل).</p>`);
  }
  const me = roster_().filter(u => (u.email || '').toLowerCase() === email)[0];
  const t = HtmlService.createTemplate(PAGE);
  t.name = me ? me.name : ''; t.email = email; t.ok = !!(me && me.role === 'student');
  t.st = (e.parameter.st || 'general'); t.n = (e.parameter.n || 'عام'); t.title = (e.parameter.t || ''); t.app = APP_URL;
  return t.evaluate().setTitle('Qualities · رفع الأعمال').addMetaTag('viewport', 'width=device-width, initial-scale=1').setXFrameOptionsMode(HtmlService.XFrameOptionsMode.DEFAULT);
}
function uploadFromPage(st, n, name, mime, b64) {
  const email = Session.getActiveUser().getEmail().toLowerCase();
  const people = roster_(), me = people.filter(u => (u.email || '').toLowerCase() === email && u.role === 'student')[0];
  if (!me) throw new Error('هذا الحساب غير مسجّل كطالب في Qualities');
  const bytes = Utilities.base64Decode(b64); if (bytes.length > MAX_MB * 1048576) throw new Error('الملف أكبر من ' + MAX_MB + ' ميجابايت');
  const mine = path_(DriveApp.getFolderById(FOLDERS.students), [teamName_(me), clean_(me.name)]); shareStudent_(mine, me, people);
  const folder = path_(mine, [clean_(n)]);
  const stamp = Utilities.formatDate(new Date(), 'Africa/Cairo', 'yyyy-MM-dd HHmm');
  const file = folder.createFile(Utilities.newBlob(bytes, mime || 'application/octet-stream', stamp + ' — ' + clean_(name)));
  file.setDescription('Uploaded from Qualities by ' + me.name + ' (' + email + ') on ' + stamp);
  rpc_('q_drive_file', { secret: SUPABASE_SECRET, email: email, station: st, name: name, mime: mime || '', size: bytes.length, url: file.getUrl() });
  return { ok: true, name: name };
}

/* ---------- 2) folders + supervisor permissions (run once from the editor, and again whenever students are added) ---------- */
function setupFolders() {
  const people = roster_(), root = DriveApp.getFolderById(FOLDERS.students); let n = 0;
  people.filter(u => u.role === 'student').forEach(s => { shareStudent_(path_(root, [teamName_(s), clean_(s.name)]), s, people); n++; });
  Logger.log('Folders ready for ' + n + ' students, each shared with its team supervisors.');
}

/* ---------- 3) welcome emails — one per person, written for their role (run sendTestEmails first) ---------- */
function sendTestEmails() { // sends YOU one sample of each role (student, supervisor, management, owner)
  const people = roster_(), me = (people.filter(p => p.role === 'owner')[0] || {}).email; const seen = {};
  people.forEach(u => { if (seen[u.role]) return; seen[u.role] = 1; mail_(u, people, me, '[تجربة] '); });
  Logger.log('Sent ' + Object.keys(seen).length + ' sample emails to ' + me);
}
function createWelcomeDrafts() { // puts one ready email per person in YOUR Gmail drafts — nothing is sent
  const people = roster_(); let n = 0, removed = 0;
  const mine = {}; people.forEach(u => { if (u.email) mine[u.email.toLowerCase()] = 1; });
  GmailApp.getDrafts().forEach(d => { const m = d.getMessage(); // replace earlier welcome drafts instead of duplicating them
    if (mine[String(m.getTo()).toLowerCase()] && m.getBody().indexOf('qualities-gpis.vercel.app') > -1) { d.deleteDraft(); removed++; } });
  people.forEach(u => { if (!u.email) return; mail_(u, people, u.email, '', true); n++; });
  if (removed) Logger.log('Replaced ' + removed + ' earlier welcome drafts.');
  Logger.log('Created ' + n + ' drafts in Gmail → Drafts. Review them, then send or schedule.');
}
function sendWelcomeEmails() {
  const done = PropertiesService.getScriptProperties(), people = roster_(); let n = 0;
  people.forEach(u => { if (!u.email || done.getProperty('sent_' + u.id)) return; mail_(u, people, u.email, ''); done.setProperty('sent_' + u.id, new Date().toISOString()); n++; Utilities.sleep(400); });
  Logger.log('Sent ' + n + ' welcome emails (people already emailed were skipped).');
}
function mail_(u, people, to, tag, asDraft) {
  const first = String(u.name).split(' ')[0], byId = {}; people.forEach(p => byId[p.id] = p);
  const team = u.team ? teamName_(u) : '', sup = people.filter(p => p.role === 'sup' && (p.id === u.sup || (p.team && p.team === u.team))).map(p => p.name).join(' و ');
  const C = { g: '#126B2E', o: '#F39523', ink: '#17251C', mute: '#6B786F', line: '#E9E1D2', bg: '#F7F4EC' };
  const link = APP_URL + '/#login?u=' + encodeURIComponent(u.username) + '&p=' + encodeURIComponent(u.password);
  const btn = (txt) => `<a href="${link}" style="display:inline-block;background:${C.o};color:#fff;text-decoration:none;font-weight:bold;padding:12px 28px;border-radius:999px">${txt}</a>`;
  const li = (items) => items.map(x => `<tr><td style="vertical-align:top;color:${C.g};font-weight:bold;padding:4px 0 4px 10px">✓</td><td style="padding:4px 0">${x}</td></tr>`).join('');
  const R = {
    student: { subject: `${first}، رحلتك في مشروع الصفات والسعادة تبدأ الآن`,
      hello: `أهلًا ${first}، أنت الآن عضو في فريق <b>${team}</b>${sup ? ' مع المشرف/ة <b>' + sup + '</b>' : ''}.`,
      what: ['محطات قصيرة ممتعة — كل محطة فيها مهام وموعد تسليم', 'القرآن بصوت الشيخ الحصري، والكلمة تُضاء مع التلاوة، ثم تسمّع بصوتك', 'التحديات الشهرية: لوّن دائرة كل عبادة تؤديها'],
      first: 'ادخل، شاهد الجولة التعريفية القصيرة، ثم ابدأ المحطة الأولى «لماذا هذا المشروع؟».',
      note: 'لرفع صورك وفيديوهاتك استخدم حسابك المدرسي على جوجل.' },
    sup: { subject: `أ/ ${first}، مساحتك كمشرف في Qualities جاهزة`,
      hello: `أهلًا أ/ ${first}، أنت مشرف/ة فريق <b>${team}</b>. طلابك: ${people.filter(p => p.role === 'student' && (p.sup === u.id || (u.team && p.team === u.team))).map(p => String(p.name).split(' ').slice(0, 2).join(' ')).join('، ')}.`,
      what: ['صندوق التسليمات: كل محطة يسلّمها طالب تصلك، والمتأخر عليه علامة', 'تقييم سريع بمعايير مؤشرات الأداء، مع درجة مقترحة', 'لوحتك: الدرجات، الاستماع والتسميع، التحديات، والتقييم الذاتي لكل طالب'],
      first: 'ادخل وافتح «بانتظار التقييم» — ستجد هناك أول تسليمات طلابك.',
      note: 'تمت مشاركة مجلدات طلابك معك على درايف المدرسة، فترى كل ما يرفعونه أولًا بأول.' },
    principal: { subject: `${first}، مساحة إدارة المشروع في Qualities جاهزة`,
      hello: `أهلًا ${first}، أُعدّت لكم لوحة إدارة المشروع لمتابعة المشروع لحظة بلحظة.`,
      what: ['نسب المشاركة والإنجاز والالتزام بالتحديات', 'تقدّم كل فريق، والسعادة قبل وبعد', 'سجل الدرجات، لوحة الشرف، وأعمال الطلاب المميزة'],
      first: 'ادخل لترى اللوحة مباشرة، ومنها تتابع تقدّم كل فريق وكل طالب.', note: 'لأي استفسار يكفي الرد على هذه الرسالة.' },
    owner: { subject: `${first}، لوحة التحكم في Qualities جاهزة`,
      hello: `أهلًا ${first}، أنتِ قائدة المشروع والمشرفة العامة — كل شيء بين يديكِ.`,
      what: ['المحطات والمهام والمواعيد، والآيات، ومعايير التقييم، والتحديات والمكتبة', 'الحسابات وكلمات المرور وطلبات استعادتها', '«عرض كـ»: افتحي التطبيق كما يراه أي طالب أو مشرف'],
      first: 'ابدئي بتحديد مواعيد المحطات من تبويب «المحطات».', note: '' }
  }[u.role];
  const html = `<div dir="rtl" style="background:${C.bg};padding:24px 12px;font-family:Tahoma,Arial,sans-serif;color:${C.ink}">
  <div style="max-width:520px;margin:auto;background:#fff;border-radius:20px;overflow:hidden;border:1px solid ${C.line}">
   <div style="background:${C.g};color:#fff;padding:22px 24px"><div style="font-size:24px;font-weight:bold">Qualities</div><div style="opacity:.85;font-size:14px">مشروع الصفات والسعادة · مدارس الأرض المخضرة الدولية</div></div>
   <div style="padding:22px 24px;font-size:15px;line-height:1.8">
    <p style="margin:0 0 14px">${R.hello}</p>
    <table cellpadding="0" cellspacing="0" style="width:100%;background:${C.bg};border-radius:14px;padding:14px 16px;margin:0 0 16px">
     <tr><td style="color:${C.mute};padding:3px 0">اسم المستخدم</td><td dir="ltr" style="text-align:left;font-weight:bold">${u.username}</td></tr>
     <tr><td style="color:${C.mute};padding:3px 0">كلمة المرور</td><td dir="ltr" style="text-align:left;font-weight:bold">${u.password}</td></tr></table>
    <div style="text-align:center;margin:0 0 6px">${btn('افتح التطبيق')}</div>
    <p style="text-align:center;margin:0 0 18px;font-size:13px;color:${C.mute}">الزر يملأ بياناتك تلقائيًا — فقط اضغط «دخول».</p>
    <table cellpadding="0" cellspacing="0" style="width:100%;margin:0 0 14px">${li(R.what)}</table>
    <p style="margin:0 0 10px"><b>خطوتك الأولى:</b> ${R.first}</p>
    <p style="margin:0 0 10px;font-size:14px;color:${C.mute}"><b style="color:${C.ink}">ثبّته على هاتفك:</b> آيفون — Safari ← زر المشاركة ← «إضافة إلى الشاشة الرئيسية». أندرويد — Chrome ← ⋮ ← «تثبيت التطبيق».</p>
    ${R.note ? `<p style="margin:0 0 10px;font-size:14px;color:${C.mute}">${R.note}</p>` : ''}
    <p style="margin:14px 0 0;font-size:13px;color:${C.mute}">يمكنك تغيير كلمة المرور من زر القفل أعلى الصفحة بعد الدخول. نسيتها؟ اضغط «نسيت كلمة المرور؟» في صفحة الدخول.</p>
   </div></div>
  <p dir="ltr" style="text-align:center;font-size:12px;color:${C.mute};margin:12px">Qualities · GPIS — sign in at ${APP_URL.replace('https://', '')} with the username and password above.</p></div>`;
  const plain = [String(R.hello).replace(/<[^>]+>/g, ''), '', 'اسم المستخدم: ' + u.username, 'كلمة المرور: ' + u.password, 'رابط الدخول (يملأ بياناتك تلقائيًا): ' + link, '', R.what.map(x => '- ' + x).join('\n'), '', 'خطوتك الأولى: ' + R.first, R.note || ''].join('\n');
  const msg = { to: to, subject: tag + R.subject, body: plain, htmlBody: html };
  if (asDraft) GmailApp.createDraft(to, msg.subject, plain, { htmlBody: html, name: 'Qualities · GPIS' });
  else MailApp.sendEmail({ to: to, subject: msg.subject, body: plain, htmlBody: html, name: 'Qualities · GPIS', replyTo: me_() });
}

const PAGE = `<!DOCTYPE html><html lang="ar" dir="rtl"><head><base target="_top"><meta charset="utf-8"><style>
body{font-family:Tahoma,Arial,sans-serif;background:#F7F4EC;margin:0;color:#17251C}.top{background:#126B2E;color:#fff;padding:20px;text-align:center}.top b{font-size:22px;display:block}
.card{background:#fff;margin:16px;padding:18px;border-radius:18px;box-shadow:0 6px 20px rgba(0,0,0,.06)}label.drop{display:block;border:2px dashed #F39523;border-radius:16px;padding:28px;text-align:center;cursor:pointer;background:#FFFBF2}
.btn{display:block;text-align:center;background:#126B2E;color:#fff;padding:14px;border-radius:14px;text-decoration:none;font-weight:bold;margin-top:12px;border:0;width:100%;font-size:16px}
.it{padding:8px 0;border-bottom:1px solid #eee;font-size:14px}.ok{color:#18873B}.er{color:#C0392B}.muted{color:#6b786f;font-size:13px}</style></head><body>
<div class="top"><b>Qualities · رفع الأعمال</b><?= n ?> <?= title ? '— ' + title : '' ?></div>
<? if (!ok) { ?><div class="card"><p class="er">الحساب <b dir="ltr"><?= email ?></b> غير مسجّل كطالب في Qualities.</p><p class="muted">افتح هذه الصفحة من التطبيق وأنت داخل بحسابك المدرسي على جوجل (@greenlandschool.org).</p><a class="btn" href="<?= app ?>">العودة للتطبيق</a></div>
<? } else { ?><div class="card"><p>أهلًا <b><?= name ?></b> — اختر الصور أو الفيديوهات أو الملفات:</p>
<label class="drop">📤<br><b>اضغط لاختيار الملفات</b><br><span class="muted">تُحفظ في مجلدك على درايف المدرسة ويراها مشرفك</span><input id="f" type="file" multiple hidden></label>
<div id="list"></div><a class="btn" href="<?= app ?>">العودة للتطبيق</a></div>
<script>const ST=<?!= JSON.stringify(st) ?>, N=<?!= JSON.stringify(n) ?>;
document.getElementById('f').onchange=e=>{[...e.target.files].forEach(f=>{const d=document.createElement('div');d.className='it';d.textContent='⏳ '+f.name;document.getElementById('list').append(d);
 if(f.size>45*1048576){d.className='it er';d.textContent='✗ '+f.name+' — أكبر من 45 ميجابايت';return}
 const r=new FileReader();r.onload=()=>google.script.run.withSuccessHandler(()=>{d.className='it ok';d.textContent='✓ '+f.name+' — تم الرفع'}).withFailureHandler(x=>{d.className='it er';d.textContent='✗ '+f.name+' — '+x.message}).uploadFromPage(ST,N,f.name,f.type,String(r.result).split(',')[1]);r.readAsDataURL(f)})};</script><? } ?>
</body></html>`;

/* ---------- 5) the assistant's knowledge: extract the text of the project's documents (library booklets, «المصادر» and station folders) ----------
   Student work (01) and reports (05) are never read. Run from the editor, or from the app: ✨ → «تحديث مصادر المساعد». */
function buildKnowledge() {
  const wanted = {}, order = []; const add = (id, title) => { if (id && !wanted[id]) { wanted[id] = title || ''; order.push(id); } };
  (rpc_('q_drive_library', { secret: SUPABASE_SECRET }) || []).forEach(g => (g.items || []).forEach(it => add(it.drive, it.t)));
  if (!order.length) { // library never edited in the app: read the default list
    const js = UrlFetchApp.fetch(APP_URL + '/js/content.js', { muteHttpExceptions: true }).getContentText().split('Q.LIBRARY')[1] || '';
    (js.match(/\{ t: '[^']*'[^}]*?drive: '[\w-]+'/g) || []).forEach(m => add(m.match(/drive: '([\w-]+)'/)[1], m.match(/t: '([^']*)'/)[1]));
  }
  const walk = (folder, depth) => { const fs = folder.getFiles(); while (fs.hasNext()) { const f = fs.next(); add(f.getId(), ''); }
    if (depth < 3) { const ds = folder.getFolders(); while (ds.hasNext()) walk(ds.next(), depth + 1); } };
  const root = DriveApp.getFolderById(FOLDERS.root), subs = root.getFolders();
  while (subs.hasNext()) { const d = subs.next(); if (d.getName().indexOf('المصادر') > -1) walk(d, 0); }
  [FOLDERS.stations, FOLDERS.challenges, FOLDERS.mirrors].forEach(id => { try { walk(DriveApp.getFolderById(id), 0); } catch (e) {} });
  const docs = []; let withText = 0;
  order.slice(0, 80).forEach(id => { try { const f = DriveApp.getFileById(id), text = extract_(f);
    if (text) withText++; docs.push({ title: wanted[id] || f.getName().replace(/\.[a-z0-9]+$/i, ''), url: f.getUrl(), text: text.slice(0, 90000) }); } catch (e) { Logger.log('skip ' + id + ': ' + e); } });
  rpc_('q_ai_kb_set', { secret: SUPABASE_SECRET, docs: docs });
  Logger.log('Assistant knowledge: ' + docs.length + ' files, ' + withText + ' with text.');
  return { docs: docs.length, withText: withText };
}
function extract_(f) { // plain text of a Drive file, converting PDFs / Word / PowerPoint through Google Docs (with Arabic OCR)
  const mt = f.getMimeType(), id = f.getId(), H = { Authorization: 'Bearer ' + ScriptApp.getOAuthToken() }, api = 'https://www.googleapis.com/drive/v3/files/';
  const exp = (fid, as) => { const r = UrlFetchApp.fetch(api + fid + '/export?mimeType=' + encodeURIComponent(as), { headers: H, muteHttpExceptions: true }); return r.getResponseCode() < 300 ? r.getContentText() : ''; };
  if (mt === MimeType.GOOGLE_DOCS || mt === MimeType.GOOGLE_SLIDES) return exp(id, 'text/plain');
  if (mt === MimeType.GOOGLE_SHEETS) return exp(id, 'text/csv');
  if (/^text\//.test(mt)) return f.getBlob().getDataAsString();
  const to = /presentation|powerpoint/.test(mt) ? 'application/vnd.google-apps.presentation' : /pdf|word|document|rtf|opendocument\.text/.test(mt) ? 'application/vnd.google-apps.document' : '';
  if (!to || f.getSize() > 25 * 1048576) return '';
  const c = UrlFetchApp.fetch(api + id + '/copy?ocrLanguage=ar&fields=id&supportsAllDrives=true', { method: 'post', contentType: 'application/json', headers: H, muteHttpExceptions: true,
    payload: JSON.stringify({ name: 'qualities-kb-tmp', mimeType: to, parents: [FOLDERS.root] }) });
  if (c.getResponseCode() >= 300) return '';
  const tmp = JSON.parse(c.getContentText()).id; try { return exp(tmp, 'text/plain'); } finally { UrlFetchApp.fetch(api + tmp, { method: 'delete', headers: H, muteHttpExceptions: true }); }
}

/* ---------- announcements: emails the leader sends from the app wait in an outbox; this sends them from YOUR Gmail ---------- */
function sendOutbox() {
  const items = rpc_('q_outbox_take', { secret: SUPABASE_SECRET }) || [];
  items.forEach(m => { try {
      MailApp.sendEmail({ to: m.to_email, subject: m.subject, htmlBody: m.html, body: String(m.html).replace(/<br\s*\/?>/g, '\n').replace(/<[^>]+>/g, '').replace(/&amp;/g, '&').replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&quot;/g, '"').replace(/&#39;/g, "'"), name: 'Qualities · GPIS', replyTo: me_() });
    } catch (e) { rpc_('q_outbox_fail', { secret: SUPABASE_SECRET, fid: m.id, err: String(e) }); } });
  if (items.length) Logger.log('Sent ' + items.length + ' email(s). Left today: ' + MailApp.getRemainingDailyQuota());
}
function setupNotifyTrigger() { // run ONCE from the editor: checks the outbox every 5 minutes
  ScriptApp.getProjectTriggers().filter(t => t.getHandlerFunction() === 'sendOutbox').forEach(t => ScriptApp.deleteTrigger(t));
  ScriptApp.newTrigger('sendOutbox').timeBased().everyMinutes(5).create();
  Logger.log('Outbox trigger is on (every 5 minutes). Emails remaining today: ' + MailApp.getRemainingDailyQuota());
}
