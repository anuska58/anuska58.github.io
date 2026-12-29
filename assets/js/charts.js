/* Small SVG chart renderer. Every chart is drawn from the numbers below,
   at the figure's real pixel width, with an accessible data table. */
(() => {
  const DATA = {
    'himalaya-season': { type:'hbar', min:0, max:10, unit:'member deaths per 100 expeditions',
      rows:[['Winter',9.44,'9.44',true],['Spring',7.8,'≈7.8'],['Autumn',6.5,'≈6.5'],['Summer',1.0,'≈1.0']] },
    'himalaya-team': { type:'vbar', max:100, ticks:[0,25,50,75,100], fmt:v=>v+'%', unit:'main-peak success',
      rows:[['1–3 members',48.4,'48.4%'],['26+ members',78.7,'78.7%',true]] },
    'himalaya-altitude': { type:'dot', min:7000, max:8300, unit:'average recorded highpoint (m)',
      ref:{v:8000,label:'8,000 m'}, rows:[['1–3 members',7369,'7,369 m'],['26+ members',8123,'8,123 m',true]] },
    'flight-time': { type:'vbar', max:30, ticks:[0,10,20,30], fmt:v=>v+' min', unit:'mean departure delay (min)',
      rows:[['Morning (5–11:59 am)',1.79,'1.8 min'],['Evening (5–11:59 pm)',27.79,'27.8 min',true]] },
    'flight-distance': { type:'vbar', max:50, ticks:[0,25,50], fmt:v=>v+'%', unit:'share of flights arriving late',
      rows:[['1,000 miles or less',41.7,'41.7%'],['Over 1,000 miles',39.2,'39.2%']] },
    'flight-propagation': { type:'fit', max:60, a:-5.90, b:1.019, unit:'minutes' },
    'sus-scores': { type:'vbar', max:100, ticks:[0,50,100], fmt:v=>v, unit:'SUS score', hideValues:true, narrow:true,
      refs:[{v:80,label:'Mean 80'},{v:68,label:'Typical 68'}],
      rows:[['1',100,'100'],['2',77.5,'77.5'],['3',72.5,'72.5'],['4',57.5,'57.5'],['5',67.5,'67.5'],['6',87.5,'87.5'],['7',95,'95'],['8',82.5,'82.5']] },
    'chatgpt-tasks': { type:'hbar', min:0, max:8, unit:'participants who succeeded directly (of 8)', labelW:150,
      rows:[['Task 1: boy joins VR',7,'7 of 8'],['Task 2: change moods',6,'6 of 8'],['Task 3: restyle',7,'7 of 8']] },
    'lineage': { type:'share', unit:'share of reuse', labelW:0,
      rows:[['Multi-parent reuse that stayed within one model family',97.8,'97.8%'],['Derivatives within two generations of their origin',89.3,'89.3%']] }
  };

  Object.assign(DATA, {
    'seth-issues': { type:'hbar', min:0, max:8, unit:'participants who hit the issue (of 8)', labelW:200,
      rows:[['No recruitment or skill info',5,'5 of 8',true],['No contact email on projects',5,'5 of 8',true],['No project lead or team',4,'4 of 8'],['Cards look clickable, aren\u2019t',3,'3 of 8'],['Unclear project status',2,'2 of 8'],['Backtracking',2,'2 of 8'],['Confusing layout hierarchy',2,'2 of 8'],['No faculty publications',2,'2 of 8'],['Search leaves the site',1,'1 of 8']] },
    'seth-issues-top': { type:'hbar', min:0, max:8, unit:'participants who hit the issue (of 8)', labelW:200,
      rows:[['No recruitment or skill info',5,'5 of 8',true],['No contact email on projects',5,'5 of 8',true],['No project lead or team',4,'4 of 8'],['Cards look clickable, aren\u2019t',3,'3 of 8'],['Unclear project status',2,'2 of 8']] },
    'seth-task2': { type:'hbar', min:0, max:8, unit:'participants (of 8)', labelW:200,
      rows:[['Found a project of interest',8,'8 of 8'],['Identified the project lead',6,'6 of 8'],['Found contact info alone',4,'4 of 8',true],['Finished every step alone',4,'4 of 8',true]] },
    'enn-subgroups': { type:'dumbbell', min:40, max:100, unit:'share classified correctly (%)', labelW:200,
      rows:[['Healthy, no bankrupt neighbor',84.18,88.37],['Healthy, borderline',46.19,56.02],['Bankrupt, has bankrupt neighbor',87.96,85.40],['Bankrupt, isolated',67.62,59.33]] },
    'enn-flips': { type:'dumbbell', min:0, max:4, unit:'share of predictions flipped (%)', labelW:200, dec:2,
      rows:[['Nudge 0.05 SD',1.439,0.480],['Nudge 0.10 SD',2.638,0.719],['Nudge 0.25 SD',3.837,1.199]] },
    'enn-f2': { type:'vbar', max:0.5, ticks:[0,0.25,0.5], unit:'mean F2 score', rows:[['Without ENN',0.4017,'0.402'],['With ENN',0.4289,'0.429',true]] }
  });

  const NS = 'http://www.w3.org/2000/svg';
  const el = (t, a = {}, txt) => { const e = document.createElementNS(NS, t); for (const k in a) e.setAttribute(k, a[k]); if (txt != null) e.textContent = txt; return e; };
  const r1 = n => Math.round(n * 10) / 10;

  // Bars get a 4px rounded data end; the base stays square.
  function bar(x, y, w, h, dir) {
    if (w <= 0 || h <= 0) return '';
    const r = Math.min(4, dir === 'h' ? Math.min(w, h / 2) : Math.min(h, w / 2));
    return dir === 'h'
      ? `M${x},${y}H${x + w - r}Q${x + w},${y} ${x + w},${y + r}V${y + h - r}Q${x + w},${y + h} ${x + w - r},${y + h}H${x}Z`
      : `M${x},${y + h}V${y + r}Q${x},${y} ${x + r},${y}H${x + w - r}Q${x + w},${y} ${x + w},${y + r}V${y + h}Z`;
  }
  const mark = (svg, label) => { const g = el('g', { class:'c-mark' }); g.appendChild(el('title', {}, label)); svg.appendChild(g); return g; };

  function hbar(s, W, dot) {
    const narrow = W < 420;
    const labelW = (s.labelW || 96) * (narrow ? .8 : 1);
    const top = s.ref ? 26 : 4, rowH = 40, bh = 16;
    const x0 = labelW + 12, x1 = W - 64;
    const H = top + s.rows.length * rowH;
    const svg = el('svg', { viewBox:`0 0 ${W} ${H}`, width:W, height:H });
    const sx = v => x0 + (v - s.min) / (s.max - s.min) * (x1 - x0);
    if (s.ref) {
      const x = sx(s.ref.v);
      svg.appendChild(el('line', { class:'c-ref', x1:x, x2:x, y1:top - 6, y2:H }));
      svg.appendChild(el('text', { class:'c-reflabel', x, y:top - 12, 'text-anchor':'middle' }, s.ref.label));
    }
    s.rows.forEach(([lab, v, txt, key], i) => {
      const y = top + i * rowH + (rowH - bh) / 2, cy = y + bh / 2;
      const g = mark(svg, `${lab}: ${txt}`);
      g.appendChild(el('text', { class:'c-label', x:labelW, y:cy, 'text-anchor':'end', 'dominant-baseline':'central' }, narrow && s.rows.some(r => r[0].length > 18) ? lab.split(':')[0] : lab));
      if (dot) {
        g.appendChild(el('line', { class:'c-stem', x1:x0, x2:sx(v), y1:cy, y2:cy }));
        g.appendChild(el('circle', { class:'c-dot' + (key ? ' is-key' : ''), cx:sx(v), cy, r:7 }));
      } else {
        g.appendChild(el('path', { class:'c-bar' + (key ? ' is-key' : ''), d:bar(x0, y, sx(v) - x0, bh, 'h') }));
      }
      g.appendChild(el('text', { class:'c-value', x:sx(v) + (dot ? 14 : 8), y:cy, 'dominant-baseline':'central' }, txt));
      g.appendChild(el('rect', { x:0, y:top + i * rowH, width:W, height:rowH, fill:'transparent' }));
    });
    svg.insertBefore(el('line', { class:'c-axis', x1:x0, x2:x0, y1:top, y2:H }), svg.firstChild);
    return svg;
  }

  function dumbbell(s, W) {
    const narrow = W < 560, labelW = narrow ? 128 : s.labelW, rowH = narrow ? 56 : 40, top = narrow ? 14 : 6;
    const x0 = labelW + 12, x1 = W - (narrow ? 12 : 120), H = top + s.rows.length * rowH + (narrow ? 0 : 22);
    const svg = el('svg', { viewBox:`0 0 ${W} ${H}`, width:W, height:H });
    const sx = v => x0 + (v - s.min) / (s.max - s.min) * (x1 - x0);
    [s.min, (s.min + s.max) / 2, s.max].forEach(v => { svg.appendChild(el('line', { class:'c-grid', x1:sx(v), x2:sx(v), y1:top, y2:top + s.rows.length * rowH })); if (!narrow) svg.appendChild(el('text', { class:'c-tick', x:sx(v), y:H - 4, 'text-anchor':'middle' }, v + '%')); });
    s.rows.forEach(([lab, a, b], i) => {
      const cy = top + i * rowH + (narrow ? 18 : rowH / 2);
      const g = mark(svg, `${lab}: ${a}% without ENN, ${b}% with ENN`);
      g.appendChild(el('text', { class:'c-label', x: narrow ? 0 : labelW, y: narrow ? cy - 14 : cy, 'text-anchor': narrow ? 'start' : 'end', 'dominant-baseline':'central' }, lab));
      g.appendChild(el('line', { class:'c-stem', x1:sx(a), x2:sx(b), y1:cy + (narrow ? 8 : 0), y2:cy + (narrow ? 8 : 0) }));
      g.appendChild(el('circle', { class:'c-dot-a', cx:sx(a), cy:cy + (narrow ? 8 : 0), r:6 }));
      g.appendChild(el('circle', { class:'c-dot', cx:sx(b), cy:cy + (narrow ? 8 : 0), r:7 }));
      if (!narrow) g.appendChild(el('text', { class:'c-value', x:x1 + 14, y:cy, 'dominant-baseline':'central' }, `${a.toFixed(s.dec || 1)} \u2192 ${b.toFixed(s.dec || 1)}`));
      else g.appendChild(el('text', { class:'c-value', x:W - 12, y:cy - 14, 'text-anchor':'end', 'dominant-baseline':'central' }, `${a.toFixed(s.dec || 1)} \u2192 ${b.toFixed(s.dec || 1)}`));
      g.appendChild(el('rect', { x:0, y:top + i * rowH, width:W, height:rowH, fill:'transparent' }));
    });
    if (narrow) { svg.setAttribute('viewBox', `0 0 ${W} ${H}`); }
    return svg;
  }

  function vbar(s, W) {
    const H = s.narrow ? 220 : 240, l = 36, r = s.refs ? 76 : 8, t = 20, b = 40;
    const svg = el('svg', { viewBox:`0 0 ${W} ${H}`, width:W, height:H });
    const ph = H - t - b, pw = W - l - r;
    const sy = v => t + ph - v / s.max * ph;
    s.ticks.forEach(v => {
      svg.appendChild(el('line', { class:'c-grid', x1:l, x2:W - r, y1:sy(v), y2:sy(v) }));
      svg.appendChild(el('text', { class:'c-tick', x:l - 8, y:sy(v), 'text-anchor':'end', 'dominant-baseline':'central' }, v));
    });
    const n = s.rows.length, slot = pw / n, bw = Math.min(s.narrow ? 28 : 64, slot * .56);
    s.rows.forEach(([lab, v, txt, key], i) => {
      const cx = l + slot * i + slot / 2;
      const g = mark(svg, `${s.narrow ? 'Participant ' + lab : lab}: ${txt}`);
      g.appendChild(el('path', { class:'c-bar' + (key ? ' is-key' : ''), d:bar(cx - bw / 2, sy(v), bw, sy(0) - sy(v), 'v') }));
      if (!s.hideValues) g.appendChild(el('text', { class:'c-value', x:cx, y:sy(v) - 8, 'text-anchor':'middle' }, txt));
      const short = W < 420 && lab.includes('(') ? lab.split(' (')[0] : lab;
      g.appendChild(el('text', { class: s.narrow ? 'c-tick' : 'c-label', x:cx, y:H - b + 22, 'text-anchor':'middle' }, short));
      g.appendChild(el('rect', { x:cx - slot / 2, y:t, width:slot, height:H - t, fill:'transparent' }));
    });
    (s.refs || []).forEach((ref, i) => {
      const y = sy(ref.v);
      svg.appendChild(el('line', { class:'c-ref', x1:l, x2:W - r, y1:y, y2:y }));
      svg.appendChild(el('text', { class:'c-reflabel', x:W - r + 8, y, 'dominant-baseline':'central' }, ref.label));
    });
    if (s.narrow) svg.appendChild(el('text', { class:'c-tick', x:l + pw / 2, y:H - 2, 'text-anchor':'middle' }, 'Participant'));
    return svg;
  }

  function fit(s, W) {
    const H = Math.min(320, Math.max(240, W * .55)), l = 40, r = 12, t = 28, b = 44;
    const svg = el('svg', { viewBox:`0 0 ${W} ${H}`, width:W, height:H });
    const sx = v => l + v / s.max * (W - l - r), sy = v => t + (H - t - b) - v / s.max * (H - t - b);
    [0, 20, 40, 60].forEach(v => {
      svg.appendChild(el('line', { class:'c-grid', x1:l, x2:W - r, y1:sy(v), y2:sy(v) }));
      svg.appendChild(el('text', { class:'c-tick', x:l - 8, y:sy(v), 'text-anchor':'end', 'dominant-baseline':'central' }, v));
      svg.appendChild(el('text', { class:'c-tick', x:sx(v), y:H - b + 18, 'text-anchor':'middle' }, v));
    });
    svg.appendChild(el('text', { class:'c-reflabel', x:l - 8, y:t - 14 }, 'Arrival delay (min)'));
    svg.appendChild(el('text', { class:'c-reflabel', x:W - r, y:H - 4, 'text-anchor':'end' }, 'Departure delay (min)'));
    svg.appendChild(el('line', { class:'c-ref', x1:sx(0), y1:sy(0), x2:sx(60), y2:sy(60) }));
    const x0 = -s.a / s.b; // where the fitted line crosses zero
    const g = mark(svg, `Fitted: arrival = ${s.a.toFixed(2)} + ${s.b} × departure`);
    g.appendChild(el('path', { class:'c-line', d:`M${sx(x0)},${sy(0)}L${sx(60)},${sy(s.a + s.b * 60)}` }));
    g.appendChild(el('circle', { class:'c-dot is-key', cx:sx(60), cy:sy(s.a + s.b * 60), r:5 }));
    const wide = W > 420;
    svg.appendChild(el('text', { class:'c-label', x:sx(wide ? 33 : 30), y:sy(s.a + s.b * (wide ? 33 : 30)) + 22, 'text-anchor':'start' }, 'Fitted line, R² = 0.84'));
    svg.appendChild(el('text', { class:'c-reflabel', x:sx(wide ? 26 : 22), y:sy(wide ? 26 : 22) - 14, 'text-anchor':'end' }, 'Same delay (1:1)'));
    return svg;
  }

  function share(s, W) {
    const rowH = 64, bh = 14, H = s.rows.length * rowH;
    const svg = el('svg', { viewBox:`0 0 ${W} ${H}`, width:W, height:H });
    s.rows.forEach(([lab, v, txt], i) => {
      const y = i * rowH, by = y + 30, w = W - 70;
      const g = mark(svg, `${lab}: ${txt}`);
      g.appendChild(el('text', { class:'c-label', x:0, y:y + 14 }, W < 420 ? lab.replace('Multi-parent reuse that stayed', 'Reuse').replace(' of their origin', '') : lab));
      g.appendChild(el('rect', { class:'c-rest', x:0, y:by, width:w, height:bh, rx:2 }));
      g.appendChild(el('path', { class:'c-bar', d:bar(0, by, w * v / 100 - 2, bh, 'h') }));
      g.appendChild(el('text', { class:'c-value', x:W, y:by + bh / 2, 'text-anchor':'end', 'dominant-baseline':'central' }, txt));
    });
    return svg;
  }

  function table(s) {
    const w = document.createElement('div'); w.className = 'sr-only c-table'; const t = document.createElement('table'); w.appendChild(t);
    const rows = s.type === 'fit'
      ? [['Fitted arrival delay at 0, 20, 40, 60 min departure delay', [0, 20, 40, 60].map(x => r1(s.a + s.b * x)).join(', ') + ' min']]
      : s.type === 'dumbbell' ? s.rows.map(r => [r[0], `${r[1]}% without ENN, ${r[2]}% with ENN`]) : s.rows.map(r => [s.type === 'vbar' && s.narrow ? 'Participant ' + r[0] : r[0], r[2]]);
    t.innerHTML = `<tr><th scope="col">Group</th><th scope="col">${s.unit}</th></tr>` + rows.map(r => `<tr><th scope="row">${r[0]}</th><td>${r[1]}</td></tr>`).join('');
    return w;
  }

  function render(fig) {
    const s = DATA[fig.dataset.chart]; if (!s) return;
    const W = Math.round(fig.clientWidth); if (!W || W === fig._w) return; fig._w = W;
    fig.querySelectorAll('.c-svg, .c-table').forEach(n => n.remove());
    const svg = s.type === 'hbar' ? hbar(s, W) : s.type === 'dot' ? hbar(s, W, true) : s.type === 'vbar' ? vbar(s, W) : s.type === 'fit' ? fit(s, W) : s.type === 'dumbbell' ? dumbbell(s, W) : share(s, W);
    svg.classList.add('c-svg'); svg.setAttribute('aria-hidden', 'true'); svg.setAttribute('focusable', 'false');
    const note = fig.querySelector('.chart-note');
    fig.insertBefore(svg, note || null);
    fig.insertBefore(table(s), note || null);
  }

  const figs = document.querySelectorAll('figure.chart[data-chart]');
  const go = () => figs.forEach(render);
  if ('ResizeObserver' in window) { const ro = new ResizeObserver(go); figs.forEach(f => ro.observe(f)); } else addEventListener('resize', go);
  (document.fonts ? document.fonts.ready : Promise.resolve()).then(() => { figs.forEach(f => f._w = 0); go(); });
  go();
})();
