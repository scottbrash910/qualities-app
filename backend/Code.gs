/**
 * Qualities — school Drive helper (Google Apps Script), runs under the project lead's school account.
 *  1) Upload page: students open it from the app (signed in with their @greenlandschool.org account) and pick files.
 *     Files are saved to  01 أعمال الطلاب / <Team> / <Student> / <Station>  and the app is told about them.
 *  2) setupFolders(): creates every student's folder and shares it with that student's supervisor only.
 *  3) sendWelcomeEmails(): sends each person their username, password and how to install the app.
 *
 * Deploy → Manage deployments → Edit → New version →  Execute as: Me · Who has access: Anyone within the school (EDU-ORG).
 * Fill SUPABASE_URL / SUPABASE_ANON_KEY / SUPABASE_SECRET below (the secret is in the private launch file, not in GitHub).
 */
const FOLDERS = { root: '19Yt4ZEnSEAhtf9jXlHI85Ob8WanJq3uY', students: '1TNFHrltnSQwcVkcO7W3SiBHyKqzknIvb', stations: '1p7TTfi9qRIT02uYyARpyK5_-4SmtgXwJ',
  challenges: '1STd1rgW6_PFq31rhJPfAPQihqO3Qy5nV', mirrors: '1JfyscNg7iYeY_aN8pFYoPjbh6XYdzFRM', reports: '1Y7soDNxycqkxOrTBg5dCiM0ojJYY6FgD' };
const TEAMS = { experts: 'خبراء الإحسان', ambassadors: 'سفراء الإحسان', action: 'إحسان الإحسان' };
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
function roster_() { return rpc_('q_drive_roster', { secret: SUPABASE_SECRET }) || []; }
function path_(f, parts) { parts.forEach(p => { const it = f.getFoldersByName(p); f = it.hasNext() ? it.next() : f.createFolder(p); }); return f; }
function clean_(s) { return String(s || '').replace(/[\\/:*?"<>|]/g, '-').trim().slice(0, 120) || 'بدون اسم'; }

/* ---------- 1) upload page ---------- */
function doGet(e) {
  const email = Session.getActiveUser().getEmail().toLowerCase();
  const me = roster_().filter(u => (u.email || '').toLowerCase() === email)[0];
  const t = HtmlService.createTemplate(PAGE);
  t.name = me ? me.name : ''; t.email = email; t.ok = !!(me && me.role === 'student');
  t.st = (e.parameter.st || 'general'); t.n = (e.parameter.n || 'عام'); t.title = (e.parameter.t || ''); t.app = APP_URL;
  return t.evaluate().setTitle('Qualities · رفع الأعمال').addMetaTag('viewport', 'width=device-width, initial-scale=1').setXFrameOptionsMode(HtmlService.XFrameOptionsMode.DEFAULT);
}
function uploadFromPage(st, n, name, mime, b64) {
  const email = Session.getActiveUser().getEmail().toLowerCase();
  const me = roster_().filter(u => (u.email || '').toLowerCase() === email && u.role === 'student')[0];
  if (!me) throw new Error('هذا الحساب غير مسجّل كطالب في Qualities');
  const bytes = Utilities.base64Decode(b64); if (bytes.length > MAX_MB * 1048576) throw new Error('الملف أكبر من ' + MAX_MB + ' ميجابايت');
  const folder = path_(DriveApp.getFolderById(FOLDERS.students), [TEAMS[me.team] || 'بدون فريق', clean_(me.name), clean_(n)]);
  const stamp = Utilities.formatDate(new Date(), 'Africa/Cairo', 'yyyy-MM-dd HHmm');
  const file = folder.createFile(Utilities.newBlob(bytes, mime || 'application/octet-stream', stamp + ' — ' + clean_(name)));
  file.setDescription('Uploaded from Qualities by ' + me.name + ' (' + email + ') on ' + stamp);
  rpc_('q_drive_file', { secret: SUPABASE_SECRET, email: email, station: st, name: name, mime: mime || '', size: bytes.length, url: file.getUrl() });
  return { ok: true, name: name };
}

/* ---------- 2) folders + supervisor permissions (run once from the editor, and again whenever students are added) ---------- */
function setupFolders() {
  const people = roster_(), sups = {}; people.filter(u => u.role === 'sup').forEach(u => sups[u.id] = u);
  const root = DriveApp.getFolderById(FOLDERS.students); let n = 0;
  people.filter(u => u.role === 'student').forEach(s => {
    const f = path_(root, [TEAMS[s.team] || 'بدون فريق', clean_(s.name)]); const sp = sups[s.sup];
    if (sp && sp.email && !f.getEditors().some(x => x.getEmail().toLowerCase() === sp.email.toLowerCase())) f.addEditor(sp.email);
    n++;
  });
  Logger.log('Folders ready for ' + n + ' students, each shared with its supervisor.');
}

/* ---------- 3) welcome emails (run sendTestEmail first, then sendWelcomeEmails) ---------- */
function sendTestEmail() { const me = Session.getEffectiveUser().getEmail(); const u = roster_().filter(x => x.role === 'student')[0]; mail_(u, me); Logger.log('Test email (as ' + u.name + ') sent to ' + me); }
function sendWelcomeEmails() {
  const done = PropertiesService.getScriptProperties(); let n = 0;
  roster_().forEach(u => { if (!u.email || done.getProperty('sent_' + u.id)) return; mail_(u, u.email); done.setProperty('sent_' + u.id, new Date().toISOString()); n++; Utilities.sleep(400); });
  Logger.log('Sent ' + n + ' welcome emails (people already emailed were skipped).');
}
function mail_(u, to) {
  const role = { student: 'طالب/ة', sup: 'مشرف/ة', principal: 'إدارة المشروع', owner: 'مسؤول المشروع' }[u.role];
  const first = String(u.name).split(' ')[0];
  const html = `<div dir="rtl" style="font-family:Tahoma,Arial;font-size:15px;line-height:1.8;color:#17251C;max-width:560px">
  <div style="background:#126B2E;color:#fff;padding:22px;border-radius:16px 16px 0 0;text-align:center"><div style="font-size:26px;font-weight:bold">Qualities</div><div>مشروع الصفات والسعادة — مدارس الأرض المخضرة الدولية</div></div>
  <div style="border:1px solid #e5dccb;border-top:0;padding:22px;border-radius:0 0 16px 16px">
  <p>أهلًا ${first} 🌱</p>
  <p>يسعدنا أن نرحّب بك في تطبيق <b>Qualities</b> لمشروع الصفات والسعادة${u.role === 'student' ? '، حيث تبدأ رحلتك في المحطات، وتستمع للقرآن بصوت الشيخ الحصري، وتشارك في التحديات الشهرية.' : '.'}</p>
  <table style="background:#F7F4EC;border-radius:12px;padding:12px 16px;margin:12px 0;width:100%"><tr><td>رابط التطبيق</td><td dir="ltr"><a href="${APP_URL}">${APP_URL.replace('https://', '')}</a></td></tr>
  <tr><td>اسم المستخدم</td><td dir="ltr"><b>${u.username}</b> (أو بريدك المدرسي)</td></tr><tr><td>كلمة المرور</td><td dir="ltr"><b>${u.password}</b></td></tr><tr><td>دورك</td><td>${role}</td></tr></table>
  <p><b>ثبّت التطبيق على هاتفك:</b><br>آيفون: افتح الرابط في Safari ← زر المشاركة ← «إضافة إلى الشاشة الرئيسية».<br>أندرويد: افتح الرابط في Chrome ← القائمة ⋮ ← «تثبيت التطبيق».</p>
  <p>بعد الدخول يمكنك تغيير كلمة المرور من زر القفل 🔒 أعلى الشاشة.${u.role === 'student' ? ' لرفع أعمالك استخدم حسابك المدرسي على جوجل.' : ''}</p>
  <p style="color:#6b786f;font-size:13px">إن واجهتك أي مشكلة، اضغط «نسيت كلمة المرور؟» في صفحة الدخول أو تواصل مع مسؤولة المشروع.</p>
  <hr style="border:0;border-top:1px solid #e5dccb"><div dir="ltr" style="font-size:13px;color:#6b786f">Welcome to Qualities! Open ${APP_URL} · username <b>${u.username}</b> · password <b>${u.password}</b>. Add it to your Home Screen to use it like an app.</div>
  </div></div>`;
  MailApp.sendEmail({ to: to, subject: 'مرحبًا بك في Qualities — بيانات الدخول', htmlBody: html, name: 'Qualities · GPIS' });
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
