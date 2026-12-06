/* =========================================================
   VYUNOX · landing page layout editor
   Owner-only: move, resize and recolour anything on the page.
   Saved into the content file so exported changes keep it.

   Access: Ctrl + Alt + L, or open index.html#edit
   ========================================================= */
(function () {
  'use strict';

  var HASH_KEY = 'vyunox.studio.hash';
  var UNLOCK_KEY = 'vyunox.layout.unlocked';
  /* SHA-256 of the owner passphrase */
  var DEFAULT_HASH = '00261750d04aa2c51749a5771966474bdd240219b6e0d4e4108af54701052e5f';

  var editing = false;
  var bar = null;
  var gateEl = null;
  var selected = null;
  var handleEl = null;
  var inspectorEl = null;
  var scaleInput = null;
  var scaleOut = null;
  var invertBtn = null;

  function sha(text) {
    return window.crypto.subtle.digest('SHA-256', new TextEncoder().encode(text)).then(function (buf) {
      return Array.prototype.map.call(new Uint8Array(buf), function (b) {
        return ('0' + b.toString(16)).slice(-2);
      }).join('');
    });
  }

  /* ---------- passphrase panel ---------- */

  function showGate() {
    if (editing || gateEl) return;
    if (sessionStorage.getItem(UNLOCK_KEY) === '1') { enter(); return; }

    gateEl = document.createElement('div');
    gateEl.className = 'layout-gate';
    gateEl.innerHTML =
      '<form class="layout-gate-card" novalidate>' +
        '<p class="mono-label">Layout editor / private</p>' +
        '<h2 class="layout-gate-title">Owner access</h2>' +
        '<input type="password" id="layoutPass" placeholder="Passphrase" autocomplete="current-password" aria-label="Passphrase">' +
        '<p class="layout-gate-msg" id="layoutMsg" role="status"></p>' +
        '<div class="layout-actions">' +
          '<button class="btn" type="submit">Unlock</button>' +
          '<button class="btn btn--ghost" type="button" id="layoutCancel">Cancel</button>' +
        '</div>' +
      '</form>';
    document.body.appendChild(gateEl);

    var input = document.getElementById('layoutPass');
    input.focus();

    document.getElementById('layoutCancel').addEventListener('click', closeGate);
    gateEl.querySelector('form').addEventListener('submit', function (e) {
      e.preventDefault();
      var entered = input.value;
      if (!entered) return;
      sha(entered).then(function (h) {
        if (h === (localStorage.getItem(HASH_KEY) || DEFAULT_HASH)) {
          sessionStorage.setItem(UNLOCK_KEY, '1');
          closeGate();
          enter();
        } else {
          document.getElementById('layoutMsg').textContent = 'Wrong passphrase.';
          input.value = '';
          input.focus();
        }
      }).catch(function () {
        document.getElementById('layoutMsg').textContent = 'Cannot unlock in this browser context.';
      });
    });
  }

  function closeGate() {
    if (gateEl) { gateEl.remove(); gateEl = null; }
  }

  /* ---------- layout data ---------- */

  function layoutOf(key) {
    return ((window.VYUNOX.data.layout || {})[key]) || {};
  }

  function patch(key, changes) {
    var data = window.VYUNOX.data;
    data.layout = data.layout || {};
    var next = {};
    var prev = data.layout[key] || {};
    Object.keys(prev).forEach(function (k) { next[k] = prev[k]; });
    Object.keys(changes).forEach(function (k) { next[k] = changes[k]; });
    data.layout[key] = next;
    window.VYUNOX.save(data);
  }

  /* ---------- selection ---------- */

  function select(el) {
    if (selected === el) { positionHandle(); return; }
    deselect();
    selected = el;
    el.classList.add('is-selected');

    var key = el.getAttribute('data-drag');
    var saved = layoutOf(key);

    handleEl.hidden = false;
    inspectorEl.hidden = false;
    document.getElementById('layoutName').textContent = key;
    scaleInput.value = Math.round((saved.scale || 1) * 100);
    scaleOut.value = scaleInput.value + '%';
    invertBtn.classList.toggle('is-on', !!saved.invert);
    positionHandle();
  }

  function deselect() {
    if (selected) selected.classList.remove('is-selected');
    selected = null;
    if (handleEl) handleEl.hidden = true;
    if (inspectorEl) inspectorEl.hidden = true;
  }

  function positionHandle() {
    if (!selected || !handleEl) return;
    var r = selected.getBoundingClientRect();
    handleEl.style.left = (r.right - 9) + 'px';
    handleEl.style.top = (r.bottom - 9) + 'px';
  }

  /* ---------- edit mode ---------- */

  function enter() {
    if (editing) return;
    editing = true;
    document.body.classList.add('layout-editing');

    bar = document.createElement('div');
    bar.className = 'layout-bar';
    bar.innerHTML =
      '<span class="layout-bar-title">Layout edit · move · resize · recolour</span>' +
      '<button type="button" class="btn btn--ghost" id="layoutReset">Reset all</button>' +
      '<button type="button" class="btn" id="layoutDone">Done</button>';
    document.body.appendChild(bar);

    handleEl = document.createElement('div');
    handleEl.className = 'layout-handle';
    handleEl.hidden = true;
    handleEl.title = 'Drag to resize';
    document.body.appendChild(handleEl);

    inspectorEl = document.createElement('div');
    inspectorEl.className = 'layout-inspector';
    inspectorEl.hidden = true;
    inspectorEl.innerHTML =
      '<span class="layout-inspector-name" id="layoutName">-</span>' +
      '<label class="layout-scale">Size <input type="range" id="layoutScale" min="30" max="300" step="5" value="100"><output id="layoutScaleOut">100%</output></label>' +
      '<button type="button" class="btn btn--ghost" id="layoutInvert">Opposite colour</button>' +
      '<button type="button" class="btn btn--ghost" id="layoutResetEl">Reset this</button>';
    document.body.appendChild(inspectorEl);

    scaleInput = document.getElementById('layoutScale');
    scaleOut = document.getElementById('layoutScaleOut');
    invertBtn = document.getElementById('layoutInvert');

    document.getElementById('layoutReset').addEventListener('click', resetAll);
    document.getElementById('layoutDone').addEventListener('click', exit);
    document.getElementById('layoutResetEl').addEventListener('click', resetSelected);

    scaleInput.addEventListener('input', function () {
      if (!selected) return;
      selected.style.scale = scaleInput.value / 100;
      scaleOut.value = scaleInput.value + '%';
      positionHandle();
    });
    scaleInput.addEventListener('change', function () {
      if (!selected) return;
      patch(selected.getAttribute('data-drag'), { scale: scaleInput.value / 100 });
    });

    invertBtn.addEventListener('click', function () {
      if (!selected) return;
      var key = selected.getAttribute('data-drag');
      var next = !layoutOf(key).invert;
      selected.style.filter = next ? 'invert(1)' : '';
      invertBtn.classList.toggle('is-on', next);
      patch(key, { invert: next });
    });

    handleEl.addEventListener('pointerdown', startResize);
  }

  function exit() {
    editing = false;
    document.body.classList.remove('layout-editing');
    deselect();
    if (bar) { bar.remove(); bar = null; }
    if (handleEl) { handleEl.remove(); handleEl = null; }
    if (inspectorEl) { inspectorEl.remove(); inspectorEl = null; }
  }

  function resetAll() {
    var data = window.VYUNOX.data;
    data.layout = {};
    window.VYUNOX.save(data);
    deselect();
  }

  function resetSelected() {
    if (!selected) return;
    var key = selected.getAttribute('data-drag');
    var data = window.VYUNOX.data;
    if (data.layout) delete data.layout[key];
    window.VYUNOX.save(data);

    selected.style.translate = '';
    selected.style.scale = '';
    selected.style.filter = '';
    scaleInput.value = 100;
    scaleOut.value = '100%';
    invertBtn.classList.remove('is-on');
    positionHandle();
  }

  /* ---------- resize (corner handle) ---------- */

  function startResize(e) {
    if (!editing || !selected || e.button !== 0) return;
    e.preventDefault();
    e.stopPropagation();

    var el = selected;
    var key = el.getAttribute('data-drag');
    var startScale = layoutOf(key).scale || 1;
    var startX = e.clientX;
    var startY = e.clientY;
    var scale = startScale;

    function move(ev) {
      scale = Math.min(3, Math.max(.3, startScale + ((ev.clientX - startX) + (ev.clientY - startY)) / 260));
      el.style.scale = scale;
      scaleInput.value = Math.round(scale * 100);
      scaleOut.value = scaleInput.value + '%';
      positionHandle();
    }
    function up() {
      document.removeEventListener('pointermove', move);
      document.removeEventListener('pointerup', up);
      document.removeEventListener('pointercancel', up);
      patch(key, { scale: Math.round(scale * 100) / 100 });
    }

    document.addEventListener('pointermove', move);
    document.addEventListener('pointerup', up);
    document.addEventListener('pointercancel', up);
  }

  /* ---------- move (drag anything) ---------- */

  document.addEventListener('pointerdown', function (e) {
    if (!editing || e.button !== 0) return;

    var el = e.target.closest('[data-drag]');
    if (!el) {
      if (!e.target.closest('.layout-inspector') && !e.target.closest('.layout-bar')) deselect();
      return;
    }

    select(el);
    e.preventDefault();

    var key = el.getAttribute('data-drag');
    var base = layoutOf(key);
    var startX = e.clientX;
    var startY = e.clientY;
    var pos = { x: base.x || 0, y: base.y || 0 };

    try { el.setPointerCapture(e.pointerId); } catch (err) { /* synthetic pointers */ }

    function move(ev) {
      pos = {
        x: Math.round((base.x || 0) + ev.clientX - startX),
        y: Math.round((base.y || 0) + ev.clientY - startY)
      };
      el.style.translate = pos.x + 'px ' + pos.y + 'px';
      positionHandle();
    }
    function up() {
      document.removeEventListener('pointermove', move);
      document.removeEventListener('pointerup', up);
      document.removeEventListener('pointercancel', up);
      patch(key, pos);
    }

    document.addEventListener('pointermove', move);
    document.addEventListener('pointerup', up);
    document.addEventListener('pointercancel', up);
  });

  /* arrow keys nudge the selected element */
  document.addEventListener('keydown', function (e) {
    if (!editing || !selected) return;
    var tag = (e.target && e.target.tagName) || '';
    if (/^(INPUT|TEXTAREA|SELECT|BUTTON|A)$/.test(tag)) return;
    var step = e.shiftKey ? 10 : 1;
    var dx = 0, dy = 0;
    if (e.key === 'ArrowLeft') dx = -step;
    else if (e.key === 'ArrowRight') dx = step;
    else if (e.key === 'ArrowUp') dy = -step;
    else if (e.key === 'ArrowDown') dy = step;
    else return;
    e.preventDefault();
    var key = selected.getAttribute('data-drag');
    var cur = layoutOf(key);
    var pos = { x: (cur.x || 0) + dx, y: (cur.y || 0) + dy };
    selected.style.translate = pos.x + 'px ' + pos.y + 'px';
    positionHandle();
    patch(key, pos);
  });

  /* never start a native drag while arranging */
  document.addEventListener('dragstart', function (e) {
    if (editing) e.preventDefault();
  });

  /* no navigating while arranging */
  document.addEventListener('click', function (e) {
    if (editing && e.target.closest('a')) e.preventDefault();
  }, true);

  window.addEventListener('scroll', positionHandle, true);
  window.addEventListener('resize', positionHandle);

  /* ---------- shortcut + URL fallback ---------- */

  document.addEventListener('keydown', function (e) {
    if (e.key === 'Escape') { closeGate(); return; }
    var isL = e.key === 'l' || e.key === 'L' || e.code === 'KeyL';
    if (!e.ctrlKey || !e.altKey || !isL) return;
    e.preventDefault();
    if (editing) exit(); else showGate();
  });

  if (location.hash === '#edit') showGate();
})();
