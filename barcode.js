/* VYUNOX · render real, scannable Code 128 barcodes
   Requires js/vendor/jsbarcode.min.js (MIT). */
(function () {
  'use strict';

  if (typeof JsBarcode !== 'function') return;

  document.querySelectorAll('svg[data-barcode]').forEach(function (el) {
    var value = el.getAttribute('data-barcode');
    if (!value) return;
    var inFooter = !!el.closest('.site-foot');
    try {
      JsBarcode(el, value, {
        format: 'CODE128',
        width: 1.4,
        height: 36,
        displayValue: !inFooter,
        fontSize: 9,
        textMargin: 3,
        margin: 0,
        lineColor: '#171310',
        background: '#f5edde',
        font: 'Space Mono, Courier New, monospace'
      });
    } catch (err) {
      /* invalid value: leave the element empty */
    }
  });
})();
