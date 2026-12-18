/* halalsnap.org visit counter (#919). Counts page views and App Store / Google
 * Play button taps into PostHog (HalalSnap project, US cloud) so the owner can
 * see whether the website brings in installs. No cookies and no third-party
 * library: one random visitor ID in localStorage, events sent with
 * sendBeacon. Skipped when the browser asks not to be tracked (DNT or Global
 * Privacy Control), off halalsnap.org, and for automated browsers.
 * Copied to assets/stats.js by the page builders and tag-hand-pages.js. */
(function () {
  try {
    var host = location.hostname;
    if (host !== 'halalsnap.org' && host !== 'www.halalsnap.org') return;
    var nav = navigator;
    if (nav.doNotTrack === '1' || window.doNotTrack === '1' || nav.globalPrivacyControl === true) return;
    if (nav.webdriver || /bot|crawl|spider|slurp|headless|lighthouse|preview/i.test(nav.userAgent || '')) return;

    var KEY = 'phc_IsaxGAbLB8fE99xjCvo1a5vq33ZFPU6Z9U4qfTr53Ae';
    var URL_ = 'https://us.i.posthog.com/i/v0/e/';

    var uuid = function () {
      if (window.crypto && crypto.randomUUID) return crypto.randomUUID();
      return 'xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx'.replace(/[xy]/g, function (c) {
        var r = (Math.random() * 16) | 0;
        return (c === 'x' ? r : (r & 3) | 8).toString(16);
      });
    };
    var keep = function (store, k) {
      try {
        var v = store.getItem(k);
        if (!v) { v = uuid(); store.setItem(k, v); }
        return v;
      } catch (e) { return uuid(); }
    };
    var visitor = keep(window.localStorage, 'hs_vid');
    var session = keep(window.sessionStorage, 'hs_sid');

    var path = location.pathname;
    var section = /^\/(ms\/|id\/)?ingredients\//.test(path) ? 'ingredients'
      : /^\/products\//.test(path) ? 'products'
        : /^\/checked\//.test(path) ? 'checked'
          : /^\/(ms\/|id\/)?$/.test(path) ? 'home'
            : 'other';
    var ref = document.referrer || '';
    var refHost = '';
    try { refHost = ref ? new URL(ref).hostname : ''; } catch (e) { /* bad referrer */ }

    var base = {
      $lib: 'halalsnap-web',
      $current_url: location.href,
      $host: host,
      $pathname: path,
      $referrer: ref || '$direct',
      $referring_domain: refHost || '$direct',
      $session_id: session,
      $screen_width: window.screen ? screen.width : undefined,
      $process_person_profile: false,
      section: section,
      lang: document.documentElement.lang || undefined,
    };
    var qs = new URLSearchParams(location.search);
    ['utm_source', 'utm_medium', 'utm_campaign', 'utm_content', 'utm_term'].forEach(function (k) {
      if (qs.get(k)) base[k] = qs.get(k);
    });

    var send = function (event, extra) {
      var props = {};
      for (var k in base) if (base[k] !== undefined) props[k] = base[k];
      for (var j in extra || {}) props[j] = extra[j];
      var body = JSON.stringify({
        api_key: KEY, event: event, distinct_id: visitor, properties: props, timestamp: new Date().toISOString(),
      });
      try {
        if (nav.sendBeacon && nav.sendBeacon(URL_, new Blob([body], { type: 'text/plain' }))) return;
      } catch (e) { /* fall through to fetch */ }
      try { fetch(URL_, { method: 'POST', body: body, keepalive: true, headers: { 'Content-Type': 'text/plain' } }); } catch (e) { /* offline */ }
    };

    send('$pageview');

    document.addEventListener('click', function (ev) {
      try {
        var a = ev.target && ev.target.closest ? ev.target.closest('a[href]') : null;
        if (!a) return;
        var href = a.href;
        var store = /^https:\/\/apps\.apple\.com\//.test(href) ? 'app_store'
          : /^https:\/\/play\.google\.com\/store\//.test(href) ? 'google_play' : '';
        if (!store) return;
        var u = new URL(href);
        var placement = u.searchParams.get('ct') || '';
        if (!placement) {
          var r = new URLSearchParams(u.searchParams.get('referrer') || '');
          placement = r.get('utm_campaign') || '';
        }
        // #922: which button on the page (top = under the verdict, band = the app section).
        var spot = a.getAttribute('data-spot') || undefined;
        send('store_button_click', { store: store, placement: placement || 'untagged', spot: spot });
      } catch (e) { /* never break a link */ }
    }, true);
  } catch (e) { /* never break the page */ }
})();
