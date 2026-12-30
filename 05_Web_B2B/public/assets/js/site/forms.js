/* Real form submission for the site's forms (replaces the prototype's demo handler).
   JSON by default; multipart/form-data when the form has a file field with a selected file. */
(window.BARANG = window.BARANG || {}).submitForm = async function (e, f) {
  e.preventDefault();
  const msg = f.querySelector('.message'), btn = f.querySelector('button[type=submit]'), data = new FormData(f), lang = document.documentElement.lang;
  let hasFile = false;
  f.querySelectorAll('input[type=file]').forEach((i) => { if (i.files && i.files.length) hasFile = true; });
  let body, headers;
  if (hasFile) {
    data.append('lang', lang);
    body = data; headers = { 'Accept': 'application/json', 'X-Requested-With': 'fetch' };
  } else {
    const payload = {};
    data.forEach((v, k) => { payload[k] = typeof v === 'string' ? v : v.name; });
    payload.__token = (f.querySelector('[name=__token]') || {}).value || '';
    payload.lang = lang;
    body = JSON.stringify(payload); headers = { 'Content-Type': 'application/json', 'Accept': 'application/json', 'X-Requested-With': 'fetch' };
  }
  f.classList.add('is-sending'); if (btn) btn.disabled = true;
  if (msg) { msg.dataset.error = 'false'; msg.textContent = ''; }
  try {
    const r = await fetch(f.dataset.siteForm, { method: 'POST', headers, body });
    const j = await r.json().catch(() => ({ ok: false }));
    if (msg) { msg.textContent = j.message || ''; msg.dataset.error = String(!j.ok); }
    if (j.ok) f.reset();
  } catch (err) {
    // generic failure text in the visitor's language (formError = fa, formErrorEn, formErrorEs)
    const l = document.documentElement.lang, key = l === 'en' || l === 'es' ? 'formError' + (l === 'en' ? 'En' : 'Es') : 'formError';
    if (msg) { msg.textContent = window.BARANG[key] || window.BARANG.formError || ''; msg.dataset.error = 'true'; }
  } finally {
    f.classList.remove('is-sending'); if (btn) btn.disabled = false;
  }
};
