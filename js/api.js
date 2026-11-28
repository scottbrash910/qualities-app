/* Bridge to your own backend. In demo mode (empty config) this does nothing and the app keeps data in the browser.
   Live mode: uploads go to your Apps Script, which files them as Team → Student → Station in YOUR school Drive. */
window.Q = window.Q || {};
Q.api = (() => {
  const C = window.QCONFIG || {};
  const live = !!C.DRIVE_WEBAPP_URL;
  const toB64 = (blob) => new Promise((res, rej) => { const r = new FileReader(); r.onload = () => res(String(r.result).split(',')[1]); r.onerror = rej; r.readAsDataURL(blob); });
  // text/plain avoids a CORS preflight, which Apps Script cannot answer
  const post = (body) => fetch(C.DRIVE_WEBAPP_URL, { method: 'POST', headers: { 'Content-Type': 'text/plain;charset=utf-8' }, body: JSON.stringify({ key: C.DRIVE_KEY || '', ...body }) }).then(r => r.json()).catch(() => null);
  async function upload(file, ctx) {
    if (!live) return;
    return post({ action: 'upload', team: ctx.team.ar, student: ctx.student.name, station: ctx.station?.n != null ? 'المحطة ' + ctx.station.n : 'عام',
      name: ctx.name || file.name || 'file', mime: file.type || 'application/octet-stream', data: await toB64(file) });
  }
  const uploadVideo = async (file) => live ? post({ action: 'asset', folder: 'stations', name: file.name, mime: file.type || 'video/mp4', data: await toB64(file) }) : null;
  const uploadFile = async (file, folder) => live ? post({ action: 'asset', folder, name: file.name, mime: file.type || 'application/octet-stream', data: await toB64(file) }) : null;
  const share = (list) => live ? post({ action: 'share', list }) : null;
  return { demo: !C.SUPABASE_URL, live, upload, uploadVideo, uploadFile, share, push() {} };
})();
