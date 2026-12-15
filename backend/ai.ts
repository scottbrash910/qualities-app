// Supabase Edge Function "ai" — the project leader's assistant (Google Gemini, free tier).
// Grounded in the project: it reads the app's content and the extracted project documents (built by the Drive script) on every question,
// answers from them first and cites them as [P] (app content) or [D1], [D2]… (documents). Web search is the fallback.
// The Gemini key stays here as a secret (GEMINI_API_KEY). Only the project leader's session may call it.
const SB_URL = Deno.env.get('SUPABASE_URL')!, SB_ANON = Deno.env.get('SUPABASE_ANON_KEY') || '', KEY = Deno.env.get('GEMINI_API_KEY');
const MODELS = (Deno.env.get('GEMINI_MODEL') || 'gemini-flash-latest,gemini-flash-lite-latest').split(',').map(s => s.trim()).filter(Boolean);
const cors = { 'Access-Control-Allow-Origin': '*', 'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type', 'Access-Control-Allow-Methods': 'POST, OPTIONS' };
const json = (o: unknown, status = 200) => new Response(JSON.stringify(o), { status, headers: { ...cors, 'content-type': 'application/json' } });
const enc = new TextEncoder();
// speed: answer with minimal "thinking" (newer Gemini uses thinkingLevel, older thinkingBudget); remember which form each model accepts
const THINK = [{ thinkingConfig: { thinkingLevel: 'minimal' } }, { thinkingConfig: { thinkingBudget: 0 } }, {}];
const thinkOk: Record<string, number> = {};
const S = (d: string, props: Record<string, unknown> = {}, req: string[] = []) => ({ description: d, parameters: { type: 'object', properties: props, required: req } });
const str = (d: string) => ({ type: 'string', description: d }), num = (d: string) => ({ type: 'number', description: d });
const TOOLS = [
  { name: 'overview', ...S('Live overview of the project: students, completion per group, work waiting for review, recent activity. Shows a dashboard card.') },
  { name: 'find_students', ...S('List students (optionally filtered by name or group) with their progress. Shows a list card.', { query: str('part of a name, Arabic or English (optional)'), group: str('group name (optional)') }) },
  { name: 'student_progress', ...S("One student's full progress: stations done, points, files, personal tasks, last mood. Shows a card.", { student: str('student name (part is fine)') }, ['student']) },
  { name: 'list_stations', ...S('List stations with their open/due dates, optionally for one group. Shows a card.', { group: str('group name, or "shared" (optional)') }) },
  { name: 'pending_reviews', ...S('Submissions waiting for grading. Shows a card with links.') },
  { name: 'add_personal_task', ...S('Create a task that only one student sees (a personal station). Needs the leader to confirm in the app.', { student: str('student name'), title: str('task title (Arabic)'), instructions: str('what the student must do (Arabic)'), due: str('due date YYYY-MM-DD (optional)'), points: num('points, default 10'), upload: { type: 'boolean', description: 'also ask the student to upload a file/photo' } }, ['student', 'title', 'instructions']) },
  { name: 'move_student', ...S('Move a student to another group. Needs confirmation.', { student: str('student name'), group: str('target group name') }, ['student', 'group']) },
  { name: 'move_supervisor', ...S('Move a supervisor to another group (they then follow all its students). Needs confirmation.', { supervisor: str('supervisor name'), group: str('target group name') }, ['supervisor', 'group']) },
  { name: 'set_station_dates', ...S('Set the opening and/or due date of a station. Needs confirmation.', { station: str('station title or number, e.g. "3" or part of its title'), group: str('group of the station, or "shared" (optional)'), opens: str('YYYY-MM-DD (optional)'), due: str('YYYY-MM-DD (optional)') }, ['station']) },
  { name: 'add_group', ...S('Create a new group. Needs confirmation.', { name: str('group name (Arabic)'), english: str('English name (optional)') }, ['name']) },
  { name: 'rename_group', ...S('Rename a group. Needs confirmation.', { group: str('current group name'), name: str('new Arabic name') }, ['group', 'name']) },
  { name: 'open_page', ...S('Give the leader a button that opens a page of the app.', { page: { type: 'string', enum: ['students', 'teams', 'supervisors', 'stations', 'ayat', 'criteria', 'challenges', 'mirrors', 'library', 'review', 'dash'] } }, ['page']) },
  { name: 'web_search', ...S('Search the internet (Google) for current or outside information. Use only when the project knowledge does not cover the question.', { query: str('search query') }, ['query']) },
];
const RULES = `You are the private assistant of the project leader of «مشروع الصفات والسعادة» (the Virtues & Happiness Project) at Green Land Pré Vert International Schools (GPIS, Egypt), an IB school. Students are 11–15 (MYP). The leader uses you to search, understand, explain, brainstorm, plan and write.
GROUNDING RULES
1. First look for the answer in the PROJECT KNOWLEDGE below. When you use it, cite right after the sentence: [P] for the app's own content (stations, criteria, challenges, groups, library), or the document tag such as [D3]. Use only tags that exist below.
2. If the project knowledge does not cover the question, say so in one short line (e.g. «لم أجد هذا في مصادر المشروع») and then answer from general knowledge or web search, making clear which part is not from the project's sources.
3. Never invent quotes, page numbers or sources. Quote Quran and Hadith exactly and name the source; if unsure, say so.
ACTING IN THE APP: you have tools. Use the read tools (overview, find_students, student_progress, list_stations, pending_reviews) to answer questions about the project's live data instead of guessing — the app shows their results as cards, so keep your own text short after a card. When the leader asks to do something a tool can do, call the tool (the app asks her to confirm changes). When she asks HOW to do something in the app, explain briefly from the APP GUIDE and offer to do it for her (e.g. «هل تريدني أن أضيفها الآن؟»). Never claim a change was made unless the tool result says ok. For outside information call web_search and cite what it returns.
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
// retrieval: documents are split into short passages; only the passages that match the conversation are sent (keeps every request small and fast)
const norm = (x: string) => x.toLowerCase().replace(/[ً-ْـ]/g, '').replace(/[أإآ]/g, 'ا').replace(/ى/g, 'ي').replace(/ة/g, 'ه');
const STOP = new Set(['في', 'من', 'على', 'الى', 'عن', 'ما', 'هل', 'او', 'ثم', 'كيف', 'هذا', 'هذه', 'التي', 'الذي', 'مع', 'كل', 'لا', 'ان', 'the', 'and', 'for', 'what', 'how', 'with', 'that', 'this', 'are', 'from']);
const words = (x: string) => norm(x).split(/[^\p{L}\p{N}]+/u).map(w => w.replace(/^(وال|بال|فال|كال|لل|ال)/, '')).filter(w => w.length > 2 && !STOP.has(w));
function knowledge(kb: { content?: Record<string, unknown>; docs?: { title: string; url?: string; text?: string }[] }, query: string) {
  const c = (kb.content || {}) as Record<string, any>, docs = (kb.docs || []).filter(d => d && d.title);
  const teams = c.teams || [{ id: 'experts', ar: 'خبراء الإحسان' }, { id: 'ambassadors', ar: 'سفراء الإحسان' }, { id: 'action', ar: 'إحسان الإحسان' }];
  const tname = (id: string) => id === 'shared' ? 'المحطات المشتركة' : (teams.find((t: any) => t.id === id)?.ar || id);
  const stations = (c.content || []).filter((s: any) => !String(s.track || '').startsWith('p:')).map((s: any) => ({ track: tname(s.track), n: s.n, title: s.ar, goals: s.goalsAr, opens: s.opens || undefined, due: s.due || undefined, points: s.points,
    steps: (s.steps || []).map((st: any) => ({ type: st.t, text: st.ar, options: st.opts?.map((o: any) => o?.[0]).filter(Boolean), correct: st.opts ? st.ok : undefined, link: st.url })) }));
  const app = { groups: teams.map((t: any) => ({ name: t.ar, en: t.en, focus: t.focusAr, mission: t.missionAr })), stations, criteria: c.criteria, challenges: c.challenges, selfAssessmentRounds: c.saRounds, library: c.library, verses: c.ayat };
  const q = new Set(words(query)); const chunks: { d: number; t: string; s: number }[] = [];
  docs.forEach((d, i) => { const t = String(d.text || ''); if (!t) return;
    if (t.length <= 12000) { chunks.push({ d: i, t, s: 0.5 }); return; } // short documents (policies, challenges) always go whole — they may be in another language than the question
    for (let k = 0; k < t.length; k += 1300) { const piece = t.slice(Math.max(0, k - 150), k + 1450), ws = words(piece); let sc = 0; const seen = new Set<string>();
      ws.forEach(w => { if (q.has(w) && !seen.has(w)) { seen.add(w); sc += 1; } }); if (sc) chunks.push({ d: i, t: piece, s: sc + seen.size * 0.2 }); } });
  const picked: typeof chunks = []; let room = 20000;
  chunks.sort((a, b) => b.s - a.s).forEach(ch => { if (ch.s === 0.5) picked.push(ch); else if (room > 0) { picked.push(ch); room -= ch.t.length; } });
  const byDoc = docs.map((d, i) => { const ps = picked.filter(p => p.d === i).map(p => p.t); return `[D${i + 1}] DOCUMENT: ${d.title}${d.url ? ' — ' + d.url : ''}${ps.length ? '\n' + ps.join('\n…\n') : d.text ? '\n(not relevant to this question — ask about it to read it)' : '\n(title only — no text could be extracted)'}`; });
  return { text: `PROJECT KNOWLEDGE\n\n[P] PROJECT APP CONTENT (JSON):\n${JSON.stringify(app).slice(0, 60000)}\n\n---\n\nPROJECT DOCUMENTS (the passages most relevant to the conversation):\n\n${byDoc.join('\n\n---\n\n')}`, list: docs.map((d, i) => ({ id: 'D' + (i + 1), title: d.title, url: d.url || '' })) };
}
Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') return new Response('ok', { headers: cors });
  try {
    const { tok, messages, contents: raw, search, guide, mode, query, lite } = await req.json(), anon = req.headers.get('apikey') || SB_ANON;
    const kb = await fetch(`${SB_URL}/rest/v1/rpc/q_ai_kb`, { method: 'POST', signal: AbortSignal.timeout(10000), headers: { apikey: anon, Authorization: `Bearer ${anon}`, 'content-type': 'application/json' }, body: JSON.stringify({ tok }) }).then(r => r.ok ? r.json() : null).catch(() => null);
    if (!kb) return json({ error: 'not_allowed' }, 403);
    if (!KEY) return json({ error: 'no_key' }, 500);
    if (mode === 'search') { // web search for the agent's web_search tool: one grounded answer, not streamed
      for (const model of MODELS) { const r = await fetch(`https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent`, { method: 'POST', signal: AbortSignal.timeout(40000), headers: { 'content-type': 'application/json', 'x-goog-api-key': KEY },
          body: JSON.stringify({ contents: [{ role: 'user', parts: [{ text: `Search the web and summarise the most relevant, up-to-date facts for: ${String(query || '').slice(0, 500)}. Keep it under 200 words.` }] }], tools: [{ google_search: {} }] }) }).catch(() => null);
        if (r?.ok) { const d = await r.json(), c = d.candidates?.[0]; return json({ text: (c?.content?.parts || []).map((p: any) => p.text || '').join(''), sources: (c?.groundingMetadata?.groundingChunks || []).map((g: any) => g.web).filter(Boolean).map((w: any) => ({ uri: w.uri, title: w.title || w.uri })) }); } }
      return json({ error: 'search_failed' }, 502);
    }
    const convo = Array.isArray(raw) ? raw : (messages || []).map((m: any) => ({ role: m.role, parts: [{ text: m.text }] }));
    const asked = convo.filter((m: any) => m.role === 'user').flatMap((m: any) => (m.parts || []).map((p: any) => p.text || '')).filter(Boolean).slice(-2).join(' ');
    const K = knowledge(kb, asked);
    const contents = Array.isArray(raw) && raw.length ? raw.slice(-40) : (messages || []).slice(-24).map((m: { role: string; text: string }) => ({ role: m.role === 'user' ? 'user' : 'model', parts: [{ text: String(m.text || '').slice(0, 30000) }] }));
    const agent = Array.isArray(raw) && raw.length > 0, sys = RULES + (guide ? `\n\nAPP GUIDE (how the project leader uses this app):\n${String(guide).slice(0, 12000)}` : '') + '\n\n' + K.text;
    const first = `data: ${JSON.stringify({ qdocs: K.list })}\n\n`;
    let last = { status: 500, text: 'no model answered' };
    for (const model of (lite ? [...MODELS].reverse() : MODELS)) for (const tools of (agent ? [false] : search ? [true, false] : [false])) for (let ti = thinkOk[model] ?? 0; ti < THINK.length; ti++) {
      const body = { system_instruction: { parts: [{ text: sys }] }, contents, generationConfig: { temperature: 0.4, ...THINK[ti] }, ...(agent ? { tools: [{ functionDeclarations: TOOLS }] } : tools ? { tools: [{ google_search: {} }] } : {}) };
      let r: Response;
      const ctl = new AbortController(), tm = setTimeout(() => ctl.abort(), 45000); // give up if Gemini doesn't start answering within 45 s
      try { r = await fetch(`https://generativelanguage.googleapis.com/v1beta/models/${model}:streamGenerateContent?alt=sse`, { method: 'POST', signal: ctl.signal, headers: { 'content-type': 'application/json', 'x-goog-api-key': KEY }, body: JSON.stringify(body) }); }
      catch (e) { last = { status: 504, text: String(e) }; continue; } finally { clearTimeout(tm); }
      if (r.ok && r.body) { thinkOk[model] = ti; return new Response(pumped(r.body, first), { headers: { ...cors, 'content-type': 'text/event-stream', 'cache-control': 'no-cache', 'x-model': model } }); }
      last = { status: r.status, text: (await r.text()).slice(0, 600) };
      if (r.status === 400 && /thinking/i.test(last.text)) continue; // this model doesn't take that thinking setting: try the next form
      break;
    }
    return json({ error: 'upstream', status: last.status, detail: last.text }, last.status === 429 ? 429 : 502);
  } catch (e) { return json({ error: String(e) }, 500); }
});
