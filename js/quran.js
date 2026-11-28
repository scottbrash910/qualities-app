/* Recitation engine.
   Text  : Quran.com API v4 (Quran Foundation) — Uthmani script, word by word. Never typed by hand.
   Audio : Sheikh Mahmoud Khalil Al-Husary — Quran.com recitation 6 (murattal) and 12 (al-muallim, teaching),
           files served from QuranicAudio.com, with Quran.com's word-level timings used for live highlighting. */
window.Q = window.Q || {};
Q.Quran = (() => {
  const API = 'https://api.quran.com/api/v4/';
  const RECIT = { normal: 6, teacher: 12 };
  const load = (k) => { try { return JSON.parse(localStorage.getItem(k) || '{}'); } catch { return {}; } };
  const store = (k, v) => { try { localStorage.setItem(k, JSON.stringify(v)); } catch {} };
  const tCache = load('q_qtext_v2'), aCache = load('q_qaudio_v2');

  async function text(key) {
    if (tCache[key]) return tCache[key];
    const [s] = key.split(':');
    const [v, ch] = await Promise.all([
      fetch(`${API}verses/by_key/${key}?words=true&word_fields=text_uthmani&fields=text_uthmani,text_imlaei_simple`).then(r => r.json()),
      fetch(`${API}chapters/${s}?language=ar`).then(r => r.json())]);
    const words = v.verse.words.filter(w => w.char_type_name === 'word').map(w => w.text_uthmani);
    const out = { key, n: v.verse.verse_number, uthmani: v.verse.text_uthmani, words, clean: v.verse.text_imlaei_simple, surah: ch.chapter.name_arabic, surahEn: ch.chapter.name_simple };
    tCache[key] = out; store('q_qtext_v2', tCache); return out;
  }
  async function audio(key, teacher) {
    const id = teacher ? RECIT.teacher : RECIT.normal, ck = id + '|' + key;
    if (aCache[ck]) return aCache[ck];
    const j = await fetch(`${API}recitations/${id}/by_ayah/${key}?fields=segments`).then(r => r.json());
    const f = j.audio_files[0]; let url = f.url; if (url.startsWith('//')) url = 'https:' + url; else if (!/^https?:/.test(url)) url = 'https://verses.quran.com/' + url;
    const out = { url, seg: (f.segments || []).map(s => [s[1], s[2], s[3]]) }; // [wordPosition(1-based), startMs, endMs]
    aCache[ck] = out; store('q_qaudio_v2', aCache); return out;
  }

  /* Normalise Arabic so speech-to-text and the verse can be compared fairly */
  const norm = (s) => s.replace(/[ؐ-ًؚ-ٰٟۖ-ۭـ]/g, '')
    .replace(/[أإآٱ]/g, 'ا').replace(/ى/g, 'ي').replace(/ة/g, 'ه').replace(/ؤ/g, 'و').replace(/ئ/g, 'ي')
    .replace(/[^ء-ي\s]/g, ' ').replace(/\s+/g, ' ').trim();
  const words = (s) => norm(s).split(' ').filter(Boolean);
  const lev = (a, b) => { const m = a.length, n = b.length; if (!m || !n) return Math.max(m, n);
    let p = Array.from({ length: n + 1 }, (_, j) => j);
    for (let i = 1; i <= m; i++) { const c = [i]; for (let j = 1; j <= n; j++) c[j] = Math.min(p[j] + 1, c[j - 1] + 1, p[j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1)); p = c; }
    return p[n]; };
  const similar = (a, b) => 1 - lev(a, b) / Math.max(a.length, b.length) >= 0.7 || (a.startsWith('ال') && similar(a.slice(2), b)) || (b.startsWith('ال') && a === b.slice(2));
  function check(verseClean, heard) {
    const v = words(verseClean), h = words(heard); let j = 0;
    return v.map(w => { for (let k = j; k < Math.min(h.length, j + 4); k++) if (similar(w, h[k])) { j = k + 1; return true; } return false; });
  }

  /* Player: list of verse keys; speed, repeat, pause-to-repeat, teaching mode; reports the word being recited */
  function player(onState, onDone, onWord) {
    const a = new Audio(); a.preload = 'auto';
    let list = [], i = 0, rep = 0, opts = { speed: 1, repeat: 1, gap: false, teacher: false }, playing = false, gapT = null, cur = null, raf = 0, lastW = -1;
    const emit = () => onState && onState({ i, rep, playing });
    async function load() { cur = await audio(list[i], opts.teacher); a.src = cur.url; a.playbackRate = opts.speed; a.preservesPitch = true; lastW = -1; }
    const tick = () => { if (!playing || !cur) return; const ms = a.currentTime * 1000; let w = -1;
      for (const [pos, s, e] of cur.seg) if (ms >= s - 40 && ms < e + 40) { w = pos - 1; break; }
      if (w !== lastW) { lastW = w; onWord && onWord(i, w); } raf = requestAnimationFrame(tick); };
    a.addEventListener('play', () => { cancelAnimationFrame(raf); raf = requestAnimationFrame(tick); });
    a.addEventListener('ended', () => {
      onDone && onDone(list[i]); onWord && onWord(i, -1);
      const wait = opts.gap ? Math.max(1500, a.duration * 1000 / opts.speed) : 250;
      gapT = setTimeout(async () => {
        rep++;
        if (rep < opts.repeat) { a.currentTime = 0; a.play(); }
        else if (i < list.length - 1) { i++; rep = 0; await load(); a.play(); }
        else { playing = false; i = 0; rep = 0; await load(); }
        emit();
      }, wait);
    });
    return {
      async set(l) { list = l; i = 0; rep = 0; if (l.length) await load().catch(() => {}); emit(); },
      async opt(o) { const t = 'teacher' in o && o.teacher !== opts.teacher; Object.assign(opts, o); a.playbackRate = opts.speed; if (t && list.length) { await load(); if (playing) a.play(); } },
      async play(at) { clearTimeout(gapT); if (at != null && at !== i) { i = at; rep = 0; await load(); } playing = true; a.play().catch(() => { playing = false; emit(); }); emit(); },
      pause() { playing = false; clearTimeout(gapT); cancelAnimationFrame(raf); a.pause(); onWord && onWord(i, -1); emit(); },
      get playing() { return playing; }
    };
  }

  const SR = window.SpeechRecognition || window.webkitSpeechRecognition;
  function listen(onText, onEnd, onErr) {
    if (!SR) return null;
    let stopped = false, finalT = '', r;
    const start = () => {
      r = new SR(); r.lang = 'ar-SA'; r.continuous = true; r.interimResults = true; r.maxAlternatives = 1;
      r.onresult = (e) => { let interim = ''; for (let k = e.resultIndex; k < e.results.length; k++) { const t = e.results[k][0].transcript; if (e.results[k].isFinal) finalT += ' ' + t; else interim += ' ' + t; } onText((finalT + ' ' + interim).trim()); };
      r.onerror = (e) => { if (e.error === 'no-speech' || e.error === 'aborted') return; stopped = true; onErr && onErr(e.error); };
      r.onend = () => { if (!stopped) { try { start(); } catch { stopped = true; onEnd && onEnd(finalT.trim()); } } else onEnd && onEnd(finalT.trim()); };
      r.start();
    };
    start();
    return { stop() { stopped = true; try { r.stop(); } catch { onEnd && onEnd(finalT.trim()); } } };
  }
  async function recorder() {
    if (!navigator.mediaDevices?.getUserMedia || !window.MediaRecorder) return null;
    const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
    const mr = new MediaRecorder(stream); const chunks = [];
    mr.ondataavailable = e => chunks.push(e.data); mr.start();
    return { stop: () => new Promise(res => { mr.onstop = () => { stream.getTracks().forEach(t => t.stop()); res(new Blob(chunks, { type: mr.mimeType || 'audio/webm' })); }; mr.stop(); }) };
  }
  const firstLetters = (w) => { const m = w.match(/^[^ء-يٱ]*[ء-يٱ][ؐ-ًؚ-ٰٟۖ-ۭ]*/); return (m ? m[0] : w.slice(0, 1)) + '…'; };
  /* Renders any verse from its reference: the real text is always loaded from Quran.com */
  const fill = (el, key, withRef = true) => { el.textContent = '…'; text(key).then(v => { el.innerHTML = ''; const s = document.createElement('span'); s.className = 'qtext'; s.textContent = '﴿' + v.uthmani + '﴾';
    el.append(s); if (withRef) { const r = document.createElement('span'); r.className = 'qref'; r.textContent = ` [${v.surah}: ${Q.num(v.n)}]`; el.append(r); } }).catch(() => { el.textContent = key; }); };
  return { text, audio, player, check, listen, recorder, hasSR: !!SR, words, firstLetters, norm, fill };
})();
