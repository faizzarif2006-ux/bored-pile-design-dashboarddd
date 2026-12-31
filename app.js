/* Dashboard state, pages, insights and export. All numbers come from engine.js. */
{
  'use strict';
  const B = window.BP, { fmt, esc, card } = window.Charts, P = B.PARAMS, $ = (s, r = document) => r.querySelector(s), $$ = (s, r = document) => [...r.querySelectorAll(s)];
  const COL = { cur: '#0b2545', base: '#8fa3bb', shaft: '#0aa0b8', toe: '#1f5fbf', A: '#0b2545', B: '#0aa0b8' };
  const OUT = { Lreq: { n: 'Required pile length', s: 'required length', u: 'm', d: 2 }, Qs: { n: 'Shaft resistance', s: 'shaft resistance', u: 'kN', d: 0 }, Qb: { n: 'Base resistance', s: 'base resistance', u: 'kN', d: 0 }, Qult: { n: 'Ultimate capacity', s: 'ultimate capacity', u: 'kN', d: 0 }, Qallow: { n: 'Allowable capacity', s: 'allowable capacity', u: 'kN', d: 0 } };
  const UL = { N: 'blows/300 mm', Ns: 'blows/300 mm', Nb: 'blows/300 mm', FOS: 'no unit', alphaMan: 'no unit' }, ul = k => UL[k] || P[k].unit, SLOT = { base: 'Baseline', A: 'Scenario A', B: 'Scenario B' }, PAGE = { mey: 'meyerhof', reo: 'reese-oneill' };
  const KEY = 'ikram-bored-pile-v1', D = m => ({ ...B.METHODS[m].defaults });
  const fresh = m => { const b = D(m); return m === 'mey' ? { base: b, cur: { ...b, N: 30 }, A: { ...b, N: 30 }, B: { ...b, N: 30, D: 1 }, focus: 'N', out: 'Lreq' } : { base: b, cur: { ...b, Su: 150 }, A: { ...b, Su: 150 }, B: { ...b, D: 1 }, focus: 'Su', out: 'Lreq' }; };
  let S = { mey: fresh('mey'), reo: fresh('reo'), sens: { m: 'mey', out: 'Lreq', pct: 20 }, scen: 'mey', ins: 'mey', lib: [] };

  /* ---------- helpers ---------- */
  const an = (m, p) => B.analyse(m, p);
  /* shortest clean display of a parameter value, with its unit */
  const val = (k, v) => { const x = +(+v).toFixed(2), d = k === 'D' ? 2 : (String(x).split('.')[1] || '').length; return fmt(x, d) + (P[k].unit ? ' ' + P[k].unit : ''); };
  const sg = (v, d) => (Math.abs(v) < .5 * 10 ** -d ? '' : v < 0 ? '−' : '+') + fmt(Math.abs(v), d);
  const pct = (a, b) => b ? (a / b - 1) * 100 : NaN, sp = (a, b) => isFinite(pct(a, b)) ? sg(pct(a, b), 1) + '%' : 'n/a';
  const trim = (k, v) => +(+v).toFixed(4);
  function diff(m, a, b) { /* parameters that differ between two designs */
    const ks = m === 'mey' ? (a.split || b.split ? ['Ns', 'Nb'] : ['N']).concat(['Ks', 'Kb', 'D', 'L', 'Q', 'FOS']) : ['Su', 'Pa', 'alphaMan', 'Zman', 'D', 'L', 'Q', 'FOS'];
    return ks.filter(k => { if (k === 'alphaMan') return a.alphaMode !== b.alphaMode || (a.alphaMode === 'manual' && a[k] !== b[k]); if (k === 'Zman') return a.zMode !== b.zMode || (a.zMode === 'manual' && a[k] !== b[k]); return B.get(a, k) !== B.get(b, k); });
  }
  function take(p, k, from) { const q = B.set(p, k, B.get(from, k)); if (k === 'alphaMan') q.alphaMode = from.alphaMode; if (k === 'Zman') q.zMode = from.zMode; return q; }
  const vtxt = (k, p) => k === 'alphaMan' && p.alphaMode !== 'manual' ? 'automatic' : k === 'Zman' && p.zMode !== 'manual' ? 'equal to L' : val(k, B.get(p, k));
  const nm = k => ({ N: 'SPT N', Ns: 'shaft SPT N', Nb: 'base SPT N', Ks: 'the shaft coefficient Ks', Kb: 'the base coefficient Kb', Su: 'undrained shear strength', Pa: 'atmospheric pressure', alphaMan: 'the adhesion factor', Zman: 'the penetration depth', D: 'pile diameter', L: 'the length provided', Q: 'the applied load', FOS: 'the factor of safety', fA: 'the adhesion factor α', fNc: 'the end-bearing factor Nc' }[k]);
  const list = a => a.length > 1 ? a.slice(0, -1).join(', ') + ' and ' + a[a.length - 1] : a[0], cap = s => s[0].toUpperCase() + s.slice(1), lead = p => p.split ? 'Ns' : 'N';
  function pile(name, m, p, basis) {
    const r = an(m, p), L = basis === 'req' ? r.Lreq : p.L, c = B.capacity(m, p, L);
    return { name, D: p.D, L, fs: c.fs, qb: c.qb, top: m === 'reo' ? 1.5 : 0, bot: m === 'reo' ? p.D : 0, Qs: c.Qs, Qb: c.Qb, vol: c.Ab * L };
  }

  let saveT; const persist = () => { clearTimeout(saveT); saveT = setTimeout(() => { try { localStorage.setItem(KEY, JSON.stringify(S)); } catch (e) {} }, 250); };
  function restore(o) { /* accept only valid values from earlier saves */
    const okP = (m, x) => { const d = D(m); if (!x || typeof x !== 'object') return null; for (const k in d) if (k in P) { if (!B.check(k, x[k])) d[k] = x[k]; } if (m === 'mey') d.split = x.split === true; else { d.alphaMode = x.alphaMode === 'manual' ? 'manual' : 'auto'; d.zMode = x.zMode === 'manual' ? 'manual' : 'auto'; } return d; };
    if (!o || typeof o !== 'object') return;
    ['mey', 'reo'].forEach(m => { if (o[m]) { ['base', 'cur', 'A', 'B'].forEach(s => { S[m][s] = okP(m, o[m][s]) || S[m][s]; }); if (P[o[m].focus]) S[m].focus = o[m].focus; if (OUT[o[m].out]) S[m].out = o[m].out; } });
    const M = x => x === 'reo' ? 'reo' : 'mey'; if (o.sens) S.sens = { m: M(o.sens.m), out: OUT[o.sens.out] ? o.sens.out : 'Lreq', pct: [10, 20, 30].includes(o.sens.pct) ? o.sens.pct : 20 };
    S.scen = M(o.scen); S.ins = M(o.ins);
    if (Array.isArray(o.lib)) S.lib = o.lib.slice(0, 50).filter(x => x && B.METHODS[x.m]).map(x => ({ name: String(x.name).slice(0, 60), m: x.m, p: okP(x.m, x.p) || D(x.m) }));
  }
  let undoS = null, toastT;
  function toast(t, undo) { const e = $('#toast'); e.textContent = t; if (undo) { const b = document.createElement('button'); b.type = 'button'; b.textContent = 'Undo'; b.onclick = () => { S = undoS; e.hidden = true; rebuild(); }; e.append(b); } e.hidden = false; clearTimeout(toastT); toastT = setTimeout(() => { e.hidden = true; }, 6000); }
  const mark = () => { undoS = structuredClone(S); };

  /* ---------- charts ---------- */
  const lim = (k, ps) => { /* chart range: slider range, widened or tightened around the designs shown */
    const vs = ps.map(p => B.get(p, k)); let lo = P[k].min, hi = P[k].max;
    if (k === 'Q') { lo = 0.2 * Math.min(...vs); hi = 2.5 * Math.max(...vs); } if (k === 'D') hi = Math.max(1.6, 1.4 * Math.max(...vs)); if (k === 'L') hi = 1.6 * Math.max(...vs);
    if (k === 'Kb') hi = Math.max(80, 1.4 * Math.max(...vs)); if (k === 'Zman') hi = Math.max(10, 1.5 * Math.max(...vs));
    return [Math.max(P[k].hmin, Math.min(lo, ...vs)), Math.min(P[k].hmax, Math.max(hi, ...vs))];
  };
  const xl = k => P[k].name + (P[k].unit ? ', ' + P[k].unit : ''), xd = k => P[k].dec;
  const howTo = (k, x, y, O, p, out) => `How to read: pick a value along the bottom, go up to the dark line, then read the number on the left. Now, ${k === 'FOS' ? 'a factor of safety' : nm(k).replace(/^the /, '')} of ${val(k, x)} gives ${out === 'Lreq' ? 'a required length' : O.s} of ${fmt(y, O.d)} ${O.u}.`;
  function study(host, m, k, out, title, h) { /* one parameter against one output, baseline and current */
    const s = S[m], [lo, hi] = lim(k, [s.base, s.cur]), c = B.sweep(m, s.cur, k, lo, hi, 80), b = B.sweep(m, s.base, k, lo, hi, 80), O = OUT[out], same = !diff(m, s.base, s.cur).length;
    const rc = an(m, s.cur)[out], rb = an(m, s.base)[out], xc = B.get(s.cur, k), xb = B.get(s.base, k);
    const line = (n, a, col, w) => ({ name: n, color: col, w, ys: a.map(q => q.r[out]) });
    const others = diff(m, s.base, s.cur).filter(q => q !== k && !(out === 'Lreq' && q === 'L')).length;
    card(host, { title, sub: 'Only this parameter changes. Everything else stays the same.', h, how: howTo(k, xc, rc, O, s.cur, out), x: { label: xl(k), min: lo, max: hi, dec: Math.max(1, xd(k)) }, y: { label: O.n + ', ' + O.u, dec: O.d, cap: out === 'Lreq' ? Math.max(20, 2.4 * Math.max(rc, rb)) : 0 }, xs: c.map(q => q.x),
      lines: (others ? [line('Baseline inputs', b, COL.base, 2)] : []).concat([line(others ? 'Current inputs' : O.n, c, COL.cur, 2.5)]),
      dots: same || xc === xb && !others ? [{ name: 'Current ' + fmt(rc, O.d) + ' ' + O.u, x: xc, y: rc, color: COL.cur }] : [{ name: 'Current ' + fmt(rc, O.d) + ' ' + O.u, x: xc, y: rc, color: COL.cur }, { name: 'Baseline ' + fmt(rb, O.d) + ' ' + O.u, x: xb, y: rb, color: COL.base }] });
  }
  function capChart(host, m, k) { /* resistance components against D or L */
    const p = S[m].cur, r = an(m, p), [lo, hi] = lim(k, [p, S[m].base]), top = k === 'L' ? Math.min(P.L.hmax, Math.max(hi, 1.2 * r.Lreq)) : hi, c = B.sweep(m, p, k, k === 'L' ? 1 : lo, top, 80);
    card(host, { title: (k === 'D' ? 'Pile diameter' : 'Pile length') + ' vs. bearing capacity', sub: k === 'D' ? 'At the length provided, ' + fmt(p.L, 2) + ' m.' : 'At the current diameter, ' + fmt(p.D, 2) + ' m.', x: { label: k === 'D' ? 'Pile diameter, m' : 'Pile length, m', min: k === 'L' ? 1 : lo, max: top, dec: 2 }, y: { label: 'Capacity, kN', dec: 0 }, xs: c.map(q => q.x), h: 300, how: `How to read: the coloured area is everything the soil can resist. The dark line is the safe part, after dividing by the factor of safety. The dark line must be above the dashed load line. Now it is ${fmt(r.Qallow)} kN against ${fmt(p.Q)} kN, so the pile is ${r.Qallow >= p.Q ? 'long enough' : 'not long enough'}.`,
      areas: [{ name: 'Base resistance', color: COL.toe, lo: c.map(() => 0), hi: c.map(q => q.r.Qb) }, { name: 'Shaft resistance', color: COL.shaft, lo: c.map(q => q.r.Qb), hi: c.map(q => q.r.Qult) }],
      lines: [{ name: 'Allowable capacity', color: COL.cur, w: 2.5, ys: c.map(q => q.r.Qallow) }], dots: [{ name: '', x: B.get(p, k), y: r.Qallow, color: COL.cur }],
      refs: [{ y: p.Q, label: 'Applied load ' + fmt(p.Q) + ' kN' }].concat(k === 'L' && !r.baseOnly ? [{ x: r.Lreq, label: 'Required ' + fmt(r.Lreq, 2) + ' m' }] : []) });
  }

  /* ---------- explanations, written from recalculated values ---------- */
  const WHY = {
    N: 'A higher N raises both unit shaft and unit base resistance, so less shaft area is needed for the same load.', Ns: 'A higher shaft N raises the resistance gained from every metre of pile.', Nb: 'A higher base N raises end bearing only, leaving less load for the shaft.',
    Ks: 'Ks sets how much shaft resistance each blow count is worth, so it scales every metre of shaft.', Kb: 'Kb affects end bearing only, which is a small share of the total for a long pile.', Su: 'A higher Su raises shaft adhesion and end bearing together.', Pa: 'Pa only enters through the ratio Su/Pa, which sets the adhesion factor.',
    alphaMan: 'α converts soil strength into shaft adhesion, so it scales the shaft resistance directly.', Zman: 'Z affects the result only through Nc, which stops rising at Z/D = 2.5.', D: 'Shaft area grows with D and base area grows with D².', L: 'Extra length adds shaft area. It does not change how much length the load requires.', Q: 'The pile has to develop Q × FOS, so extra load must be matched by extra shaft.', FOS: 'A larger margin means the pile must develop more ultimate capacity for the same load.' };
  function explain(m, k, out) {
    const p = S[m].cur, O = OUT[out], v0 = B.get(p, k), i = P[k].inc, v1 = v0 + i, v2 = v0 + 2 * i, f = v => an(m, B.set(p, k, v)), a = f(v0), b = f(v1), c = f(v2), d1 = b[out] - a[out], d2 = c[out] - b[out], tiny = 10 ** -O.d / 2;
    if (out === 'Lreq' && a.baseOnly) return 'Base resistance alone meets the demand here, so changing this parameter has no useful effect on length. Increase the load or reduce the diameter to study it.';
    let t = `Increasing ${nm(k)} from ${val(k, v0)} to ${val(k, v1)} `;
    if (Math.abs(d1) < tiny) { t += `leaves the ${O.s} unchanged at ${fmt(a[out], O.d)} ${O.u}. `; if (k === 'Pa') return t + WHY.Pa + (p.alphaMode === 'manual' ? ' α is set manually, so Pa has no role.' : ` At Su/Pa = ${fmt(p.Su / p.Pa, 2)}, α stays at ${fmt(a.alpha, 2)}.`); if (k === 'L') return t + WHY.L; if (k === 'Zman') return t + WHY.Zman; if (k === 'Q' || k === 'FOS') return t + 'Resistance depends on the ground and the pile, not on the demand.'; return t + 'It does not enter this output.'; }
    t += `${d1 < 0 ? 'reduces' : 'increases'} the ${O.s} from ${fmt(a[out], O.d)} to ${fmt(b[out], O.d)} ${O.u} (${sp(b[out], a[out])}). `;
    if (out === 'Lreq') t += WHY[k];
    if (Math.sign(d1) === Math.sign(d2) && Math.abs(d2) < Math.abs(d1) * .97) t += ` The next equal step changes it by only ${fmt(Math.abs(d2), O.d)} ${O.u}, so returns diminish.`;
    else if (Math.abs(d2 / d1 - 1) <= .03) t += ' The effect is close to linear in this range.';
    if (k === 'Su' && p.alphaMode !== 'manual' && b.alpha < a.alpha - 1e-9) t += ` Part of the gain is lost because α falls from ${fmt(a.alpha, 3)} to ${fmt(b.alpha, 3)} once Su/Pa passes 1.5.`;
    return t;
  }

  /* ---------- analysis pages ---------- */
  const parRow = (m, k) => { const q = P[k], id = m + '-' + k; return `<div class="par" data-k="${k}"><div class="r1"><label for="${id}">${q.name}, <span>${q.sym}</span> <small>(${ul(k)})</small></label><div class="num"><input id="${id}" type="number" inputmode="decimal" step="any" min="${q.hmin}" max="${q.hmax}" aria-describedby="${id}-e">${''}</div></div><input type="range" id="${id}-r" min="${q.min}" max="${q.max}" step="${q.step}" aria-label="${q.name} slider"><p class="err" id="${id}-e" role="alert"></p><div class="bl"><span></span><button type="button" data-focus="${k}">Plot this</button></div></div>`; };
  function buildAn(m) {
    const s = S[m], p = s.cur, h = $(`#p-${PAGE[m]}`), mey = m === 'mey', open = matchMedia('(min-width:961px)').matches ? 'open' : '';
    const wasOpen = $('details.ctl', h); const att = wasOpen ? (wasOpen.open ? 'open' : '') : open;
    h.innerHTML = `<div class="wrap"><div class="phead"><div><h1>${mey ? 'Meyerhof analysis' : 'Reese &amp; O’Neill analysis'}</h1><p>${mey ? 'SPT-based capacity. Shaft and base resistance scale directly with N.' : 'Alpha method for cohesive soil. α, N<sub>c</sub> and L<sub>c</sub> are derived, using historical FHWA assumptions.'}</p></div><div class="acts"><button type="button" class="btn solid2" data-a="save">Save scenario</button><button type="button" class="btn line2" data-a="base">Set as baseline</button><button type="button" class="btn line2" data-a="reset">Reset parameters</button><button type="button" class="btn line2" data-csv="${m}">Export CSV</button></div></div>
    <div class="an"><p class="help"><b>How to use this page.</b> Change a value under Parameters and every result updates. “Baseline” is the design you compare against, not a JKR standard. “Set as baseline” makes the values on screen the new comparison point, and “Reset parameters” brings back the starting values.</p><details class="ctl" ${att}><summary>Parameters</summary>${B.keys(m, p).map(k => parRow(m, k)).join('')}
      ${mey ? `<label class="chk"><input type="checkbox" id="mey-split" ${p.split ? 'checked' : ''}> Separate N for shaft and base</label>` : `<label class="chk"><input type="checkbox" id="reo-am" ${p.alphaMode === 'manual' ? 'checked' : ''}> Set α manually</label><label class="chk"><input type="checkbox" id="reo-zm" ${p.zMode === 'manual' ? 'checked' : ''}> Set Z manually (otherwise Z = L)</label>`}
      <button type="button" class="btn line2" data-a="fit">Set length to required length</button></details>
    <div><dl class="res"></dl><div class="der"></div><p class="jkr"></p><ul class="flags"></ul>
      <div class="inv"><div class="filters"><label>Change<select id="${m}-focus"></select></label><label>and watch<select id="${m}-out">${Object.entries(OUT).map(([k, o]) => `<option value="${k}">${o.n}</option>`).join('')}</select></label></div><div class="main"></div><div class="invslide"><label for="${m}-inv"></label><input type="range" id="${m}-inv"><output></output></div><p class="why"></p></div>
      <h2>Original and modified pile</h2><div class="slot dark" data-slot="${PAGE[m]}"></div>
      <div class="gridc">${(mey ? ['N'] : ['Su']).concat(['cD', 'cL', 'FOS', 'Q']).map(k => `<div data-c="${k}"></div>`).join('')}</div></div></div></div>`;
  }
  function setRange(e, k, v) { e.min = Math.min(P[k].min, v); e.max = Math.max(P[k].max, v); e.step = P[k].step; if (document.activeElement !== e || +e.value !== v) e.value = v; e.style.setProperty('--p', Math.max(0, Math.min(100, (v - e.min) / (e.max - e.min) * 100)) + '%'); }
  function drawAn(m) {
    const h = $(`#p-${PAGE[m]}`), s = S[m], p = s.cur, r = an(m, p), b = an(m, s.base), ks = B.keys(m, p); if (!ks.includes(s.focus)) s.focus = m === 'mey' ? lead(p) : 'Su';
    const ch = diff(m, s.base, p);
    ks.forEach(k => { const v = B.get(p, k), i = $(`#${m}-${k}`), row = i.closest('.par'); if (document.activeElement !== i) { i.value = trim(k, v); i.removeAttribute('aria-invalid'); $('.err', row).textContent = ''; } setRange($(`#${m}-${k}-r`), k, v); $('.bl span', row).textContent = ch.includes(k) ? 'Baseline: ' + vtxt(k, s.base) : ''; $('.bl button', row).setAttribute('aria-pressed', k === s.focus); });
    const cell = (n, k) => `<div><dt>${n}</dt><dd>${fmt(r[k])} kN${ch.length ? `<small>${sp(r[k], b[k])}</small>` : ''}</dd></div>`;
    $('.res', h).innerHTML = `<div class="big"><dt>Required pile length</dt><dd>${r.baseOnly ? 'Base only' : fmt(r.Lreq, 2) + ' m'}<small>${!ch.length ? 'Same as baseline' : r.baseOnly || b.baseOnly ? 'Baseline ' + fmt(b.Lreq, 2) + ' m' : `${sg(r.Lreq - b.Lreq, 2)} m (${sp(r.Lreq, b.Lreq)}) from baseline ${fmt(b.Lreq, 2)} m`}</small></dd></div>` + cell('Shaft resistance', 'Qs') + cell('Base resistance', 'Qb') + cell('Ultimate capacity', 'Qult') + cell('Allowable capacity', 'Qallow');
    const dv = (n, v) => `<span><span class="v">${n}</span> = <b>${v}</b></span>`;
    $('.der', h).innerHTML = (m === 'reo' ? dv('α', fmt(r.alpha, 3)) + dv('N<sub>c</sub>', fmt(r.Nc, 2) + (r.Nc >= 9 ? ' (at limit)' : '')) + dv('L<sub>c</sub>', fmt(r.Lc, 2) + ' m') : '') + dv('f<sub>s</sub>', fmt(r.fs, 1) + ' kPa') + dv('q<sub>b</sub>', fmt(r.qb) + ' kPa') + `<span>Load / allowable <b>${fmt(r.util * 100)}%</b></span><span>Resistances at length provided, <b>${fmt(p.L, 2)} m</b></span>`;
    $('.flags', h).innerHTML = B.flags(m, p, r).map(f => `<li class="${f.lvl}"><b>${f.lvl === 'warn' ? 'Check:' : 'Note:'}</b>${esc(f.t)}</li>`).join('');
    const j = B.jkr(m, p); $('.jkr', h).innerHTML = `<b>Check with JKR safety factors</b> (2.0 on shaft, 3.0 on base): ${j.LreqJ ? `required length <b>${fmt(j.LreqJ, 2)} m</b>` : 'base resistance alone meets the load'}. At ${fmt(p.L, 2)} m provided, allowable capacity is <b>${fmt(j.QallowJ)} kN</b>, which is ${j.QallowJ >= p.Q ? 'enough' : '<b>not enough</b>'} for the ${fmt(p.Q)} kN load.${!r.baseOnly && j.LreqJ ? ` The global factor of ${fmt(p.FOS, 2)} used on this page gives the ${r.Lreq >= j.LreqJ ? 'longer, more cautious' : 'shorter'} length.` : ''}`;
    const fo = $(`#${m}-focus`); fo.innerHTML = ks.map(k => `<option value="${k}">${P[k].name}</option>`).join(''); fo.value = s.focus; $(`#${m}-out`).value = s.out;
    study($('.main', h), m, s.focus, s.out, P[s.focus].name + ' vs. ' + OUT[s.out].s, 340);
    const iv = $(`#${m}-inv`), v = B.get(p, s.focus); setRange(iv, s.focus, v); $('.invslide label', h).textContent = P[s.focus].name; $('.invslide output', h).textContent = val(s.focus, v);
    $('.why', h).textContent = explain(m, s.focus, s.out);
    $$('[data-c]', h).forEach(c => { const k = c.dataset.c; c.hidden = s.out === 'Lreq' && (k === s.focus || k === 'N' && s.focus === 'Ns'); if (c.hidden) return; /* already shown above */ if (k === 'cD' || k === 'cL') capChart(c, m, k[1]); else { const kk = k === 'N' ? lead(p) : k; study(c, m, kk, 'Lreq', { N: 'SPT N-value', Ns: 'Shaft SPT N-value', Su: 'Undrained shear strength', FOS: 'Factor of safety', Q: 'Applied load' }[kk] + ' vs. required pile length', 300); } });
  }
  function sayPair(m, basis) { /* why the two piles look the same or different */
    const s = S[m], ch = diff(m, s.base, s.cur), a = pile('', m, s.base, basis), c = pile('', m, s.cur, basis), d = c.L - a.L;
    if (!ch.length) return 'Both piles are the same because nothing has been changed yet. Original is the baseline design; Modified follows your sliders. Change any parameter and the right-hand pile will change.';
    const t = list(ch.slice(0, 3).map(k => `${nm(k).replace(/^the /, '')} from ${vtxt(k, s.base)} to ${vtxt(k, s.cur)}`)) + (ch.length > 3 ? ' and other values' : '');
    return `Original is the baseline design. Modified is the same pile after changing ${t}. ` + (Math.abs(d) < .005 ? 'That change does not affect the length shown, so both piles have the same length.' : `${basis === 'req' ? 'It now needs' : 'It has'} ${fmt(Math.abs(d), 2)} m ${d < 0 ? 'less' : 'more'} length${basis === 'req' ? ' to carry its load safely' : ''}.`);
  }
  const pair = m => b => [pile('Original', m, S[m].base, b), pile('Modified', m, S[m].cur, b)];

  /* ---------- overview ---------- */
  function finding(m) {
    const s = S[m], a = an(m, s.base), r = an(m, s.cur), ch = diff(m, s.base, s.cur).filter(k => k !== 'L'), d = r.Lreq - a.Lreq;
    if (r.baseOnly || a.baseOnly) return 'Base resistance alone meets this load on paper';
    if (!ch.length) return m === 'mey' ? `At N = ${val(lead(s.cur), B.get(s.cur, lead(s.cur)))}, the pile needs ${fmt(r.Lreq, 2)} m` : `At Su = ${val('Su', s.cur.Su)}, the pile needs ${fmt(r.Lreq, 2)} m`;
    if (Math.abs(d) < .005) return 'This change leaves the required length the same';
    const k = ch[0], w = d < 0 ? 'shortens' : 'lengthens';
    if (ch.length === 1 && !(k === 'alphaMan' || k === 'Zman')) return `${B.get(s.cur, k) > B.get(s.base, k) ? 'Raising' : 'Lowering'} ${nm(k)} from ${val(k, B.get(s.base, k))} to ${val(k, B.get(s.cur, k))} ${w} the pile by ${fmt(Math.abs(d), 2)} m`;
    return `The modified design ${w} the pile by ${fmt(Math.abs(d), 2)} m`;
  }
  function drawOverview() {
    const s = S.mey, r = an('mey', s.cur), b = an('mey', s.base), k = lead(s.cur);
    $('#hero-h').textContent = finding('mey');
    $('#hero-p').textContent = `Meyerhof SPT method, ${fmt(s.cur.D, 2)} m bored pile carrying ${fmt(s.cur.Q)} kN with a factor of safety of ${fmt(s.cur.FOS, 1)}. Move the sliders to see the pile respond.`;
    $('#hero-l').textContent = P[k].name; setRange($('#hero-r'), k, B.get(s.cur, k)); setRange($('#hero-q'), 'Q', s.cur.Q); $('#hero-qv').textContent = val('Q', s.cur.Q); $('#hero-v').textContent = val(k, B.get(s.cur, k));
    const same = !diff('mey', s.base, s.cur).length, vs = (x, y, d, u) => same ? '' : `<small>from ${fmt(y, d)} ${u}</small>`;
    $('#hero-k').innerHTML = `<div><dt>Required length</dt><dd>${fmt(r.Lreq, 2)} m${vs(r.Lreq, b.Lreq, 2, 'm')}</dd></div><div><dt>Applied load</dt><dd>${fmt(s.cur.Q)} kN${s.cur.Q === s.base.Q ? (same ? '' : '<small>unchanged</small>') : `<small>from ${fmt(s.base.Q)} kN</small>`}</dd></div><div><dt>Pile volume</dt><dd>${fmt(r.vol, 1)} m³${vs(r.vol, b.vol, 1, 'm³')}</dd></div>`;
    study($('#ov-mey'), 'mey', k, 'Lreq', 'Meyerhof: ' + P[k].name + ' vs. required pile length', 300); study($('#ov-reo'), 'reo', 'Su', 'Lreq', 'Reese & O’Neill: undrained shear strength vs. required pile length', 300);
    const mx = []; const sets = ['mey', 'reo'].map(m => { const q = B.sensitivity(m, S[m].cur, 'Lreq', 20); mx.push(...q.rows.map(x => x.swing).filter(isFinite)); return q; }), M = Math.max(1e-9, ...mx);
    $('#ov-rank').innerHTML = sets.map((q, i) => `<div class="rk"><h3>${esc(B.METHODS[i ? 'reo' : 'mey'].name)}</h3>${isFinite(q.rows[0].swing) ? q.rows.slice(0, 6).map(x => `<div><span>${x.name}</span><span class="bar" style="width:${Math.max(.6, x.swing / M * 100)}%"></span><em>${fmt(x.swing, 1)}%</em></div>`).join('') : '<p>Base resistance alone meets the demand, so length has no sensitivity to rank.</p>'}</div>`).join('') + '<p class="small" style="grid-column:1/-1;max-width:none">Bars show total swing: the gap between the −20% and +20% results.</p>';
    const T = B.validate(), ok = T.filter(t => t.ok).length, v = an('reo', D('reo'));
    $('#ov-valid').innerHTML = `<p><b>${ok} of ${T.length} validation checks ${ok === T.length ? 'pass' : 'pass: review the engine'}</b>The Reese &amp; O’Neill worked example gives ${fmt(v.Lreq, 2)} m against an expected 20.73 m, with N<sub>c</sub> correctly held at ${fmt(v.Nc, 0)}.</p><a class="btn line" href="#methodology">See the checks</a>`;
  }

  /* ---------- sensitivity ---------- */
  function drawSens() {
    const c = S.sens, p = S[c.m].cur, O = OUT[c.out], q = B.sensitivity(c.m, p, c.out, c.pct), bad = !isFinite(q.rows[0].swing);
    seg('#p-sensitivity', 'm', c.m); seg('#p-sensitivity', 'pct', c.pct); $('#se-out').value = c.out;
    $('#se-about').textContent = 'About the current design: ' + B.keys(c.m, p).map(k => `${sym(k)} ${val(k, B.get(p, k))}`).join(', ') + '.';
    $('#se-lo').textContent = `Parameter −${c.pct}%`; $('#se-hi').textContent = `Parameter +${c.pct}%`;
    const ek = c.m === 'mey' ? lead(p) : 'Su', ev = B.get(p, ek), e1 = ev * (1 - c.pct / 100), e2 = ev * (1 + c.pct / 100), eo = v => fmt(an(c.m, B.set(p, ek, v))[c.out], O.d) + ' ' + O.u;
    $('#se-help').innerHTML = `<b>What this page is for.</b> It shows which input matters most, so you know which one to check most carefully. ±${c.pct}% means each input is lowered by ${c.pct}% and then raised by ${c.pct}%, one at a time. For example, ${nm(ek)} is ${val(ek, ev)} now, so it is tried at ${val(ek, e1)} and ${val(ek, e2)}. The ${O.s} changes from ${eo(ev)} to ${eo(e1)} and ${eo(e2)}. <b>Output</b> is the result you want to watch. A longer bar means a bigger effect.`;
    if (bad) { $('#se-h').textContent = 'No length to rank at this design'; $('#se-tor').innerHTML = ''; $('#se-tab').innerHTML = ''; $('#se-note').textContent = 'Base resistance alone meets the demand, so the required length is zero and percentage changes are undefined. Raise the load or reduce the diameter, or choose another output.'; return; }
    const top = q.rows[0]; $('#se-h').textContent = `${cap(nm(top.k))} has the most influence on ${O.s}`;
    const lo = Math.min(0, ...q.rows.flatMap(r => [r.lo, r.hi])), hi = Math.max(0, ...q.rows.flatMap(r => [r.lo, r.hi])), narrow = innerWidth < 600 ? .34 : .16, span = hi - lo || 1, a = lo - span * (lo < 0 ? narrow : .02), z = hi + span * narrow, X = v => (v - a) / (z - a) * 100;
    const bar = (v, c2) => Math.abs(v) < 1e-9 ? '' : `<i class="${c2}" style="left:${X(Math.min(0, v))}%;width:${Math.abs(v) / (z - a) * 100}%;border-radius:${v > 0 ? '0 4px 4px 0' : '4px 0 0 4px'}"></i><span class="${c2}" style="${v > 0 ? `left:calc(${X(v)}% + 6px)` : `right:calc(${100 - X(v)}% + 6px)`}">${sg(v, 1)}%</span>`;
    $('#se-tor').innerHTML = q.rows.map((r, i) => `<div class="tr"><div class="nm">${i + 1}. ${r.name}<small>${r.derived ? 'derived factor, varied on its own' : `now ${val(r.k, B.get(p, r.k))}, tried at ${val(r.k, B.get(p, r.k) * (1 - c.pct / 100))} and ${val(r.k, B.get(p, r.k) * (1 + c.pct / 100))}`}</small></div><div class="lanes" style="--z:${X(0)}%">${r.swing ? bar(r.lo, 'l') + bar(r.hi, 'h') : '<span class="none">No effect in this range</span>'}</div></div>`).join('');
    const zero = q.rows.filter(r => !r.swing).map(r => nm(r.k)), asym = q.rows.filter(r => r.swing && Math.abs(Math.abs(r.lo) - Math.abs(r.hi)) > .1 * r.swing).map(r => nm(r.k));
    $('#se-note').textContent = `The current ${O.s} is ${fmt(q.base, O.d)} ${O.u}. ` + (asym.length ? `The response is uneven for ${list(asym)}: a reduction ${c.out === 'Lreq' ? 'costs more length than the same increase saves' : 'and an increase of the same size do not have equal effect'}. ` : '') + (zero.length ? `${cap(list(zero))} ${zero.length > 1 ? 'have' : 'has'} no effect on this output in this range.` : '');
    const mx = Math.max(...q.rows.flatMap(r => r.grid.map(Math.abs)), 1e-9);
    $('#se-tab').innerHTML = `<thead><tr><th>Parameter</th>${['−30%', '−20%', '−10%', '+10%', '+20%', '+30%'].map(t => `<th>${t}</th>`).join('')}</tr></thead><tbody>${q.rows.map(r => `<tr><th scope="row">${r.name}</th>${r.grid.map(v => `<td style="background:rgba(10,160,184,${(Math.abs(v) / mx * .45).toFixed(3)})">${sg(v, 1)}%</td>`).join('')}</tr>`).join('')}</tbody>`;
  }
  const sym = k => P[k].sym.replace(/<\/?sub>/g, '') + ' =';
  function seg(page, name, v) { const g = $(`${page} [data-seg=${name}]`); if (!g) return; const o = name === 'm' ? [['mey', 'Meyerhof'], ['reo', 'Reese & O’Neill']] : [[10, '±10%'], [20, '±20%'], [30, '±30%']]; g.innerHTML = o.map(x => `<button type="button" data-v="${x[0]}" aria-pressed="${x[0] === v}">${esc(x[1])}</button>`).join(''); }

  /* ---------- scenarios ---------- */
  const scKeys = m => m === 'mey' ? (['base', 'A', 'B'].some(s => S.mey[s].split) ? ['Ns', 'Nb'] : ['N']).concat(['Ks', 'Kb', 'D', 'L', 'Q', 'FOS']) : ['Su', 'Pa', 'alphaMan', 'Zman', 'D', 'L', 'Q', 'FOS'];
  const autoKey = (p, k) => (k === 'alphaMan' && p.alphaMode !== 'manual') || (k === 'Zman' && p.zMode !== 'manual');
  function buildSc() {
    const m = S.scen; seg('#p-scenarios', 'm', m); $('#sc-splitl').hidden = m !== 'mey'; $('#sc-split').checked = scKeys(m).includes('Ns');
    $('#sc-in').innerHTML = `<div><span class="nm">Parameter</span>${Object.values(SLOT).map(n => `<span>${n}</span>`).join('')}</div>` + scKeys(m).map(k => `<div data-k="${k}"><span class="nm">${P[k].name} <small>(${ul(k)})</small></span>${Object.keys(SLOT).map(s => `<input type="number" inputmode="decimal" step="any" id="sc-${m}-${s}-${k}" data-s="${s}" aria-label="${SLOT[s]}, ${P[k].name}" ${k === 'alphaMan' || k === 'Zman' ? 'placeholder="auto"' : ''}>`).join('')}<p class="err" role="alert"></p></div>`).join('');
    drawSc();
  }
  function drawSc() {
    const m = S.scen, sl = Object.keys(SLOT), r = Object.fromEntries(sl.map(s => [s, an(m, S[m][s])]));
    scKeys(m).forEach(k => sl.forEach(s => { const i = $(`#sc-${m}-${s}-${k}`), p = S[m][s]; if (!i) return; if (document.activeElement !== i) { i.value = autoKey(p, k) ? '' : trim(k, B.get(p, k)); i.removeAttribute('aria-invalid'); } i.classList.toggle('diff', s !== 'base' && diff(m, S[m].base, p).includes(k)); }));
    const desc = s => { const d = diff(m, S[m].base, S[m][s]); return `<b>${SLOT[s]}</b> ` + (d.length ? 'changes ' + list(d.map(k => `${nm(k).replace(/^the /, '')} from ${vtxt(k, S[m].base)} to ${vtxt(k, S[m][s])}`)) : 'is the same as the baseline') + '.'; };
    $('#sc-help').innerHTML = `<b>What this page is for.</b> It puts three designs next to each other so you can choose one. <b>Baseline</b> is the starting design. Scenarios A and B are two alternatives you make up yourself; the starting ones are only examples. Now: ${desc('A')} ${desc('B')} Edit any box under Scenario inputs to try your own.`;
    $('#sc-bars').innerHTML = Object.entries(OUT).map(([o, O]) => { const mx = Math.max(...sl.map(s => r[s][o]), 1e-9); return `<div><h3>${O.n}</h3>${sl.map(s => `<div class="b"><p><span>${SLOT[s]}</span><b>${fmt(r[s][o], O.d)} ${O.u}</b></p><div class="t" style="width:${Math.max(.8, r[s][o] / mx * 100)}%;background:${COL[s]}"></div><small>${s === 'base' ? '&nbsp;' : sp(r[s][o], r.base[o]) + ' vs. baseline'}</small></div>`).join('')}</div>`; }).join('');
    const best = ['A', 'B'].filter(s => !r[s].baseOnly).sort((x, y) => r[x].Lreq - r[y].Lreq)[0], dl = best && r[best].Lreq - r.base.Lreq;
    let t = 'Neither scenario changes the required length'; if (best && !r.base.baseOnly && Math.abs(dl) > .005) t = dl < 0 ? `${SLOT[best]} needs the shortest pile, ${fmt(r[best].Lreq, 2)} m, which is ${fmt(-dl, 2)} m less than baseline` : `Neither scenario shortens the pile: ${SLOT[best]} adds ${fmt(dl, 2)} m`;
    const vb = best && pct(r[best].vol, r.base.vol); $('#sc-h').textContent = t + (best && Math.abs(dl) > .005 && isFinite(vb) ? `, with ${fmt(Math.abs(vb), 0)}% ${vb < 0 ? 'less' : 'more'} concrete` : '');
    const L = $('#sc-lib'); L.innerHTML = ''; if (!S.lib.length) L.innerHTML = '<p class="lead">Nothing saved yet. Use “Save scenario” on an analysis page to keep a named design here. Saved designs stay in this browser.</p>';
    S.lib.forEach((x, i) => { const d = document.createElement('div'); d.className = 'lib'; const q = an(x.m, x.p); d.innerHTML = `<div><b></b><small>${esc(B.METHODS[x.m].name)}, D ${fmt(x.p.D, 2)} m, required ${fmt(q.Lreq, 2)} m</small></div><div class="acts">${['A', 'B'].map(s => `<button type="button" class="ghost" data-lib="${i}" data-to="${s}">Load to ${s}</button>`).join('')}<button type="button" class="ghost" data-lib="${i}" data-to="del">Delete</button></div>`; $('b', d).textContent = x.name; L.append(d); });
  }

  /* ---------- insights ---------- */
  function insights(m) {
    const s = S[m], p = s.cur, r = an(m, p), b = an(m, s.base), out = [], add = (h, t) => out.push({ h, t }), L = q => an(m, q).Lreq, gk = m === 'mey' ? lead(p) : 'Su';
    const ch = diff(m, s.base, p).filter(k => k !== 'L');
    if (r.baseOnly) { add('Base resistance alone meets the demand', `The base develops ${fmt(r.Qb)} kN against a required ultimate capacity of ${fmt(r.need)} kN, so the equation returns no shaft length. The result should not be read as a buildable pile. Reduce the diameter, or let minimum embedment and settlement set the length.`); }
    else {
      if (ch.length) {
        const parts = ch.map(k => { const q = L(take(s.base, k, p)); return `${cap(nm(k))} from ${vtxt(k, s.base)} to ${vtxt(k, p)}: ${sg(q - b.Lreq, 2)} m on its own.`; }), d = r.Lreq - b.Lreq;
        const sum = ch.reduce((a, k) => a + L(take(s.base, k, p)) - b.Lreq, 0);
        add(finding(m), `Required length goes from ${fmt(b.Lreq, 2)} m to ${fmt(r.Lreq, 2)} m (${sp(r.Lreq, b.Lreq)}). ` + (ch.length > 1 ? parts.join(' ') + ` Together they give ${sg(d, 2)} m rather than the simple sum of ${sg(sum, 2)} m, because the parameters interact.` : explainWhy(m, ch[0])));
      } else add(finding(m), `The current design matches the baseline. It must develop ${fmt(r.need)} kN of ultimate capacity (${fmt(p.Q)} kN × ${fmt(p.FOS, 2)}). Change a parameter on the ${m === 'mey' ? 'Meyerhof' : 'Reese & O’Neill'} page to see its effect explained here.`);
      const c = B.capacity(m, p, r.Lreq), sh = c.Qs / c.Qult * 100, nb = m === 'mey' ? { ...p, Kb: 0 } : { ...p, fNc: 1e-12 }, ln = L(nb);
      add(`The shaft carries ${fmt(sh)}% of ultimate capacity`, `At the required length the shaft provides ${fmt(c.Qs)} kN and the base ${fmt(c.Qb)} kN. If the toe cannot be cleaned and base resistance is ignored, the required length becomes ${fmt(ln, 2)} m, which is ${fmt(ln - r.Lreq, 2)} m more. That is the length the design is relying on good base construction to save.`);
      const g8 = B.set(p, gk, B.get(p, gk) * .8), l8 = L(g8), f8 = B.capacity(m, g8, r.Lreq).Qult / p.Q;
      add(`If ${m === 'mey' ? 'N' : 'Su'} is overestimated, the factor of safety falls to ${fmt(f8, 2)}`, `If the true ${nm(gk)} is 20% below the value used, a pile built to ${fmt(r.Lreq, 2)} m has an actual factor of safety of ${fmt(f8, 2)} instead of ${fmt(p.FOS, 2)}. Restoring the margin needs ${fmt(l8 - r.Lreq, 2)} m more. This is the case for enough boreholes and a conservative representative value.`);
      const se = B.sensitivity(m, p, 'Lreq', 20).rows, own = se.find(x => ['D', 'FOS'].includes(x.k)), gr = se.find(x => !['D', 'FOS', 'Q', 'L'].includes(x.k));
      add(`${cap(nm(se[0].k))} moves the required length most`, `A ±20% change gives a total swing of ${fmt(se[0].swing, 1)}%. Among ground and method inputs, ${nm(gr.k)} leads at ${fmt(gr.swing, 1)}%. Among choices the designer controls, ${nm(own.k)} leads at ${fmt(own.swing, 1)}%. ${cap(nm(se.filter(x => x.swing).slice(-1)[0].k))} has the smallest measurable effect, at ${fmt(se.filter(x => x.swing).slice(-1)[0].swing, 1)}%.`);
      const dU = { ...p, D: +(p.D + .2).toFixed(2) }, ru = an(m, dU);
      if (dU.D <= P.D.hmax) add(ru.baseOnly ? `At ${fmt(dU.D, 2)} m diameter the base alone meets the demand` : `A ${fmt(dU.D, 2)} m diameter saves ${fmt(r.Lreq - ru.Lreq, 2)} m of depth but uses ${ru.vol > r.vol ? 'more' : 'less'} concrete`, ru.baseOnly ? 'Increasing the diameter further has no meaning in this model.' : `Going from ${fmt(p.D, 2)} m to ${fmt(dU.D, 2)} m diameter takes the length from ${fmt(r.Lreq, 2)} m to ${fmt(ru.Lreq, 2)} m, while neat pile volume goes from ${fmt(r.vol, 1)} m³ to ${fmt(ru.vol, 1)} m³ (${sp(ru.vol, r.vol)}). ${ru.vol > r.vol ? 'A larger diameter pays off only where drilling depth, rig time or structural capacity governs.' : 'Here the larger diameter reduces both depth and concrete.'}`);
      const l1 = L({ ...p, Q: p.Q + 100 }), fh = +(p.FOS + .5).toFixed(2), lf = L({ ...p, FOS: fh });
      add(`Each extra 100 kN costs ${fmt(l1 - r.Lreq, 2)} m of pile`, `Load and factor of safety act together as Q × FOS, so they have the same proportional effect. Raising the factor of safety from ${fmt(p.FOS, 2)} to ${fmt(fh, 2)} adds ${fmt(lf - r.Lreq, 2)} m (${sp(lf, r.Lreq)}).`);
      if (m === 'reo') add(`${fmt(1.5 + p.D, 2)} m of the pile earns no shaft resistance`, `The historical assumption excludes the top 1.5 m and the bottom ${fmt(p.D, 2)} m, which is ${fmt((1.5 + p.D) / r.Lreq * 100)}% of the required length. ${p.zMode === 'manual' ? `Nc is ${fmt(r.Nc, 2)} at the penetration depth you set.` : `Nc reaches its limit of 9 at a depth of ${fmt(2.5 * p.D, 2)} m, so any length beyond that adds shaft resistance only.`}`);
      else { const x = p.Kb * (p.split ? p.Nb / p.Ns : 1) * p.D / (4 * p.Ks); add(`The base is worth ${fmt(x, 2)} m of shaft`, p.split ? `With separate values, the base replaces Kb × Nb × D / (4 × Ks × Ns) metres of shaft. A stronger founding layer raises this figure; a stronger shaft lowers it.` : `In this method the base always replaces Kb × D / (4 × Ks) metres of shaft, whatever the value of N. Raising N shortens the pile through the shaft term, not by making the base relatively more useful.`); }
      add('Structural capacity is a separate check', `The applied load puts an average stress of ${fmt(p.Q / r.Ab / 1000, 2)} MPa on the pile section. This dashboard covers geotechnical capacity only, so concrete and reinforcement must be checked to the project code.`);
    }
    const f = B.flags(m, p, r); if (f.length) out.push({ h: 'Points to check on this design', list: f.map(x => x.t) });
    return out;
  }
  const explainWhy = (m, k) => (WHY[k] || '') + (diffStep(m, k));
  function diffStep(m, k) { /* does the same change again give less? */ const s = S[m], v0 = B.get(s.base, k), v1 = B.get(s.cur, k); if (k === 'alphaMan' || k === 'Zman') return ''; const v2 = 2 * v1 - v0; if (B.check(k, v2)) return ''; const a = an(m, s.base).Lreq, b = an(m, s.cur).Lreq, c = an(m, B.set(s.cur, k, v2)).Lreq; return c > 0 ? ` The same step again, to ${val(k, v2)}, would change the length by ${sg(c - b, 2)} m, compared with ${sg(b - a, 2)} m for this step.` : ''; }
  function drawIns() {
    const m = S.ins; seg('#p-insights', 'm', m); const h = $('#in-list'); h.innerHTML = '';
    insights(m).forEach(x => { const a = document.createElement('article'), t = document.createElement('h3'); t.textContent = x.h; a.append(t); if (x.list) { const u = document.createElement('ul'); x.list.forEach(i => { const l = document.createElement('li'); l.textContent = i; u.append(l); }); a.append(u); } else { const q = document.createElement('p'); q.textContent = x.t; a.append(q); } h.append(a); });
    const p = S[m].cur, r = an(m, p), [lo, hi] = lim('D', [p]), sw = B.sweep(m, p, 'D', lo, hi, 80), mk = (host, o, t, u, d) => card(host, { title: t, sub: 'Only the diameter changes. Everything else stays the same.', how: `How to read: pick a diameter along the bottom, go up to the line, then read the number on the left.`, x: { label: 'Pile diameter, m', min: lo, max: hi, dec: 2 }, y: { label: u, dec: d, cap: o === 'Lreq' ? Math.max(20, 2.4 * r.Lreq) : 0 }, xs: sw.map(q => q.x), h: 300, lines: [{ name: t, color: COL.cur, w: 2.5, ys: sw.map(q => q.r[o]) }], dots: [{ name: 'Current ' + fmt(r[o], d), x: p.D, y: r[o], color: COL.cur }] });
    mk($('#in-c1'), 'Lreq', 'Diameter vs. required pile length', 'Required length, m', 2); mk($('#in-c2'), 'vol', 'Diameter vs. pile volume at required length', 'Neat volume, m³', 1);
  }

  /* ---------- CSV ---------- */
  const cv = x => { if (typeof x === 'number') return isFinite(x) ? String(+x.toPrecision(10)) : ''; let t = String(x == null ? '' : x); if (/^[=+\-@\t]/.test(t)) t = "'" + t; return /[",\n]/.test(t) ? '"' + t.replace(/"/g, '""') + '"' : t; };
  const RES = [['Required pile length (m)', 'Lreq'], ['Unit shaft resistance (kPa)', 'fs'], ['Unit base resistance (kPa)', 'qb'], ['Contributing shaft length (m)', 'Lc'], ['Shaft resistance at length provided (kN)', 'Qs'], ['Base resistance at length provided (kN)', 'Qb'], ['Ultimate capacity (kN)', 'Qult'], ['Allowable capacity (kN)', 'Qallow'], ['Pile volume at required length (m3)', 'vol']];
  function rowsFor(kind) {
    const R = [['IKRAM WORKS SDN. BHD.'], ['Bored Pile Parametric & Sensitivity Analysis Dashboard']], foot = () => { R.push([], ['Preliminary engineering analysis only. Requires verification by a professional engineer before construction use.']); return R; };
    const cmp = (m, sl, names) => { const ks = m === 'mey' ? (sl.some(p => p.split) ? ['Ns', 'Nb'] : ['N']).concat(['Ks', 'Kb', 'D', 'L', 'Q', 'FOS']) : ['Su', 'Pa', 'alphaMan', 'Zman', 'D', 'L', 'Q', 'FOS']; const h = ['', ...names, ...names.slice(1).map(n => n + ' change (%)')]; R.push(['Method', B.METHODS[m].name], [], ['Inputs', ...names]); ks.forEach(k => R.push([P[k].name + (P[k].unit ? ' (' + P[k].unit + ')' : ''), ...sl.map(p => autoKey(p, k) ? 'automatic' : B.get(p, k))])); const rs = sl.map(p => ({ ...an(m, p), ...B.jkr(m, p) })); R.push([], ['Results', ...h.slice(1)]); RES.concat([['JKR check: required length, FOS 2.0 shaft and 3.0 base (m)', 'LreqJ'], ['JKR check: allowable capacity at length provided (kN)', 'QallowJ']], m === 'reo' ? [['Adhesion factor', 'alpha'], ['End-bearing factor Nc', 'Nc']] : []).forEach(([n, k]) => R.push([n, ...rs.map(r => r[k]), ...rs.slice(1).map(r => pct(r[k], rs[0][k]))])); };
    if (kind === 'mey' || kind === 'reo') { const s = S[kind], k = s.focus, [lo, hi] = lim(k, [s.base, s.cur]); cmp(kind, [s.base, s.cur], ['Baseline', 'Current']); R.push([], ['Parametric study, current design, varying ' + P[k].name], [xl(k), ...RES.map(x => x[0])]); B.sweep(kind, s.cur, k, lo, hi, 40).forEach(q => R.push([q.x, ...RES.map(x => q.r[x[1]])])); }
    if (kind === 'scen') cmp(S.scen, ['base', 'A', 'B'].map(x => S[S.scen][x]), Object.values(SLOT));
    if (kind === 'sens') { const c = S.sens; R.push(['Method', B.METHODS[c.m].name], ['Percentage change in output, one parameter at a time']); Object.entries(OUT).forEach(([o, O]) => { const q = B.sensitivity(c.m, S[c.m].cur, o, c.pct); R.push([], [`${O.n} (${O.u})`, 'Current value', q.base], ['Rank at ' + c.pct + '% variation', 'Parameter', '-30%', '-20%', '-10%', '+10%', '+20%', '+30%', 'Swing at ' + c.pct + '% (%)']); q.rows.forEach((r, i) => R.push([i + 1, r.name, ...r.grid, r.swing])); }); }
    if (kind === 'ins') { R.push(['Method', B.METHODS[S.ins].name], [], ['Insight', 'Explanation']); insights(S.ins).forEach(x => R.push([x.h, x.t || x.list.join(' ')])); }
    if (kind === 'val') { R.push([], ['Check', 'Expected', 'Calculated', 'Unit', 'Status']); B.validate().forEach(t => R.push([t.name, t.exp, t.got, t.unit, t.ok ? 'Pass' : 'Fail'])); }
    return foot();
  }
  async function exportCsv(kind) {
    const text = '\ufeff' + rowsFor(kind).map(r => r.map(cv).join(',')).join('\r\n'), name = 'bored-pile-' + ({ mey: 'meyerhof', reo: 'reese-oneill', sens: 'sensitivity', scen: 'scenarios', ins: 'insights', val: 'validation' }[kind]) + '.csv';
    if (window.claude && window.claude.use) { /* running as a Claude artifact */
      let dl = null; try { dl = await Promise.race([window.claude.use('downloads'), new Promise(r => setTimeout(r, 4000, null))]); } catch (e) {}
      if (dl) { try { await dl.save({ filename: name, data: text }); toast(name + ' is ready.'); } catch (e) { toast('The download was not completed.'); } return; }
      try { await navigator.clipboard.writeText(text.slice(1)); toast('Downloads are not available here, so the CSV was copied to the clipboard.'); } catch (e) { toast('Downloads are not available in this view.'); } return;
    }
    const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob([text], { type: 'text/csv' })); a.download = name; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 2000); toast(name + ' downloaded.');
  }

  /* ---------- routing and events ---------- */
  let page = 'overview', raf = 0;
  const says = { overview: b => sayPair('mey', b), meyerhof: b => sayPair('mey', b), 'reese-oneill': b => sayPair('reo', b), scenarios: () => 'The three designs drawn to the same depth scale.' };
  const mounts = { overview: () => pair('mey'), meyerhof: () => pair('mey'), 'reese-oneill': () => pair('reo'), scenarios: () => b => ['base', 'A', 'B'].map(s => pile(SLOT[s], S.scen, S[S.scen][s], b)) };
  function draw() { raf = 0; ({ overview: drawOverview, meyerhof: () => drawAn('mey'), 'reese-oneill': () => drawAn('reo'), sensitivity: drawSens, scenarios: drawSc, insights: drawIns, methodology() {} })[page](); if (mounts[page]) window.Viewer.update(); persist(); }
  const redraw = () => { if (!raf) raf = requestAnimationFrame(draw); };
  window.BPState = () => ({ S, page }); /* read by ask.js */
  function show() {
    const h = location.hash.slice(1); page = $('#p-' + CSS.escape(h || 'overview')) && h ? h : 'overview';
    $$('.page').forEach(s => { s.hidden = s.id !== 'p-' + page; }); $$('nav a').forEach(a => { const on = a.hash === '#' + page; if (on) { a.setAttribute('aria-current', 'page'); const n = a.parentNode; n.scrollLeft = a.offsetLeft - n.clientWidth / 2 + a.offsetWidth / 2; } else a.removeAttribute('aria-current'); });
    if (page === 'scenarios') buildSc(); if (mounts[page]) window.Viewer.mount($(`[data-slot="${page}"]`), mounts[page](), says[page]); draw();
  }
  function rebuild() { buildAn('mey'); buildAn('reo'); show(); }
  const setP = (m, k, v) => { S[m].cur = B.set(S[m].cur, k, v); redraw(); };
  const onPage = e => { const s = e.target.closest('[data-m]'); return s && s.dataset.m; };

  document.addEventListener('input', e => {
    const t = e.target, m = onPage(e);
    if (t.id === 'hero-q') return setP('mey', 'Q', +t.value);
    if (t.id === 'hero-r') return setP('mey', lead(S.mey.cur), +t.value);
    if (m && t.id === m + '-inv') return setP(m, S[m].focus, +t.value);
    if (m && t.closest('.par')) { const k = t.closest('.par').dataset.k, v = t.value === '' ? NaN : +t.value; if (t.type === 'range') return setP(m, k, v); const er = B.check(k, v); $('.err', t.closest('.par')).textContent = er && er + ' Results still use ' + val(k, B.get(S[m].cur, k)) + '.'; if (er) t.setAttribute('aria-invalid', 'true'); else { t.removeAttribute('aria-invalid'); setP(m, k, v); } return; }
    if (t.dataset.s && t.closest('#sc-in')) { const k = t.closest('[data-k]').dataset.k, sm = S.scen, s = t.dataset.s, er$ = $('.err', t.closest('[data-k]')); let p = S[sm][s]; const auto = (k === 'alphaMan' || k === 'Zman') && t.value === '' && !t.validity.badInput; const v = t.value === '' ? NaN : +t.value, er = auto ? '' : B.check(k, v); er$.textContent = er && SLOT[s] + ': ' + er + ' The last valid value is still in use.'; if (er) return t.setAttribute('aria-invalid', 'true'); t.removeAttribute('aria-invalid'); if (!auto) p = B.set(p, k, v); else p = { ...p }; if (k === 'alphaMan') p.alphaMode = auto ? 'auto' : 'manual'; if (k === 'Zman') p.zMode = auto ? 'auto' : 'manual'; S[sm][s] = p; redraw(); }
  });
  document.addEventListener('focusout', e => { if (e.target.closest('.par')) redraw(); if (e.target.closest('#sc-in')) { $('.err', e.target.closest('[data-k]')).textContent = ''; redraw(); } });
  document.addEventListener('change', e => {
    const t = e.target, m = onPage(e);
    if (m && t.id === m + '-focus') { S[m].focus = t.value; redraw(); } if (m && t.id === m + '-out') { S[m].out = t.value; redraw(); }
    const re = () => { buildAn(m); show(); $('#' + t.id).focus(); };
    if (t.id === 'mey-split') { const c = S.mey.cur; S.mey.cur = t.checked ? { ...c, split: true, Ns: c.N, Nb: c.N } : { ...c, split: false, N: c.Ns }; S.mey.focus = t.checked ? 'Ns' : 'N'; re(); }
    if (t.id === 'reo-am') { const c = S.reo.cur; S.reo.cur = { ...c, alphaMode: t.checked ? 'manual' : 'auto', alphaMan: t.checked ? +B.alphaAuto(c.Su, c.Pa).toFixed(3) : c.alphaMan }; re(); }
    if (t.id === 'reo-zm') { const c = S.reo.cur; S.reo.cur = { ...c, zMode: t.checked ? 'manual' : 'auto', Zman: t.checked ? c.L : c.Zman }; re(); }
    if (t.id === 'se-out') { S.sens.out = t.value; redraw(); }
    if (t.id === 'sc-split') { ['base', 'A', 'B'].forEach(s => { const p = S.mey[s]; S.mey[s] = t.checked ? { ...p, split: true, Ns: B.get(p, 'Ns'), Nb: B.get(p, 'Nb') } : { ...p, split: false, N: p.split ? p.Ns : p.N }; }); buildSc(); redraw(); }
  });
  let saveM = 'mey'; const dlg = $('#dlg');
  document.addEventListener('click', e => {
    const b = e.target.closest('button'); if (!b) return; const m = onPage(e);
    if (b.dataset.csv) return void exportCsv(b.dataset.csv);
    if (b.dataset.focus) { S[m].focus = b.dataset.focus; redraw(); if (innerWidth <= 960) $(`#p-${PAGE[m]} .inv`).scrollIntoView(); return; }
    const sg_ = b.closest('[data-seg]'); if (sg_) { const v = b.dataset.v, pg = b.closest('.page').id; if (sg_.dataset.seg === 'pct') S.sens.pct = +v; else if (pg === 'p-sensitivity') S.sens.m = v; else if (pg === 'p-insights') S.ins = v; else { S.scen = v; buildSc(); } redraw(); return requestAnimationFrame(() => { const f = $(`#${pg} [data-seg=${sg_.dataset.seg}] [data-v="${v}"]`); if (f) f.focus(); }); }
    if (b.dataset.lib) { mark(); const i = +b.dataset.lib, x = S.lib[i]; if (b.dataset.to === 'del') { S.lib.splice(i, 1); toast('Saved scenario deleted.', true); } else { S.scen = x.m; S[x.m][b.dataset.to] = { ...x.p }; toast('Loaded to ' + SLOT[b.dataset.to] + '.', true); } buildSc(); return redraw(); }
    if (b.id === 'sc-reset') { mark(); const f = fresh(S.scen); S[S.scen].base = f.base; S[S.scen].A = f.A; S[S.scen].B = f.B; buildSc(); redraw(); return toast('Scenarios reset to the starting examples.', true); }
    const a = b.dataset.a; if (!a) return;
    if (a === 'save') { saveM = m; $('#dlg-e').textContent = ''; $('#dlg-n').value = ''; $('#dlg-nl').hidden = $('#dlg-to').value !== 'lib'; return dlg.showModal(); }
    mark(); if (a === 'base') { S[m].base = { ...S[m].cur }; toast('Baseline updated.', true); }
    if (a === 'reset') { S[m].base = D(m); S[m].cur = D(m); S[m].focus = B.METHODS[m].lead; S[m].out = 'Lreq'; buildAn(m); show(); return toast('Parameters reset to the starting values.', true); }
    if (a === 'fit') { const r = an(m, S[m].cur), L = Math.ceil(r.Lreq * 100 - 1e-6) / 100; if (r.baseOnly || B.check('L', L)) return toast('The required length is not a usable pile length here.'); S[m].cur = { ...S[m].cur, L }; }
    redraw();
  });
  $('#dlg-to').onchange = e => { $('#dlg-nl').hidden = e.target.value !== 'lib'; }; $('#dlg-x').onclick = () => dlg.close();
  $('#dlg-f').onsubmit = e => { e.preventDefault(); const to = $('#dlg-to').value, n = $('#dlg-n').value.trim(); if (to === 'lib' && !n) { $('#dlg-e').textContent = 'Enter a name for this scenario.'; return $('#dlg-n').focus(); } mark(); const p = { ...S[saveM].cur }; if (to === 'lib') S.lib.unshift({ name: n, m: saveM, p }); else S[saveM][to] = p; S.scen = saveM; dlg.close(); redraw(); toast(to === 'lib' ? 'Saved. Find it under Scenario Comparison.' : 'Saved to ' + SLOT[to] + '.', true); };
  addEventListener('hashchange', () => { show(); scrollTo(0, 0); });
  let iw = innerWidth; addEventListener('resize', () => { if (innerWidth !== iw) { iw = innerWidth; if (page === 'sensitivity') redraw(); } });

  $('#se-out').innerHTML = Object.entries(OUT).map(([k, o]) => `<option value="${k}">${o.n}</option>`).join('');
  $('#me-val').innerHTML = '<thead><tr><th>Check</th><th>Expected</th><th>Calculated</th><th>Status</th></tr></thead><tbody>' + B.validate().map(t => `<tr><td>${t.name}</td><td>${fmt(t.exp, t.dec)} ${t.unit}</td><td>${fmt(t.got, t.dec)} ${t.unit}</td><td class="${t.ok ? 'pass' : 'fail'}">${t.ok ? '✓ Pass' : '✗ Fail'}</td></tr>`).join('') + '</tbody>';
  $$('.stack').forEach(t => { const h = $$('thead th', t).map(x => x.textContent); $$('tbody tr', t).forEach(r => [...r.children].forEach((c, i) => { if (i) c.dataset.l = h[i]; })); });
  let started = false; const start = d => { if (started) return; started = true; try { restore(JSON.parse(localStorage.getItem(KEY))); } catch (e) {} if (d && d.S) restore(d.S); rebuild(); };
  const hot = window.claude && window.claude.hot; if (hot && hot.snapshot) hot.snapshot(() => ({ S })); if (hot && hot.ready) hot.ready(start); else start(hot && hot.data);
}
