/* BARANG control panel — vanilla JS, no dependencies (TinyMCE is loaded on demand for rich-text fields). */
(function () {
  'use strict';
  var csrf = (document.querySelector('meta[name="csrf-token"]') || {}).content || '';
  var ADMIN = '/ADMIN';
  var TINYMCE = '/assets/admin/tinymce/';
  var fa = function (n) { return String(n).replace(/\d/g, function (d) { return '۰۱۲۳۴۵۶۷۸۹'[d]; }); };
  var FILE_SVG = '<svg class="icon" width="28" height="28" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z"/><polyline points="14 2 14 8 20 8"/></svg>';
  var EYE = '<svg class="icon" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M1 12s4-8 11-8 11 8 11 8-4 8-11 8-11-8-11-8z"/><circle cx="12" cy="12" r="3"/></svg>';
  var EYE_OFF = '<svg class="icon" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M17.94 17.94A10.07 10.07 0 0 1 12 20c-7 0-11-8-11-8a18.45 18.45 0 0 1 5.06-5.94"/><path d="M9.9 4.24A9.12 9.12 0 0 1 12 4c7 0 11 8 11 8a18.5 18.5 0 0 1-2.16 3.19"/><path d="M14.12 14.12a3 3 0 1 1-4.24-4.24"/><line x1="1" y1="1" x2="23" y2="23"/></svg>';

  function toast(msg, ms) {
    var t = document.querySelector('.toast');
    if (!t) { t = document.createElement('div'); t.className = 'toast'; t.setAttribute('role', 'status'); t.setAttribute('aria-live', 'polite'); document.body.appendChild(t); }
    t.textContent = msg; t.classList.add('show');
    clearTimeout(t._tm); t._tm = setTimeout(function () { t.classList.remove('show'); }, ms || 2600);
  }
  function esc(s) { return String(s).replace(/[&<>"]/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]; }); }
  function getJson(url) {
    return fetch(url, { headers: { 'Accept': 'application/json', 'X-Requested-With': 'fetch' }, credentials: 'same-origin' })
      .then(function (r) { return r.json(); })
      .then(function (j) { if (j && j.login) { location.reload(); throw j; } return j; });
  }
  function post(url, data) {
    var fd = data instanceof FormData ? data : new FormData();
    if (!(data instanceof FormData)) { Object.keys(data || {}).forEach(function (k) { (Array.isArray(data[k]) ? data[k] : [data[k]]).forEach(function (v) { if (v !== undefined && v !== null) { fd.append(k, v); } }); }); }
    if (!fd.has('_token')) { fd.append('_token', csrf); }
    return fetch(url, { method: 'POST', body: fd, headers: { 'Accept': 'application/json', 'X-Requested-With': 'fetch' }, credentials: 'same-origin' })
      .then(function (r) { return r.json().catch(function () { return { ok: false, message: 'پاسخ نامعتبر از سرور' }; }); })
      .then(function (j) { if (j && j.login) { location.reload(); throw j; } return j; });
  }

  /* ---------- shell ---------- */
  var sidebar = document.querySelector('.sidebar');
  var burgerBtn = document.querySelector('.burger');
  var narrow = window.matchMedia ? window.matchMedia('(max-width: 960px)') : null;
  /* on narrow screens the sidebar sits off-screen: while it is closed its links stay out of the keyboard order */
  function syncShell() {
    var open = document.body.classList.contains('sidebar-open');
    if (burgerBtn) { burgerBtn.setAttribute('aria-expanded', open ? 'true' : 'false'); }
    if (sidebar && narrow) { sidebar.inert = narrow.matches && !open; }
  }
  function setShell(open) {
    var was = document.body.classList.contains('sidebar-open');
    document.body.classList.toggle('sidebar-open', open);
    syncShell(); // first: an element inside an inert sidebar cannot take the focus
    if (open && !was) {
      var first = sidebar && sidebar.querySelector('a,button:not([disabled])');
      if (first) { first.focus(); }
    } else if (!open && was && sidebar && sidebar.contains(document.activeElement) && burgerBtn) {
      burgerBtn.focus(); // closing with Escape or the backdrop gives the focus back to the button that opened it
    }
  }
  if (narrow && narrow.addEventListener) { narrow.addEventListener('change', syncShell); }
  syncShell();
  function closeShell() {
    setShell(false);
    var dd = document.querySelector('.usermenu .dropdown.open');
    if (dd) { dd.classList.remove('open'); }
    var um = document.querySelector('.usermenu>button');
    if (um) { um.setAttribute('aria-expanded', 'false'); }
  }
  document.addEventListener('click', function (e) {
    var burger = e.target.closest('.burger');
    if (burger) { setShell(!document.body.classList.contains('sidebar-open')); return; }
    if (document.body.classList.contains('sidebar-open') && !e.target.closest('.sidebar')) { setShell(false); }
    var um = e.target.closest('.usermenu>button');
    var dd = document.querySelector('.usermenu .dropdown');
    if (dd) {
      if (um) {
        dd.classList.toggle('open');
        um.setAttribute('aria-expanded', dd.classList.contains('open') ? 'true' : 'false');
        return;
      }
      if (!e.target.closest('.usermenu')) { dd.classList.remove('open'); if (dd.parentElement) { dd.parentElement.querySelector('button').setAttribute('aria-expanded', 'false'); } }
    }
    // "back to the previous page" button on the error page
    if (e.target.closest('[data-back]')) { e.preventDefault(); if (history.length > 1) { history.back(); } else { location.href = ADMIN; } return; }
    // sidebar group headings: an accordion — opening one closes the others; the choice is remembered for the session
    var gh = e.target.closest('[data-nav-group-toggle]');
    if (gh) { openNavGroup(gh.closest('[data-nav-group]'), true); return; }
    // sidebar sub-menu (chevron beside the item); the open state is remembered for the session
    var tog = e.target.closest('[data-nav-toggle]');
    if (tog) {
      var item = tog.closest('[data-nav-item]');
      var open = !item.classList.contains('open');
      item.classList.toggle('open', open);
      tog.setAttribute('aria-expanded', open ? 'true' : 'false');
      item.querySelector('[data-nav-sub]').hidden = !open;
      try {
        var st = JSON.parse(sessionStorage.getItem('admin-nav') || '{}');
        st[item.getAttribute('data-nav-item')] = open ? 1 : 0;
        sessionStorage.setItem('admin-nav', JSON.stringify(st));
      } catch (err) { }
      e.preventDefault();
    }
  });
  (function () {
    // item sub-menus: restore the state remembered for the session
    var st;
    try { st = JSON.parse(sessionStorage.getItem('admin-nav') || '{}'); } catch (err) { st = {}; }
    document.querySelectorAll('[data-nav-item]').forEach(function (item) {
      if (st[item.getAttribute('data-nav-item')]) {
        item.classList.add('open');
        var s = item.querySelector('[data-nav-sub]'); if (s) { s.hidden = false; }
        var t = item.querySelector('[data-nav-toggle]'); if (t) { t.setAttribute('aria-expanded', 'true'); }
      }
    });
    // no group holds the current page (dashboard, error pages): keep the group opened last
    if (!document.querySelector('[data-nav-group][data-nav-group-active]')) {
      var name;
      try { name = sessionStorage.getItem('admin-nav-group'); } catch (err) { name = null; }
      var groups = document.querySelectorAll('[data-nav-group]');
      for (var i = 0; name && i < groups.length; i++) {
        if (groups[i].querySelector('[data-nav-group-toggle]').textContent.trim() === name) { openNavGroup(groups[i], false); break; }
      }
    }
  })();
  function openNavGroup(group, remember) {
    document.querySelectorAll('[data-nav-group]').forEach(function (g) {
      var on = g === group;
      g.classList.toggle('open', on);
      g.querySelector('[data-nav-group-toggle]').setAttribute('aria-expanded', on ? 'true' : 'false');
      g.querySelector('[data-nav-group-items]').hidden = !on;
    });
    if (remember) {
      try { sessionStorage.setItem('admin-nav-group', group.querySelector('[data-nav-group-toggle]').textContent.trim()); } catch (err) { }
    }
  }
  document.addEventListener('click', function (e) {
    var a = e.target.closest('[data-confirm]');
    // bulk buttons confirm in their own handler, after the "nothing is selected" check
    if (a && !a.hasAttribute('data-bulk') && !confirm(a.getAttribute('data-confirm'))) { e.preventDefault(); e.stopImmediatePropagation(); }
  }, true);
  document.addEventListener('keydown', function (e) { if (e.key === 'Escape') { closeShell(); } });

  /* ---------- forms ---------- */
  /* preview box that belongs to a media input: inside the row/cell, or next to the .media-field */
  function previewBox(el) {
    var host = el.closest('.media-field, .media-row, td, .cell, .field');
    if (!host) { return null; }
    return host.querySelector('[data-media-preview]') || (host.parentElement && host.parentElement.querySelector('[data-media-preview]')) || null;
  }
  /* one preview item for a media path (what it is, is read from its extension) */
  function mediaHtml(p) {
    if (/\.(mp4|webm|mov|m4v)(\?|$)/i.test(p)) { return '<video src="' + esc(p) + '" controls muted preload="metadata"></video>'; }
    if (/\.(pdf|docx?|xlsx?|pptx?|zip|rar)(\?|$)/i.test(p)) { return '<a href="' + esc(p) + '" target="_blank" rel="noopener">' + esc(p.split('/').pop()) + '</a>'; }
    return '<img src="' + esc(p) + '" alt="" loading="lazy">';
  }
  /* Puts a chosen or uploaded file into its media input: a field that holds several paths (data-media-multi) gets it at the
     end of its list (the same file is not added twice), any other field gets it as its only value; the preview follows. */
  function setMedia(target, path, kind) {
    var box = previewBox(target);
    if (target.hasAttribute('data-media-multi')) {
      var list = target.value.split(',').map(function (s) { return s.trim(); }).filter(Boolean);
      if (list.indexOf(path) === -1) { list.push(path); }
      target.value = list.join(',');
      if (box) { box.innerHTML = list.map(mediaHtml).join(''); }
    } else {
      target.value = path;
      // what the file is comes from the server here (the path alone does not tell an image without an extension)
      if (box) { box.innerHTML = kind === 'video' ? '<video src="' + esc(path) + '" controls muted preload="metadata"></video>' : (kind === 'file' ? '<a href="' + esc(path) + '" target="_blank" rel="noopener">' + esc(path) + '</a>' : mediaHtml(path)); }
    }
    target.dispatchEvent(new Event('input', { bubbles: true }));
  }
  /* a submitted form that holds a sortable list posts its row order in the hidden "order" input (one form may be one of several on the page) */
  function syncOrder(form) {
    var order = form.querySelector('input[name=order][data-order-input]');
    if (!order) { return; }
    var ids = [];
    form.querySelectorAll('[data-sortable] [data-id]').forEach(function (el) { ids.push(el.getAttribute('data-id')); });
    order.value = ids.join(',');
  }
  /* what counts as an unsaved change: a value typed into a POST form that edits data (GET forms are navigation;
     log-in and password-recovery forms hold nothing but credentials and do not nag) */
  function typed(el) {
    var f = el && el.form;
    if (!f || (f.method || 'get').toLowerCase() !== 'post' || el.hasAttribute('data-autosubmit')) { return false; }
    var t = (el.type || '').toLowerCase();
    if (t === 'hidden' || t === 'submit' || t === 'button' || t === 'reset' || t === 'file' || t === 'image') { return false; }
    if (f.querySelector('input[autocomplete="username"]')) { return false; }
    return f.querySelectorAll('input:not([type=hidden]):not([type=submit]):not([type=button]):not([type=password]):not([type=checkbox]):not([type=radio]):not([type=file]),textarea,select').length > 0;
  }
  function markDirty(el) { if (typed(el)) { el.form.dataset.dirty = '1'; } }
  document.addEventListener('input', function (e) { markDirty(e.target); });
  document.addEventListener('change', function (e) { markDirty(e.target); });
  window.addEventListener('beforeunload', function (e) {
    // a form on its way to the server (its rich-text editors report their last changes while saving) must not hold the page
    if (document.querySelector('form[data-sending]') || !document.querySelector('form[data-dirty]')) { return; }
    e.preventDefault();
    e.returnValue = ''; // the browser shows its own wording
  });
  document.addEventListener('submit', function (e) {
    var form = e.target;
    syncOrder(form);
    // a rich-text field marked as required is checked here: its textarea is hidden behind the editor, so the browser could not report it
    var missing = null;
    form.querySelectorAll('textarea[data-editor][data-required]').forEach(function (ta) {
      if (missing || ta.readOnly) { return; }
      var ed = window.tinymce && tinymce.get(ta.id);
      var text = ed ? ed.getContent({ format: 'text' }) : ta.value.replace(/<[^>]*>/g, '');
      if (text.trim() === '') { missing = ta; }
    });
    if (missing) {
      e.preventDefault();
      e.stopImmediatePropagation();
      var panel = missing.closest('[data-lang-panel]');
      var label = (missing.closest('.field').querySelector('.field-label label') || {}).textContent || '';
      if (panel && !panel.classList.contains('is-active')) { showLang(panel.closest('[data-lang-tabs]'), panel.getAttribute('data-lang-panel')); }
      setTimeout(function () {
        var ed = window.tinymce && tinymce.get(missing.id);
        if (ed) { ed.focus(); } else if (!missing.closest('.lang-panel') || missing.closest('.lang-panel').classList.contains('is-active')) { missing.focus(); }
        missing.scrollIntoView({ block: 'center', behavior: 'smooth' });
      }, 250);
      toast('«' + label.replace(/\*/g, '').trim() + (panel ? ' — ' + panel.closest('[data-lang-tabs]').querySelector('[data-lang-tab="' + panel.getAttribute('data-lang-panel') + '"]').textContent.replace(/\*/g, '').trim() : '') + '» الزامی است.', 6000);
      return;
    }
    // the pressed button cannot be pressed again while the form is on its way (it stays enabled so its name/value is still posted)
    form.querySelectorAll('button[type=submit],input[type=submit]').forEach(function (b) { b.classList.add('is-sending'); });
    if (e.submitter) { e.submitter.classList.add('is-sending'); } // a button that sits outside the form (form="…")
    // a second submit (Enter pressed again, or a button outside the form) is dropped while the first one is on its way
    if (form.dataset.sending) { e.preventDefault(); e.stopImmediatePropagation(); return; }
    form.dataset.sending = '1';
    delete form.dataset.dirty;
    setTimeout(function () { delete form.dataset.sending; }, 20000); // a response that keeps the page open must not lock the form
  }, true);
  window.addEventListener('pageshow', function (e) {
    if (e.persisted) {
      document.querySelectorAll('.is-sending').forEach(function (b) { b.classList.remove('is-sending'); });
      document.querySelectorAll('form[data-sending]').forEach(function (f) { delete f.dataset.sending; });
    }
  });
  document.addEventListener('change', function (e) {
    if (e.target.matches('select[data-autosubmit], input[data-autosubmit]')) { if (e.target.form) { e.target.form.submit(); } }
    if (e.target.matches('.sel select')) {
      var t = e.target.parentElement.querySelector('.sel-text');
      if (t) { t.textContent = e.target.options[e.target.selectedIndex] ? e.target.options[e.target.selectedIndex].text : ''; }
    }
    if (e.target.matches('[data-check-all]')) {
      var scope = e.target.closest('form');
      if (scope) {
        scope.querySelectorAll('input[type=checkbox][name="' + e.target.getAttribute('data-check-all') + '"]').forEach(function (c) { c.checked = e.target.checked; c.dispatchEvent(new Event('change', { bubbles: true })); });
      }
    }
    if (e.target.matches('[data-check-row]')) {
      var row = e.target.closest('tr, .media-card');
      if (row) { row.classList.toggle('sel', e.target.checked); }
      // "select all" follows the rows: off when none is ticked, indeterminate when only some are
      var scope = e.target.closest('form'), master = scope && scope.querySelector('[data-check-all="' + e.target.name + '"]');
      if (master) {
        var boxes = scope.querySelectorAll('input[type=checkbox][name="' + e.target.name + '"]'), on = scope.querySelectorAll('input[type=checkbox][name="' + e.target.name + '"]:checked');
        master.checked = on.length > 0;
        master.indeterminate = on.length > 0 && on.length < boxes.length;
      }
    }
  });
  document.addEventListener('input', function (e) {
    if (e.target.matches('[data-media-input]')) {
      var box = previewBox(e.target);
      if (!box) { return; }
      var paths = e.target.value.split(',').map(function (s) { return s.trim(); }).filter(Boolean);
      // a field that holds several paths (data-media-multi) shows every one of them; the others show their first path only
      if (!e.target.hasAttribute('data-media-multi')) { paths = paths.slice(0, 1); }
      box.innerHTML = paths.map(mediaHtml).join('');
    }
  });
  document.addEventListener('click', function (e) {
    // show / hide a password: the eye button sits at the far end of the (LTR) field, never over the typed text
    var t = e.target.closest('.pw-toggle');
    if (t) {
      var inp = t.parentElement.querySelector('input');
      var show = inp.type === 'password';
      inp.type = show ? 'text' : 'password';
      t.innerHTML = show ? EYE_OFF : EYE;
      t.setAttribute('aria-label', show ? 'پنهان کردن رمز' : 'نمایش رمز');
      t.setAttribute('title', show ? 'پنهان کردن رمز' : 'نمایش رمز');
      t.setAttribute('aria-pressed', show ? 'true' : 'false');
      inp.focus();
      try { inp.setSelectionRange(inp.value.length, inp.value.length); } catch (err) { }
      return;
    }
    var c = e.target.closest('[data-copy]');
    if (c) {
      var v = c.getAttribute('data-copy');
      var done = function () { toast('کپی شد'); };
      if (navigator.clipboard) { navigator.clipboard.writeText(v).then(done, function () { toast('کپی انجام نشد؛ متن را دستی انتخاب کنید', 5000); }); } else { var i = document.createElement('input'); i.value = v; document.body.appendChild(i); i.select(); document.execCommand('copy'); i.remove(); done(); }
    }
  });

  /* ---------- rich-text editor (TinyMCE 8, self-hosted under /assets/admin/tinymce) ---------- */
  var editorLoading = null;
  function loadEditor() {
    if (window.tinymce) { return Promise.resolve(window.tinymce); }
    if (editorLoading) { return editorLoading; }
    editorLoading = new Promise(function (resolve, reject) {
      var s = document.createElement('script');
      var own = document.querySelector('script[src*="admin.js"]');
      s.src = TINYMCE + 'tinymce.min.js' + (own && own.src.indexOf('?v=') > 0 ? own.src.slice(own.src.indexOf('?v=')) : '');
      s.onload = function () { resolve(window.tinymce); };
      s.onerror = function () { editorLoading = null; reject(new Error('tinymce')); };
      document.head.appendChild(s);
    });
    return editorLoading;
  }
  var EMOJI = ['😀', '😃', '😄', '😁', '😉', '😊', '😍', '😘', '😎', '🤔', '😐', '🙂', '🙄', '😥', '😭', '😅', '😂', '🤗', '🤝', '👏', '👍', '👎', '🙏', '💪', '✌️', '🎉', '✨', '⭐', '🌟', '💡', '❗', '❓', '✅', '❌', '⬅️', '➡️', '⬆️', '⬇️', '📞', '📧', '🌐', '🔒', '🎨', '📷', '🎬', '📚', '📌', '🔗', '🧵', '🪡', '📐', '🧭', '🎯', '🚀', '❤️', '💙', '🤍'];
  function initEditors(scope) {
    // a rich-text field in a language tab that is not open waits until its tab is opened (started invisible it would be sized wrong)
    var areas = Array.prototype.filter.call((scope || document).querySelectorAll('textarea[data-editor]'), function (ta) {
      var panel = ta.closest('[data-lang-panel]');
      return !panel || !document.documentElement.classList.contains('js') || panel.classList.contains('is-active');
    });
    if (!areas.length) { return; }
    loadEditor().then(function () {
      Array.prototype.forEach.call(areas, function (ta) {
        if (!ta.dataset.ready) {
          ta.dataset.ready = '1';
          initEditor(ta);
        }
      });
    }).catch(function () {
      // the editor script could not be loaded: show the plain textareas instead of leaving them invisible
      Array.prototype.forEach.call(areas, function (ta) { if (ta.parentElement) { ta.parentElement.classList.add('editor-plain'); } });
      toast('ویرایشگر بارگذاری نشد؛ فیلد به‌صورت متن ساده قابل ویرایش است.');
    });
  }
  function initEditor(ta) {
    var full = ta.getAttribute('data-editor') === 'full';
    var dir = ta.getAttribute('data-dir') === 'ltr' ? 'ltr' : 'rtl';
    var lang = /(_es|\[es\])$/.test(ta.name || '') ? 'es' : (dir === 'ltr' ? 'en' : 'fa');
    var rows = parseInt(ta.getAttribute('rows'), 10) || 4;
    // the "insert form" menu only exists where the page supplies the list of forms (pages module)
    var formsEl = document.getElementById('editor-forms');
    if (formsEl) {
      // the list is JSON inside a script element: entity-escaped quotes would never be decoded there
      try { JSON.parse(formsEl.textContent); } catch (err) { formsEl = null; }
    }
    var cfg = {
      target: ta,
      // TinyMCE 8 asks for a licence key; "gpl" selects the GPL-2.0-or-later licence this project is distributed under (see tinymce/LICENSE.md)
      license_key: 'gpl',
      language: 'fa',
      language_url: TINYMCE + 'langs/fa.js',
      directionality: dir,
      width: '100%',
      height: Math.min(900, Math.max(170, rows * 38 + 80)),
      min_height: 150,
      max_height: 1000,
      autoresize_bottom_margin: 14,
      autoresize_on_init: true,
      plugins: full
        ? 'advlist anchor autolink autoresize charmap code directionality fullscreen help image link lists preview searchreplace table visualblocks wordcount'
        : 'autolink autoresize code directionality link lists wordcount',
      menubar: full ? 'file edit view insert format tools table help' : false,
      toolbar: full
        ? 'blocks fontfamily fontsize lineheight | bold italic underline strikethrough forecolor backcolor | alignleft aligncenter alignright | bullist numlist outdent indent | blockquote hr sub sup | link anchor image table | charmap emoji kbterm' + (formsEl ? ' insertform' : '') + ' | ltr rtl removeformat | undo redo | searchreplace code fullscreen preview'
        : 'bold italic underline strikethrough forecolor backcolor fontfamily fontsize | bullist numlist link | ltr rtl removeformat | undo redo | code',
      toolbar_mode: 'wrap',
      toolbar_sticky: false,
      contextmenu: 'link image table',
      block_formats: 'پاراگراف=p;تیتر 2=h2;تیتر 3=h3;تیتر 4=h4;تیتر 5=h5;تیتر 6=h6;بلوک=div;پیش‌فرمت=pre',
      font_family_formats: 'Vazirmatn=Vazirmatn, sans-serif;Bodoni Moda=Bodoni Moda, serif;Arial=Arial, Helvetica, sans-serif;Georgia=Georgia, serif;Times New Roman=Times New Roman, Times, serif;Tahoma=Tahoma, sans-serif;Verdana=Verdana, Geneva, sans-serif;Segoe UI=Segoe UI, sans-serif;Trebuchet MS=Trebuchet MS, sans-serif;Consolas=Consolas, monospace;Courier New=Courier New, Courier, monospace',
      font_size_formats: '8pt 10pt 12pt 13pt 14pt 16pt 18pt 20pt 22pt 24pt 28pt 32pt 36pt 42pt 48pt 56pt 64pt 72pt',
      line_height_formats: '1 1.2 1.4 1.6 1.8 2 2.2 2.6 3',
      inline_styles: true,
      entity_encoding: 'raw',
      fix_list_elements: true,
      remove_trailing_brs: true,
      browser_spellcheck: true,
      elementpath: false,
      promotion: false,
      statusbar: true,
      resize: false,
      hidden_input: false,
      readonly: ta.readOnly || ta.hasAttribute('data-readonly'),
      image_advtab: true,
      image_caption: true,
      images_reuse_filename: true,
      images_upload_credentials: true,
      link_default_protocol: 'https',
      anchor_top: '#top',
      anchor_bottom: '#bottom',
      table_default_attributes: { border: '1' },
      table_default_styles: { 'border-collapse': 'collapse', width: '100%' },
      table_toolbar: 'tableprops tabledelete | tableinsertrowbefore tableinsertrowafter tabledeleterow | tableinsertcolbefore tableinsertcolafter tabledeletecol',
      table_appearance_options: true,
      table_cell_advtab: true,
      table_row_advtab: true,
      preview_styles: 'font-family font-size font-weight font-style text-decoration text-transform color background-color border border-radius text-align margin padding width height line-height',
      content_css: [TINYMCE + 'skins/content/default/content.min.css', '/assets/admin/editor.css'],
      body_class: 'editor-' + dir,
      images_upload_handler: function (blobInfo) {
        return new Promise(function (resolve, reject) {
          var fd = new FormData();
          fd.append('_token', csrf);
          fd.append('files[]', blobInfo.blob(), blobInfo.filename());
          post(ADMIN + '/media/upload', fd).then(function (j) {
            if (!j.ok || !(j.items || []).length) { reject(new Error((j && j.message) || 'upload')); return; }
            resolve(j.items[0].url);
          }).catch(function () { reject(new Error('upload')); });
        });
      },
      file_picker_callback: function (callback, value, meta) {
        openPicker({
          type: meta.filetype === 'image' ? 'image' : (meta.filetype === 'media' ? 'video' : 'file'),
          onChoose: function (m) { callback(m.url, { alt: m.alt || '', text: m.title || '' }); },
        });
      },
      setup: function (ed) {
        // typing in the editor marks the page as having unsaved changes
        ed.on('input change', function () { if (ta.form) { ta.form.dataset.dirty = '1'; } });
        ed.ui.registry.addMenuButton('emoji', {
          icon: 'emoji', tooltip: 'شکلک',
          fetch: function (done) {
            done(EMOJI.map(function (s) { return { type: 'menuitem', text: s, onAction: function () { ed.insertContent(s); } }; }));
          },
        });
        if (full) {
          // Latin technical term inside Persian text: <bdi class="kb-technical" lang="en" dir="ltr"> (the format is registered in init_instance_callback)
          ed.ui.registry.addToggleButton('kbterm', {
            icon: 'translation', tooltip: 'اصطلاح لاتین (واژه انگلیسی)',
            onSetup: function (api) {
              var sync = function () { api.setActive(!!ed.formatter && ed.formatter.match('kbterm')); };
              ed.on('NodeChange SelectionChange', sync);
              return function () { ed.off('NodeChange SelectionChange', sync); };
            },
            onAction: function () { ed.formatter.toggle('kbterm'); },
          });
          if (formsEl) {
            ed.ui.registry.addMenuButton('insertform', {
              text: 'درج فرم', tooltip: 'قرار دادن یکی از فرم‌های سایت در متن',
              fetch: function (done) {
                var list = [];
                try { list = JSON.parse(formsEl.textContent) || []; } catch (err) { list = []; }
                done(list.map(function (f) {
                  return { type: 'menuitem', text: f.title + '  [' + f.key + ']', onAction: function () { ed.insertContent('<p>[form:' + f.key + ']</p><p></p>'); } };
                }));
              },
            });
          }
        }
      },
      init_instance_callback: function (ed) {
        var body = ed.getBody();
        body.setAttribute('lang', lang);
        body.setAttribute('spellcheck', 'true');
        if (full && ed.formatter) {
          ed.formatter.register('kbterm', { inline: 'bdi', classes: 'kb-technical', attributes: { lang: 'en', dir: 'ltr' } });
        }
      },
    };
    var p = window.tinymce.init(cfg);
    if (p && p.catch) {
      // a failed editor falls back to its plain textarea instead of staying blank
      p.catch(function () { ta.dataset.ready = ''; ta.parentElement.classList.add('editor-plain'); });
    }
  }

  /* ---------- language tabs (trilingual fields) ---------- */
  /* The three languages of a field sit in three tabs. Only the open panel's editors are started; the others when their tab is opened. */
  function showLang(group, lang, focus) {
    var active = null;
    group.querySelectorAll('[data-lang-tab]').forEach(function (t) {
      var on = t.getAttribute('data-lang-tab') === lang;
      t.classList.toggle('is-active', on);
      t.setAttribute('aria-selected', on ? 'true' : 'false');
      t.tabIndex = on ? 0 : -1;
      if (on) { active = t; }
    });
    group.querySelectorAll('[data-lang-panel]').forEach(function (p) {
      var on = p.getAttribute('data-lang-panel') === lang;
      p.classList.toggle('is-active', on);
      p.setAttribute('aria-hidden', on ? 'false' : 'true');
      if (on) { initEditors(p); }
    });
    if (focus && active) { active.focus(); }
  }
  document.addEventListener('click', function (e) {
    var tab = e.target.closest('[data-lang-tab]');
    if (tab) { showLang(tab.closest('[data-lang-tabs]'), tab.getAttribute('data-lang-tab')); }
  });
  // Left / Right move between the tabs in reading order; Home and End go to the first and the last
  document.addEventListener('keydown', function (e) {
    var tab = e.target.closest && e.target.closest('[data-lang-tab]');
    if (!tab) { return; }
    var tabs = Array.prototype.slice.call(tab.parentElement.querySelectorAll('[data-lang-tab]'));
    var i = tabs.indexOf(tab), next = -1;
    var rtl = getComputedStyle(tab.parentElement).direction === 'rtl';
    if (e.key === 'ArrowLeft') { next = rtl ? i + 1 : i - 1; }
    else if (e.key === 'ArrowRight') { next = rtl ? i - 1 : i + 1; }
    else if (e.key === 'Home') { next = 0; }
    else if (e.key === 'End') { next = tabs.length - 1; }
    else { return; }
    e.preventDefault();
    if (tabs[next]) { showLang(tab.closest('[data-lang-tabs]'), tabs[next].getAttribute('data-lang-tab'), true); }
  });
  // a required field in a closed language tab is opened before the browser reports it (it could not focus an invisible field)
  document.addEventListener('invalid', function (e) {
    var panel = e.target.closest && e.target.closest('[data-lang-panel]');
    if (panel && !panel.classList.contains('is-active')) { showLang(panel.closest('[data-lang-tabs]'), panel.getAttribute('data-lang-panel')); }
  }, true);

  /* ---------- repeater ---------- */
  function renumber(rep) {
    var rows = rep.querySelectorAll('[data-rep-rows] [data-rep-row]');
    rows.forEach(function (r, i) {
      var s = r.querySelector('[data-rep-num]'); if (s) { s.textContent = fa(i + 1); }
      r.querySelectorAll('[data-rep-up]').forEach(function (b) { b.disabled = i === 0; });
      r.querySelectorAll('[data-rep-down]').forEach(function (b) { b.disabled = i === rows.length - 1; });
    });
    if (rep.hasAttribute('data-pieces')) { piecePreview(); }
  }
  document.querySelectorAll('[data-repeater]').forEach(renumber);
  document.addEventListener('click', function (e) {
    var add = e.target.closest('[data-rep-add]');
    var rep = add && add.closest('[data-repeater]');
    if (rep) {
      e.preventDefault();
      var tpl = rep.querySelector('template[data-rep-template]');
      var rows = rep.querySelector('[data-rep-rows]');
      var limit = parseInt(rep.getAttribute('data-rep-max'), 10) || 0;
      if (limit && rows.querySelectorAll('[data-rep-row]').length >= limit) {
        toast(rep.getAttribute('data-rep-max-text') || 'به حداکثر تعداد ردیف رسیدید', 5000);
        return;
      }
      var max = 0;
      rows.querySelectorAll('[data-rep-index]').forEach(function (r) { max = Math.max(max, parseInt(r.getAttribute('data-rep-index'), 10) || 0); });
      var wrap = document.createElement('div');
      wrap.innerHTML = tpl.innerHTML.replace(/__i__/g, String(max + 1)).trim();
      var row = wrap.firstElementChild;
      // ids copied from the template (and the labels that point at them) are made unique for the new row
      wrap.querySelectorAll('[id]').forEach(function (el) {
        var old = el.id, nw = old + '_r' + (max + 1);
        el.id = nw;
        row.querySelectorAll('label[for="' + old + '"]').forEach(function (l) { l.htmlFor = nw; });
        row.querySelectorAll('[aria-describedby="' + old + '"],[aria-controls="' + old + '"],[aria-labelledby="' + old + '"]').forEach(function (x) {
          ['aria-describedby', 'aria-controls', 'aria-labelledby'].forEach(function (a) { if (x.getAttribute(a) === old) { x.setAttribute(a, nw); } });
        });
        row.querySelectorAll('[aria-describedby="' + old + '"]').forEach(function (x) { x.setAttribute('aria-describedby', nw); });
      });
      rows.appendChild(row);
      renumber(rep);
      if (rep.closest('form')) { rep.closest('form').dataset.dirty = '1'; }
      initEditors(row);
      var first = row.querySelector('input:not([type=hidden]):not([readonly]),select,textarea');
      if (first) { first.focus(); }
      return;
    }
    var rowBtn = e.target.closest('[data-rep-del],[data-rep-up],[data-rep-down]');
    if (rowBtn) {
      e.preventDefault();
      var r = rowBtn.closest('[data-rep-row]');
      if (rowBtn.hasAttribute('data-rep-del')) { r.remove(); }
      if (rowBtn.hasAttribute('data-rep-up') && r.previousElementSibling) { r.parentNode.insertBefore(r, r.previousElementSibling); }
      if (rowBtn.hasAttribute('data-rep-down') && r.nextElementSibling) { r.parentNode.insertBefore(r.nextElementSibling, r); }
      renumber(rowBtn.closest('[data-repeater]'));
      if (rowBtn.closest('form')) { rowBtn.closest('form').dataset.dirty = '1'; }
      return;
    }
    var mv = e.target.closest('[data-move]');
    if (mv) {
      e.preventDefault();
      var tr = mv.closest('[data-id]');
      if (mv.getAttribute('data-move') === 'up' && tr.previousElementSibling) { tr.parentNode.insertBefore(tr, tr.previousElementSibling); }
      if (mv.getAttribute('data-move') === 'down' && tr.nextElementSibling) { tr.parentNode.insertBefore(tr.nextElementSibling, tr); }
      tr.scrollIntoView({ block: 'nearest' });
      // the "order changed" badge belongs to the form that holds the moved row (a page may hold several reorder forms)
      var form = tr.closest('form');
      var bar = form ? form.querySelector('[data-order-bar]') : null;
      if (bar) { bar.hidden = false; }
      if (form) { form.dataset.dirty = '1'; }
    }
  });

  /* ---------- sortable rows (drag or arrows; the form posts order=id,id,… ) ---------- */
  var drag = null;
  document.querySelectorAll('[data-sortable]').forEach(function (list) {
    var listForm = list.closest('form');
    if (!listForm || !listForm.querySelector('button[type=submit],input[type=submit]')) { return; } // read-only account: nothing can be saved, so nothing can be reordered
    list.querySelectorAll('[data-id]').forEach(function (tr) {
      tr.setAttribute('draggable', 'true');
      // Firefox only starts a drag when some data is set
      tr.addEventListener('dragstart', function (e) { drag = tr; e.dataTransfer.effectAllowed = 'move'; try { e.dataTransfer.setData('text/plain', tr.getAttribute('data-id') || ''); } catch (err) { } });
      tr.addEventListener('dragover', function (e) { e.preventDefault(); if (drag && tr !== drag) { tr.classList.add('drag-over'); } });
      tr.addEventListener('dragleave', function () { tr.classList.remove('drag-over'); });
      tr.addEventListener('drop', function (e) {
        e.preventDefault(); tr.classList.remove('drag-over');
        if (!drag || tr === drag) { return; }
        var rect = tr.getBoundingClientRect();
        tr.parentNode.insertBefore(drag, (e.clientY - rect.top) < rect.height / 2 ? tr : tr.nextSibling);
        var bar = tr.closest('form') ? tr.closest('form').querySelector('[data-order-bar]') : null;
        if (bar) { bar.hidden = false; }
        if (tr.closest('form')) { tr.closest('form').dataset.dirty = '1'; }
      });
      tr.addEventListener('dragend', function () { drag = null; list.querySelectorAll('.drag-over').forEach(function (x) { x.classList.remove('drag-over'); }); });
    });
  });

  /* ---------- media picker ---------- */
  var picker = null, pickerTarget = null, pickerType = 'image', pickerPage = 1, pickerQ = '', pickerOnChoose = null, pickerOpener = null;
  function pickerUrl() { return ADMIN + '/media/json?type=' + encodeURIComponent(pickerType) + '&q=' + encodeURIComponent(pickerQ) + '&page=' + pickerPage; }
  function itemHtml(m) {
    return (m.kind === 'image' ? '<img src="' + esc(m.url) + '" alt="" loading="lazy">' : (m.kind === 'video' ? '<video src="' + esc(m.url) + '" muted preload="metadata"></video>' : '<div class="file-ic">' + FILE_SVG + '</div>')) +
      '<div class="cap" title="' + esc(m.path) + '">' + esc(m.path) + '</div>';
  }
  function closePicker() {
    if (picker) { picker.classList.remove('open'); }
    pickerOnChoose = null;
    pickerTarget = null;
    if (pickerOpener && document.contains(pickerOpener)) { pickerOpener.focus(); }
    pickerOpener = null;
  }
  /** The input a picker/upload button fills: named by data-*-target, or the media input of the field the button sits in. */
  function mediaTarget(btn, attr) {
    var sel = btn.getAttribute(attr);
    if (sel) { return document.querySelector(sel); }
    var host = btn.closest('.media-field, .media-row, td, .field');
    return host ? host.querySelector('[data-media-input]') : null;
  }
  function choose(m) {
    if (pickerOnChoose) {
      var cb = pickerOnChoose;
      closePicker();
      cb(m);
      return;
    }
    if (!pickerTarget) { return; }
    setMedia(pickerTarget, m.path, m.kind);
    closePicker();
    toast('انتخاب شد');
  }
  var pickerSeq = 0;
  function pickerPageLoad() {
    var grid = picker.querySelector('[data-picker-grid]');
    var pg = picker.querySelector('[data-picker-pager]');
    var seq = ++pickerSeq; // only the newest request may draw: a slow answer to an older search must not overwrite a newer one
    getJson(pickerUrl()).then(function (j) {
      if (seq !== pickerSeq) { return; }
      if (!j || !j.ok) {
        if (!grid.children.length) { grid.innerHTML = '<div class="empty">' + esc((j && j.message) || 'خطا') + '</div>'; }
        pg.innerHTML = '';
        return;
      }
      if (pickerPage === 1) {
        grid.innerHTML = j.items.length ? '' : '<div class="empty">فایلی پیدا نشد.</div>';
      }
      j.items.forEach(function (m) {
        var b = document.createElement('button');
        b.type = 'button'; b.className = 'media-item';
        b.innerHTML = itemHtml(m);
        b.addEventListener('click', function () { choose(m); });
        grid.appendChild(b);
      });
      pg.innerHTML = j.page < j.pages ? '<button type="button" class="btn btn-light btn-sm" data-picker-more>موردهای بیشتر (' + fa(j.pages - j.page) + ' صفحه دیگر)</button>' : '';
      var more = pg.querySelector('[data-picker-more]');
      if (more) { more.addEventListener('click', function () { pickerPage++; pickerPageLoad(); }); }
    }).catch(function () {
      // a failed page keeps what is already on screen; only an empty grid gets the error box
      if (seq !== pickerSeq) { return; }
      toast('خطا در بارگذاری رسانه‌ها', 5000);
      if (!grid.children.length) { grid.innerHTML = '<div class="empty">خطا در بارگذاری رسانه‌ها</div>'; }
    });
  }
  /** Opens the media library: either to fill an input (target) or to hand the chosen file to a callback (TinyMCE image dialog). */
  function openPicker(o) {
    picker = picker || document.getElementById('media-picker');
    if (!picker) { toast('دسترسی به رسانه‌ها برای این حساب فعال نیست'); return false; }
    pickerTarget = o.target || null;
    pickerOnChoose = o.onChoose || null;
    pickerType = o.type || 'image';
    pickerPage = 1; pickerQ = '';
    var q = picker.querySelector('[data-picker-q]');
    if (q) { q.value = ''; }
    picker.querySelector('[data-picker-title]').textContent = pickerType === 'video' ? 'انتخاب ویدیو' : (pickerType === 'file' ? 'انتخاب فایل' : 'انتخاب تصویر');
    picker.classList.add('open');
    pickerPageLoad();
    // the dialog takes the focus (its search box) and keeps Tab inside; closing gives the focus back to the button that opened it
    pickerOpener = document.activeElement;
    var q = picker.querySelector('[data-picker-q]');
    if (q) { q.focus(); }
    return true;
  }
  document.addEventListener('click', function (e) {
    var btn = e.target.closest('[data-picker]');
    if (btn) {
      e.preventDefault();
      openPicker({ target: mediaTarget(btn, 'data-picker-target'), type: btn.getAttribute('data-type') || 'image' });
      return;
    }
    if (picker && (e.target.closest('[data-picker-close]') || e.target.classList.contains('modal-bg'))) { closePicker(); }
  });
  document.addEventListener('input', function (e) {
    var q = e.target.closest && e.target.closest('[data-picker-q]');
    if (q) { pickerQ = q.value.trim(); pickerPage = 1; clearTimeout(q._t); q._t = setTimeout(pickerPageLoad, 250); }
  });
  document.addEventListener('change', function (e) {
    var f = e.target.closest && e.target.closest('[data-picker-upload]');
    if (f && f.files.length) { uploadFiles(f.files, function () { pickerPage = 1; pickerPageLoad(); }); f.value = ''; }
  });
  // Escape closes the media picker — in the capture phase, so the TinyMCE dialog underneath it does not close with it
  document.addEventListener('keydown', function (e) {
    if (e.key === 'Escape' && picker && picker.classList.contains('open')) { e.preventDefault(); e.stopImmediatePropagation(); closePicker(); }
  }, true);
  // Tab stays inside the open dialog
  document.addEventListener('keydown', function (e) {
    if (e.key !== 'Tab') { return; }
    var box = picker && picker.classList.contains('open') ? picker.querySelector('.modal-box') : null;
    if (!box) { return; }
    var focusable = Array.prototype.filter.call(box.querySelectorAll('button,input,select,textarea,a[href],[tabindex]:not([tabindex="-1"])'), function (el) { return !el.disabled && !el.hidden && el.offsetParent !== null; });
    if (!focusable.length) { return; }
    var first = focusable[0], last = focusable[focusable.length - 1];
    if (e.shiftKey && (document.activeElement === first || !box.contains(document.activeElement))) { e.preventDefault(); last.focus(); }
    else if (!e.shiftKey && (document.activeElement === last || !box.contains(document.activeElement))) { e.preventDefault(); first.focus(); }
  });

  /* ---------- uploads ---------- */
  document.addEventListener('change', function (e) {
    var inp = e.target.closest && e.target.closest('[data-upload-file]');
    if (!inp || !inp.files.length) { return; }
    var host = inp.closest('.media-field, .media-row, .field');
    var target = mediaTarget(inp, 'data-upload-target') || (host && host.querySelector('[data-media-input]'));
    uploadFiles(inp.files, function (items) {
      var m = items[0];
      if (m && target) { setMedia(target, m.path, m.kind); }
    });
    inp.value = '';
  });
  function uploadFiles(files, done) {
    var fd = new FormData();
    fd.append('_token', csrf);
    for (var i = 0; i < files.length; i++) { fd.append('files[]', files[i]); }
    toast('در حال آپلود…');
    post(ADMIN + '/media/upload', fd).then(function (j) {
      if (!j.ok) { toast(j.message || 'آپلود انجام نشد', 6000); return; }
      // files the server refused are named in "message"; they must not disappear behind the success note
      var n = (j.items || []).length;
      toast(j.message ? (n ? fa(n) + ' فایل آپلود شد؛ ' : '') + j.message : fa(n) + ' فایل آپلود شد', j.message ? 7000 : 2600);
      done(j.items || []);
    }).catch(function () { toast('آپلود انجام نشد'); });
  }
  var dz = document.querySelector('[data-dropzone]');
  if (dz) {
    dz.addEventListener('click', function (e) { if (!e.target.closest('input')) { dz.querySelector('input[type=file]').click(); } });
    ['dragenter', 'dragover'].forEach(function (ev) { dz.addEventListener(ev, function (e) { e.preventDefault(); dz.classList.add('over'); }); });
    ['dragleave', 'drop'].forEach(function (ev) { dz.addEventListener(ev, function (e) { e.preventDefault(); dz.classList.remove('over'); }); });
    dz.addEventListener('change', function (e) { if (e.target.matches('input[type=file]') && e.target.files.length) { uploadFiles(e.target.files, function () { location.reload(); }); } });
    dz.addEventListener('drop', function (e) { if (e.dataTransfer.files.length) { uploadFiles(e.dataTransfer.files, function () { location.reload(); }); } });
  }

  /* ---------- AJAX actions: bulk forms, single-item delete ---------- */
  document.addEventListener('click', function (e) {
    var b = e.target.closest('[data-bulk]');
    if (b) {
      e.preventDefault();
      var form = b.closest('form');
      var ids = [];
      form.querySelectorAll('input[name="ids[]"]:checked').forEach(function (c) { ids.push(c.value); });
      if (!ids.length) { toast('ابتدا موردی را انتخاب کنید'); return; }
      if (b.hasAttribute('data-confirm') && !confirm(b.getAttribute('data-confirm'))) { return; }
      post(form.getAttribute('data-bulk-url'), { action: b.getAttribute('data-bulk'), ids: ids }).then(function (j) {
        if (j.ok) { location.reload(); } else { toast(j.message || 'انجام نشد', 5000); }
      }).catch(function () { toast('ارتباط با سرور برقرار نشد؛ دوباره تلاش کنید', 5000); });
      return;
    }
    var del = e.target.closest('[data-del-item]');
    if (del) {
      e.preventDefault(); e.stopPropagation();
      if (!confirm('این فایل حذف شود؟')) { return; }
      post(ADMIN + '/media/' + del.getAttribute('data-del-item') + '/delete', {}).then(function (j) { if (j.ok) { location.reload(); } else { toast(j.message || 'انجام نشد', 5000); } }).catch(function () { toast('ارتباط با سرور برقرار نشد؛ دوباره تلاش کنید', 5000); });
    }
  });
  /* ---------- hero collage: piece thumbs + live layout preview ---------- */
  function piecePreview() {
    var box = document.querySelector('[data-collage-preview]');
    if (!box) { return; }
    if (!box.querySelector('.cp-grid')) { box.innerHTML = '<div class="cp-grid"></div>'; }
    box.querySelectorAll('.cp-piece').forEach(function (n) { n.remove(); });
    document.querySelectorAll('[data-pieces] [data-rep-rows] [data-piece-row]').forEach(function (row, i) {
      var sel = row.querySelector('select[data-k="art_id"]');
      var opt = sel && sel.value ? sel.querySelector('option[value="' + sel.value + '"]') : null;
      var thumb = row.querySelector('[data-piece-thumb]');
      if (thumb) { if (opt) { thumb.src = opt.getAttribute('data-img'); thumb.hidden = false; } else { thumb.hidden = true; } }
      if (!opt) { return; }
      var num = function (k, d) { var el = row.querySelector('[data-k="' + k + '"]'); var v = parseFloat(el ? el.value : d); return isNaN(v) ? d : Math.max(-100, Math.min(100, v)); };
      var el = document.createElement('div');
      el.className = 'cp-piece';
      el.style.backgroundImage = 'url("' + opt.getAttribute('data-img') + '")';
      el.style.left = num('x', 50) + '%';
      el.style.top = num('y', 50) + '%';
      el.style.transform = 'rotate(' + num('rot', 0) + 'deg)';
      el.innerHTML = '<span>' + fa(i + 1) + '</span>';
      box.appendChild(el);
    });
  }
  document.addEventListener('input', function (e) { if (e.target.closest && e.target.closest('[data-pieces]')) { piecePreview(); } });
  document.addEventListener('change', function (e) { if (e.target.closest && e.target.closest('[data-pieces]')) { piecePreview(); } });
  piecePreview();

  /* art library search */
  document.addEventListener('input', function (e) {
    var q = e.target.closest && e.target.closest('[data-art-filter]');
    if (!q) { return; }
    var v = q.value.trim().toLowerCase().replace(/[۰-۹]/g, function (d) { return '۰۱۲۳۴۵۶۷۸۹'.indexOf(d); });
    document.querySelectorAll('[data-art]').forEach(function (c) {
      c.hidden = v !== '' && c.getAttribute('data-name').indexOf(v) === -1 && c.getAttribute('data-num').indexOf(v) === -1;
    });
  });
  /* permission matrix quick buttons */
  document.addEventListener('click', function (e) {
    var btn = e.target.closest('[data-perms-all],[data-perms-view],[data-perms-none]');
    if (!btn) { return; }
    e.preventDefault();
    var table = btn.closest('.card').querySelector('[data-perms]');
    if (!table) { return; }
    var mode = btn.hasAttribute('data-perms-all') ? 'all' : (btn.hasAttribute('data-perms-view') ? 'view' : 'none');
    table.querySelectorAll('input[type=checkbox][name="perms[]"]:not(:disabled)').forEach(function (c) {
      var id = c.closest('td');
      var isView = id && id.cellIndex === 1;
      c.checked = mode === 'all' || (mode === 'view' && isView);
    });
  });

  /* show the field name in the legend of a form-field row while typing */
  document.addEventListener('input', function (e) {
    var src = e.target.closest && e.target.closest('[data-name-src]');
    if (!src) { return; }
    var row = src.closest('[data-rep-row]');
    var out = row && row.querySelector('[data-field-name]');
    if (out) { out.textContent = src.value.trim(); }
  });

  /* show / hide the inline edit row of a list (menu items) */
  document.addEventListener('click', function (e) {
    var b = e.target.closest('[data-toggle-row]');
    if (!b || b.disabled) { return; }
    var r = document.querySelector('[data-edit-row="' + b.getAttribute('data-toggle-row') + '"]');
    if (!r) { return; }
    r.hidden = !r.hidden;
    b.setAttribute('aria-expanded', r.hidden ? 'false' : 'true');
    if (!r.hidden) {
      var first = r.querySelector('input:not([type=hidden]):not([readonly]),select,textarea');
      if (first) { first.focus(); }
    }
  });

  /* quick filter for the sibling-term list */
  document.addEventListener('input', function (e) {
    var q = e.target.closest && e.target.closest('[data-sibling-q]');
    if (!q) { return; }
    var v = q.value.trim().toLowerCase();
    (q.closest('[data-sibling-list]') || document).querySelectorAll('[data-sibling]').forEach(function (li) {
      li.hidden = v !== '' && li.getAttribute('data-search').indexOf(v) === -1;
    });
  });

  /* ---------- knowledge tree: open and close branches, remember them, filter the nodes ---------- */
  var tree = document.querySelector('[data-ktree]');
  if (tree) {
    var state = {};
    try { state = JSON.parse(sessionStorage.getItem('kb-tree') || '{}') || {}; } catch (err) { state = {}; }
    var remember = function () { try { sessionStorage.setItem('kb-tree', JSON.stringify(state)); } catch (err) { } };
    var branches = Array.prototype.slice.call(tree.querySelectorAll('.ktree-topic'));
    // a branch is open when the page names it (the selected node sits in it), the visitor opened it, or everything is open
    var isOpen = function (li, filtering, hit) {
      if (filtering) { return hit; }
      if (state.all === 'open') { return true; }
      if (state.all === 'closed') { return li.getAttribute('data-open') === '1'; }
      return li.getAttribute('data-open') === '1' || !!state[li.getAttribute('data-id')];
    };
    var draw = function (li, open) {
      li.classList.toggle('is-open', open);
      var t = li.querySelector(':scope > .ktree-row [data-ktree-toggle]');
      if (t) { t.setAttribute('aria-expanded', open ? 'true' : 'false'); }
    };
    branches.forEach(function (li) { draw(li, isOpen(li)); });
    tree.addEventListener('click', function (e) {
      var toggle = e.target.closest('[data-ktree-toggle]');
      if (toggle) {
        e.preventDefault();
        var li = toggle.closest('.ktree-topic');
        delete state.all;
        state[li.getAttribute('data-id')] = !li.classList.contains('is-open');
        remember();
        draw(li, isOpen(li));
        return;
      }
      var expand = e.target.closest('[data-ktree-expand]');
      if (expand) { e.preventDefault(); state.all = expand.getAttribute('data-ktree-expand'); remember(); branches.forEach(function (li) { draw(li, isOpen(li)); }); }
    });
    // searching: every node that does not match is hidden, and every branch with a match is open until the search is cleared
    var filter = tree.querySelector('[data-ktree-filter]');
    var emptyNote = tree.querySelector('[data-ktree-filter-empty]');
    var timer = null;
    var applyFilter = function () {
      var q = (filter.value || '').trim().toLowerCase();
      var any = false;
      tree.querySelectorAll('.ktree-term').forEach(function (li) {
        var hit = q === '' || li.getAttribute('data-search').indexOf(q) !== -1;
        li.classList.toggle('is-filtered-out', !hit);
        if (q !== '' && hit) { any = true; }
      });
      branches.forEach(function (li) {
        var self = q === '' || li.getAttribute('data-search').indexOf(q) !== -1;
        var hit = q === '' || !!li.querySelector('.ktree-term:not(.is-filtered-out)');
        li.classList.toggle('is-filtered-out', !(self || hit));
        draw(li, isOpen(li, q !== '', self || hit));
      });
      if (emptyNote) { emptyNote.hidden = q === '' || any; }
    };
    if (filter) {
      filter.addEventListener('input', function () { clearTimeout(timer); timer = setTimeout(applyFilter, 120); });
      filter.addEventListener('keydown', function (e) { if (e.key === 'Escape') { filter.value = ''; applyFilter(); } });
    }
    // the selected node is brought into view inside the tree
    var selected = tree.querySelector('.ktree-row.is-selected');
    if (selected) { requestAnimationFrame(function () { selected.scrollIntoView({ block: 'nearest' }); }); }
  }

  initEditors(document);

  /* after a refused save: bring the first invalid field into view and focus it */
  var invalid = document.querySelector('[aria-invalid="true"]');
  if (invalid) { invalid.focus({ preventScroll: true }); invalid.scrollIntoView({ block: 'center' }); }

  /* ---------- system update page: download in steps, then apply ---------- */
  (function () {
    var page = document.querySelector('[data-update-status]') ? document.querySelector('.upd-body') : null;
    if (!page) { return; }
    var btn = page.querySelector('[data-update-run]');
    var box = page.querySelector('[data-update-progress]');
    if (!btn || !box) { return; }
    var bar = box.querySelector('[data-update-bar]');
    var log = box.querySelector('[data-update-log]');
    var result = page.querySelector('[data-update-result]');
    function showResult(j) {
      box.hidden = true;
      result.hidden = false;
      if (j.ok) {
        var sql = j.migrations && j.migrations.applied && j.migrations.applied.length ? '، ' + fa(j.migrations.applied.length) + ' فایل SQL اجرا شد' : '';
        result.className = 'upd-result alert alert-ok';
        result.innerHTML = '<div><strong>سایت به‌روزرسانی شد.</strong> ' + fa(j.files) + ' فایل جایگزین شد' + (j.removed ? '، ' + fa(j.removed) + ' فایل حذف شد' : '') + sql + ' — ' + fa(j.seconds) + ' ثانیه.<br><span class="small">فایل‌های نسخه‌ی قبل برای بازگشت نگه داشته شد.</span></div>' +
          '<p class="center" style="margin-top:10px"><a class="btn btn-primary" href="' + ADMIN + '/update?refresh=1">بارگذاری دوباره‌ی صفحه</a></p>';
      } else {
        result.className = 'upd-result alert alert-error';
        result.innerHTML = '<div><strong>' + esc(j.message || 'بروزرسانی انجام نشد.') + '</strong>' + (j.error ? '<br>' + esc(j.error) : '') + '</div>';
        btn.disabled = false;
        btn.removeAttribute('aria-disabled');
      }
    }
    /* a step whose answer never came (the line dropped, the server's own timeout) or that found another one still running is sent again twice before the user is told: a step may be repeated at will, it goes on from where it stopped */
    var tries = 0;
    function transient(j) {
      return j.message === 'پاسخ نامعتبر از سرور' || /در حال اجراست/.test(String(j.message || '') + String(j.error || ''));
    }
    function again() {
      if (tries++ < 2) {
        log.textContent = 'پاسخی از سرور نرسید؛ چند ثانیه بعد دوباره تلاش می‌شود…';
        setTimeout(step, 5000);
        return;
      }
      showResult({ ok: false, message: 'ارتباط با سرور قطع شد؛ دوباره روی «بروزرسانی» بزنید (دانلود از جای خودش ادامه می‌یابد).' });
    }
    function step() {
      post(ADMIN + '/update/download', {}).then(function (j) {
        if (!j.ok) { if (transient(j)) { again(); } else { showResult(j); } return; }
        tries = 0;
        bar.style.width = (j.total ? Math.round(j.done * 100 / j.total) : 100) + '%';
        if (j.finished) {
          log.textContent = 'همه‌ی فایل‌ها دانلود شد؛ در حال نصب…';
          post(ADMIN + '/update/apply', {}).then(showResult).catch(function () {
            showResult({ ok: false, message: 'ارتباط با سرور قطع شد. نصب در سرور ادامه دارد؛ چند لحظه بعد صفحه را بارگذاری کنید تا نتیجه را ببینید.' });
          });
          return;
        }
        // retry: the server's line to GitHub dropped a file (its failed tries so far); the server waits and tries again by itself
        log.textContent = (j.retry ? 'اتصال اینترنت سرور به GitHub قطع شده است؛ تلاش دوباره (' + fa(j.retry) + ')… ' : 'دانلود فایل‌ها… ') + fa(j.done) + ' از ' + fa(j.total);
        setTimeout(step, 300);
      }).catch(again);
    }
    btn.addEventListener('click', function () {
      if (btn.disabled) { return; }
      btn.disabled = true;
      btn.classList.add('is-sending');
      box.hidden = false;
      if (result) { result.hidden = true; }
      bar.style.width = '0%';
      log.textContent = 'آماده‌سازی…';
      tries = 0;
      step();
    });
  })();
  document.addEventListener('click', function (e) {
    var r = e.target.closest('[data-update-rollback]');
    if (!r) { return; }
    r.disabled = true;
    post(ADMIN + '/update/rollback', { dir: r.getAttribute('data-update-rollback') }).then(function (j) {
      if (j.ok) { location.reload(); } else { alert((j.message || 'بازگشت انجام نشد.') + (j.error ? '\n' + j.error : '')); r.disabled = false; }
    }).catch(function () { toast('ارتباط با سرور برقرار نشد؛ دوباره تلاش کنید', 5000); r.disabled = false; });
  });
})();
