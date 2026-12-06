/* =========================================================
   VYUNOX · content store + renderer
   Reads data/content.js, applies browser-local edits from the
   hidden Studio, and renders bound elements on every page.
   ========================================================= */
(function () {
  'use strict';

  var KEY = 'vyunox.content.v1';
  var defaults = window.VYUNOX_DEFAULTS || { profile: {}, products: [] };
  var stored = null;

  try { stored = JSON.parse(localStorage.getItem(KEY) || 'null'); } catch (err) { stored = null; }

  function clone(o) { return JSON.parse(JSON.stringify(o)); }
  var data = stored && stored.profile ? stored : clone(defaults);
   var SEEN_KEY = 'vyunox.seen.v1';
(function mergeNewDefaults() {
  if (!(stored && stored.profile)) return;
  try {
    var seen = null;
    try { seen = JSON.parse(localStorage.getItem(SEEN_KEY) || 'null'); } catch (e) { seen = null; }
    if (!Array.isArray(seen)) {
      seen = (data.products || []).map(function (p) { return p.id; });
    }
    var have = (data.products || []).map(function (p) { return p.id; });
    var changed = false;
    (defaults.products || []).forEach(function (p) {
      if (seen.indexOf(p.id) === -1 && have.indexOf(p.id) === -1) {
        data.products = data.products || [];
        data.products.push(clone(p));
        changed = true;
      }
      if (seen.indexOf(p.id) === -1) seen.push(p.id);
    });
    localStorage.setItem(SEEN_KEY, JSON.stringify(seen));
    if (changed) localStorage.setItem(KEY, JSON.stringify(data));
  } catch (err) {}
})();

  function esc(s) {
    return String(s == null ? '' : s)
      .replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;').replace(/'/g, '&#39;');
  }

  function get(path) {
    return path.split('.').reduce(function (o, k) {
      return o == null ? undefined : o[k];
    }, data);
  }

  window.VYUNOX = {
    data: data,
    defaults: clone(defaults),
    esc: esc,
    save: function (next) {
      data = next;
      window.VYUNOX.data = next;
      localStorage.setItem(KEY, JSON.stringify(next));
      applyTheme();
      render();
    },
    reset: function () {
      localStorage.removeItem(KEY);
       localStorage.removeItem(SEEN_KEY);
      location.reload();
    },
    render: render
  };

  function applyTheme() {
    var accent = data.site && data.site.accent;
    if (accent) document.documentElement.style.setProperty('--orange', accent);
  }

  function productCard(p) {
    var href = p.href || 'product.html#' + encodeURIComponent(p.id);
    var fields = Object.keys(p.fields || {}).map(function (k) {
      return '<div><dt>' + esc(k) + '</dt><dd>' + esc(p.fields[k]) + '</dd></div>';
    }).join('');
    var media = p.image
      ? '<div class="pass-media"><img src="' + esc(p.image) + '" alt="' + esc(p.title) + '" loading="lazy"></div>'
      : '';

    return '' +
      '<a class="pass-card reveal" href="' + esc(href) + '">' +
        '<div class="pass-top">' +
          '<div>' +
            '<p class="pass-badge">' + esc(p.badge) + '</p>' +
            '<h3 class="pass-title">' + esc(p.title) + '</h3>' +
          '</div>' +
          '<span class="pass-logo">' + esc(p.logo || p.title.slice(0, 2)) + '</span>' +
        '</div>' +
        media +
        '<p class="pass-desc">' + esc(p.desc) + '</p>' +
        '<dl class="pass-fields">' + fields + '</dl>' +
        '<div class="pass-bottom">' +
          '<svg class="barcode" data-barcode="' + esc(String(p.id || 'VY').toUpperCase()) + '" aria-hidden="true"></svg>' +
          '<span class="pass-open">Open ↗</span>' +
        '</div>' +
      '</a>';
  }

  function render() {
    document.querySelectorAll('[data-bind]').forEach(function (el) {
      var value = get(el.getAttribute('data-bind'));
      if (value != null) el.textContent = value;
    });

    document.querySelectorAll('[data-bind-src]').forEach(function (el) {
      var value = get(el.getAttribute('data-bind-src'));
      if (value) el.setAttribute('src', value);
    });

    document.querySelectorAll('[data-mail]').forEach(function (el) {
      var email = data.profile.email;
      if (!email) return;
      el.setAttribute('href', 'mailto:' + email);
      if (el.hasAttribute('data-mail-text')) el.textContent = email;
    });

    document.querySelectorAll('[data-links]').forEach(function (box) {
      box.innerHTML = (data.profile.links || []).map(function (l) {
        return '<a href="' + esc(l.url) + '">' + esc(l.label) + ' ↗</a>';
      }).join(' ');
    });

    document.querySelectorAll('[data-bio]').forEach(function (box) {
      box.innerHTML = (data.profile.bio || []).map(function (p) {
        return '<p>' + esc(p) + '</p>';
      }).join('');
    });

    document.querySelectorAll('[data-facts]').forEach(function (box) {
      box.innerHTML = (data.profile.facts || []).map(function (f) {
        return '<div><dt>' + esc(f.label) + '</dt><dd>' + esc(f.value) + '</dd></div>';
      }).join('');
    });

    document.querySelectorAll('[data-text]').forEach(function (el) {
      var value = (data.texts || {})[el.getAttribute('data-text')];
      if (value != null) el.textContent = value;
    });

    document.querySelectorAll('[data-products]').forEach(function (grid) {
      grid.innerHTML = (data.products || []).map(productCard).join('');
    });

    applyLayout();
  }

  /* positions saved by the landing page layout editor */
  function applyLayout() {
    var layout = data.layout || {};
    document.querySelectorAll('[data-drag]').forEach(function (el) {
      var pos = layout[el.getAttribute('data-drag')] || {};
      el.style.translate = (pos.x || pos.y) ? (pos.x || 0) + 'px ' + (pos.y || 0) + 'px' : '';
      el.style.scale = pos.scale && pos.scale !== 1 ? String(pos.scale) : '';
      el.style.filter = pos.invert ? 'invert(1)' : '';
    });
  }

  render();
  applyTheme();

  /* Hidden entrance: Ctrl + Shift + V opens the Studio */
  document.addEventListener('keydown', function (e) {
    var isV = e.key === 'v' || e.key === 'V' || e.code === 'KeyV';
    if (e.ctrlKey && e.shiftKey && isV) {
      e.preventDefault();
      location.href = 'studio.html';
    }
  });
})();
