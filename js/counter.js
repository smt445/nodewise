// ============================================================
//  Optional page-view counter. Off by default.
//  When ENDPOINT is set it sends ONE request per page load with the page path only:
//  no cookies, no ids, nothing about the code or progress. Visitors who send
//  Do Not Track or Global Privacy Control are not counted.
//  Made for GoatCounter's pixel endpoint: https://<your-code>.goatcounter.com/count
// ============================================================
(function () {
  'use strict';
  const ENDPOINT = ''; // e.g. 'https://<your-code>.goatcounter.com/count'
  if (!ENDPOINT || typeof window === 'undefined') return;
  const nav = window.navigator || {};
  if (nav.doNotTrack === '1' || nav.globalPrivacyControl === true) return;
  if (/^(localhost|127\.|\[::1\])/.test(location.hostname) || location.protocol === 'file:') return;
  const img = new Image();
  img.referrerPolicy = 'no-referrer';
  img.src = ENDPOINT + '?p=' + encodeURIComponent(location.pathname) + '&rnd=' + Math.random().toString(36).slice(2);
  const sync = document.getElementById('sync');
  if (sync) sync.title = 'Your code and progress stay in this browser. One anonymous page-view count is sent (no cookies, no ids).';
})();
