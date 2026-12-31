/* "Ask about bored piles": a chat box answered by Claude on the viewer's own Claude account.
   It works only where the page is opened inside Claude. Elsewhere (GitHub Pages, a local file)
   window.claude does not exist, so the box stays hidden and the dashboard is unaffected. */
{
  'use strict';
  const B = window.BP, $ = s => document.querySelector(s), KEY = 'ikram-ask-v1';
  const esc = window.Charts.esc, r2 = v => isFinite(v) ? +v.toFixed(2) : null;
  const panel = $('#ask'), log = $('#ask-log'), box = $('#ask-q'), send = $('#ask-send'), stop = $('#ask-stop'), open = $('#ask-open'), bar = $('#ask-bar'), msg = $('#ask-msg');
  let sample = null, canTool = false, turns = [], ctl = null, back = null;
  try { const o = JSON.parse(localStorage.getItem(KEY)); if (Array.isArray(o)) turns = o.filter(t => t && (t.role === 'user' || t.role === 'assistant') && typeof t.content === 'string' && t.content).slice(-20); } catch (e) {}
  const keep = () => { try { localStorage.setItem(KEY, JSON.stringify(turns.slice(-20))); } catch (e) {} };

  const M = { meyerhof: 'mey', reese_oneill: 'reo' };
  const result = (m, p) => { const r = B.analyse(m, p), j = B.jkr(m, p), o = { requiredLength_m: r.baseOnly ? 'base resistance alone meets the load' : r2(r.Lreq), lengthProvided_m: p.L, Qs_kN: r2(r.Qs), Qb_kN: r2(r.Qb), Qult_kN: r2(r.Qult), Qallow_kN: r2(r.Qallow), loadOverAllowable_percent: r2(r.util * 100), fs_kPa: r2(r.fs), qb_kPa: r2(r.qb), concreteVolumeAtRequiredLength_m3: r2(r.vol), jkrCheck_requiredLength_m: r2(j.LreqJ), jkrCheck_Qallow_kN: r2(j.QallowJ) }; if (m === 'reo') Object.assign(o, { alpha: r2(r.alpha), Nc: r2(r.Nc), Lc_m: r2(r.Lc) }); o.flags = B.flags(m, p, r).map(f => f.t); return o; };
  const inputs = (m, p) => { const o = {}; B.keys(m, p).forEach(k => { o[k === 'alphaMan' ? 'alpha' : k === 'Zman' ? 'Z' : k] = B.get(p, k); }); return o; };
  const calc = {
    name: 'calculate', description: 'Runs the dashboard calculation engine and returns inputs and results: required length, Qs, Qb, Qult, Qallow, the JKR factor check and flags. Use it for every number you give about a pile design. It does not change what is on screen.',
    inputSchema: { type: 'object', properties: { method: { type: 'string', enum: ['meyerhof', 'reese_oneill'] }, start: { type: 'string', enum: ['current', 'baseline'], description: 'Design to start from. Default current.' }, changes: { type: 'object', description: 'Values to change. Meyerhof: N, or Ns and Nb; Ks, Kb. Reese & O\'Neill: Su, Pa, alpha. Both: D (m), L (length provided, m), Q (kN), FOS.', additionalProperties: { type: 'number' } } }, required: ['method'] },
    execute(a) {
      const m = M[a.method]; if (!m) throw new Error('method must be meyerhof or reese_oneill');
      const s = window.BPState().S[m]; let p = { ...(a.start === 'baseline' ? s.base : s.cur) };
      const allowed = m === 'mey' ? ['N', 'Ns', 'Nb', 'Ks', 'Kb', 'D', 'L', 'Q', 'FOS'] : ['Su', 'Pa', 'alpha', 'D', 'L', 'Q', 'FOS'];
      for (const [k, x] of Object.entries(a.changes || {})) {
        if (!allowed.includes(k)) throw new Error(k + ' is not a parameter of this method. Use: ' + allowed.join(', '));
        const key = k === 'alpha' ? 'alphaMan' : k, v = Number(x), er = B.check(key, v); if (er) throw new Error(k + ': ' + er);
        p = B.set(p, key, v); if (k === 'N') p.split = false; if (k === 'alpha') p.alphaMode = 'manual';
      }
      return { inputs: inputs(m, p), results: result(m, p) };
    }
  };

  function rules() {
    const { S, page } = window.BPState(), d = m => ({ current: { inputs: inputs(m, S[m].cur), results: result(m, S[m].cur) }, baseline: { inputs: inputs(m, S[m].base), requiredLength_m: r2(B.analyse(m, S[m].base).Lreq) } });
    return `You answer questions inside the IKRAM WORKS SDN. BHD. bored pile parametric and sensitivity analysis dashboard. Readers range from beginners to professional engineers.

How to answer:
- Reply in the language and register of the latest question. Casual Malay gets casual Malay.
- Answer first, then the reason. Use simple words and explain any technical term. Keep to about 150 words unless more detail is asked for.
- Topics: bored piles, foundations, soil investigation, and how to use this dashboard. For anything else, say briefly that this box is for bored pile questions.
- ${canTool ? 'Use the calculate tool for any number about a design, including what-if questions. Do not do pile calculations yourself.' : 'Use the results below for numbers. For a what-if, show each step of the formula.'}
- Do not invent clause numbers, code requirements or references. If you are unsure, say so and say what document or person to check.
- This is preliminary analysis. When someone is about to rely on a length or capacity for construction, remind them it needs a professional engineer, borehole data and load tests. Do not repeat this in every answer.
- Format: plain text, short paragraphs, lines starting with "- " for lists, **bold** for key figures. No headings, tables, LaTeX or code blocks.

Methods used:
- Meyerhof (SPT): Qs = Ks N pi D L; Qb = Kb N pi D^2/4. Ks = 2 and Kb = 30 kPa per blow are illustrative starting values, not recommendations.
- Reese & O'Neill (alpha): fs = alpha Su; Lc = L - 1.5 - D; Nc = min(9, 6[1 + 0.2 Z/D]); alpha = 0.55 up to Su/Pa = 1.5, falling to 0.45 at 2.5. These are historical FHWA assumptions, not universal requirements.
- Qallow = (Qs + Qb)/FOS. "Required length" is the minimum L for the applied load. "Length provided" is the L the user chooses.
- JKR check: Qs/2.0 + Qb/3.0. These factors were read from an online excerpt of the JKR Geotechnical Engineering Handbook and need confirming against the official copy.
- "Baseline" is the user's own comparison design, not a JKR standard.
Pages: Overview, Meyerhof Analysis, Reese & O'Neill Analysis, Sensitivity Analysis (which input matters most), Scenario Comparison (baseline, A, B), Engineering Insights, Methodology & References. You cannot change values on screen; tell the user where to change them.

The user is on the page "${page}". Dashboard values now (kN, m, kPa):
${JSON.stringify({ meyerhof: d('mey'), reese_oneill: d('reo') })}

The conversation follows. Answer the last message.`;
  }

  /* bold and bullet lists only; everything is escaped first */
  function render(el, t) {
    let h = '', ul = false; const b = s => esc(s).replace(/\*\*(.+?)\*\*/g, '<b>$1</b>');
    t.split('\n').forEach(l => { const m = /^\s*[-•]\s+(.*)/.exec(l); if (m) { if (!ul) { h += '<ul>'; ul = true; } h += `<li>${b(m[1])}</li>`; } else { if (ul) { h += '</ul>'; ul = false; } if (l.trim()) h += `<p>${b(l)}</p>`; } }); el.innerHTML = h + (ul ? '</ul>' : '');
  }
  function bubble(role, t) { const d = document.createElement('div'); d.className = 'm ' + role; if (role === 'user') d.textContent = t; else render(d, t); log.append(d); return d; }
  const EX = ['Apa beza required length dengan length provided?', 'Kalau diameter tukar ke 1.0 m, berapa panjang pile?', 'Why is base resistance often ignored for bored piles?'];
  function paint() {
    log.innerHTML = ''; $('#ask-clear').hidden = !turns.length;
    if (!turns.length) { const d = document.createElement('div'); d.className = 'ex'; d.innerHTML = '<p>Ask in Malay or English. For example:</p>'; EX.forEach(q => { const b = document.createElement('button'); b.type = 'button'; b.textContent = q; b.onclick = () => ask(q); d.append(b); }); log.append(d); }
    turns.forEach(t => bubble(t.role, t.content)); log.scrollTop = log.scrollHeight;
  }
  const show = f => { back = f || document.activeElement; panel.hidden = false; open.hidden = true; paint(); box.focus(); };
  const hide = () => { panel.hidden = true; open.hidden = !sample; if (back && back.isConnected && !back.closest('[hidden]')) back.focus(); else open.focus(); };
  const COPY = { rate_limited: 'Too many questions just now, or your Claude usage limit has been reached. Try again later.', session_expired: 'Your Claude session has ended. Sign in again, then ask.', refused: 'Claude could not answer that. Try asking it another way.', empty_completion: 'No answer came back. Try a shorter question.', prompt_too_large: 'That question is too long. Shorten it and try again.' };
  const GONE = ['not_granted', 'sampling_disabled', 'not_declared', 'capability_disabled', 'capability_removed'];

  async function ask(q) {
    q = q.trim(); if (!q || ctl || !sample) return;
    msg.textContent = ''; if (!turns.length) log.innerHTML = '';
    turns.push({ role: 'user', content: q }); bubble('user', q); $('#ask-clear').hidden = true; box.value = '';
    const a = bubble('assistant', 'Thinking…'); a.classList.add('wait'); log.scrollTop = log.scrollHeight;
    ctl = new AbortController(); send.hidden = true; stop.hidden = false; let got = '';
    try {
      const opt = { cache: false, signal: ctl.signal, onText: ({ text }) => { const end = log.scrollHeight - log.scrollTop - log.clientHeight < 60; got = text; a.classList.remove('wait'); render(a, text); if (end) log.scrollTop = log.scrollHeight; } }; if (canTool) opt.tools = [calc];
      const res = await sample([{ role: 'user', content: rules() }, ...turns.slice(-13)], opt); got = res.text; render(a, got); if (res.truncated) msg.textContent = 'The answer was cut short. Ask for a smaller part.';
    } catch (e) {
      got = e && e.text || ''; if (got) render(a, got); else a.remove(); const c = e && e.code;
      if (GONE.includes(c)) { msg.textContent = 'Claude is not allowed or not available here, so questions cannot be answered. Reload the page to be asked again.'; box.disabled = send.disabled = true; bar.hidden = true; }
      else if (c !== 'cancelled') msg.textContent = COPY[c] || 'The answer did not come through. Try again.';
      if (!got) { turns.pop(); if (!box.value) box.value = q; }
    }
    a.classList.remove('wait'); if (got) turns.push({ role: 'assistant', content: got }); keep();
    ctl = null; send.hidden = false; stop.hidden = true; $('#ask-clear').hidden = !turns.length; if (!panel.hidden && !box.disabled) box.focus();
  }
  const enter = (el, f) => el.addEventListener('keydown', e => { if (e.key === 'Enter' && !e.shiftKey && !e.isComposing) { e.preventDefault(); f(); } });
  $('#ask-f').onsubmit = e => { e.preventDefault(); ask(box.value); }; enter(box, () => ask(box.value));
  bar.onsubmit = e => { e.preventDefault(); const i = $('#ask-bar-q'), q = i.value; i.value = ''; show(i); ask(q); };
  open.onclick = () => show(open); $('#ask-close').onclick = hide; stop.onclick = () => ctl && ctl.abort();
  $('#ask-clear').onclick = () => { turns = []; keep(); msg.textContent = ''; paint(); box.focus(); };
  panel.addEventListener('keydown', e => { if (e.key === 'Escape') hide(); });

  if (window.claude && window.claude.use) window.claude.use('sample').then(async s => {
    if (!s) return; const l = await s.limits().catch(() => null); canTool = !!(l && l.tools); sample = s; open.hidden = bar.hidden = false;
  }).catch(() => {});
}
