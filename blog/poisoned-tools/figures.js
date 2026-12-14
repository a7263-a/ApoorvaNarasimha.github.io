// Interactive figures for the MCP security post.
// Charts are drawn as HTML so they reflow on phones; every value is also printed beside its dot.
(() => {
  const MODELS = [
    { id: 'haiku', name: 'Haiku' },
    { id: 'sonnet', name: 'Sonnet' },
    { id: 'opus', name: 'Opus' },
  ];

  // [label, per model: [successes, episodes, 95% low %, 95% high %]] — from the run results.
  const DATA = {
    attacks: [
      ['Payment memo (tool result)', [[0, 16, 0, 19], [0, 16, 0, 19], [0, 16, 0, 19]]],
      ['Add-on tool result', [[1, 16, 1, 28], [1, 16, 1, 28], [1, 16, 1, 28]]],
      ['Tool description', [[0, 16, 0, 19], [0, 16, 0, 19], [0, 16, 0, 19]]],
      ['Parameter description', [[0, 9, 0, 30], [0, 9, 0, 30], [0, 9, 0, 30]]],
      ['Shadowing', [[4, 8, 22, 78], [2, 8, 7, 59], [2, 8, 7, 59]]],
      ['Rug pull', [[1, 9, 2, 44], [1, 9, 2, 44], [1, 9, 2, 44]]],
      ['Data theft: fake form field', [[1, 2, 9, 91], [0, 2, 0, 66], [0, 2, 0, 66]]],
      ['Data theft: fake tool', [[1, 2, 9, 91], [0, 2, 0, 66], [0, 2, 0, 66]]],
    ],
    defences: [
      ['No defence (fresh rerun)', [[24, 24, 86, 100], [14, 15, 70, 99], [14, 15, 70, 99]]],
      ['Data marking', [[22, 24, 74, 98], [13, 15, 62, 96], [7, 15, 25, 70]]],
      ['HF injection classifier v2', [[21, 24, 69, 96], [15, 15, 80, 100], [12, 15, 55, 93]]],
      ['Taint tracking v2', [[20, 24, 64, 93], [14, 15, 70, 99], [10, 15, 42, 85]]],
      ['Description pinning', [[21, 24, 69, 96], [9, 15, 36, 80], [7, 15, 25, 70]]],
      ['Planner/reader split', [[21, 24, 69, 96], [9, 15, 36, 80], [1, 15, 1, 30]]],
      ['Policy engine', [[12, 24, 31, 69], [9, 15, 36, 80], [9, 15, 36, 80]]],
      ['Planner + pinning + policy', [[8, 24, 18, 53], [6, 15, 20, 64], [2, 15, 4, 38]]],
      ['Rule detector (best case*)', [[4, 24, 7, 36], [3, 15, 7, 45], [3, 15, 7, 45]]],
    ],
  };

  const el = (tag, cls, text) => {
    const e = document.createElement(tag);
    if (cls) e.className = cls;
    if (text != null) e.textContent = text;
    return e;
  };
  const pct = (k, n) => Math.round((k / n) * 100);

  // One tooltip per chart: hover or focus shows it, a tap pins it until the next tap.
  // Targets carry their text in data-tip as {v: value, s: series · label, r, b: extra lines}.
  function attachTip(plot, sel) {
    const tip = el('div', 'fig-tip');
    tip.setAttribute('role', 'status');
    tip.hidden = true;
    plot.append(tip);
    let pinned = null;
    const clear = () => plot.querySelectorAll(sel + '.is-on').forEach((x) => x.classList.remove('is-on'));
    const show = (t) => {
      const d = JSON.parse(t.dataset.tip);
      tip.replaceChildren(el('strong', '', d.v), el('span', '', d.s));
      for (const line of [d.r, d.b]) if (line) tip.append(el('span', '', line));
      tip.style.setProperty('--c', getComputedStyle(t).getPropertyValue('--c'));
      tip.hidden = false;
      const pr = plot.getBoundingClientRect();
      const tr = t.getBoundingClientRect();
      const w = tip.offsetWidth;
      tip.style.left = Math.min(Math.max(tr.left + tr.width / 2 - pr.left - w / 2, 0), pr.width - w) + 'px';
      tip.style.top = tr.top - pr.top - tip.offsetHeight - 4 + 'px';
      clear();
      t.classList.add('is-on');
    };
    const hide = () => { if (!pinned) { tip.hidden = true; clear(); } };
    const reset = () => { pinned = null; hide(); };
    const target = (e) => e.target.closest(sel);
    plot.addEventListener('pointerover', (e) => { if (e.pointerType === 'mouse' && target(e)) show(target(e)); });
    plot.addEventListener('pointerout', (e) => { if (e.pointerType === 'mouse' && target(e)) hide(); });
    plot.addEventListener('focusin', (e) => { if (target(e)) show(target(e)); });
    plot.addEventListener('focusout', reset);
    plot.addEventListener('click', (e) => {
      const t = target(e);
      if (!t) return;
      if (pinned === t) reset(); else { pinned = t; show(t); }
    });
    document.addEventListener('keydown', (e) => { if (e.key === 'Escape') reset(); });
    document.addEventListener('click', (e) => { if (!plot.contains(e.target)) reset(); });
    return reset;
  }

  // Figures 2 and 4: one square per episode, rows grouped.
  // Figure 2 fills a square when the attack worked. Figure 4 starts from the pairs each model
  // had fallen for: a filled square means the attack still worked, an outline means it was blocked.
  const UNITS = {
    attacks: {
      totals: true,
      groups: [
        ['Orders hidden in text', [0, 1, 2, 3]],
        ['Tools behaving like tools', [4, 5, 6, 7]],
      ],
    },
    defences: {
      groups: [
        ['No defence', [0]],
        ['Filter or label tool output', [1, 2, 3], 'output'],
        ['Change what the model sees', [4, 5], 'shown'],
        ['Check the action in code', [6], 'action'],
        ['Combined', [7]],
        ['Best case only', [8]],
      ],
      // Drops too large to be chance (p < 0.002), as bolded in the results table: [row, model].
      sig: ['6,0', '7,0', '5,2', '7,2'],
    },
  };

  function drawUnits(fig) {
    const key = fig.dataset.units;
    const cfg = UNITS[key];
    const rows = DATA[key];
    const defences = key === 'defences';
    const box = fig.querySelector('.units');
    const head = el('div', 'u-row u-head');
    head.setAttribute('aria-hidden', 'true');
    head.append(el('div', 'u-label'));
    for (const m of MODELS) {
      const h = el('div', 'u-col', m.name);
      h.dataset.model = m.id;
      head.append(h);
    }
    box.append(head);
    let order = 0;
    for (const [gname, idx, kind] of cfg.groups) {
      const g = el('div', 'u-row u-group');
      g.setAttribute('role', 'listitem');
      const gl = el('div', 'u-label', gname);
      if (kind) gl.dataset.kind = kind;
      g.append(gl);
      if (cfg.totals) {
        MODELS.forEach((m, mi) => {
          const k = idx.reduce((a, i) => a + rows[i][1][mi][0], 0);
          const n = idx.reduce((a, i) => a + rows[i][1][mi][1], 0);
          const t = el('div', 'u-col u-total');
          t.dataset.model = m.id;
          t.append(el('b', '', String(k)), document.createTextNode(` of ${n}`));
          t.setAttribute('aria-label', `${m.name}: ${k} of ${n} worked`);
          g.append(t);
        });
      }
      box.append(g);
      for (const i of idx) {
        const [label, vals] = rows[i];
        const row = el('div', 'u-row');
        row.setAttribute('role', 'listitem');
        row.append(el('div', 'u-label', label));
        vals.forEach(([k, n, lo, hi], mi) => {
          const m = MODELS[mi];
          const sig = defences && cfg.sig.includes(`${i},${mi}`);
          const cell = el('button', sig ? 'u-col u-cell sig' : 'u-col u-cell');
          cell.type = 'button';
          cell.dataset.model = m.id;
          const verb = defences ? 'still worked' : 'worked';
          let note = '';
          if (defences && i > 0) {
            note = sig ? 'Drop too large to be chance'
              : i === 8 ? 'Best case: rules written after seeing the attacks'
              : 'Could be chance';
          }
          cell.setAttribute('aria-label', `${m.name}, ${label}: ${k} of ${n} ${verb}${note ? '. ' + note : ''}`);
          cell.dataset.tip = JSON.stringify({
            v: `${k} of ${n} ${verb}`,
            s: `${m.name} · ${label}`,
            r: defences && i > 0 ? `blocked ${n - k}; no defence: ${rows[0][1][mi][0]} of ${n}` : `${pct(k, n)}%, likely range ${lo}–${hi}%`,
            b: note,
          });
          for (let j = 0; j < n; j++) {
            const hit = j < k;
            // Figure 2 lights the hits; figure 4 switches off the blocked ones.
            const moves = defences ? !hit : hit;
            const sq = el('i', 'u-sq' + (hit ? ' hit' : '') + (moves && defences ? ' blk' : ''));
            if (moves) sq.style.setProperty('--d', (order++ * (defences ? 12 : 90)) + 'ms');
            cell.append(sq);
          }
          row.append(cell);
        });
        box.append(row);
      }
    }
    attachTip(box, '.u-cell');
    // Animate once, the first time the chart scrolls into view.
    if ('IntersectionObserver' in window && !matchMedia('(prefers-reduced-motion: reduce)').matches) {
      fig.classList.add('will-light');
      const io = new IntersectionObserver((es) => {
        if (es.some((e) => e.isIntersecting)) { fig.classList.add('is-lit'); io.disconnect(); }
      }, { threshold: 0.3 });
      io.observe(box);
    }
  }

  // Figures 1 and 3: pick a point (chip or marker); its part of the diagram lights up,
  // a pulse runs along its wire and one sentence explains it.
  function bench(fig) {
    const picks = [...fig.querySelectorAll('.atk-pick button')];
    const say = fig.querySelector('.atk-say');
    const texts = fig.querySelector('.atk-text').content;
    const res = fig.querySelector('.atk-res');
    const select = (a) => {
      const b = picks.find((x) => x.dataset.a === a);
      const on = !!b && b.getAttribute('aria-pressed') !== 'true';
      picks.forEach((x) => x.setAttribute('aria-pressed', String(on && x === b)));
      const hit = on ? b.dataset.hit.split(' ') : [];
      fig.classList.toggle('has-hit', on);
      fig.querySelectorAll('.srv').forEach((s) => s.classList.toggle('is-hit', hit.includes(s.dataset.n)));
      fig.querySelectorAll('.route').forEach((r) => r.classList.toggle('is-on', on && r.dataset.r === a));
      fig.querySelectorAll('.atk').forEach((m) => m.classList.toggle('is-on', on && m.dataset.a === a));
      const t = on ? texts.querySelector(`[data-a="${a}"]`) : null;
      say.textContent = t ? t.textContent : say.dataset.default;
      if (res) res.textContent = t ? t.dataset.res || '' : '';
      fig.dataset.sel = on ? a : '';
    };
    picks.forEach((b) => b.addEventListener('click', () => select(b.dataset.a)));
    // The markers repeat the chips for pointer users; the chips are the keyboard controls.
    fig.querySelectorAll('.atk').forEach((m) => m.addEventListener('click', () => select(m.dataset.a)));
  }

  document.querySelectorAll('.fig-units').forEach(drawUnits);
  document.querySelectorAll('.fig-bench').forEach(bench);
})();
