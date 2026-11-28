/**
 * Qualities — Drive organizer (Google Apps Script). Runs under YOUR school Google account only.
 * Student work is filed as:  Qualities — ملفات المنصة / 01 أعمال الطلاب / <Team> / <Student> / <Station> / file
 * The folders already exist in your Drive (created for you). This script only adds student/station sub-folders inside them.
 *
 * Setup (5 minutes, signed in as the school account):
 *  1. https://script.google.com → New project → paste this file → Save.
 *  2. Run `setup` once and approve the Drive permission. The log prints the folders it found.
 *  3. Deploy → New deployment → Web app → Execute as: Me → Who has access: Anyone → Deploy.
 *  4. Put the Web app URL in config.js → DRIVE_WEBAPP_URL. Put the same SHARED_SECRET in config.js → DRIVE_KEY.
 */
const FOLDERS = {
  root: '19Yt4ZEnSEAhtf9jXlHI85Ob8WanJq3uY',      // Qualities — ملفات المنصة
  students: '1TNFHrltnSQwcVkcO7W3SiBHyKqzknIvb',  // 01 أعمال الطلاب (contains the 3 team folders)
  stations: '1p7TTfi9qRIT02uYyARpyK5_-4SmtgXwJ',  // 02 فيديوهات وملفات المحطات
  challenges: '1STd1rgW6_PFq31rhJPfAPQihqO3Qy5nV', // 03 التحديات الشهرية
  mirrors: '1JfyscNg7iYeY_aN8pFYoPjbh6XYdzFRM',    // 04 التقييم الذاتي
  reports: '1Y7soDNxycqkxOrTBg5dCiM0ojJYY6FgD'     // 05 تقارير وتصديرات
};
const MAX_MB = 45;               // Apps Script request limit is ~50 MB
const SHARED_SECRET = '';        // set a long random word here and the same in config.js → DRIVE_KEY

function setup() { Object.keys(FOLDERS).forEach(k => Logger.log(k + ': ' + DriveApp.getFolderById(FOLDERS[k]).getName())); }

function doPost(e) {
  try {
    const b = JSON.parse(e.postData.contents);
    if (SHARED_SECRET && b.key !== SHARED_SECRET) return json_({ ok: false, error: 'forbidden' });
    if (b.action === 'share') return json_(share_(b.list || []));
    const bytes = Utilities.base64Decode(b.data);
    if (bytes.length > MAX_MB * 1024 * 1024) return json_({ ok: false, error: 'too_big' });
    const stamp = Utilities.formatDate(new Date(), 'Africa/Cairo', 'yyyy-MM-dd HHmm');
    if (b.action === 'asset') { // station videos and challenge files: viewable by link so they play inside the app
      const folder = DriveApp.getFolderById(FOLDERS[b.folder] || FOLDERS.stations);
      const file = folder.createFile(Utilities.newBlob(bytes, b.mime || 'application/octet-stream', stamp + ' — ' + clean_(b.name)));
      file.setSharing(DriveApp.Access.ANYONE_WITH_LINK, DriveApp.Permission.VIEW);
      return json_({ ok: true, id: file.getId(), url: 'https://drive.google.com/file/d/' + file.getId() + '/view' });
    }
    const folder = path_(DriveApp.getFolderById(FOLDERS.students), [clean_(b.team), clean_(b.student), clean_(b.station || 'عام')]);
    const file = folder.createFile(Utilities.newBlob(bytes, b.mime || 'application/octet-stream', stamp + ' — ' + clean_(b.name)));
    file.setDescription('Uploaded from Qualities by ' + clean_(b.student) + ' on ' + stamp);
    return json_({ ok: true, id: file.getId(), url: file.getUrl(), folder: folder.getUrl() });
  } catch (err) {
    return json_({ ok: false, error: String(err) });
  }
}
/* Each student's folder is shared with that student's supervisor only (editor). The owner keeps everything. */
function share_(list) {
  const root = DriveApp.getFolderById(FOLDERS.students); let count = 0;
  list.forEach(x => { if (!x.email) return;
    const f = path_(root, [clean_(x.team), clean_(x.student)]);
    if (!f.getEditors().some(u => u.getEmail().toLowerCase() === x.email.toLowerCase())) f.addEditor(x.email);
    count++; });
  return { ok: true, count };
}
function doGet() { return json_({ ok: true, service: 'Qualities Drive organizer' }); }
function path_(f, parts) { parts.forEach(p => { const it = f.getFoldersByName(p); f = it.hasNext() ? it.next() : f.createFolder(p); }); return f; }
function clean_(s) { return String(s || '').replace(/[\\/:*?"<>|]/g, '-').trim().slice(0, 120) || 'بدون اسم'; }
function json_(o) { return ContentService.createTextOutput(JSON.stringify(o)).setMimeType(ContentService.MimeType.JSON); }
