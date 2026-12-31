/* Interactive 3D view: bored piles in a cut-away soil block, drawn to one common
   depth scale. One WebGL canvas is shared and moved to whichever page is open. */
(function (root) {
  'use strict';
  const fmt = root.Charts.fmt, esc = root.Charts.esc;
  const el = document.createElement('div'); el.className = 'viewer';
  el.innerHTML = '<p class="vsay"></p><div class="vbar"><label>Length shown<select id="v-basis"><option value="req">Required length</option><option value="prov">Length provided</option></select></label><label>Pile width in drawing<select id="v-ex"><option value="1">Real width</option><option value="2">2 times wider</option><option value="3" selected>3 times wider</option></select></label><span class="vbtns"><button type="button" data-z="in" aria-label="Zoom in">+</button><button type="button" data-z="out" aria-label="Zoom out">−</button><button type="button" data-z="reset">Reset view</button></span></div><div class="vstage" tabindex="0" role="img" aria-label="3D view of bored piles in soil. Drag or use arrow keys to rotate."><div class="vlabels"></div></div><p class="vnote"></p><div class="vcap"></div>';
  const stage = el.querySelector('.vstage'), labels = el.querySelector('.vlabels'), cap = el.querySelector('.vcap'), note = el.querySelector('.vnote');
  const basis = el.querySelector('#v-basis'), exSel = el.querySelector('#v-ex');
  let piles = [], T = root.THREE, R, scene, cam, group, dead = false, pend = false;
  const home = { az: 0.42, pol: 1.32, zoom: 1 }; let v = Object.assign({}, home), geo, mat, fit = { H: 30, W: 20 }, marks = [];

  function init() {
    if (R || dead) return;
    try {
      R = new T.WebGLRenderer({ antialias: true, alpha: true });
    } catch (e) { dead = true; return; }
    R.setPixelRatio(Math.min(2, root.devicePixelRatio || 1));
    stage.prepend(R.domElement); scene = new T.Scene(); cam = new T.PerspectiveCamera(26, 1, 0.1, 5000);
    scene.add(new T.HemisphereLight(0xffffff, 0x4a5a70, 0.75)); const s = new T.DirectionalLight(0xffffff, 0.7); s.position.set(-0.6, 0.9, 1.2); scene.add(s);
    const cv = document.createElement('canvas'); cv.width = cv.height = 128; const x = cv.getContext('2d'); x.fillStyle = '#8b7d6a'; x.fillRect(0, 0, 128, 128);
    let sd = 7; const rnd = () => (sd = sd * 16807 % 2147483647) / 2147483647; /* fixed soil-grain texture, decorative only */
    for (let i = 0; i < 900; i++) { x.fillStyle = rnd() > .5 ? 'rgba(255,240,215,.10)' : 'rgba(35,25,15,.12)'; x.fillRect(rnd() * 128, rnd() * 128, 1 + rnd() * 3, 1 + rnd() * 2); }
    const tx = new T.CanvasTexture(cv); tx.wrapS = tx.wrapT = T.RepeatWrapping;
    geo = { box: new T.BoxGeometry(1, 1, 1), cyl: new T.CylinderGeometry(1, 1, 1, 40), cone: new T.ConeGeometry(1, 1, 20) };
    const L = c => new T.MeshLambertMaterial({ color: c }), B = c => new T.MeshBasicMaterial({ color: c });
    mat = { soil: new T.MeshLambertMaterial({ map: tx }), top: L(0xb3a58d), conc: L(0xe4e9ef), idle: L(0x8e9bab), shaft: B(0x2fe0f7), base: B(0x7db4ff), load: B(0xffffff), line: new T.LineBasicMaterial({ color: 0xffffff, transparent: true, opacity: .28 }), tx };
    group = new T.Group(); scene.add(group);
  }
  function mesh(g, m, sx, sy, sz, x, y, z) { const o = new T.Mesh(g, m); o.scale.set(sx, sy, sz); o.position.set(x, y, z); group.add(o); return o; }
  function arrow(m, x, y, z, len, t, down) { /* tail at y, pointing up (or down) */
    const h = Math.min(len * .45, t * 5), s = down ? -1 : 1;
    mesh(geo.cyl, m, t, len - h, t, x, y + s * (len - h) / 2, z); const c = mesh(geo.cone, m, t * 2.5, h, t * 2.5, x, y + s * (len - h / 2), z); if (down) c.rotation.x = Math.PI;
  }
  function build() {
    while (group.children.length) { const c = group.children[0]; group.remove(c); if (c.isLine || c.userData.own) c.geometry.dispose(); }
    marks = []; const ex = +exSel.value, n = piles.length;
    const Lmax = Math.max(...piles.map(p => p.L), 4), Dm = Math.max(...piles.map(p => p.D)) * ex;
    const H = Lmax * 1.16 + 1, W = Math.max(H * .34, Dm * 2.8), dep = W * .6, gap = W * .16, full = n * W + (n - 1) * gap;
    const fm = Math.max(1e-9, ...piles.map(p => p.fs)), qm = Math.max(1e-9, ...piles.map(p => p.qb));
    mat.tx.repeat.set(2, Math.max(2, 2 * H / W));
    const st = H > 60 ? 20 : H > 25 ? 10 : H > 10 ? 5 : 2, t = H * .0042;
    piles.forEach((p, i) => {
      const cx = -full / 2 + W / 2 + i * (W + gap), r = p.D * ex / 2, L = Math.max(p.L, .15);
      const b = mesh(geo.box, [mat.soil, mat.soil, mat.top, mat.soil, mat.soil, mat.soil], W, H, dep, cx, -H / 2, -dep / 2); b.renderOrder = 0;
      for (let d = st; d < H; d += st) { const g = new T.BufferGeometry().setFromPoints([new T.Vector3(cx - W / 2, -d, .02), new T.Vector3(cx + W / 2, -d, .02)]); group.add(new T.Line(g, mat.line)); if (!i) marks.push({ p: [cx - W / 2, -d, 0], h: d + ' m', c: 'depth' }); }
      /* shaft split into contributing and excluded lengths */
      const a = Math.min(L, p.top || 0), z = Math.max(a, L - (p.bot || 0)), seg = (y0, y1, m) => y1 - y0 > 1e-6 && mesh(geo.cyl, m, r, y1 - y0, r, cx, -(y0 + y1) / 2, 0);
      seg(0, a, mat.idle); seg(a, z, mat.conc); seg(z, L, mat.idle);
      const stick = H * .02; mesh(geo.cyl, mat.conc, r, stick, r, cx, stick / 2, 0);
      const k = Math.max(1, Math.round((z - a) / (H / 12))), len = H * .055 * (p.fs / fm), off = r + t * 5;
      if (p.fs > 0) for (let j = 0; j < k; j++) { const y = -(a + (z - a) * (j + .5) / k) - len / 2; if (z > a) { arrow(mat.shaft, cx - off, y, .1, len, t, 0); arrow(mat.shaft, cx + off, y, .1, len, t, 0); } }
      const bl = H * .085 * (p.qb / qm); if (p.qb > 0) [-.62, 0, .62].forEach(f => arrow(mat.base, cx + f * Math.max(r, t * 6), -L - bl - t * 2, .15, bl, t * 1.25, 0));
      arrow(mat.load, cx, stick + H * .1, 0, H * .09, t * 1.8, 1);
      marks.push({ p: [cx, stick + H * .115, 0], h: '<b>' + esc(p.name) + '</b>', c: 'pname' }, { p: [cx + r + t * 10, -L, 0], h: fmt(p.L, 2) + ' m', c: 'toe' });
    });
    fit = { H: H * 1.24, W: full + W * .35, y: -H / 2 + H * .06 };
  }
  function render() {
    pend = false; if (dead || !R || !el.isConnected) return;
    const w = stage.clientWidth, h = stage.clientHeight; if (!w || !h) return;
    R.setSize(w, h, false); cam.aspect = w / h;
    const tan = Math.tan(cam.fov * Math.PI / 360), d = Math.max(fit.H / 2 / tan, fit.W / 2 / tan / cam.aspect) * 1.06 / v.zoom + fit.W * .1;
    cam.position.set(d * Math.sin(v.pol) * Math.sin(v.az), fit.y + d * Math.cos(v.pol), d * Math.sin(v.pol) * Math.cos(v.az)); cam.near = d / 100; cam.far = d * 10; cam.lookAt(0, fit.y, 0); cam.updateProjectionMatrix(); cam.updateMatrixWorld();
    R.render(scene, cam); const front = Math.cos(v.az) > 0.15;
    labels.innerHTML = marks.map(m => { const q = new T.Vector3(...m.p).project(cam), x = (q.x + 1) / 2 * w, y = (1 - q.y) / 2 * h; if (q.z > 1 || (!front && m.c !== 'pname') || y < 0 || y > h) return ''; const lx = m.c === 'toe' ? Math.min(x, w - 78) : x; return `<span class="${m.c}" style="left:${lx.toFixed(1)}px;top:${y.toFixed(1)}px">${m.h}</span>`; }).join('');
  }
  const ask = () => { if (!pend) { pend = true; requestAnimationFrame(render); } };

  function flat() { /* fallback when WebGL is not available */
    const n = piles.length, Lm = Math.max(...piles.map(p => p.L), 1), ex = +exSel.value, s = 300 / Lm;
    labels.innerHTML = ''; let g = ''; piles.forEach((p, i) => { const cx = 160 + i * 220, w = Math.max(4, p.D * ex * s); g += `<rect x="${cx - 100}" y="50" width="200" height="340" fill="#8b7d6a"/><rect x="${cx - w / 2}" y="42" width="${w}" height="${8 + p.L * s}" fill="#e4e9ef"/><text x="${cx}" y="28" text-anchor="middle" fill="#fff">${esc(p.name)}</text><text x="${cx}" y="${70 + p.L * s}" text-anchor="middle" fill="#fff">${fmt(p.L, 2)} m</text>`; });
    let o = stage.querySelector('.flat'); if (!o) { o = document.createElement('div'); o.className = 'flat'; stage.prepend(o); } o.innerHTML = `<svg viewBox="0 0 ${100 + n * 220} 400" width="100%" height="100%">${g}</svg>`;
  }
  /* get(basis) returns [{name, D, L, fs, qb, top, bot, Qs, Qb, vol}] */
  let get = () => [], say = () => '';
  function update() {
    piles = get(basis.value); el.querySelector('.vsay').textContent = say(basis.value); if (!piles.length) return; init();
    const x = +exSel.value;
    note.textContent = (x > 1 ? 'Piles are drawn ' + x + ' times wider than real so they are easy to see; the calculation is not affected. ' : 'Drawn to true scale. ') + 'Cyan arrows: soil gripping the side of the pile. Blue arrows: soil pushing up at the base. White arrow: the load. Longer arrows mean stronger soil.' + (piles.some(p => p.top) ? ' Grey shaft lengths are excluded from resistance.' : '') + ' Drag to rotate. Click the model, then scroll to zoom.';
    cap.innerHTML = '<table><thead><tr><th></th>' + piles.map(p => `<th>${esc(p.name)}</th>`).join('') + '</tr></thead><tbody>' + [['Diameter, m', 'D', 2], ['Length, m', 'L', 2], ['Shaft resistance, kN', 'Qs', 0, 'shaft'], ['Base resistance, kN', 'Qb', 0, 'base'], ['Pile volume, m³', 'vol', 1]].map(r => `<tr><th scope="row">${r[3] ? `<i class="${r[3]}"></i>` : ''}${r[0]}</th>${piles.map(p => `<td>${fmt(p[r[1]], r[2])}</td>`).join('')}</tr>`).join('') + '</tbody></table>';
    if (dead) return flat(); build(); ask();
  }
  basis.onchange = exSel.onchange = update;
  const pts = new Map(); let pinch = 0;
  stage.addEventListener('pointerdown', e => { pts.set(e.pointerId, e); stage.setPointerCapture(e.pointerId); pinch = 0; });
  stage.addEventListener('pointermove', e => {
    const o = pts.get(e.pointerId); if (!o) return;
    if (pts.size === 1) { v.az -= (e.clientX - o.clientX) * .008; v.pol = Math.max(.35, Math.min(1.75, v.pol - (e.clientY - o.clientY) * .006)); }
    pts.set(e.pointerId, e);
    if (pts.size === 2) { const [a, b] = [...pts.values()], d = Math.hypot(a.clientX - b.clientX, a.clientY - b.clientY); if (pinch) zoom(d / pinch); pinch = d; }
    ask();
  });
  ['pointerup', 'pointercancel'].forEach(t => stage.addEventListener(t, e => { pts.delete(e.pointerId); pinch = 0; }));
  const zoom = f => { v.zoom = Math.max(.6, Math.min(6, v.zoom * f)); ask(); };
  stage.addEventListener('wheel', e => { if (document.activeElement !== stage && !e.ctrlKey) return; e.preventDefault(); zoom(Math.exp(-e.deltaY * .0015)); }, { passive: false });
  stage.addEventListener('keydown', e => { const k = { ArrowLeft: [-.1, 0], ArrowRight: [.1, 0], ArrowUp: [0, -.08], ArrowDown: [0, .08] }[e.key]; if (k) { e.preventDefault(); v.az += k[0]; v.pol = Math.max(.35, Math.min(1.75, v.pol + k[1])); ask(); } });
  el.querySelector('.vbtns').onclick = e => { const z = e.target.dataset.z; if (z === 'in') zoom(1.25); if (z === 'out') zoom(.8); if (z === 'reset') { v = Object.assign({}, home); ask(); } };
  const vro = new ResizeObserver(ask); vro.observe(stage);
  root.Viewer = { mount(slot, fn, sayFn) { say = sayFn; if (el.parentNode !== slot) slot.appendChild(el); get = fn; update(); }, update };
})(window);
