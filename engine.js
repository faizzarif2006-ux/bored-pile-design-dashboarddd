/* Bored pile calculation engine. Pure functions, no DOM. Units: m, kPa, kN.
   Works as a browser global (window.BP) and as a Node module (used by the tests). */
(function (root) {
  'use strict';
  const PI = Math.PI;

  /* min/max/step drive the sliders; hmin/hmax are the accepted input limits. */
  const PARAMS = {
    N:   { name: 'SPT N-value', sym: 'N', unit: '', min: 5, max: 100, step: 1, hmin: 1, hmax: 300, dec: 0, inc: 5 },
    Ns:  { name: 'Shaft SPT N-value', sym: 'N<sub>s</sub>', unit: '', min: 5, max: 100, step: 1, hmin: 1, hmax: 300, dec: 0, inc: 5 },
    Nb:  { name: 'Base SPT N-value', sym: 'N<sub>b</sub>', unit: '', min: 5, max: 100, step: 1, hmin: 1, hmax: 300, dec: 0, inc: 5 },
    Ks:  { name: 'Shaft coefficient', sym: 'K<sub>s</sub>', unit: 'kPa/blow', min: 0.5, max: 5, step: 0.1, hmin: 0.1, hmax: 10, dec: 2, inc: 0.2 },
    Kb:  { name: 'Base coefficient', sym: 'K<sub>b</sub>', unit: 'kPa/blow', min: 0, max: 150, step: 1, hmin: 0, hmax: 400, dec: 1, inc: 5 },
    Su:  { name: 'Undrained shear strength', sym: 'S<sub>u</sub>', unit: 'kPa', min: 25, max: 250, step: 5, hmin: 5, hmax: 500, dec: 0, inc: 25 },
    Pa:  { name: 'Atmospheric pressure', sym: 'P<sub>a</sub>', unit: 'kPa', min: 90, max: 110, step: 0.1, hmin: 50, hmax: 150, dec: 1, inc: 1 },
    alphaMan: { name: 'Adhesion factor (manual)', sym: 'α', unit: '', min: 0.2, max: 1, step: 0.01, hmin: 0.05, hmax: 1.5, dec: 2, inc: 0.05 },
    Zman: { name: 'Penetration depth (manual)', sym: 'Z', unit: 'm', min: 0.5, max: 60, step: 0.5, hmin: 0.1, hmax: 120, dec: 2, inc: 1 },
    D:   { name: 'Pile diameter', sym: 'D', unit: 'm', min: 0.45, max: 2.5, step: 0.05, hmin: 0.3, hmax: 4, dec: 2, inc: 0.1 },
    L:   { name: 'Pile length provided', sym: 'L', unit: 'm', min: 3, max: 80, step: 0.5, hmin: 1, hmax: 150, dec: 2, inc: 1 },
    Q:   { name: 'Applied load', sym: 'Q', unit: 'kN', min: 200, max: 10000, step: 50, hmin: 10, hmax: 60000, dec: 0, inc: 100 },
    FOS: { name: 'Factor of safety', sym: 'FOS', unit: '', min: 1.5, max: 4, step: 0.1, hmin: 1, hmax: 6, dec: 2, inc: 0.5 }
  };

  const METHODS = {
    mey: { name: 'Meyerhof (SPT)', lead: 'N', defaults: { N: 20, split: false, Ns: 20, Nb: 20, Ks: 2, Kb: 30, D: 0.8, L: 27, Q: 1200, FOS: 2.5 } },
    reo: { name: 'Reese & O’Neill (alpha)', lead: 'Su', defaults: { Su: 100, Pa: 100, alphaMode: 'auto', alphaMan: 0.55, zMode: 'auto', Zman: 20, D: 0.8, L: 21, Q: 1200, FOS: 2.5 } }
  };

  /* Adhesion factor: 0.55 up to Su/Pa = 1.5, then falling by 0.1 per unit to Su/Pa = 2.5.
     Beyond 2.5 the cohesive-soil relation is out of range: held at 0.45 and flagged. */
  function alphaAuto(Su, Pa) {
    const r = Su / Pa;
    if (r <= 1.5) return 0.55;
    return 0.55 - 0.1 * (Math.min(r, 2.5) - 1.5);
  }
  const ncOf = (Z, D) => Math.min(9, 6 * (1 + 0.2 * (Z / D)));

  /* Capacity at a given length. fA and fNc are multipliers used only by the
     sensitivity study, to vary the derived factors on their own. */
  function capacity(m, p, L) {
    const D = p.D, Ab = PI * D * D / 4;
    let fs, qb, Lc, extra = {};
    if (m === 'mey') {
      const ns = p.split ? p.Ns : p.N, nb = p.split ? p.Nb : p.N;
      fs = p.Ks * ns; qb = p.Kb * nb; Lc = L;
    } else {
      const alpha = (p.alphaMode === 'manual' ? p.alphaMan : alphaAuto(p.Su, p.Pa)) * (p.fA || 1);
      const Z = p.zMode === 'manual' ? p.Zman : L;
      const Nc = ncOf(Z, D) * (p.fNc || 1);
      fs = alpha * p.Su; qb = Nc * p.Su; Lc = Math.max(0, L - 1.5 - D);
      extra = { alpha, Nc, Z };
    }
    const Qs = fs * PI * D * Lc, Qb = qb * Ab, Qult = Qs + Qb;
    return Object.assign({ L, fs, qb, Lc, Ab, Qs, Qb, Qult, Qallow: Qult / p.FOS }, extra);
  }

  /* Shortest length whose ultimate capacity reaches Q x FOS. Qult never falls as L
     grows, so bisection is safe and also covers the shallow range where Nc < 9.
     base = true: the base alone meets the demand, so no shaft length is needed. */
  function requiredLength(m, p) {
    const need = p.Q * p.FOS, f = L => capacity(m, p, L).Qult - need;
    if (f(0) >= 0) return { L: 0, base: true, need };
    let hi = 1; while (f(hi) < 0) { hi *= 2; if (hi > 1e7) return { L: NaN, base: false, need }; }
    let lo = 0;
    for (let i = 0; i < 100; i++) { const mid = (lo + hi) / 2; if (f(mid) >= 0) hi = mid; else lo = mid; }
    return { L: hi, base: capacity(m, p, hi).Lc <= 1e-9, need };
  }

  /* Cross-check with the JKR partial factors: 2.0 on shaft and 3.0 on base. */
  function jkr(m, p) {
    const q = L => { const c = capacity(m, p, L); return c.Qs / 2 + c.Qb / 3; };
    let lo = 0, hi = 1; if (q(0) >= p.Q) return { LreqJ: 0, QallowJ: q(p.L) };
    while (q(hi) < p.Q && hi < 1e7) hi *= 2;
    for (let i = 0; i < 100; i++) { const mid = (lo + hi) / 2; if (q(mid) >= p.Q) hi = mid; else lo = mid; }
    return { LreqJ: hi, QallowJ: q(p.L) };
  }

  function analyse(m, p) {
    const c = capacity(m, p, p.L), r = requiredLength(m, p);
    return Object.assign(c, { Lreq: r.L, baseOnly: r.base, need: r.need, util: p.Q / c.Qallow,
      vol: c.Ab * r.L, share: c.Qult ? c.Qs / c.Qult : 0 });
  }

  /* Read / write one parameter; hides the "one N or two" switch from callers. */
  function get(p, k) {
    if (k === 'Ns' || k === 'Nb') return p.split ? p[k] : p.N;
    return p[k];
  }
  function set(p, k, v) {
    const q = Object.assign({}, p);
    if ((k === 'Ns' || k === 'Nb') && !q.split) { q.split = true; q.Ns = q.Nb = q.N; }
    q[k] = v; return q;
  }
  function keys(m, p) {
    if (m === 'mey') return (p.split ? ['Ns', 'Nb'] : ['N']).concat(['Ks', 'Kb', 'D', 'L', 'Q', 'FOS']);
    return ['Su', 'Pa'].concat(p.alphaMode === 'manual' ? ['alphaMan'] : [], p.zMode === 'manual' ? ['Zman'] : [], ['D', 'L', 'Q', 'FOS']);
  }

  function sweep(m, p, k, lo, hi, n) {
    const out = [];
    for (let i = 0; i <= n; i++) { const x = lo + (hi - lo) * i / n; out.push({ x, r: analyse(m, set(p, k, x)) }); }
    return out;
  }

  /* One-at-a-time sensitivity. Every figure is a full recalculation. */
  function sensitivity(m, p, out, pct) {
    const base = analyse(m, p)[out];
    const rows = keys(m, p).filter(k => !(k === 'L' && out === 'Lreq')).map(k => ({ k, name: PARAMS[k].name, sym: PARAMS[k].sym, mk: f => set(p, k, get(p, k) * f) }));
    if (m === 'reo') {
      if (p.alphaMode !== 'manual') rows.push({ k: 'fA', name: 'Adhesion factor', sym: 'α', derived: true, mk: f => set(p, 'fA', f) });
      rows.push({ k: 'fNc', name: 'End-bearing factor', sym: 'N<sub>c</sub>', derived: true, mk: f => set(p, 'fNc', f) });
    }
    const chg = (row, f) => (analyse(m, row.mk(f))[out] / base - 1) * 100;
    rows.forEach(r => {
      r.lo = chg(r, 1 - pct / 100); r.hi = chg(r, 1 + pct / 100);
      r.swing = Math.max(0, r.lo, r.hi) - Math.min(0, r.lo, r.hi);
      if (r.swing < 1e-6) r.swing = r.lo = r.hi = 0;
      r.grid = [-30, -20, -10, 10, 20, 30].map(v => { const c = chg(r, 1 + v / 100); return Math.abs(c) < 1e-6 ? 0 : c; });
    });
    rows.sort((a, b) => b.swing - a.swing);
    return { base, rows };
  }

  function check(k, v) {
    const P = PARAMS[k];
    if (typeof v !== 'number' || !isFinite(v)) return 'Enter a number.';
    if (v < P.hmin || v > P.hmax) return 'Enter ' + P.hmin + ' to ' + P.hmax.toLocaleString('en') + (P.unit ? ' ' + P.unit : '') + '.';
    return '';
  }

  /* Engineering flags: conditions where the result is outside the method or unrealistic. */
  function flags(m, p, r) {
    const f = [], add = (lvl, t) => f.push({ lvl, t });
    if (r.baseOnly) add('warn', 'Base resistance alone meets the demand on paper, so the equation gives no useful length. Minimum embedment, scour, settlement and buildability govern instead.');
    else if (r.Lreq / p.D < 5) add('warn', 'The required length is under 5 diameters. That is closer to a shallow foundation than a bored pile, so the method is doubtful here.');
    if (r.Lreq > 80) add('warn', 'The required length is over 80 m. Treat this as unrealistic: revise the diameter, load or founding stratum.');
    if (r.Qallow < p.Q) add('warn', 'The length provided (' + p.L.toFixed(2) + ' m) is not enough: allowable capacity is below the applied load.');
    if (p.FOS < 2) add('warn', 'A global factor of safety below 2.0 is lower than the value generally used in Malaysian practice.');
    if (m === 'mey') {
      const ns = p.split ? p.Ns : p.N;
      if (ns > 50) add('note', 'Shaft N is above 50. Tests in Kenny Hill Formation found fs = 2N was not reached beyond this level, so a lower Ks should be considered.');
      if (r.fs > 200) add('warn', 'Unit shaft resistance is above 200 kPa, the cap proposed by Tan et al. (1998). These equations apply no cap.');
      if (p.Kb > 60) add('note', 'Kb is above the 7 to 60 range reported from the Malaysian and Singapore pile tests cited in the references.');
    } else {
      const x = p.Su / p.Pa;
      if (x > 2.5) add('warn', 'Su/Pa is above 2.5, outside the range of the cohesive-soil α relation. α is held at 0.45; treat the material as an intermediate geomaterial instead.');
      if (p.Su < 96) add('note', 'Su is below about 96 kPa. Later guidance reduces the end-bearing factor in softer clay, so Nc = 9 may overstate the base resistance.');
      if (r.Lc <= 0) add('warn', 'The length provided is within the 1.5 m + D that is excluded, so there is no contributing shaft.');
      if (p.zMode === 'manual' && p.Zman > p.L) add('warn', 'The manual penetration depth Z is greater than the pile length provided.');
    }
    return f;
  }

  /* Worked example from the brief, plus checks on the Nc limit. */
  function validate() {
    const p = Object.assign({}, METHODS.reo.defaults), r = analyse('reo', p), a = capacity('reo', p, 10), b = capacity('reo', p, 20);
    const slope = (b.Qs - a.Qs) / 10, T = [];
    const t = (name, exp, got, dec, unit, tol) => T.push({ name, exp, got, dec, unit, ok: Math.abs(got - exp) <= tol });
    t('Adhesion factor α at Su/Pa = 1.0', 0.55, r.alpha, 2, '', 1e-9);
    t('Shaft resistance per metre of Lc', 138.23, slope, 2, 'kN/m', 0.005);
    t('Length excluded from the shaft (1.5 + D)', 2.3, 10 - a.Qs / slope, 2, 'm', 1e-6);
    t('Base resistance Qb', 452.39, r.Qb, 2, 'kN', 0.005);
    t('Required ultimate capacity', 3000, r.need, 0, 'kN', 1e-9);
    t('Required pile length', 20.73, r.Lreq, 2, 'm', 0.005);
    t('Nc at Z/D = 0', 6, ncOf(0, 0.8), 2, '', 1e-9);
    t('Nc at Z/D = 1.0', 7.2, ncOf(0.8, 0.8), 2, '', 1e-9);
    t('Nc at Z/D = 2.5 (limit reached)', 9, ncOf(2, 0.8), 2, '', 1e-9);
    t('Nc at Z/D = 25.9 (uncapped value 37.1)', 9, ncOf(20.73, 0.8), 2, '', 1e-9);
    return T;
  }

  const BP = { PARAMS, METHODS, alphaAuto, ncOf, capacity, requiredLength, jkr, analyse, get, set, keys, sweep, sensitivity, check, flags, validate };
  if (typeof module !== 'undefined' && module.exports) module.exports = BP; else root.BP = BP;
})(this);
