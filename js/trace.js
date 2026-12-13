(() => {
  const fig = document.querySelector('.trace'); if (!fig) return;
  const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;
  let timer;
  const play = (run) => {
    clearInterval(timer);
    fig.querySelectorAll('.trace-tab[data-run]').forEach(b => { const on = b.dataset.run === run; b.classList.toggle('is-on', on); b.setAttribute('aria-pressed', on); });
    fig.querySelectorAll('.trace-log').forEach(l => l.hidden = l.dataset.for !== run);
    const lines = [...fig.querySelector(`.trace-log[data-for="${run}"]`).children];
    if (reduce) return lines.forEach(li => li.classList.remove('is-hidden'));
    lines.forEach(li => li.classList.add('is-hidden'));
    let i = 0; timer = setInterval(() => { lines[i++]?.classList.remove('is-hidden'); if (i >= lines.length) clearInterval(timer); }, 700);
  };
  fig.addEventListener('click', e => {
    const b = e.target.closest('button'); if (!b) return;
    if (b.dataset.run) play(b.dataset.run);
    if ('replay' in b.dataset) play(fig.querySelector('.trace-tab.is-on').dataset.run);
  });
  document.getElementById('dlg-mcp')?.addEventListener('toggle', e => { if (e.newState === 'open') play('none'); });
  play('none');
})();
