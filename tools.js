/* =========================================================
   VYUNOX · browser tools
   Halftone / Dither / Palette
   Everything runs locally on a canvas. No uploads, no network.
   ========================================================= */
(function () {
  'use strict';

  function $(sel, root) { return (root || document).querySelector(sel); }

  var BAYER8 = [
    [0, 32, 8, 40, 2, 34, 10, 42],
    [48, 16, 56, 24, 50, 18, 58, 26],
    [12, 44, 4, 36, 14, 46, 6, 38],
    [60, 28, 52, 20, 62, 30, 54, 22],
    [3, 35, 11, 43, 1, 33, 9, 41],
    [51, 19, 59, 27, 49, 17, 57, 25],
    [15, 47, 7, 39, 13, 45, 5, 37],
    [63, 31, 55, 23, 61, 29, 53, 21]
  ];

  /* ---------- shared helpers ---------- */

  function demoArtwork(w, h) {
    w = w || 960; h = h || 640;
    var c = document.createElement('canvas');
    c.width = w; c.height = h;
    var x = c.getContext('2d');

    var g = x.createLinearGradient(0, 0, w, h);
    g.addColorStop(0, '#f2542d');
    g.addColorStop(1, '#b5231d');
    x.fillStyle = g;
    x.fillRect(0, 0, w, h);

    x.fillStyle = '#f7f0e2';
    x.beginPath(); x.arc(w * 0.66, h * 0.42, h * 0.34, 0, Math.PI * 2); x.fill();

    x.fillStyle = '#171310';
    x.beginPath(); x.arc(w * 0.66, h * 0.42, h * 0.19, 0, Math.PI * 2); x.fill();

    x.save();
    x.translate(w * 0.1, h * 0.68);
    x.rotate(-0.35);
    x.fillStyle = '#171310';
    for (var i = 0; i < 6; i++) x.fillRect(0, i * 28, w * 0.42, 10);
    x.restore();

    x.fillStyle = '#171310';
    for (var yy = 0; yy < 10; yy++) {
      for (var xx = 0; xx < 14; xx++) {
        x.beginPath();
        x.arc(w - 150 + xx * 9, 60 + yy * 9, 1 + (xx / 14) * 2.4, 0, Math.PI * 2);
        x.fill();
      }
    }

    x.fillStyle = '#171310';
    x.font = '700 ' + Math.round(h * 0.085) + 'px Arial, sans-serif';
    x.fillText('VYUNOX', w * 0.07, h * 0.2);
    x.font = '400 ' + Math.round(h * 0.032) + 'px Arial, sans-serif';
    x.fillText('DEMO IMAGE / DROP YOURS', w * 0.07, h * 0.26);

    return c;
  }

  function loadImage(file, done) {
    if (!file || !/^image\//.test(file.type)) return;
    var url = URL.createObjectURL(file);
    var img = new Image();
    img.onload = function () {
      URL.revokeObjectURL(url);
      done(img);
    };
    img.onerror = function () { URL.revokeObjectURL(url); };
    img.src = url;
  }

  function wireDrop(stage, input, onImage) {
    if (!stage || !input) return;
    stage.addEventListener('click', function () { input.click(); });
    stage.addEventListener('keydown', function (e) {
      if (e.key === 'Enter' || e.key === ' ') {
        e.preventDefault();
        input.click();
      }
    });
    input.addEventListener('change', function () {
      loadImage(input.files && input.files[0], onImage);
      input.value = '';
    });
    ['dragenter', 'dragover'].forEach(function (ev) {
      stage.addEventListener(ev, function (e) {
        e.preventDefault();
        stage.classList.add('dragover');
      });
    });
    ['dragleave', 'drop'].forEach(function (ev) {
      stage.addEventListener(ev, function (e) {
        e.preventDefault();
        stage.classList.remove('dragover');
      });
    });
    stage.addEventListener('drop', function (e) {
      var file = e.dataTransfer && e.dataTransfer.files && e.dataTransfer.files[0];
      loadImage(file, onImage);
    });
  }

  function download(canvas, name) {
    canvas.toBlob(function (blob) {
      if (!blob) return;
      var url = URL.createObjectURL(blob);
      var a = document.createElement('a');
      a.href = url;
      a.download = name;
      document.body.appendChild(a);
      a.click();
      a.remove();
      setTimeout(function () { URL.revokeObjectURL(url); }, 2000);
    }, 'image/png');
  }

  function sourceCanvas(img, maxW) {
    maxW = maxW || 1100;
    var w = img.naturalWidth || img.width;
    var h = img.naturalHeight || img.height;
    if (w > maxW) {
      h = Math.round(h * maxW / w);
      w = maxW;
    }
    var c = document.createElement('canvas');
    c.width = w; c.height = h;
    c.getContext('2d').drawImage(img, 0, 0, w, h);
    return c;
  }

  /* ---------- 01 · halftone ---------- */

  function initHalftone() {
    var canvas = $('#canvas');
    if (!canvas || !$('#dot')) return;

    var stage = $('#stage'), input = $('#file');
    var dot = $('#dot'), angle = $('#angle'), contrast = $('#contrast');
    var fg = $('#fg'), bg = $('#bg'), invert = $('#invert');
    var dotOut = $('#dotOut'), angleOut = $('#angleOut'), contrastOut = $('#contrastOut');

    var data = { img: demoArtwork() };
    var raf = 0;

    function render() {
      var src = sourceCanvas(data.img, 1000);
      var w = src.width, h = src.height;
      var sd = src.getContext('2d').getImageData(0, 0, w, h).data;

      canvas.width = w;
      canvas.height = h;
      var ctx = canvas.getContext('2d');
      ctx.fillStyle = bg.value;
      ctx.fillRect(0, 0, w, h);
      ctx.fillStyle = fg.value;

      var cell = parseInt(dot.value, 10);
      var ang = parseInt(angle.value, 10) * Math.PI / 180;
      var con = parseFloat(contrast.value);
      var inv = invert.checked;
      var cos = Math.cos(ang), sin = Math.sin(ang);
      var diag = Math.ceil(Math.hypot(w, h));
      var cx = w / 2, cy = h / 2;

      ctx.beginPath();
      for (var gy = -diag; gy < diag; gy += cell) {
        for (var gx = -diag; gx < diag; gx += cell) {
          var px = gx * cos - gy * sin + cx;
          var py = gx * sin + gy * cos + cy;
          if (px < 0 || py < 0 || px >= w || py >= h) continue;
          var idx = ((py | 0) * w + (px | 0)) * 4;
          var lum = (0.299 * sd[idx] + 0.587 * sd[idx + 1] + 0.114 * sd[idx + 2]) / 255;
          var v = inv ? lum : 1 - lum;
          v = Math.min(1, Math.max(0, (v - 0.5) * con + 0.5));
          var r = (cell / 2) * Math.sqrt(v) * 1.08;
          if (r > 0.35) {
            ctx.moveTo(px + r, py);
            ctx.arc(px, py, r, 0, Math.PI * 2);
          }
        }
      }
      ctx.fill();

      dotOut.textContent = cell;
      angleOut.textContent = angle.value + '\u00B0';
      contrastOut.textContent = con.toFixed(1);
    }

    function queue() {
      cancelAnimationFrame(raf);
      raf = requestAnimationFrame(render);
    }

    [dot, angle, contrast, fg, bg, invert].forEach(function (el) {
      el.addEventListener('input', queue);
      el.addEventListener('change', queue);
    });

    wireDrop(stage, input, function (img) {
      data.img = img;
      queue();
    });

    $('#download').addEventListener('click', function () {
      download(canvas, 'vyunox-halftone.png');
    });

    $('#reset').addEventListener('click', function () {
      data.img = demoArtwork();
      dot.value = 6; angle.value = 15; contrast.value = 1.2;
      fg.value = '#171310'; bg.value = '#f5edde'; invert.checked = false;
      queue();
    });

    render();
  }

  /* ---------- 02 · dither ---------- */

  function initDither() {
    var canvas = $('#canvas');
    if (!canvas || !$('#px')) return;

    var stage = $('#stage'), input = $('#file');
    var px = $('#px'), pxOut = $('#pxOut');
    var palette = $('#palette'), fg = $('#fg'), bg = $('#bg');

    var palettes = {
      ink: ['#171310', '#f5edde'],
      orange: ['#f2542d', '#171310'],
      red: ['#b5231d', '#f7f0e2'],
      blue: ['#8b9bb0', '#171310']
    };

    var data = { img: demoArtwork() };
    var raf = 0;

    function render() {
      var src = sourceCanvas(data.img, 1000);
      var w = src.width, h = src.height;
      var sd = src.getContext('2d').getImageData(0, 0, w, h).data;
      var scale = parseInt(px.value, 10);

      canvas.width = w;
      canvas.height = h;
      var ctx = canvas.getContext('2d');
      ctx.fillStyle = bg.value;
      ctx.fillRect(0, 0, w, h);
      ctx.fillStyle = fg.value;

      for (var y = 0; y < h; y += scale) {
        for (var x = 0; x < w; x += scale) {
          var sx = Math.min(w - 1, x + (scale >> 1));
          var sy = Math.min(h - 1, y + (scale >> 1));
          var i = (sy * w + sx) * 4;
          var lum = (0.299 * sd[i] + 0.587 * sd[i + 1] + 0.114 * sd[i + 2]) / 255;
          var threshold = (BAYER8[(y / scale) & 7][(x / scale) & 7] + 0.5) / 64;
          if (lum < threshold) ctx.fillRect(x, y, scale, scale);
        }
      }

      pxOut.textContent = scale;
    }

    function queue() {
      cancelAnimationFrame(raf);
      raf = requestAnimationFrame(render);
    }

    px.addEventListener('input', queue);
    fg.addEventListener('input', function () { palette.value = 'custom'; queue(); });
    bg.addEventListener('input', function () { palette.value = 'custom'; queue(); });
    palette.addEventListener('change', function () {
      var p = palettes[palette.value];
      if (p) { fg.value = p[0]; bg.value = p[1]; }
      queue();
    });

    wireDrop(stage, input, function (img) {
      data.img = img;
      queue();
    });

    $('#download').addEventListener('click', function () {
      download(canvas, 'vyunox-dither.png');
    });

    $('#reset').addEventListener('click', function () {
      data.img = demoArtwork();
      px.value = 5;
      palette.value = 'ink';
      fg.value = palettes.ink[0];
      bg.value = palettes.ink[1];
      queue();
    });

    render();
  }

  /* ---------- 03 · palette ---------- */

  function initPalette() {
    var canvas = $('#canvas');
    if (!canvas || !$('#swatches')) return;

    var stage = $('#stage'), input = $('#file');
    var swatches = $('#swatches');
    var toast = $('#toast');
    var toastTimer = 0;

    var data = { img: demoArtwork(), colors: [] };

    function showToast(msg) {
      if (!toast) return;
      toast.textContent = msg;
      toast.classList.add('show');
      clearTimeout(toastTimer);
      toastTimer = setTimeout(function () { toast.classList.remove('show'); }, 1600);
    }

    function legacyCopy(text) {
      var ta = document.createElement('textarea');
      ta.value = text;
      ta.style.position = 'fixed';
      ta.style.opacity = '0';
      document.body.appendChild(ta);
      ta.select();
      try { document.execCommand('copy'); } catch (e) {}
      ta.remove();
    }

    function copy(text) {
      if (navigator.clipboard && navigator.clipboard.writeText) {
        navigator.clipboard.writeText(text).then(
          function () { showToast(text + ' copied'); },
          function () { legacyCopy(text); showToast(text + ' copied'); }
        );
      } else {
        legacyCopy(text);
        showToast(text + ' copied');
      }
    }

    function toHex(c) {
      return '#' + [c.r, c.g, c.b].map(function (v) {
        return ('0' + Math.round(v).toString(16)).slice(-2);
      }).join('').toUpperCase();
    }

    function hexToRgb(hex) {
      return {
        r: parseInt(hex.slice(1, 3), 16),
        g: parseInt(hex.slice(3, 5), 16),
        b: parseInt(hex.slice(5, 7), 16)
      };
    }

    function preview() {
      var src = sourceCanvas(data.img, 900);
      canvas.width = src.width;
      canvas.height = src.height;
      canvas.getContext('2d').drawImage(src, 0, 0);
    }

    function extract() {
      var src = sourceCanvas(data.img, 160);
      var w = src.width, h = src.height;
      var d = src.getContext('2d').getImageData(0, 0, w, h).data;
      var bins = {};

      for (var i = 0; i < d.length; i += 4) {
        if (d[i + 3] < 128) continue;
        var r = d[i] & 0xF0, g = d[i + 1] & 0xF0, b = d[i + 2] & 0xF0;
        var key = r + ',' + g + ',' + b;
        bins[key] = (bins[key] || 0) + 1;
      }

      var sorted = Object.keys(bins).map(function (k) {
        var p = k.split(',').map(Number);
        return { r: p[0], g: p[1], b: p[2], n: bins[k] };
      }).sort(function (a, b) { return b.n - a.n; });

      var picked = [];
      sorted.forEach(function (c) {
        if (picked.length >= 6) return;
        var far = picked.every(function (p) {
          var dist = Math.sqrt(
            Math.pow(p.r - c.r, 2) + Math.pow(p.g - c.g, 2) + Math.pow(p.b - c.b, 2)
          );
          return dist > 64;
        });
        if (far) picked.push(c);
      });

      var fallbacks = ['#171310', '#f2542d', '#f7f0e2', '#b5231d', '#8b9bb0', '#7d7263'];
      while (picked.length < 6) {
        var f = hexToRgb(fallbacks[picked.length % fallbacks.length]);
        picked.push({ r: f.r, g: f.g, b: f.b, n: 0 });
      }

      data.colors = picked.map(toHex);
      paint();
    }

    function paint() {
      swatches.innerHTML = '';
      data.colors.forEach(function (hex, i) {
        var b = document.createElement('button');
        b.type = 'button';
        b.className = 'swatch';
        b.style.setProperty('--c', hex);
        b.innerHTML =
          '<span class="swatch-chip"></span>' +
          '<span class="swatch-meta"><b>' + hex + '</b><span>0' + (i + 1) + ' / copy</span></span>';
        b.addEventListener('click', function () { copy(hex); });
        swatches.appendChild(b);
      });
    }

    wireDrop(stage, input, function (img) {
      data.img = img;
      preview();
      extract();
    });

    $('#copyAll').addEventListener('click', function () {
      copy(data.colors.join(' '));
    });

    $('#reset').addEventListener('click', function () {
      data.img = demoArtwork();
      preview();
      extract();
    });

    preview();
    extract();
  }

  /* ---------- boot ---------- */
  initHalftone();
  initDither();
  initPalette();
})();
