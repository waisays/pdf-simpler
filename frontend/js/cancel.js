/* PDF Simpler – "Verträge hier kündigen" (§ 312k BGB). */
App.ready.then(async () => {
  const { $, el } = App;
  const form = $('#cancel-form');
  const msg = form.querySelector('.form-msg');
  const reasonBox = $('#reason-box');
  form.addEventListener('change', () => { reasonBox.hidden = form.kind.value !== 'extraordinary'; });
  const { user } = await Api.me();
  if (user) { form.email.value = user.email; if (user.name) form.name.value = user.name; }

  form.addEventListener('submit', async (e) => {
    e.preventDefault();
    msg.textContent = '';
    const body = {
      kind: form.kind.value,
      reason: form.reason.value,
      name: form.name.value,
      email: form.email.value,
      date: form.when.value === 'date' ? form.date.value : '',
    };
    if (!body.name.trim()) { msg.textContent = 'Bitte geben Sie Ihren Namen an.'; return; }
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(body.email.trim())) { msg.textContent = 'Bitte geben Sie eine gültige E-Mail-Adresse an.'; return; }
    if (body.kind === 'extraordinary' && !body.reason.trim()) { msg.textContent = 'Bitte nennen Sie den Grund der außerordentlichen Kündigung.'; return; }
    if (form.when.value === 'date' && !body.date) { msg.textContent = 'Bitte wählen Sie ein Datum.'; return; }
    const btn = form.querySelector('button[type=submit]');
    btn.disabled = true;
    const r = await Api.post('/api/cancel', body);
    btn.disabled = false;
    if (!r.ok) { msg.textContent = r.status === 429 ? 'Zu viele Versuche – bitte später erneut versuchen.' : 'Die Kündigung konnte nicht übermittelt werden. Bitte schreiben Sie uns eine E-Mail (siehe Impressum).'; return; }
    const at = new Intl.DateTimeFormat('de-DE', { dateStyle: 'long', timeStyle: 'medium' }).format(new Date(r.data.receivedAt));
    const done = $('#cancel-done');
    done.append(
      el('h2', { text: 'Ihre Kündigung ist eingegangen' }),
      el('ul', {},
        el('li', { text: `Eingang: ${at}` }),
        el('li', { text: `Referenz: ${r.data.reference}` }),
        el('li', { text: `Art: ${r.data.kind === 'extraordinary' ? 'außerordentliche' : 'ordentliche'} Kündigung` }),
        el('li', { text: `Zeitpunkt: ${r.data.effective === 'next_possible' ? 'zum nächstmöglichen Zeitpunkt' : r.data.effective.split('-').reverse().join('.')}` })),
      el('p', { class: 'muted', text: 'Eine Bestätigung mit diesen Angaben senden wir an die angegebene E-Mail-Adresse. Bitte speichern oder drucken Sie diese Seite.' }),
      el('button', { class: 'btn btn-ghost', type: 'button', text: 'Seite drucken', onclick: () => window.print() }));
    form.hidden = true;
    done.hidden = false;
    done.scrollIntoView({ block: 'start' });
  });
});
