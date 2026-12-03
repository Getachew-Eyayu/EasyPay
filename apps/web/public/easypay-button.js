/**
 * EasyPay 1-Line Drop-In Button Script
 * Allows any website or web app to trigger EasyPay Hosted Checkout with zero backend setup.
 */

(function (window, document) {
  'use strict';

  const EasyPay = {
    /**
     * Open Hosted Checkout session
     * @param {Object} options - { checkoutUrl: string, target?: '_self' | '_blank' }
     */
    open: function (options) {
      if (!options || !options.checkoutUrl) {
        console.error('[EasyPay] checkoutUrl is required to open checkout.');
        return;
      }
      if (options.target === '_blank') {
        window.open(options.checkoutUrl, '_blank');
      } else {
        window.location.href = options.checkoutUrl;
      }
    },

    /**
     * Auto-bind all buttons with data-easypay-url
     */
    init: function () {
      const buttons = document.querySelectorAll('[data-easypay-url]');
      buttons.forEach(function (btn) {
        btn.addEventListener('click', function (e) {
          e.preventDefault();
          const url = btn.getAttribute('data-easypay-url');
          if (url) {
            EasyPay.open({ checkoutUrl: url });
          }
        });
      });
    },
  };

  window.EasyPay = EasyPay;

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', EasyPay.init);
  } else {
    EasyPay.init();
  }
})(window, document);
