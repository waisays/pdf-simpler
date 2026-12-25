/* /formulare – instant search over the server-rendered form list. */
(function () {
  const q = document.getElementById('forms-search');
  if (!q) return;
  const norm = (s) => s.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/ß/g, 'ss');
  q.addEventListener('input', () => {
    const v = norm(q.value.trim());
    document.querySelectorAll('.forms-group[id]').forEach((g) => {
      let any = false;
      g.querySelectorAll('.form-card').forEach((c) => { const hit = !v || norm(c.textContent).includes(v); c.hidden = !hit; any = any || hit; });
      g.hidden = !any;
    });
  });
})();
