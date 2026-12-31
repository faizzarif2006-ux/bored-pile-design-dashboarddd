/* Small SVG chart kit: lines, stacked areas, reference lines, operating points,
   hover and keyboard readout, and a data table behind every chart. */
(function (root) {
  'use strict';
  const esc = s => String(s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const fmt = (v, d = 0) => (v == null || !isFinite(v)) ? 'n/a' : v.toLocaleString('en', { minimumFractionDigits: d, maximumFractionDigits: d });

  function ticks(lo, hi, n) {
    const raw = (hi - lo) / n, mag = Math.pow(10, Math.floor(Math.log10(raw))), f = raw / mag;
    const st = (f < 1.5 ? 1 : f < 3 ? 2 : f < 7 ? 5 : 10) * mag, out = [];
    for (let v = Math.ceil(lo / st - 1e-9) * st; v <= hi + st * 1e-6; v += st) out.push(+v.toPrecision(12));
    return { t: out, dec: Math.max(0, -Math.floor(Math.log10(st) + 1e-9)), st };
  }

  /* cfg: title, sub, x{label,dec,min,max}, y{label,dec,cap}, xs[], lines[{name,color,ys,dash}],
     areas[{name,color,lo[],hi[]}], dots[{name,x,y,color}], refs[{y|x,label}], h */
  function card(host, cfg) {
    host._cfg = cfg;
    if (!host._init) {
      host._init = true; host.classList.add('chart');
      host.innerHTML = '<div class="chead"><div><h3></h3><p class="csub"></p></div><button type="button" class="ghost" aria-pressed="false">Show data</button></div><div class="legend"></div><div class="plot"><svg tabindex="0" role="img"></svg><div class="tip" hidden></div></div><div class="ctable scroll" hidden></div><p class="how"></p>';
      const btn = host.querySelector('button');
      btn.onclick = () => {
        const on = btn.getAttribute('aria-pressed') !== 'true';
        btn.setAttribute('aria-pressed', on); btn.textContent = on ? 'Show chart' : 'Show data';
        host.querySelector('.plot').hidden = on; host.querySelector('.ctable').hidden = !on; draw(host);
      };
      const svg = host.querySelector('svg');
      svg.addEventListener('pointermove', e => { const g = host._g; if (!g) return; const r = svg.getBoundingClientRect(); hover(host, nearest(g.xs, g.inv(e.clientX - r.left))); });
      svg.addEventListener('pointerleave', () => hover(host, -1));
      svg.addEventListener('blur', () => hover(host, -1));
      svg.addEventListener('keydown', e => {
        if (e.key !== 'ArrowLeft' && e.key !== 'ArrowRight') return; e.preventDefault();
        const n = host._cfg.xs.length, i = host._hi >= 0 ? host._hi : Math.floor(n / 2);
        hover(host, Math.max(0, Math.min(n - 1, i + (e.key === 'ArrowRight' ? 1 : -1))));
      });
      let w = 0; const ro = new ResizeObserver(() => { const nw = host.clientWidth; if (nw && nw !== w) { w = nw; draw(host); } }); ro.observe(host);
    }
    draw(host);
  }
  const nearest = (xs, x) => { let b = 0; xs.forEach((v, i) => { if (Math.abs(v - x) < Math.abs(xs[b] - x)) b = i; }); return b; };

  function draw(host) {
    const c = host._cfg, W = host.querySelector('.plot').clientWidth || host.clientWidth; 
    host.querySelector('h3').textContent = c.title;
    host.querySelector('.csub').textContent = c.sub || ''; host.querySelector('.how').textContent = c.how || '';
    const lines = c.lines || [], areas = c.areas || [], dots = c.dots || [], refs = c.refs || [];
    host.querySelector('.legend').innerHTML = (lines.length + areas.length > 1)
      ? areas.map(a => `<span><i class="sw" style="background:${a.color}"></i>${esc(a.name)}</span>`).join('') +
        lines.map(l => `<span><i class="ln" style="background:${l.color}"></i>${esc(l.name)}</span>`).join('') : '';
    if (!host.querySelector('.ctable').hidden) return table(host);
    if (!W) return;
    const H = c.h || 280, mL = 58, mR = 24, mT = 24, mB = 46, pw = W - mL - mR, ph = H - mT - mB;
    const x0 = c.x.min, x1 = c.x.max;
    let all = []; lines.forEach(l => all.push(...l.ys)); areas.forEach(a => all.push(...a.hi)); refs.forEach(r => r.y != null && all.push(r.y));
    dots.forEach(d => all.push(d.y)); all = all.filter(isFinite);
    let top = Math.max(1e-6, ...all); let capped = false;
    if (c.y.cap && top > c.y.cap) { top = c.y.cap; capped = true; }
    const yt = ticks(0, top, 5); let y1 = yt.t[yt.t.length - 1]; if (y1 < top - 1e-9) { y1 = +(y1 + yt.st).toPrecision(12); yt.t.push(y1); }
    const X = v => mL + (v - x0) / (x1 - x0) * pw, Y = v => mT + ph - v / y1 * ph;
    const xt = ticks(x0, x1, Math.max(3, Math.floor(pw / 85)));
    const id = host._id || (host._id = 'cp' + Math.random().toString(36).slice(2, 8));
    const path = ys => { let s = '', pen = false; ys.forEach((y, i) => { if (!isFinite(y)) { pen = false; return; } s += (pen ? 'L' : 'M') + X(c.xs[i]).toFixed(1) + ' ' + Math.max(-2000, Y(y)).toFixed(1); pen = true; }); return s; };
    let g = `<defs><clipPath id="${id}"><rect x="${mL}" y="${mT}" width="${pw}" height="${ph}"/></clipPath></defs>`;
    yt.t.forEach(v => { g += `<line x1="${mL}" x2="${W - mR}" y1="${Y(v)}" y2="${Y(v)}" stroke="${v ? '#e3e9f1' : '#9fb0c6'}"/><text x="${mL - 8}" y="${Y(v) + 4}" text-anchor="end">${y1 >= 10000 ? (v ? fmt(v / 1000, y1 < 40000 && yt.st % 1000 ? 1 : 0) + 'K' : 0) : fmt(v, yt.dec)}</text>`; });
    xt.t.forEach(v => { g += `<text x="${X(v)}" y="${mT + ph + 18}" text-anchor="middle">${fmt(v, xt.dec)}</text>`; });
    g += `<text class="ax" x="${mL + pw / 2}" y="${H - 6}" text-anchor="middle">${esc(c.x.label)}</text><text class="ax" x="4" y="13">${esc(c.y.label)}</text>`;
    g += `<g clip-path="url(#${id})">`;
    areas.forEach(a => { const n = c.xs.length; let s = path(a.hi); for (let i = n - 1; i >= 0; i--) s += 'L' + X(c.xs[i]).toFixed(1) + ' ' + Y(a.lo[i]).toFixed(1); g += `<path d="${s}Z" fill="${a.color}" fill-opacity=".85" stroke="#fff" stroke-width="2"/>`; });
    g += '</g>';
    const refR = dots.length && X(dots[0].x) < mL + pw * .5;
    refs.forEach(r => {
      if (r.y != null) g += `<line x1="${mL}" x2="${W - mR}" y1="${Y(r.y)}" y2="${Y(r.y)}" stroke="#33445c" stroke-width="1.5" stroke-dasharray="6 4"/><text class="lab halo" x="${refR ? W - mR - 6 : mL + 6}" text-anchor="${refR ? 'end' : 'start'}" y="${Y(r.y) - 6}">${esc(r.label)}</text>`;
      else if (r.x >= x0 && r.x <= x1) { const e = X(r.x) > mL + pw * .6; g += `<line y1="${mT}" y2="${mT + ph}" x1="${X(r.x)}" x2="${X(r.x)}" stroke="#33445c" stroke-width="1.5" stroke-dasharray="6 4"/><text class="lab halo" text-anchor="${e ? 'end' : 'start'}" x="${X(r.x) + (e ? -6 : 6)}" y="${mT + 13}">${esc(r.label)}</text>`; }
    });
    g += `<g clip-path="url(#${id})">`;
    lines.forEach(l => { g += `<path d="${path(l.ys)}" fill="none" stroke="${l.color}" stroke-width="${l.w || 2}" stroke-linejoin="round" stroke-linecap="round"/>`; });
    g += '</g><g class="hv"></g>';
    /* operating points, labelled away from each other */
    const vis = dots.filter(d => d.x >= x0 - 1e-9 && d.x <= x1 + 1e-9 && isFinite(d.y) && d.y <= y1);
    const place = [];
    vis.forEach(d => {
      const px = X(d.x), py = Y(d.y), w = d.name.length * 7 + 4;
      const opts = [[px + 10, py - 10, 'start'], [px - 10, py - 10, 'end'], [px + 10, py + 20, 'start'], [px - 10, py + 20, 'end'], [px + 10, py - 28, 'start'], [px - 10, py + 38, 'end']];
      const box = o => ({ a: o[2] === 'start' ? o[0] : o[0] - w, b: o[2] === 'start' ? o[0] + w : o[0], t: o[1] - 12, u: o[1] + 4 });
      const ok = o => { const b = box(o); return b.a > mL && b.b < W - 2 && b.t > 0 && b.u < mT + ph && !place.some(q => b.a < q.b && b.b > q.a && b.t < q.u && b.u > q.t); };
      const clear = o => { const b = box(o); return !lines.some(l => l.ys.some((y, i) => { const qx = X(c.xs[i]), qy = Y(y); return qx > b.a - 3 && qx < b.b + 3 && qy > b.t - 2 && qy < b.u + 2; })); };
      const o = opts.find(q => ok(q) && clear(q)) || opts.find(ok); place.push({ a: px - 6, b: px + 6, t: py - 6, u: py + 6 });
      g += `<circle cx="${px}" cy="${py}" r="5.5" fill="${d.color}" stroke="#fff" stroke-width="2"/>`;
      if (o) { place.push(box(o)); g += `<text class="lab halo" x="${o[0]}" y="${o[1]}" text-anchor="${o[2]}">${esc(d.name)}</text>`; }
    });
    if (capped) g += `<text class="lab halo" x="${W - mR}" y="13" text-anchor="end">Curve continues above ${fmt(y1)}</text>`;
    const svg = host.querySelector('svg');
    svg.setAttribute('viewBox', `0 0 ${W} ${H}`); svg.setAttribute('height', H); svg.setAttribute('width', W);
    svg.setAttribute('aria-label', c.title + '. Use left and right arrow keys to read values.');
    svg.innerHTML = g;
    host._g = { xs: c.xs, X, Y, mT, ph, W, y1, inv: px => x0 + (px - mL) / pw * (x1 - x0) };
  }

  function rowsOf(c, i) {
    return (c.areas || []).map(a => [a.name, a.hi[i] - a.lo[i], a.color]).concat((c.lines || []).map(l => [l.name, l.ys[i], l.color]));
  }
  function hover(host, i) {
    const c = host._cfg, g = host._g, tip = host.querySelector('.tip'), hv = host.querySelector('.hv'); host._hi = i;
    if (!g || !hv) return; if (i < 0) { tip.hidden = true; hv.innerHTML = ''; return; }
    const x = c.xs[i], px = g.X(x);
    hv.innerHTML = `<line x1="${px}" x2="${px}" y1="${g.mT}" y2="${g.mT + g.ph}" stroke="#6b7f99"/>` + (c.lines || []).filter(l => l.ys[i] <= g.y1).map(l => `<circle cx="${px}" cy="${g.Y(l.ys[i])}" r="4" fill="${l.color}" stroke="#fff" stroke-width="2"/>`).join('');
    tip.innerHTML = `<b>${esc(c.x.label)}: ${fmt(x, c.x.dec)}</b>` + rowsOf(c, i).map(r => `<span><i style="background:${r[2]}"></i>${esc(r[0])}<em>${fmt(r[1], c.y.dec)}</em></span>`).join('') + (c.refs || []).filter(r => r.y != null).map(r => `<span><i></i>${esc(r.label)}</span>`).join('');
    tip.hidden = false; const tw = tip.offsetWidth;
    tip.style.left = Math.max(0, Math.min(g.W - tw, px + (px > g.W / 2 ? -tw - 12 : 12))) + 'px';
  }
  function table(host) {
    const c = host._cfg, n = c.xs.length, st = Math.max(1, Math.round((n - 1) / 15)), names = rowsOf(c, 0).map(r => r[0]); let b = '';
    for (let i = 0; i < n; i += st) b += `<tr><th scope="row">${fmt(c.xs[i], c.x.dec)}</th>${rowsOf(c, i).map(r => `<td>${fmt(r[1], c.y.dec)}</td>`).join('')}</tr>`;
    host.querySelector('.ctable').innerHTML = `<p class="csub">${esc(c.y.label)}${(c.refs || []).map(r => '. ' + esc(r.label)).join('')}</p><table><thead><tr><th>${esc(c.x.label)}</th>${names.map(s => `<th>${esc(s)}</th>`).join('')}</tr></thead><tbody>${b}</tbody></table>`;
  }
  root.Charts = { card, fmt, esc };
})(window);
