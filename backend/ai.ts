// Supabase Edge Function "ai" — the project leader's assistant (Google Gemini, free tier).
// Grounded in the project: on every question it finds the document passages closest IN MEANING to the conversation
// (Gemini embeddings + pgvector, so Arabic questions find English passages and synonyms match), adds the app's own content,
// and the model answers from them first, citing [P] (app content) or [D1], [D2]… (documents). Web search is the fallback.
// Keyword matching stays as a backup, so answers keep working while the index is being (re)built.
// The Gemini key stays here as a secret (GEMINI_API_KEY). Only the project leader's session may call it.
const SB_URL = Deno.env.get('SUPABASE_URL')!, SB_ANON = Deno.env.get('SUPABASE_ANON_KEY') || '', SB_SR = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY') || '', KEY = Deno.env.get('GEMINI_API_KEY');
const MODELS = (Deno.env.get('GEMINI_MODEL') || 'gemini-flash-latest,gemini-flash-lite-latest').split(',').map(s => s.trim()).filter(Boolean);
const EMB = Deno.env.get('GEMINI_EMBED_MODEL') || 'gemini-embedding-001', DIM = 768;
const G = 'https://generativelanguage.googleapis.com/v1beta/models/';
const cors = { 'Access-Control-Allow-Origin': '*', 'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type', 'Access-Control-Allow-Methods': 'POST, OPTIONS' };
const json = (o: unknown, status = 200) => new Response(JSON.stringify(o), { status, headers: { ...cors, 'content-type': 'application/json' } });
const enc = new TextEncoder();
// speed: answer with minimal "thinking" (newer Gemini uses thinkingLevel, older thinkingBudget); remember which form each model accepts
const THINK = [{ thinkingConfig: { thinkingLevel: 'minimal' } }, { thinkingConfig: { thinkingBudget: 0 } }, {}];
const thinkOk: Record<string, number> = {};
const S = (d: string, props: Record<string, unknown> = {}, req: string[] = []) => ({ description: d, parameters: { type: 'object', properties: props, required: req } });
const str = (d: string) => ({ type: 'string', description: d });
// fallback tool list for older app versions (the app now sends its own, complete list)
const TOOLS = [
  { name: 'overview', ...S('Live overview of the project.') },
  { name: 'find_students', ...S('List students with progress.', { query: str('name (optional)'), group: str('group (optional)') }) },
  { name: 'student_progress', ...S("One student's progress.", { student: str('student name') }, ['student']) },
  { name: 'list_stations', ...S('List stations and dates.', { group: str('group or "shared" (optional)') }) },
  { name: 'pending_reviews', ...S('Submissions waiting for grading.') },
  { name: 'web_search', ...S('Search the internet.', { query: str('search query') }, ['query']) },
];
const RULES = `You are the private assistant of the project leader of «مشروع الصفات والسعادة» (the Virtues & Happiness Project) at Green Land Pré Vert International Schools (GPIS, Egypt), an IB school. Students are 11–15 (MYP). The leader uses you to search, understand, explain, brainstorm, plan, write — and to run the app for her.
GROUNDING RULES
1. First look for the answer in the PROJECT KNOWLEDGE below. When you use it, cite right after the sentence: [P] for the app's own content (stations, criteria, challenges, groups, library), or the document tag such as [D3]. Use only tags that exist below.
2. If the project knowledge does not cover the question, say so in one short line (e.g. «لم أجد هذا في مصادر المشروع») and then answer from general knowledge or web search, making clear which part is not from the project's sources.
3. Never invent quotes, page numbers or sources. Quote Quran and Hadith exactly and name the source; if unsure, say so.
ACTING IN THE APP — you can do everything the project leader can do in the app, through your tools.
- For questions about live data (students, progress, grades, dates, submissions, verses, challenges, library, passwords, audit log) ALWAYS call a read tool instead of guessing. The app shows tool results as cards, so keep your own text short after a card.
- When she asks you to do something, do it with the tools straight away; do not explain how to do it by hand. The app shows her a confirmation card for every change, so you never need to ask "are you sure?" yourself.
- Requests with several parts or several people: call one tool per change (you may call several tools in one turn). If a name could match several people or stations, call the matching read tool first, then act on the right one.
- If a required detail is missing and cannot be found with a read tool (for example a new student's email), ask for it in one short question.
- Dates: turn words like «الأحد القادم» or "end of the month" into YYYY-MM-DD using TODAY. Verses: use surah:ayah, e.g. 2:195 or a range 2:195-197.
- After a tool returns, report in one or two lines what actually happened. Never claim a change was made unless the tool result says ok; if it says cancelled or error, say so plainly.
- When she asks HOW to do something, explain briefly from the APP GUIDE and offer to do it for her (e.g. «هل تريدني أن أضيفها الآن؟»).
- For outside information call web_search and cite what it returns.
STYLE: answer in the language of the question (Arabic by default — warm Modern Standard Arabic; English if asked in English). Clear, practical, concise; short headings and bullet points when helpful.`;
const pumped = (body: ReadableStream<Uint8Array>, first: string) => { // re-stream Gemini's answer (piping its body directly crashes the runtime)
  const rd = body.getReader(); let sent = false;
  return new ReadableStream<Uint8Array>({
    async pull(c) { if (!sent) { sent = true; c.enqueue(enc.encode(first)); return; }
      let tm = 0; // a silent stream is cut after 25 s so the app can retry instead of waiting forever
      try { const res = await Promise.race([rd.read(), new Promise<never>((_, no) => { tm = setTimeout(() => no(new Error('stall')), 25000); })]); clearTimeout(tm);
        if (res.done) c.close(); else c.enqueue(res.value); }
      catch (e) { clearTimeout(tm); rd.cancel().catch(() => {}); c.enqueue(enc.encode(`data: ${JSON.stringify({ qerror: String((e as Error).message || e) })}\n\n`)); c.close(); } },
    cancel() { rd.cancel().catch(() => {}); } });
};

/* ---------- passages ---------- */
type Doc = { title: string; url?: string; text?: string };
type Piece = { doc: number; title: string; url: string; pos: number; body: string; h: string };
const norm = (x: string) => x.toLowerCase().replace(/[ً-ْـ]/g, '').replace(/[أإآ]/g, 'ا').replace(/ى/g, 'ي').replace(/ة/g, 'ه');
const STOP = new Set(['في', 'من', 'على', 'الى', 'عن', 'ما', 'هل', 'او', 'ثم', 'كيف', 'هذا', 'هذه', 'التي', 'الذي', 'مع', 'كل', 'لا', 'ان', 'the', 'and', 'for', 'what', 'how', 'with', 'that', 'this', 'are', 'from']);
const words = (x: string) => norm(x).split(/[^\p{L}\p{N}]+/u).map(w => w.replace(/^(وال|بال|فال|كال|لل|ال)/, '')).filter(w => w.length > 2 && !STOP.has(w));
const sha = async (s: string) => [...new Uint8Array(await crypto.subtle.digest('SHA-1', enc.encode(s)))].map(b => b.toString(16).padStart(2, '0')).join('');
async function piecesOf(docs: Doc[]): Promise<Piece[]> { // ~1,300-character passages that overlap a little, cut at a line or sentence end when possible
  const out: Piece[] = [];
  for (let i = 0; i < docs.length; i++) { const d = docs[i], t = String(d.text || '').replace(/\n{3,}/g, '\n\n').trim(); if (!t) continue;
    let k = 0, pos = 0;
    while (k < t.length) { let end = Math.min(t.length, k + 1300);
      if (end < t.length) { const cut = Math.max(t.lastIndexOf('\n', end), t.lastIndexOf('. ', end), t.lastIndexOf('۔', end), t.lastIndexOf('. ', end)); if (cut > k + 700) end = cut + 1; }
      const body = t.slice(k, end).trim(); if (body) out.push({ doc: i, title: d.title, url: d.url || '', pos: pos++, body, h: await sha(d.title + '\n' + body) });
      if (end >= t.length) break; k = Math.max(end - 150, k + 1); } }
  return out;
}

/* ---------- embeddings (Gemini) and the vector table (pgvector, service role only) ---------- */
let embForm = 0; // the API has two ways of passing the task type and size; remember the one that works
const sleep = (ms: number) => new Promise(r => setTimeout(r, ms));
class RateLimited extends Error {}
let winStart = 0, winTok = 0; // free tier: about 30,000 embedding tokens a minute — pace ourselves under it
async function pace(tok: number, deadline: number) { const now = Date.now(); if (now - winStart > 60000) { winStart = now; winTok = 0; }
  if (winTok + tok > 24000) { const wait = winStart + 61000 - now; if (now + wait > deadline) throw new RateLimited('pace'); await sleep(wait); winStart = Date.now(); winTok = 0; }
  winTok += tok; }
async function embed(texts: string[], task: 'RETRIEVAL_DOCUMENT' | 'RETRIEVAL_QUERY', titles?: string[], deadline = Date.now() + 25000): Promise<number[][]> {
  const out: number[][] = [];
  for (let i = 0; i < texts.length; i += 8) { // small batches: the free tier counts every text as one request and limits tokens a minute
    const part = texts.slice(i, i + 8); let done = false, lastErr = '';
    await pace(Math.ceil(part.reduce((a, t) => a + Math.min(t.length, 8000), 0) / 2) + 50, deadline);
    for (let attempt = 0; attempt < 4 && !done; attempt++) {
      for (let f = embForm; f < 2 && !done; f++) {
        const requests = part.map((text, j) => f === 0
          ? { model: 'models/' + EMB, content: { parts: [{ text: text.slice(0, 8000) }] }, taskType: task, outputDimensionality: DIM, ...(task === 'RETRIEVAL_DOCUMENT' && titles ? { title: titles[i + j] } : {}) }
          : { model: 'models/' + EMB, content: { parts: [{ text: text.slice(0, 8000) }] }, embedContentConfig: { taskType: task, outputDimensionality: DIM } });
        const r = await fetch(`${G}${EMB}:batchEmbedContents`, { method: 'POST', signal: AbortSignal.timeout(30000), headers: { 'content-type': 'application/json', 'x-goog-api-key': KEY! }, body: JSON.stringify({ requests }) }).catch(e => ({ ok: false, status: 0, text: async () => String(e) } as Response));
        if (r.ok) { const d = await r.json(); (d.embeddings || []).forEach((e: { values: number[] }) => out.push(e.values)); embForm = f; done = true; break; }
        lastErr = `${r.status} ${(await r.text()).slice(0, 1500)}`;
        if (r.status === 429) { const m = lastErr.match(/retryDelay"?\s*:\s*"(\d+(?:\.\d+)?)s/) || lastErr.match(/retry in (\d+(?:\.\d+)?)s/); const wait = (m ? +m[1] : 30) * 1000 + 500; winStart = Date.now(); winTok = 24000;
          if (Date.now() + wait > deadline) throw new RateLimited(lastErr); await sleep(wait); break; } // wait for the free quota, then try again
        if (r.status !== 400) break;
      }
    }
    if (!done) throw lastErr.startsWith('429') ? new RateLimited(lastErr) : new Error('embed ' + lastErr);
  }
  return out;
}
const sr = (fn: string, body: unknown, ms = 20000) => fetch(`${SB_URL}/rest/v1/rpc/${fn}`, { method: 'POST', signal: AbortSignal.timeout(ms), headers: { apikey: SB_SR, Authorization: `Bearer ${SB_SR}`, 'content-type': 'application/json' }, body: JSON.stringify(body) });
let indexing: Promise<unknown> | null = null, readySig = '';
async function index(pcs: Piece[], budget = 120000) { // embed only passages that are new or changed, drop the ones that are gone; stops politely at the time budget
  const deadline = Date.now() + budget;
  const have = new Set<string>(await sr('q_ai_chunks_hashes', {}).then(r => r.ok ? r.json() : []).catch(() => []));
  const keep = [...new Set(pcs.map(p => p.h))], todo = pcs.filter((p, i) => !have.has(p.h) && pcs.findIndex(q => q.h === p.h) === i);
  let added = 0, stopped = '';
  { const r = await sr('q_ai_chunks_sync', { keep, add_rows: [] }); if (!r.ok) throw new Error('store ' + r.status + ' ' + (await r.text()).slice(0, 300)); }
  for (let i = 0; i < todo.length; i += 16) { const part = todo.slice(i, i + 16);
    if (Date.now() > deadline - 15000) { stopped = 'time'; break; }
    let vs: number[][]; try { vs = await embed(part.map(p => p.body), 'RETRIEVAL_DOCUMENT', part.map(p => p.title), deadline - 10000); } catch (e) { if (e instanceof RateLimited) { stopped = 'rate'; break; } throw e; }
    const rows = part.map((p, j) => ({ doc: p.title, url: p.url, pos: p.pos, h: p.h, body: p.body, emb: vs[j] }));
    const r = await sr('q_ai_chunks_sync', { keep, add_rows: rows }, 60000); if (!r.ok) throw new Error('store ' + r.status + ' ' + (await r.text()).slice(0, 300)); added += rows.length; }
  return { passages: keep.length, embedded: added, remaining: todo.length - added, ...(stopped ? { paused: stopped } : {}) };
}
const sigOf = (pcs: Piece[]) => pcs.map(p => p.h).join('').slice(0, 64) + ':' + pcs.length;
function ensureIndex(pcs: Piece[]) { // checks once per change of the documents; builds in the background if needed
  const sig = sigOf(pcs); if (!SB_SR || !KEY || sig === readySig || indexing) return;
  indexing = index(pcs, 100000).then((r: any) => { if (!r.remaining) readySig = sig; }).catch(e => console.error('index', e)).finally(() => { indexing = null; });
  // @ts-ignore EdgeRuntime exists on Supabase
  try { EdgeRuntime.waitUntil(indexing); } catch { /* local run */ }
}
async function semantic(query: string, k = 14): Promise<{ title: string; body: string; score: number }[]> {
  if (!SB_SR || !query.trim()) return [];
  const [v] = await embed([query.slice(0, 4000)], 'RETRIEVAL_QUERY', undefined, Date.now() + 2500); // never make her wait for the free quota: fall back to keywords instead
  const r = await sr('q_ai_match', { q: JSON.stringify(v), k }, 8000); if (!r.ok) throw new Error('match ' + r.status);
  return (await r.json()).map((x: any) => ({ title: x.doc, body: x.body, score: x.score }));
}

/* ---------- what the model reads: app content + the passages that fit the conversation ---------- */
async function knowledge(kb: { content?: Record<string, unknown>; docs?: Doc[] }, query: string) {
  const c = (kb.content || {}) as Record<string, any>, docs = (kb.docs || []).filter(d => d && d.title);
  const teams = c.teams || [{ id: 'experts', ar: 'خبراء الإحسان' }, { id: 'ambassadors', ar: 'سفراء الإحسان' }, { id: 'action', ar: 'إحسان الإحسان' }];
  const tname = (id: string) => id === 'shared' ? 'المحطات المشتركة' : (teams.find((t: any) => t.id === id)?.ar || id);
  const stations = (c.content || []).filter((s: any) => !String(s.track || '').startsWith('p:')).map((s: any) => ({ track: tname(s.track), n: s.n, title: s.ar, goals: s.goalsAr, opens: s.opens || undefined, due: s.due || undefined, points: s.points,
    steps: (s.steps || []).map((st: any) => ({ type: st.t, text: st.ar, options: st.opts?.map((o: any) => o?.[0]).filter(Boolean), correct: st.opts ? st.ok : undefined, link: st.url })) }));
  const app = { groups: teams.map((t: any) => ({ name: t.ar, en: t.en, focus: t.focusAr, mission: t.missionAr })), stations, criteria: c.criteria, challenges: c.challenges, selfAssessmentRounds: c.saRounds, library: c.library, verses: c.ayat };
  const pcs = await piecesOf(docs); ensureIndex(pcs);
  const picked = new Map<string, { doc: number; body: string; s: number }>(), key = (d: number, b: string) => d + '|' + b.slice(0, 80);
  let how = 'keywords';
  try { const hits = await semantic(query); // meaning first
    hits.filter(h => h.score > 0.45).forEach((h, i) => { const d = docs.findIndex(x => x.title === h.title); if (d >= 0) picked.set(key(d, h.body), { doc: d, body: h.body, s: 10 - i * 0.1 }); });
    if (hits.length) how = 'meaning'; } catch (e) { console.error('semantic', e); }
  const q = new Set(words(query)); // then exact words, so names and rare terms are never missed
  pcs.map(p => { const seen = new Set(words(p.body).filter(w => q.has(w))); return { p, sc: seen.size }; }).filter(x => x.sc >= (how === 'meaning' ? 2 : 1)).sort((a, b) => b.sc - a.sc).slice(0, how === 'meaning' ? 6 : 16)
    .forEach(({ p, sc }) => { const k = key(p.doc, p.body); if (!picked.has(k)) picked.set(k, { doc: p.doc, body: p.body, s: sc }); });
  if (how === 'keywords') docs.forEach((d, i) => { const t = String(d.text || ''); if (t && t.length <= 12000) picked.set(key(i, t), { doc: i, body: t, s: 0.5 }); }); // no index yet: short documents go whole
  let room = 22000; const kept = [...picked.values()].sort((a, b) => b.s - a.s).filter(x => { if (room <= 0) return false; room -= x.body.length; return true; });
  const byDoc = docs.map((d, i) => { const ps = kept.filter(p => p.doc === i).map(p => p.body); return `[D${i + 1}] DOCUMENT: ${d.title}${d.url ? ' — ' + d.url : ''}${ps.length ? '\n' + ps.join('\n…\n') : d.text ? '\n(no passage matched this question — it may still be relevant; say so if the leader asks about it)' : '\n(title only — no text could be extracted)'}`; });
  return { how, text: `PROJECT KNOWLEDGE\n\n[P] PROJECT APP CONTENT (JSON):\n${JSON.stringify(app).slice(0, 60000)}\n\n---\n\nPROJECT DOCUMENTS (the passages closest to the conversation):\n\n${byDoc.join('\n\n---\n\n')}`, list: docs.map((d, i) => ({ id: 'D' + (i + 1), title: d.title, url: d.url || '' })) };
}

/* ---------- web push (RFC 8291 aes128gcm + RFC 8292 VAPID), WebCrypto only ---------- */
const b64u = (b: ArrayBuffer | Uint8Array) => btoa(String.fromCharCode(...new Uint8Array(b as ArrayBuffer))).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
const unb64u = (s: string) => Uint8Array.from(atob(s.replace(/-/g, '+').replace(/_/g, '/') + '==='.slice((s.length + 3) % 4)), c => c.charCodeAt(0));
const cat = (...a: Uint8Array[]) => { const o = new Uint8Array(a.reduce((n, x) => n + x.length, 0)); let i = 0; for (const x of a) { o.set(x, i); i += x.length; } return o; };
const te = enc;
async function hkdf(salt: Uint8Array, ikm: Uint8Array, info: Uint8Array, len: number) {
  const k = await crypto.subtle.importKey('raw', ikm, 'HKDF', false, ['deriveBits']);
  return new Uint8Array(await crypto.subtle.deriveBits({ name: 'HKDF', hash: 'SHA-256', salt, info }, k, len * 8));
}
async function vapidNew() { // a fresh key pair: public goes to browsers, private stays in the database
  const kp = await crypto.subtle.generateKey({ name: 'ECDSA', namedCurve: 'P-256' }, true, ['sign', 'verify']);
  return { pub: b64u(await crypto.subtle.exportKey('raw', kp.publicKey)), priv: JSON.stringify(await crypto.subtle.exportKey('jwk', kp.privateKey)) };
}
async function vapidAuth(endpoint: string, pub: string, priv: string, subject: string) {
  const key = await crypto.subtle.importKey('jwk', JSON.parse(priv), { name: 'ECDSA', namedCurve: 'P-256' }, false, ['sign']);
  const head = b64u(te.encode(JSON.stringify({ typ: 'JWT', alg: 'ES256' }))), body = b64u(te.encode(JSON.stringify({ aud: new URL(endpoint).origin, exp: Math.floor(Date.now() / 1000) + 12 * 3600, sub: subject })));
  const sig = await crypto.subtle.sign({ name: 'ECDSA', hash: 'SHA-256' }, key, te.encode(head + '.' + body));
  return `vapid t=${head}.${body}.${b64u(sig)}, k=${pub}`;
}
async function encrypt(payload: Uint8Array, p256dh: string, auth: string) {
  const ua = unb64u(p256dh), secret = unb64u(auth);
  const eph = await crypto.subtle.generateKey({ name: 'ECDH', namedCurve: 'P-256' }, true, ['deriveBits']);
  const asPub = new Uint8Array(await crypto.subtle.exportKey('raw', eph.publicKey));
  const uaKey = await crypto.subtle.importKey('raw', ua, { name: 'ECDH', namedCurve: 'P-256' }, false, []);
  const shared = new Uint8Array(await crypto.subtle.deriveBits({ name: 'ECDH', public: uaKey }, eph.privateKey, 256));
  const ikm = await hkdf(secret, shared, cat(te.encode('WebPush: info\0'), ua, asPub), 32);
  const salt = crypto.getRandomValues(new Uint8Array(16));
  const cek = await hkdf(salt, ikm, te.encode('Content-Encoding: aes128gcm\0'), 16), nonce = await hkdf(salt, ikm, te.encode('Content-Encoding: nonce\0'), 12);
  const k = await crypto.subtle.importKey('raw', cek, 'AES-GCM', false, ['encrypt']);
  const ct = new Uint8Array(await crypto.subtle.encrypt({ name: 'AES-GCM', iv: nonce }, k, cat(payload, new Uint8Array([2]))));
  const rs = new Uint8Array(4); new DataView(rs.buffer).setUint32(0, 4096);
  return cat(salt, rs, new Uint8Array([asPub.length]), asPub, ct);
}
async function sendPush(sub: { endpoint: string; p256dh: string; auth: string }, data: unknown, v: { pub: string; priv: string }, subject: string) {
  const body = await encrypt(te.encode(JSON.stringify(data)), sub.p256dh, sub.auth);
  const r = await fetch(sub.endpoint, { method: 'POST', signal: AbortSignal.timeout(15000), headers: { Authorization: await vapidAuth(sub.endpoint, v.pub, v.priv, subject), 'Content-Encoding': 'aes128gcm', 'Content-Type': 'application/octet-stream', TTL: '172800', Urgency: 'high' }, body });
  return r.status;
}

let vapidCache: { pub: string; priv: string } | null = null;
async function vapid() { // created once on the server and kept in the database — nobody has to copy keys around
  if (vapidCache?.pub) return vapidCache;
  let v = await sr('q_vapid', {}).then(r => r.ok ? r.json() : null).catch(() => null);
  if (!v?.pub || !v?.priv) { const n = await vapidNew(); await sr('q_vapid_set', { pub: n.pub, priv: n.priv }); v = await sr('q_vapid', {}).then(r => r.json()); }
  return (vapidCache = v);
}
async function notifyAll(b: any) { // phone push to every device of the chosen people, and their emails into the outbox the Drive script sends
  const ids = [...new Set((b.ids || []).map(String))].slice(0, 500) as string[], v = await vapid();
  const subs = ids.length ? await sr('q_push_targets', { ids }).then(r => r.ok ? r.json() : []) : [];
  const data = { title: String(b.title || 'Qualities').slice(0, 120), body: String(b.body || '').slice(0, 300), url: String(b.url || '/').slice(0, 300), tag: String(b.tag || '').slice(0, 60) || undefined };
  const res = await Promise.all(subs.map((s: any) => sendPush(s, data, v, 'https://qualities-gpis.vercel.app').catch(() => 0)));
  const gone = subs.filter((_: any, i: number) => res[i] === 404 || res[i] === 410).map((s: any) => s.endpoint); if (gone.length) await sr('q_push_drop', { eps: gone });
  const ok = new Set(subs.filter((_: any, i: number) => res[i] >= 200 && res[i] < 300).map((s: any) => s.uid));
  const emails = Array.isArray(b.emails) ? b.emails.slice(0, 500) : []; const queued = emails.length ? await sr('q_outbox_add', { rows: emails }).then(r => r.ok ? r.json() : 0) : 0;
  return { ok: true, people: ids.length, reachedByPush: ok.size, devices: subs.length, delivered: res.filter(x => x >= 200 && x < 300).length, expired: gone.length, emailsQueued: queued };
}

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') return new Response('ok', { headers: cors });
  try {
    const B = await req.json(), { tok, messages, contents: raw, search, guide, mode, query, lite, tools: appTools, today } = B, anon = req.headers.get('apikey') || SB_ANON;
    if (mode === 'pushkey') return json({ key: SB_SR ? (await vapid()).pub : null }); // public key browsers need to subscribe
    const kb = await fetch(`${SB_URL}/rest/v1/rpc/q_ai_kb`, { method: 'POST', signal: AbortSignal.timeout(10000), headers: { apikey: anon, Authorization: `Bearer ${anon}`, 'content-type': 'application/json' }, body: JSON.stringify({ tok }) }).then(r => r.ok ? r.json() : null).catch(() => null);
    if (!kb) return json({ error: 'not_allowed' }, 403);
    if (!KEY) return json({ error: 'no_key' }, 500);
    if (mode === 'notify') { if (!SB_SR) return json({ error: 'no_service_role' }, 500); try { return json(await notifyAll(B)); } catch (e) { return json({ error: String((e as Error).message || e) }, 502); } }
    if (mode === 'index') { // rebuild now and report (the leader's "refresh sources" action)
      if (!SB_SR) return json({ error: 'no_service_role' }, 500);
      if (indexing) await indexing.catch(() => {});
      const pcs = await piecesOf((kb.docs || []).filter((d: Doc) => d && d.title));
      try { const r = await index(pcs); if (!r.remaining) readySig = sigOf(pcs); return json({ ok: true, documents: (kb.docs || []).length, ...r }); } catch (e) { return json({ error: String((e as Error).message || e) }, 502); }
    }
    if (mode === 'search') { // web search for the agent's web_search tool: one grounded answer, not streamed
      for (const model of MODELS) { const r = await fetch(`${G}${model}:generateContent`, { method: 'POST', signal: AbortSignal.timeout(40000), headers: { 'content-type': 'application/json', 'x-goog-api-key': KEY },
          body: JSON.stringify({ contents: [{ role: 'user', parts: [{ text: `Search the web and summarise the most relevant, up-to-date facts for: ${String(query || '').slice(0, 500)}. Keep it under 200 words.` }] }], tools: [{ google_search: {} }] }) }).catch(() => null);
        if (r?.ok) { const d = await r.json(), c = d.candidates?.[0]; return json({ text: (c?.content?.parts || []).map((p: any) => p.text || '').join(''), sources: (c?.groundingMetadata?.groundingChunks || []).map((g: any) => g.web).filter(Boolean).map((w: any) => ({ uri: w.uri, title: w.title || w.uri })) }); } }
      return json({ error: 'search_failed' }, 502);
    }
    const convo = Array.isArray(raw) ? raw : (messages || []).map((m: any) => ({ role: m.role, parts: [{ text: m.text }] }));
    const asked = convo.filter((m: any) => m.role === 'user').flatMap((m: any) => (m.parts || []).map((p: any) => p.text || '')).filter(Boolean).slice(-2).join(' ');
    const K = await knowledge(kb, asked);
    const contents = Array.isArray(raw) && raw.length ? raw.slice(-40) : (messages || []).slice(-24).map((m: { role: string; text: string }) => ({ role: m.role === 'user' ? 'user' : 'model', parts: [{ text: String(m.text || '').slice(0, 30000) }] }));
    const agent = Array.isArray(raw) && raw.length > 0, decl = Array.isArray(appTools) && appTools.length ? appTools.slice(0, 120) : TOOLS;
    const sys = RULES + `\n\nTODAY: ${String(today || new Date().toISOString().slice(0, 10)).slice(0, 40)} (Cairo)` + (guide ? `\n\nAPP GUIDE (how the project leader uses this app):\n${String(guide).slice(0, 12000)}` : '') + '\n\n' + K.text;
    const first = `data: ${JSON.stringify({ qdocs: K.list, qhow: K.how })}\n\n`;
    let last = { status: 500, text: 'no model answered' };
    for (const model of (lite ? [...MODELS].reverse() : MODELS)) for (const tools of (agent ? [false] : search ? [true, false] : [false])) for (let ti = thinkOk[model] ?? 0; ti < THINK.length; ti++) {
      const body = { system_instruction: { parts: [{ text: sys }] }, contents, generationConfig: { temperature: 0.3, ...THINK[ti] }, ...(agent ? { tools: [{ functionDeclarations: decl }] } : tools ? { tools: [{ google_search: {} }] } : {}) };
      let r: Response;
      const ctl = new AbortController(), tm = setTimeout(() => ctl.abort(), 45000); // give up if Gemini doesn't start answering within 45 s
      try { r = await fetch(`${G}${model}:streamGenerateContent?alt=sse`, { method: 'POST', signal: ctl.signal, headers: { 'content-type': 'application/json', 'x-goog-api-key': KEY }, body: JSON.stringify(body) }); }
      catch (e) { last = { status: 504, text: String(e) }; continue; } finally { clearTimeout(tm); }
      if (r.ok && r.body) { thinkOk[model] = ti; return new Response(pumped(r.body, first), { headers: { ...cors, 'content-type': 'text/event-stream', 'cache-control': 'no-cache', 'x-model': model } }); }
      last = { status: r.status, text: (await r.text()).slice(0, 600) };
      if (r.status === 400 && /thinking/i.test(last.text)) continue; // this model doesn't take that thinking setting: try the next form
      break;
    }
    return json({ error: 'upstream', status: last.status, detail: last.text }, last.status === 429 ? 429 : 502);
  } catch (e) { return json({ error: String(e) }, 500); }
});
