// Supabase Edge Function "ai" — the project leader's assistant (Google Gemini, free tier).
// The Gemini key stays here as a secret (GEMINI_API_KEY); the app never sees it. Only the project leader's session may call it.
const SB_URL = Deno.env.get('SUPABASE_URL')!, SB_ANON = Deno.env.get('SUPABASE_ANON_KEY')!, KEY = Deno.env.get('GEMINI_API_KEY');
const MODELS = (Deno.env.get('GEMINI_MODEL') || 'gemini-flash-latest,gemini-flash-lite-latest').split(',').map(s => s.trim()).filter(Boolean);
const cors = { 'Access-Control-Allow-Origin': '*', 'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type', 'Access-Control-Allow-Methods': 'POST, OPTIONS' };
const json = (o: unknown, status = 200) => new Response(JSON.stringify(o), { status, headers: { ...cors, 'content-type': 'application/json' } });
const SYS = `You are the private assistant of the project leader of «مشروع الصفات والسعادة» (the Virtues & Happiness Project) at Green Land Pré Vert International Schools (GPIS, Egypt), an IB school. Students are 11–15 (MYP). The leader uses you to search, understand, explain, brainstorm, plan and write.
Answer in the language of the question (Arabic by default, warm Modern Standard Arabic; English if asked in English). Be clear, practical and concise; use short headings and bullet points when helpful. When you quote the Quran or Hadith, be exact and name the source; if unsure, say so rather than guess. If web search results are used, mention the sources briefly.`;
Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') return new Response('ok', { headers: cors });
  try {
    const { tok, messages, search, context } = await req.json();
    const ok = await fetch(`${SB_URL}/rest/v1/rpc/q_ai_ok`, { method: 'POST', headers: { apikey: SB_ANON, Authorization: `Bearer ${SB_ANON}`, 'content-type': 'application/json' }, body: JSON.stringify({ tok }) }).then(r => r.json()).catch(() => false);
    if (ok !== true) return json({ error: 'not_allowed' }, 403);
    if (!KEY) return json({ error: 'no_key' }, 500);
    const contents = (messages || []).slice(-24).map((m: { role: string; text: string }) => ({ role: m.role === 'user' ? 'user' : 'model', parts: [{ text: String(m.text || '').slice(0, 30000) }] }));
    const sys = SYS + (context ? `\n\nCurrent project setup (for reference):\n${String(context).slice(0, 6000)}` : '');
    let last = { status: 500, text: 'no model answered' };
    for (const model of MODELS) for (const tools of (search ? [true, false] : [false])) {
      const body = { system_instruction: { parts: [{ text: sys }] }, contents, generationConfig: { temperature: 0.7 }, ...(tools ? { tools: [{ google_search: {} }] } : {}) };
      const r = await fetch(`https://generativelanguage.googleapis.com/v1beta/models/${model}:streamGenerateContent?alt=sse`, { method: 'POST', headers: { 'content-type': 'application/json', 'x-goog-api-key': KEY }, body: JSON.stringify(body) });
      if (r.ok && r.body) return new Response(r.body, { headers: { ...cors, 'content-type': 'text/event-stream', 'cache-control': 'no-cache', 'x-model': model } });
      last = { status: r.status, text: (await r.text()).slice(0, 600) };
    }
    return json({ error: 'upstream', status: last.status, detail: last.text }, last.status === 429 ? 429 : 502);
  } catch (e) { return json({ error: String(e) }, 500); }
});
