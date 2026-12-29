/* BARANG control panel — vanilla JS, no dependencies. */
(function () {
  'use strict';
  var csrf = (document.querySelector('meta[name="csrf-token"]') || {}).content || '';
  var ADMIN = '/ADMIN';
  var fa = function (n) { return String(n).replace(/\d/g, function (d) { return '۰۱۲۳۴۵۶۷۸۹'[d]; }); };
  var FILE_SVG = '<svg class="icon" width="28" height="28" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z"/><polyline points="14 2 14 8 20 8"/></svg>';

  function toast(msg) {
    var t = document.querySelector('.toast');
    if (!t) { t = document.createElement('div'); t.className = 'toast'; document.body.appendChild(t); }
    t.textContent = msg; t.classList.add('show');
    clearTimeout(t._tm); t._tm = setTimeout(function () { t.classList.remove('show'); }, 2600);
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
  document.addEventListener('click', function (e) {
    var burger = e.target.closest('.burger');
    if (burger) { document.body.classList.toggle('sidebar-open'); return; }
    if (document.body.classList.contains('sidebar-open') && !e.target.closest('.sidebar')) { document.body.classList.remove('sidebar-open'); }
    var um = e.target.closest('.usermenu>button');
    var dd = document.querySelector('.usermenu .dropdown');
    if (dd) {
      if (um) { dd.classList.toggle('open'); return; }
      if (!e.target.closest('.usermenu')) { dd.classList.remove('open'); }
    }
  });
  document.addEventListener('click', function (e) {
    var a = e.target.closest('[data-confirm]');
    if (a && !confirm(a.getAttribute('data-confirm'))) { e.preventDefault(); e.stopImmediatePropagation(); }
  }, true);

  /* ---------- forms ---------- */
  /* preview box that belongs to a media input: inside the row/cell, or next to the .media-field */
  function previewBox(el) {
    var host = el.closest('.media-field, .media-row, td, .cell, .field');
    if (!host) { return null; }
    return host.querySelector('[data-media-preview]') || (host.parentElement && host.parentElement.querySelector('[data-media-preview]')) || null;
  }
  document.addEventListener('submit', function () {
    document.querySelectorAll('.rt textarea[data-rt-area]').forEach(function (ta) {
      var edit = ta.parentElement.querySelector('[data-rt-edit]');
      if (edit) { ta.value = edit.innerHTML.replace(/<p><br><\/p>/g, '').trim(); }
    });
    var order = document.querySelector('input[name=order][data-order-input]');
    if (order) {
      var ids = [];
      order.closest('form').querySelectorAll('[data-sortable] [data-id]').forEach(function (el) { ids.push(el.getAttribute('data-id')); });
      order.value = ids.join(',');
    }
  }, true);
  document.addEventListener('change', function (e) {
    if (e.target.matches('select[data-autosubmit], input[data-autosubmit]')) { if (e.target.form) { e.target.form.submit(); } }
    if (e.target.matches('.sel select')) {
      var t = e.target.parentElement.querySelector('.sel-text');
      if (t) { t.textContent = e.target.options[e.target.selectedIndex] ? e.target.options[e.target.selectedIndex].text : ''; }
    }
    if (e.target.matches('[data-check-all]')) {
      var scope = e.target.closest('form');
      if (scope) {
        scope.querySelectorAll('input[type=checkbox][name="' + e.target.getAttribute('data-check-all') + '"]').forEach(function (c) { c.checked = e.target.checked; });
      }
    }
    if (e.target.matches('[data-check-row]')) {
      var tr = e.target.closest('tr');
      if (tr) { tr.classList.toggle('sel', e.target.checked); }
    }
  });
  document.addEventListener('input', function (e) {
    if (e.target.matches('[data-media-input]')) {
      var box = previewBox(e.target);
      var v = e.target.value.trim();
      if (box) { box.innerHTML = v && /\.(mp4|webm|mov|m4v)(\?|$)/i.test(v) ? '<video src="' + esc(v) + '" controls muted preload="metadata"></video>' : (v ? '<img src="' + esc(v) + '" alt="" loading="lazy">' : ''); }
    }
  });
  document.addEventListener('click', function (e) {
    var t = e.target.closest('.pw-toggle');
    if (t) { var inp = t.parentElement.querySelector('input'); inp.type = inp.type === 'password' ? 'text' : 'password'; t.textContent = inp.type === 'password' ? 'نمایش' : 'پنهان'; }
    var c = e.target.closest('[data-copy]');
    if (c) {
      var v = c.getAttribute('data-copy');
      var done = function () { toast('کپی شد'); };
      if (navigator.clipboard) { navigator.clipboard.writeText(v).then(done); } else { var i = document.createElement('input'); i.value = v; document.body.appendChild(i); i.select(); document.execCommand('copy'); i.remove(); done(); }
    }
  });

  /* ---------- rich text ---------- */
  document.addEventListener('click', function (e) {
    var b = e.target.closest('.rt-toolbar [data-cmd]');
    if (!b) { return; }
    e.preventDefault();
    var edit = b.closest('.rt').querySelector('[data-rt-edit]');
    edit.focus();
    var cmd = b.getAttribute('data-cmd');
    if (cmd === 'link') {
      var url = prompt('نشانی پیوند (https://… یا #…)', '');
      if (!url) { return; }
      url = url.trim();
      if (/^#/.test(url) || /^https?:\/\//i.test(url)) { document.execCommand('createLink', false, url); } else { toast('نشانی باید با http:// ، https:// یا # شروع شود'); }
      return;
    }
    if (cmd === 'insertParagraph') {
      var p = document.createElement('p'); p.appendChild(document.createElement('br'));
      var sel = window.getSelection();
      if (sel.rangeCount) { sel.getRangeAt(0).deleteContents(); sel.getRangeAt(0).insertNode(p); var r = document.createRange(); r.selectNodeContents(p); sel.removeAllRanges(); sel.addRange(r); }
      edit.dispatchEvent(new Event('input', { bubbles: true }));
      return;
    }
    if (cmd === 'bdi') {
      // wrap the selection (or the word being typed) in an English technical term
      var sel2 = window.getSelection();
      if (!sel2.rangeCount || sel2.isCollapsed) {
        toast('ابتدا متن انگلیسی را انتخاب کنید'); return;
      }
      var range = sel2.getRangeAt(0);
      if (!edit.contains(range.commonAncestorContainer)) { toast('ابتدا متن انگلیسی را انتخاب کنید'); return; }
      var bdi = document.createElement('bdi'); bdi.className = 'kb-technical'; bdi.lang = 'en'; bdi.dir = 'ltr';
      try { range.surroundContents(bdi); } catch (err) { bdi.appendChild(range.extractContents()); range.insertNode(bdi); }
      edit.dispatchEvent(new Event('input', { bubbles: true }));
      return;
    }
    try { document.execCommand(cmd, false, null); } catch (err) { }
    edit.dispatchEvent(new Event('input', { bubbles: true }));
  });
  document.addEventListener('input', function (e) {
    var edit = e.target.closest && e.target.closest('[data-rt-edit]');
    if (edit) { var ta = edit.parentElement.querySelector('textarea[data-rt-area]'); if (ta) { ta.value = edit.innerHTML; } }
  });
  document.addEventListener('paste', function (e) {
    var edit = e.target.closest && e.target.closest('[data-rt-edit]');
    if (!edit) { return; }
    e.preventDefault();
    var text = (e.clipboardData || window.clipboardData).getData('text/plain');
    document.execCommand('insertText', false, text);
  });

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
      var max = 0;
      rows.querySelectorAll('[data-rep-index]').forEach(function (r) { max = Math.max(max, parseInt(r.getAttribute('data-rep-index'), 10) || 0); });
      var wrap = document.createElement('div');
      wrap.innerHTML = tpl.innerHTML.replace(/__i__/g, String(max + 1)).trim();
      var row = wrap.firstElementChild;
      rows.appendChild(row);
      renumber(rep);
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
      return;
    }
    var mv = e.target.closest('[data-move]');
    if (mv) {
      e.preventDefault();
      var tr = mv.closest('[data-id]');
      if (mv.getAttribute('data-move') === 'up' && tr.previousElementSibling) { tr.parentNode.insertBefore(tr, tr.previousElementSibling); }
      if (mv.getAttribute('data-move') === 'down' && tr.nextElementSibling) { tr.parentNode.insertBefore(tr.nextElementSibling, tr); }
      tr.scrollIntoView({ block: 'nearest' });
      var bar = document.querySelector('[data-order-bar]');
      if (bar) { bar.hidden = false; }
    }
  });

  /* ---------- sortable rows (drag or arrows; the form posts order=id,id,… ) ---------- */
  var drag = null;
  document.querySelectorAll('[data-sortable]').forEach(function (list) {
    list.querySelectorAll('[data-id]').forEach(function (tr) {
      tr.setAttribute('draggable', 'true');
      tr.addEventListener('dragstart', function (e) { drag = tr; e.dataTransfer.effectAllowed = 'move'; });
      tr.addEventListener('dragover', function (e) { e.preventDefault(); if (drag && tr !== drag) { tr.classList.add('drag-over'); } });
      tr.addEventListener('dragleave', function () { tr.classList.remove('drag-over'); });
      tr.addEventListener('drop', function (e) {
        e.preventDefault(); tr.classList.remove('drag-over');
        if (!drag || tr === drag) { return; }
        var rect = tr.getBoundingClientRect();
        tr.parentNode.insertBefore(drag, (e.clientY - rect.top) < rect.height / 2 ? tr : tr.nextSibling);
        var bar = document.querySelector('[data-order-bar]');
        if (bar) { bar.hidden = false; }
      });
      tr.addEventListener('dragend', function () { drag = null; list.querySelectorAll('.drag-over').forEach(function (x) { x.classList.remove('drag-over'); }); });
    });
  });

  /* ---------- media picker ---------- */
  var picker = null, pickerTarget = null, pickerType = 'image', pickerPage = 1, pickerQ = '';
  function pickerUrl() { return ADMIN + '/media/json?type=' + encodeURIComponent(pickerType) + '&q=' + encodeURIComponent(pickerQ) + '&page=' + pickerPage; }
  function itemHtml(m) {
    return (m.kind === 'image' ? '<img src="' + esc(m.url) + '" alt="" loading="lazy">' : (m.kind === 'video' ? '<video src="' + esc(m.url) + '" muted preload="metadata"></video>' : '<div class="file-ic">' + FILE_SVG + '</div>')) +
      '<div class="cap" title="' + esc(m.path) + '">' + esc(m.path) + '</div>';
  }
  function choose(m) {
    if (!pickerTarget) { return; }
    pickerTarget.value = m.path;
    var box = previewBox(pickerTarget);
    if (box) {
      box.innerHTML = m.kind === 'video' ? '<video src="' + esc(m.url) + '" controls muted preload="metadata"></video>' : (m.kind === 'image' ? '<img src="' + esc(m.url) + '" alt="" loading="lazy">' : '<a href="' + esc(m.url) + '" target="_blank" rel="noopener">' + esc(m.path) + '</a>');
    }
    pickerTarget.dispatchEvent(new Event('input', { bubbles: true }));
    picker.classList.remove('open');
    toast('انتخاب شد');
  }
  function pickerPageLoad() {
    var grid = picker.querySelector('[data-picker-grid]');
    var pg = picker.querySelector('[data-picker-pager]');
    getJson(pickerUrl()).then(function (j) {
      if (!j || !j.ok) { grid.innerHTML = '<div class="empty">' + esc((j && j.message) || 'خطا') + '</div>'; pg.innerHTML = ''; return; }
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
    }).catch(function () { grid.innerHTML = '<div class="empty">خطا در بارگذاری رسانه‌ها</div>'; });
  }
  document.addEventListener('click', function (e) {
    var btn = e.target.closest('[data-picker]');
    picker = picker || document.getElementById('media-picker');
    if (btn && picker) {
      e.preventDefault();
      var host = btn.closest('.media-field, .media-row, td, .field');
      pickerTarget = host ? host.querySelector('[data-media-input]') : null;
      pickerType = btn.getAttribute('data-type') || 'image';
      pickerPage = 1; pickerQ = '';
      var q = picker.querySelector('[data-picker-q]');
      if (q) { q.value = ''; }
      picker.querySelector('[data-picker-title]').textContent = pickerType === 'video' ? 'انتخاب ویدیو' : (pickerType === 'file' ? 'انتخاب فایل' : 'انتخاب تصویر');
      picker.classList.add('open');
      pickerPageLoad();
      return;
    }
    if (picker && (e.target.closest('[data-picker-close]') || e.target.classList.contains('modal-bg'))) { picker.classList.remove('open'); }
    if (picker && e.target.closest('[data-picker-refresh]')) { pickerPageLoad(); }
  });
  document.addEventListener('input', function (e) {
    var q = e.target.closest && e.target.closest('[data-picker-q]');
    if (q) { pickerQ = q.value.trim(); pickerPage = 1; clearTimeout(q._t); q._t = setTimeout(pickerPageLoad, 250); }
  });
  document.addEventListener('change', function (e) {
    var f = e.target.closest && e.target.closest('[data-picker-upload]');
    if (f && f.files.length) { uploadFiles(f.files, function () { pickerPage = 1; pickerPageLoad(); }); f.value = ''; }
  });
  document.addEventListener('keydown', function (e) { if (e.key === 'Escape' && picker) { picker.classList.remove('open'); } });

  /* ---------- uploads ---------- */
  document.addEventListener('change', function (e) {
    var inp = e.target.closest && e.target.closest('[data-upload-file]');
    if (!inp || !inp.files.length) { return; }
    var host = inp.closest('.media-field, .media-row, .field');
    var target = host && host.querySelector('[data-media-input]');
    uploadFiles(inp.files, function (items) {
      var m = items[0];
      if (m && target) {
        target.value = m.path;
        var box = previewBox(target);
        if (box) {
          box.innerHTML = m.kind === 'video' ? '<video src="' + esc(m.url) + '" controls muted preload="metadata"></video>' : (m.kind === 'image' ? '<img src="' + esc(m.url) + '" alt="" loading="lazy">' : '<a href="' + esc(m.url) + '" target="_blank" rel="noopener">' + esc(m.path) + '</a>');
        }
      }
    });
    inp.value = '';
  });
  function uploadFiles(files, done) {
    var fd = new FormData();
    fd.append('_token', csrf);
    for (var i = 0; i < files.length; i++) { fd.append('files[]', files[i]); }
    toast('در حال آپلود…');
    post(ADMIN + '/media/upload', fd).then(function (j) {
      if (!j.ok) { toast(j.message || 'آپلود انجام نشد'); return; }
      toast(fa((j.items || []).length) + ' فایل آپلود شد');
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
        if (j.ok) { location.reload(); } else { toast(j.message || 'انجام نشد'); }
      });
      return;
    }
    var del = e.target.closest('[data-del-item]');
    if (del) {
      e.preventDefault(); e.stopPropagation();
      if (!confirm('این فایل حذف شود؟')) { return; }
      post(ADMIN + '/media/' + del.getAttribute('data-del-item') + '/delete', {}).then(function (j) { if (j.ok) { location.reload(); } else { toast(j.message || 'انجام نشد'); } });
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

  /* quick filter for the sibling-term list */
  document.addEventListener('input', function (e) {
    var q = e.target.closest && e.target.closest('[data-sibling-q]');
    if (!q) { return; }
    var v = q.value.trim().toLowerCase();
    (q.closest('[data-sibling-list]') || document).querySelectorAll('[data-sibling]').forEach(function (li) {
      li.hidden = v !== '' && li.getAttribute('data-search').indexOf(v) === -1;
    });
  });
})();