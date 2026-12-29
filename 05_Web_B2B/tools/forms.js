/* Real form submission for the site's contact / partnership forms (replaces the prototype's demo handler). */
(window.BARANG = window.BARANG || {}).submitForm = async function (e, f) {
  e.preventDefault();
  const msg = f.querySelector('.message'), btn = f.querySelector('button[type=submit]'), data = new FormData(f), payload = {};
  data.forEach((v, k) => { payload[k] = typeof v === 'string' ? v : v.name; });
  payload.__token = (f.querySelector('[name=__token]') || {}).value || '';
  payload.lang = document.documentElement.lang;
  f.classList.add('is-sending'); if (btn) btn.disabled = true;
  if (msg) { msg.dataset.error = 'false'; msg.textContent = ''; }
  try {
    const r = await fetch(f.dataset.siteForm, { method: 'POST', headers: { 'Content-Type': 'application/json', 'Accept': 'application/json', 'X-Requested-With': 'fetch' }, body: JSON.stringify(payload) });
    const j = await r.json().catch(() => ({ ok: false }));
    if (msg) { msg.textContent = j.message || ''; msg.dataset.error = String(!j.ok); }
    if (j.ok) f.reset();
  } catch (err) {
    if (msg) { msg.textContent = window.BARANG.formError || ''; msg.dataset.error = 'true'; }
  } finally {
    f.classList.remove('is-sending'); if (btn) btn.disabled = false;
  }
};
