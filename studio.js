/* =========================================================
   VYUNOX · Studio logic
   Passphrase gate, profile editor, product manager,
   import / export of the content file.
   ========================================================= */
(function () {
  'use strict';

  var HASH_KEY = 'vyunox.studio.hash';
  var UNLOCK_KEY = 'vyunox.studio.unlocked';
  var TRIES_KEY = 'vyunox.studio.tries';
  /* SHA-256 of the owner's passphrase */
  var DEFAULT_HASH = '00261750d04aa2c51749a5771966474bdd240219b6e0d4e4108af54701052e5f';

  var gate = document.getElementById('gate');
  var app = document.getElementById('app');
  var gateMsg = document.getElementById('gateMsg');
  var toastEl = document.getElementById('toast');
  var data = JSON.parse(JSON.stringify(window.VYUNOX.data));
  var selected = 0;
  var toastTimer = 0;

  function $(id) { return document.getElementById(id); }
  function esc(s) { return window.VYUNOX.esc(s); }

  function toast(msg) {
    toastEl.textContent = msg;
    toastEl.classList.add('show');
    clearTimeout(toastTimer);
    toastTimer = setTimeout(function () { toastEl.classList.remove('show'); }, 1800);
  }

  /* ---------- passphrase ---------- */

  async function hash(text) {
    if (window.crypto && window.crypto.subtle) {
      var buf = await window.crypto.subtle.digest('SHA-256', new TextEncoder().encode(text));
      return Array.prototype.map.call(new Uint8Array(buf), function (b) {
        return ('0' + b.toString(16)).slice(-2);
      }).join('');
    }
    /* obfuscation only, for browsers without SubtleCrypto */
    var h = 5381;
    for (var i = 0; i < text.length; i++) h = ((h << 5) + h + text.charCodeAt(i)) >>> 0;
    return 'djb2-' + h.toString(16);
  }

  function currentHash() { return localStorage.getItem(HASH_KEY) || DEFAULT_HASH; }

  function secondsLocked() {
    var t = {};
    try { t = JSON.parse(localStorage.getItem(TRIES_KEY) || '{}'); } catch (e) { t = {}; }
    if (t.until && Date.now() < t.until) return Math.ceil((t.until - Date.now()) / 1000);
    return 0;
  }

  function noteFail() {
    var t = {};
    try { t = JSON.parse(localStorage.getItem(TRIES_KEY) || '{}'); } catch (e) { t = {}; }
    t.count = (t.count || 0) + 1;
    if (t.count >= 5) { t.until = Date.now() + 30000; t.count = 0; }
    localStorage.setItem(TRIES_KEY, JSON.stringify(t));
  }

  /* ---------- unlock ---------- */

  function unlock() {
    gate.hidden = true;
    app.hidden = false;
    fillProfile();
    renderTextList();
    renderProductList();
    selectProduct(0);
    var wanted = (location.hash || '').replace('#', '');
    activateTab(wanted || 'profile');
  }

  function initGate() {
    if (sessionStorage.getItem(UNLOCK_KEY) === '1') { unlock(); return; }

    $('gateForm').addEventListener('submit', async function (e) {
      e.preventDefault();
      var wait = secondsLocked();
      if (wait) { gateMsg.textContent = 'Too many tries. Wait ' + wait + 's.'; return; }
      var entered = $('pass').value;
      if (!entered) return;
      var h = await hash(entered);
      if (h === currentHash()) {
        localStorage.removeItem(TRIES_KEY);
        sessionStorage.setItem(UNLOCK_KEY, '1');
        unlock();
      } else {
        noteFail();
        gateMsg.textContent = 'Wrong passphrase.';
        $('pass').value = '';
        $('pass').focus();
      }
    });
  }

  /* ---------- tabs ---------- */

  function activateTab(name) {
    var btn = document.querySelector('.studio-tab[data-tab="' + name + '"]');
    if (!btn) return;
    document.querySelectorAll('.studio-tab').forEach(function (b) {
      b.classList.toggle('is-active', b === btn);
      b.setAttribute('aria-selected', b === btn ? 'true' : 'false');
    });
    document.querySelectorAll('[data-panel]').forEach(function (panel) {
      panel.hidden = panel.id !== 'panel-' + name;
    });
  }

  document.querySelectorAll('.studio-tab').forEach(function (btn) {
    /* the anchor changes the hash natively - the hashchange listener below switches the panel */
    btn.addEventListener('click', function () {
      activateTab(btn.dataset.tab);
    });
    btn.addEventListener('keydown', function (e) {
      if (e.key !== 'ArrowRight' && e.key !== 'ArrowLeft') return;
      e.preventDefault();
      var tabs = Array.prototype.slice.call(document.querySelectorAll('.studio-tab'));
      var next = tabs[(tabs.indexOf(btn) + (e.key === 'ArrowRight' ? 1 : tabs.length - 1)) % tabs.length];
      next.focus();
      next.click();
    });
  });

  window.addEventListener('hashchange', function () {
    var name = (location.hash || '').replace('#', '');
    if (document.getElementById('panel-' + name)) activateTab(name);
  });

  /* ---------- profile ---------- */

  function fillProfile() {
    var p = data.profile || {};
    $('prof-name').value = p.name || '';
    $('prof-role').value = p.role || '';
    $('prof-location').value = p.location || '';
    $('prof-status').value = p.status || '';
    $('prof-skills').value = p.skills || '';
    $('prof-email').value = p.email || '';
    $('prof-links').value = (p.links || []).map(function (l) { return l.label + '|' + l.url; }).join('\n');
    $('prof-bio').value = (p.bio || []).join('\n');
    $('prof-facts').value = (p.facts || []).map(function (f) { return f.label + '|' + f.value; }).join('\n');
    $('prof-accent').value = (data.site && data.site.accent) || '#f2542d';
    preview($('portraitPreview'), p.portrait, 'no portrait');
  }

  function lines(text) {
    return text.split('\n').map(function (s) { return s.trim(); }).filter(Boolean);
  }

  function pairs(text) {
    return lines(text).map(function (line) {
      var i = line.indexOf('|');
      if (i === -1) return { label: line, value: '' };
      return { label: line.slice(0, i).trim(), value: line.slice(i + 1).trim() };
    });
  }

  function preview(el, src, label) {
    el.innerHTML = src
      ? '<img src="' + src + '" alt="">'
      : '<span>' + (label || 'no image') + '</span>';
  }

  /* Read an image file, downscale it and return a compact data URL */
  function readImage(file, maxW) {
    return new Promise(function (resolve, reject) {
      if (!file || !/^image\//.test(file.type)) { reject(new Error('not an image')); return; }
      var url = URL.createObjectURL(file);
      var img = new Image();
      img.onload = function () {
        var scale = Math.min(1, maxW / img.width);
        var c = document.createElement('canvas');
        c.width = Math.round(img.width * scale);
        c.height = Math.round(img.height * scale);
        var x = c.getContext('2d');
        x.fillStyle = '#f5edde';
        x.fillRect(0, 0, c.width, c.height);
        x.imageSmoothingQuality = 'high';
        x.drawImage(img, 0, 0, c.width, c.height);
        URL.revokeObjectURL(url);
        resolve(c.toDataURL('image/jpeg', 0.85));
      };
      img.onerror = function () { URL.revokeObjectURL(url); reject(new Error('could not read image')); };
      img.src = url;
    });
  }

  $('saveProfile').addEventListener('click', function () {
    var p = data.profile;
    p.name = $('prof-name').value.trim();
    p.role = $('prof-role').value.trim();
    p.location = $('prof-location').value.trim();
    p.status = $('prof-status').value.trim();
    p.skills = $('prof-skills').value.trim();
    p.email = $('prof-email').value.trim();
    p.links = pairs($('prof-links').value).map(function (l) { return { label: l.label, url: l.value || '#' }; });
    p.bio = lines($('prof-bio').value);
    p.facts = pairs($('prof-facts').value);
    data.site = data.site || {};
    data.site.accent = $('prof-accent').value;
    window.VYUNOX.save(data);
    toast('Profile saved');
  });

  document.querySelectorAll('.preset').forEach(function (b) {
    b.addEventListener('click', function () {
      $('prof-accent').value = b.getAttribute('data-accent');
    });
  });

  $('portraitFile').addEventListener('change', async function (e) {
    var file = e.target.files && e.target.files[0];
    if (!file) return;
    try {
      data.profile.portrait = await readImage(file, 900);
      preview($('portraitPreview'), data.profile.portrait, 'no portrait');
      toast('Portrait ready - hit Save profile');
    } catch (err) {
      toast('That file is not an image');
    }
    e.target.value = '';
  });

  $('portraitClear').addEventListener('click', function () {
    data.profile.portrait = '';
    preview($('portraitPreview'), '', 'no portrait');
  });

  /* ---------- text ---------- */

  function renderTextList() {
    var list = $('textList');
    if (!list) return;
    list.innerHTML = '';
    var texts = data.texts || {};
    Object.keys(texts).sort().forEach(function (key) {
      var row = document.createElement('label');
      row.className = 'field text-row';
      row.innerHTML =
        '<span class="field-label">' + esc(key) + '</span>' +
        '<input data-text-key="' + esc(key) + '">';
      row.querySelector('input').value = texts[key];
      list.appendChild(row);
    });
  }

  if ($('saveTexts')) {
    $('saveTexts').addEventListener('click', function () {
      data.texts = data.texts || {};
      document.querySelectorAll('#textList input[data-text-key]').forEach(function (input) {
        data.texts[input.getAttribute('data-text-key')] = input.value;
      });
      window.VYUNOX.save(data);
      toast('Text saved');
    });
  }

  /* ---------- products ---------- */

  function slug(s) {
    return String(s || '').toLowerCase().trim()
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/^-+|-+$/g, '');
  }

  function renderProductList() {
    var ul = $('productList');
    ul.innerHTML = '';
    (data.products || []).forEach(function (p, i) {
      var b = document.createElement('button');
      b.type = 'button';
      b.className = i === selected ? 'is-active' : '';
      b.innerHTML = '<span>' + esc(p.title || 'Untitled') + '</span><span>0' + (i + 1) + '</span>';
      b.addEventListener('click', function () { selectProduct(i); });
      ul.appendChild(b);
    });
  }

  function selectProduct(i) {
    selected = i;
    renderProductList();
    var p = (data.products || [])[i];
    var form = $('productForm');
    form.querySelectorAll('input, textarea, button, a').forEach(function (el) { el.disabled = !p; });

    if (!p) {
      $('productIndex').textContent = '-';
      ['p-id', 'p-badge', 'p-title', 'p-logo', 'p-desc', 'p-fields', 'p-href'].forEach(function (id) { $(id).value = ''; });
      $('openProduct').removeAttribute('href');
      preview($('productPreview'), '', 'no image');
      return;
    }

    $('productIndex').textContent = '0' + (i + 1);
    $('p-id').value = p.id || '';
    $('p-badge').value = p.badge || '';
    $('p-title').value = p.title || '';
    $('p-logo').value = p.logo || '';
    $('p-desc').value = p.desc || '';
    $('p-fields').value = Object.keys(p.fields || {}).map(function (k) { return k + '|' + p.fields[k]; }).join('\n');
    $('p-href').value = p.href || '';
    $('openProduct').href = p.href || ('product.html#' + encodeURIComponent(p.id || ''));
    preview($('productPreview'), p.image, 'no image');
  }

  $('newProduct').addEventListener('click', function () {
    var n = (data.products || []).length + 1;
    data.products = data.products || [];
    data.products.push({
      id: 'new-product-' + n,
      badge: 'Tool / 0' + n,
      title: 'Untitled',
      logo: 'VY',
      desc: '',
      fields: { Brand: 'Vyunox', Type: '', Runs: 'In-browser', AI: 'None' },
      href: ''
    });
    selectProduct(data.products.length - 1);
    $('p-title').focus();
    toast('New product - fill it in and save');
  });

  $('saveProduct').addEventListener('click', function () {
    var p = data.products[selected];
    if (!p) return;

    var id = slug($('p-id').value) || 'product-' + (selected + 1);
    var clash = data.products.some(function (x, i) { return i !== selected && x.id === id; });
    if (clash) id += '-2';

    p.id = id;
    p.badge = $('p-badge').value.trim();
    p.title = $('p-title').value.trim() || 'Untitled';
    p.logo = $('p-logo').value.trim() || p.title.slice(0, 2).toUpperCase();
    p.desc = $('p-desc').value.trim();
    p.href = $('p-href').value.trim();
    p.fields = {};
    pairs($('p-fields').value).forEach(function (f) { p.fields[f.label] = f.value; });

    window.VYUNOX.save(data);
    renderProductList();
    selectProduct(selected);
    toast('Product saved');
  });

  $('deleteProduct').addEventListener('click', function () {
    var p = data.products[selected];
    if (!p) return;
    if (!confirm('Delete "' + (p.title || p.id) + '"?')) return;
    data.products.splice(selected, 1);
    window.VYUNOX.save(data);
    selectProduct(0);
    toast('Product deleted');
  });

  $('productFile').addEventListener('change', async function (e) {
    var file = e.target.files && e.target.files[0];
    var p = data.products[selected];
    if (!file || !p) return;
    try {
      p.image = await readImage(file, 1000);
      preview($('productPreview'), p.image, 'no image');
      toast('Image ready - hit Save product');
    } catch (err) {
      toast('That file is not an image');
    }
    e.target.value = '';
  });

  $('productClear').addEventListener('click', function () {
    var p = data.products[selected];
    if (!p) return;
    p.image = '';
    preview($('productPreview'), '', 'no image');
  });

  /* ---------- settings ---------- */

  $('passForm').addEventListener('submit', async function (e) {
    e.preventDefault();
    var a = $('newPass').value;
    var b = $('newPass2').value;
    if (a.length < 4) { toast('Use at least 4 characters'); return; }
    if (a !== b) { toast('Passphrases do not match'); return; }
    localStorage.setItem(HASH_KEY, await hash(a));
    $('newPass').value = '';
    $('newPass2').value = '';
    toast('Passphrase changed');
  });

  $('exportData').addEventListener('click', function () {
    var payload =
      '/* VYUNOX · site content · exported ' + new Date().toISOString() + ' */\n' +
      'window.VYUNOX_DEFAULTS = ' + JSON.stringify(data, null, 2) + ';\n';
    var blob = new Blob([payload], { type: 'text/javascript' });
    var url = URL.createObjectURL(blob);
    var a = document.createElement('a');
    a.href = url;
    a.download = 'content.js';
    document.body.appendChild(a);
    a.click();
    a.remove();
    setTimeout(function () { URL.revokeObjectURL(url); }, 2000);
    toast('content.js exported');
  });

  $('importData').addEventListener('change', function (e) {
    var file = e.target.files && e.target.files[0];
    if (!file) return;
    var reader = new FileReader();
    reader.onload = function () {
      try {
        var text = String(reader.result);
        var start = text.indexOf('{');
        var end = text.lastIndexOf('}');
        var parsed = JSON.parse(text.slice(start, end + 1));
        if (!parsed.profile || !Array.isArray(parsed.products)) throw new Error('bad shape');
        data = parsed;
        window.VYUNOX.save(data);
        fillProfile();
        selectProduct(0);
        toast('Content imported');
      } catch (err) {
        toast('Import failed: not a content file');
      }
    };
    reader.readAsText(file);
    e.target.value = '';
  });

  $('resetData').addEventListener('click', function () {
    if (!confirm('Throw away your edits and go back to the defaults?')) return;
    window.VYUNOX.reset();
  });

  /* ---------- boot ---------- */
  initGate();
})();
