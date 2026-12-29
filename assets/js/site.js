/* Hero dot field and section reveals.
   The hero has three interaction styles, chosen by <html data-hero="lens|network|sort">:
   lens     a magnifying lens with a crosshair and live readout
   network  dots near the cursor link up into a graph
   sort     click (or the button) to sort the dots into a histogram and back */
(() => {
  const root = document.documentElement;
  const reduceMQ = matchMedia('(prefers-reduced-motion: reduce)');

  // Section reveals
  const items = document.querySelectorAll('.reveal');
  if ('IntersectionObserver' in window && !reduceMQ.matches) {
    const io = new IntersectionObserver(es => es.forEach(e => { if (e.isIntersecting) { e.target.classList.add('in'); io.unobserve(e.target); } }), { rootMargin:'0px 0px -8% 0px' });
    items.forEach(i => io.observe(i));
  } else items.forEach(i => i.classList.add('in'));

  const hero = document.querySelector('.hero');
  const cv = hero && hero.querySelector('canvas');
  if (!cv || !cv.getContext) return;
  const ctx = cv.getContext('2d');
  const sortBtn = hero.querySelector('[data-sort]');
  let W = 0, H = 0, pts = [], shape = 'name', col = {}, visible = true, raf = 0, fadeT = 0;
  const lens = { x:-1e4, y:-1e4, on:false, a:0 };
  const variant = () => root.dataset.hero || 'network';
  const R = () => variant() === 'network' ? 150 : W < 640 ? 70 : 96;

  function colors() {
    const cs = getComputedStyle(hero), v = n => cs.getPropertyValue(n).trim();
    col = { ink:v('--ink'), jade:v('--jade'), sun:v('--sun'), bg:v('--bg'), surface:v('--surface'), line:v('--line'), muted:v('--ink-muted') };
  }
  const area = () => W < 860
    ? { x0:W * .06, x1:W * .94, y0:H * .07, y1:H * .36 }
    : { x0:Math.max(W * .06, (W - 1120) / 2 + 32), x1:Math.min(W * .94, (W + 1120) / 2 - 32), y0:H * .08, y1:H * .5 };

  function nameShape(N) {
    const a = area(), txt = W < 640 ? 'Anuska' : 'Anuska Acharya';
    const o = document.createElement('canvas'), oc = o.getContext('2d');
    o.width = W; o.height = H;
    const fs = Math.min((a.x1 - a.x0) / (txt.length * .58), (a.y1 - a.y0) * .62);
    oc.font = `700 ${fs}px Geist, system-ui, sans-serif`;
    oc.textAlign = 'center'; oc.textBaseline = 'middle';
    oc.fillText(txt, W / 2, (a.y0 + a.y1) / 2);
    const d = oc.getImageData(0, 0, W, H).data;
    let out = [];
    for (let step = 2; step < 40; step++) {
      out = [];
      for (let y = 0; y < H; y += step) for (let x = 0; x < W; x += step) if (d[(y * W + x) * 4 + 3] > 128) out.push([x, y]);
      if (out.length <= N) break;
    }
    return out;
  }
  function histShape(N) {   // dots stacked into a bell-shaped histogram
    const a = area(), gap = W < 640 ? 9 : 13;
    const bins = Math.floor((a.x1 - a.x0) / gap), mid = (bins - 1) / 2, sd = bins / 6.5;
    const w = Array.from({ length:bins }, (_, i) => Math.exp(-((i - mid) ** 2) / (2 * sd * sd)) * (0.85 + Math.random() * .3));
    const sum = w.reduce((s, x) => s + x, 0);
    const counts = w.map(x => Math.floor(x / sum * N));
    let left = N - counts.reduce((s, x) => s + x, 0), k = 0;
    while (left-- > 0) counts[Math.round(mid + ((k++ % 7) - 3))]++;
    const maxC = Math.max(...counts), dy = Math.min(gap * .62, (a.y1 - a.y0 + 40) / maxC);
    const x0 = a.x0 + ((a.x1 - a.x0) - (bins - 1) * gap) / 2, base = a.y1 + 20, out = [];
    counts.forEach((c, i) => { for (let j = 0; j < c; j++) out.push([x0 + i * gap, base - j * dy]); });
    return out;
  }
  function targets() {
    const N = pts.length;
    if (shape === 'hist') { // fall into place left to right, lowest dots first
      const T = histShape(N).sort((p, q) => p[0] - q[0] || q[1] - p[1]);
      const order = pts.map((p, i) => i).sort((i, j) => pts[i].x - pts[j].x);
      order.forEach((pi, k) => { const p = pts[pi], t = T[k]; p.tx = t[0]; p.ty = t[1]; p.on = true; p.wait = reduceMQ.matches ? 0 : (t[0] - area().x0) / W * 40; });
    } else {
      const T = nameShape(N);
      for (let i = T.length - 1; i > 0; i--) { const j = Math.random() * (i + 1) | 0; [T[i], T[j]] = [T[j], T[i]]; }
      pts.forEach((p, i) => { const t = T[i % T.length]; p.tx = t[0]; p.ty = t[1]; p.on = i < T.length; p.wait = 0; });
    }
    if (reduceMQ.matches) pts.forEach(p => { p.x = p.tx; p.y = p.ty; });
  }
  function resize() {
    if (cv.clientWidth === W && cv.clientHeight === H) return;
    const dpr = Math.min(devicePixelRatio || 1, 2);
    W = cv.clientWidth; H = cv.clientHeight;
    cv.width = W * dpr; cv.height = H * dpr; ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    const N = W < 640 ? 800 : 1400;
    if (pts.length !== N) { pts = []; for (let i = 0; i < N; i++) pts.push({ x:Math.random() * W, y:Math.random() * H, vx:0, vy:0, tx:0, ty:0, on:true, s:Math.random(), wait:0, d:1e4 }); }
    colors(); targets(); kick();
  }

  function dot(x, y, r) { ctx.beginPath(); ctx.arc(x, y, r, 0, 7); ctx.fill(); }

  function step() {
    raf = 0;
    const still = reduceMQ.matches, v = variant(), r = R();
    lens.a += ((lens.on ? 1 : 0) - lens.a) * .18;
    if (lens.a < .01) lens.a = 0;
    ctx.clearRect(0, 0, W, H);
    let moving = false;
    const near = [];
    for (const p of pts) {
      const dx = p.x - lens.x, dy = p.y - lens.y, d = Math.hypot(dx, dy) || 1;
      p.d = d;
      if (!still) {
        if (p.wait > 0) { p.wait--; moving = true; }
        else {
          if (lens.on && d < r) {
            if (v === 'sort') { const f = (1 - d / r) * 2.2; p.vx += dx / d * f; p.vy += dy / d * f; } // push
          }
          p.vx += (p.tx - p.x) * .02; p.vy += (p.ty - p.y) * .02;
          p.vx *= .86; p.vy *= .86; p.x += p.vx; p.y += p.vy;
          if (Math.abs(p.vx) + Math.abs(p.vy) > .05) moving = true;
        }
      }
      if (v === 'network' && d < r && lens.a && p.s < .28) near.push(p);   // a sparse subset become graph nodes
    }

    // network edges, drawn under the dots
    if (v === 'network' && lens.a) {
      ctx.lineWidth = 1; ctx.strokeStyle = col.jade;
      const link = W < 640 ? 40 : 50;
      for (let i = 0; i < near.length; i++) for (let j = i + 1; j < near.length; j++) {
        const a = near[i], b = near[j], dd = Math.hypot(a.x - b.x, a.y - b.y);
        if (dd < link) { ctx.globalAlpha = (1 - dd / link) * (1 - Math.max(a.d, b.d) / r) * .8 * lens.a; ctx.beginPath(); ctx.moveTo(a.x, a.y); ctx.lineTo(b.x, b.y); ctx.stroke(); }
      }
      near.sort((a, b) => a.d - b.d);
      ctx.strokeStyle = col.sun;
      near.slice(0, 7).forEach(p => { ctx.globalAlpha = .55 * lens.a * (1 - p.d / r); ctx.beginPath(); ctx.moveTo(lens.x, lens.y); ctx.lineTo(p.x, p.y); ctx.stroke(); });
      ctx.globalAlpha = lens.a; ctx.fillStyle = col.sun; dot(lens.x, lens.y, 3.5);
    }

    // dots
    for (const p of pts) {
      if (v === 'lens' && lens.a > .5 && p.d < r) continue;    // hidden under the lens glass
      const glow = v === 'lens' ? 0 : v === 'network' ? (p.s < .28 && p.d < r ? (1 - p.d / r) * lens.a : 0) : Math.max(0, 1 - p.d / (r * 1.6)) * lens.a;
      ctx.globalAlpha = p.on ? .5 + .5 * glow : .1;
      ctx.fillStyle = glow > .45 ? (v === 'network' ? col.jade : col.sun) : glow > .1 ? col.jade : col.ink;
      dot(p.x, p.y, 1.2 + glow * (v === 'network' ? 1.8 : 2.2) + p.s * .4);
    }

    // magnifying lens
    if (v === 'lens' && lens.a) {
      const Z = 2.2, a = lens.a;
      ctx.save();
      ctx.globalAlpha = .94 * a; ctx.fillStyle = col.surface;
      ctx.beginPath(); ctx.arc(lens.x, lens.y, r, 0, 7); ctx.fill();
      ctx.clip();
      ctx.globalAlpha = .9 * a; ctx.strokeStyle = col.line; ctx.lineWidth = 1;
      for (let g = -r; g <= r; g += 22) { ctx.beginPath(); ctx.moveTo(lens.x + g, lens.y - r); ctx.lineTo(lens.x + g, lens.y + r); ctx.moveTo(lens.x - r, lens.y + g); ctx.lineTo(lens.x + r, lens.y + g); ctx.stroke(); }
      let n = 0;
      for (const p of pts) {
        if (p.d > r / Z || !p.on) continue;
        n++;
        const mx = lens.x + (p.x - lens.x) * Z, my = lens.y + (p.y - lens.y) * Z, c = p.d / (r / Z);
        ctx.globalAlpha = a; ctx.fillStyle = c < .45 ? col.sun : col.jade;
        dot(mx, my, (1.3 + p.s * .4) * Z);
      }
      ctx.restore();
      ctx.globalAlpha = a; ctx.strokeStyle = col.sun; ctx.lineWidth = 1.5;
      ctx.beginPath(); ctx.arc(lens.x, lens.y, r, 0, 7); ctx.stroke();
      ctx.lineWidth = 1;
      [[0, -1], [1, 0], [0, 1], [-1, 0]].forEach(([ux, uy]) => { ctx.beginPath(); ctx.moveTo(lens.x + ux * (r + 4), lens.y + uy * (r + 4)); ctx.lineTo(lens.x + ux * (r + 10), lens.y + uy * (r + 10)); ctx.stroke(); });
      ctx.fillStyle = col.muted; ctx.font = '500 11px "Geist Mono", ui-monospace, monospace'; ctx.textAlign = 'left';
      const tx = Math.min(lens.x + r * .72 + 8, W - 120), ty = lens.y + r * .72 + 18;
      ctx.fillText(`x ${Math.round(lens.x)}  y ${Math.round(lens.y)}`, tx, ty);
      ctx.fillText(`${n} points · ${Z}×`, tx, ty + 15);
    }
    if (v === 'sort' && lens.a > .02) { ctx.globalAlpha = .4 * lens.a; ctx.strokeStyle = col.sun; ctx.lineWidth = 1; ctx.beginPath(); ctx.arc(lens.x, lens.y, r, 0, 7); ctx.stroke(); }
    ctx.globalAlpha = 1;

    if (visible && !document.hidden && (moving || Math.abs(lens.a - (lens.on ? 1 : 0)) > .01 || (lens.on && !still && v !== 'lens'))) kick();
  }
  function kick() { if (!raf) raf = requestAnimationFrame(step); }

  const setLens = (cx, cy) => { const b = cv.getBoundingClientRect(); lens.x = cx - b.left; lens.y = cy - b.top; lens.on = true; kick(); };
  const endLens = delay => { clearTimeout(fadeT); fadeT = setTimeout(() => { lens.on = false; kick(); }, delay); };
  hero.addEventListener('pointermove', e => { if (e.pointerType === 'mouse') { clearTimeout(fadeT); setLens(e.clientX, e.clientY); } });
  hero.addEventListener('pointerleave', e => { if (e.pointerType === 'mouse') endLens(0); });
  hero.addEventListener('touchstart', e => { clearTimeout(fadeT); const t = e.touches[0]; setLens(t.clientX, t.clientY); }, { passive:true });
  hero.addEventListener('touchmove', e => { const t = e.touches[0]; setLens(t.clientX, t.clientY); }, { passive:true });
  hero.addEventListener('touchend', () => endLens(900), { passive:true });

  function toggleSort() {
    shape = shape === 'hist' ? 'name' : 'hist';
    if (sortBtn) sortBtn.textContent = shape === 'hist' ? 'Back to the name' : 'Sort the dots';
    targets(); kick();
  }
  if (sortBtn) sortBtn.addEventListener('click', toggleSort);
  hero.addEventListener('click', e => { if (variant() === 'sort' && !e.target.closest('a, button')) toggleSort(); });

  // The preview panel changes data-hero / data-palette at runtime.
  addEventListener('site:options', () => {
    colors();
    if (variant() !== 'sort' && shape === 'hist') { shape = 'name'; if (sortBtn) sortBtn.textContent = 'Sort the dots'; targets(); }
    kick();
  });

  if ('IntersectionObserver' in window) new IntersectionObserver(([e]) => { visible = e.isIntersecting; if (visible) kick(); }).observe(hero);
  document.addEventListener('visibilitychange', kick);
  matchMedia('(prefers-color-scheme: dark)').addEventListener?.('change', () => { colors(); kick(); });
  reduceMQ.addEventListener?.('change', () => { targets(); kick(); });
  let rt; addEventListener('resize', () => { clearTimeout(rt); rt = setTimeout(resize, 120); });
  (document.fonts ? document.fonts.load('700 40px Geist').then(() => document.fonts.ready) : Promise.resolve()).then(resize, resize);
})();
