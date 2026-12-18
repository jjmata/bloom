(() => {
  'use strict';
  // The same HTML also ships as a download and can be hosted by forks.
  const site = 'https://jjmata.github.io/bloom/';
  const page = location.origin + location.pathname;
  if (page !== site && page !== site + 'index.html') return;

  const id = 'G-T78E99RMCY';
  const key = 'bloom.analytics.v1';
  const prompt = document.getElementById('visits');
  const settings = document.getElementById('visitSettings');
  const status = document.getElementById('visitStatus');
  const reset = document.getElementById('resetVisits');
  let started = false;

  function start() {
    if (started) return;
    started = true;
    window.dataLayer = window.dataLayer || [];
    function gtag() { window.dataLayer.push(arguments); }
    gtag('consent', 'default', {
      analytics_storage: 'granted', ad_storage: 'denied',
      ad_user_data: 'denied', ad_personalization: 'denied'
    });
    gtag('js', new Date());
    gtag('config', id, {
      page_location: site,
      page_referrer: document.referrer ? new URL(document.referrer).origin : '',
      cookie_path: '/bloom/', cookie_prefix: 'bloom',
      allow_google_signals: false, allow_ad_personalization_signals: false
    });
    const tag = document.createElement('script');
    tag.async = true;
    tag.referrerPolicy = 'no-referrer';
    tag.src = 'https://www.googletagmanager.com/gtag/js?id=' + id;
    document.head.appendChild(tag);
  }

  function apply(choice) {
    const enabled = choice === 'allow';
    const decided = enabled || choice === 'decline';
    prompt.hidden = decided;
    settings.hidden = false;
    status.textContent = enabled ? 'Allowed' : decided ? 'Declined' : 'Off';
    reset.hidden = !decided;
    window['ga-disable-' + id] = !enabled;
    if (enabled) start();
    else if (started) {
      for (const pair of document.cookie.split(';')) {
        const name = pair.trim().split('=')[0];
        if (/^bloom_+ga(?:_|$)/.test(name)) {
          document.cookie = name + '=; Max-Age=0; Path=/bloom/; Secure';
        }
      }
    }
  }

  function choose(choice) {
    try {
      if (choice) localStorage.setItem(key, choice);
      else localStorage.removeItem(key);
    } catch { /* The choice still works for this page when storage is blocked. */ }
    apply(choice);
  }

  document.getElementById('allowVisits').onclick = () => choose('allow');
  document.getElementById('declineVisits').onclick = () => choose('decline');
  prompt.addEventListener('keydown', e => {
    if (e.code === 'Space') e.stopPropagation();
  });
  reset.onclick = () => {
    choose(null);
    document.getElementById('manual').close();
    document.getElementById('declineVisits').focus();
  };
  window.addEventListener('storage', e => {
    if (e.key === key || e.key === null) apply(e.newValue);
  });
  let choice;
  try { choice = localStorage.getItem(key); } catch {}
  apply(choice);
})();
