// Included only on the hosted page when a public GA4 ID is configured.
(() => {
  const site = new URL(document.querySelector('link[rel="canonical"]').href);
  if (location.origin !== site.origin ||
      ![site.pathname, site.pathname + 'index.html'].includes(location.pathname)) return;

  const id = document.currentScript.dataset.id;
  const preference = 'draw-game:analytics:' + id;
  const panel = document.createElement('aside');
  panel.id = 'statistics';
  panel.setAttribute('aria-label', '방문 통계 설정');
  panel.innerHTML = `
    <details>
      <summary hidden><strong></strong><span>설정 변경</span></summary>
      <p>방문 수와 유입 경로를 알아보기 위해 Google 애널리틱스 쿠키를 허용할까요?
        항목과 당첨 결과는 보내지 않아요. 거절해도 게임을 즐길 수 있고, 페이지 아래에서 선택을 바꿀 수 있어요.
        <a href="https://policies.google.com/technologies/partner-sites?hl=ko" target="_blank" rel="noreferrer">Google의 데이터 사용 방식</a></p>
      <button type="button" value="yes">허용</button>
      <button type="button" value="no">거절</button>
    </details>`;
  const details = panel.querySelector('details');
  const summary = panel.querySelector('summary');
  const feedback = document.createElement('div');
  feedback.id = 'statistics-feedback';
  feedback.setAttribute('role', 'status');
  document.body.append(feedback);
  let dismiss;
  details.addEventListener('toggle', () => {
    if (!summary.hidden && details.open) panel.scrollIntoView({ block: 'nearest' });
  });

  let loaded = false;
  function start() {
    if (loaded) return;
    loaded = true;
    window.dataLayer = window.dataLayer || [];
    function gtag() { window.dataLayer.push(arguments); }
    gtag('consent', 'default', {
      analytics_storage: 'granted', ad_storage: 'denied',
      ad_user_data: 'denied', ad_personalization: 'denied',
    });
    gtag('js', new Date());
    // A single page view per visit. No game state, query strings or referrer paths.
    gtag('config', id, {
      page_location: site.href,
      page_referrer: document.referrer ? new URL(document.referrer).origin : '',
      page_title: document.title,
      cookie_path: site.pathname,
      allow_google_signals: false,
      allow_ad_personalization_signals: false,
    });
    const script = document.createElement('script');
    script.async = true;
    script.src = 'https://www.googletagmanager.com/gtag/js?id=' + id;
    document.head.append(script);
  }

  function choose(value, temporary = false) {
    const enabled = value === 'yes';
    const decided = enabled || value === 'no';
    window['ga-disable-' + id] = !enabled;
    clearTimeout(dismiss);
    feedback.textContent = '';
    summary.hidden = !decided;
    details.open = !decided;
    summary.querySelector('strong').textContent = (enabled ? '방문 통계 허용됨' : '방문 통계 거절됨')
      + (temporary ? ' (이번 방문만)' : '');
    for (const button of panel.querySelectorAll('button')) {
      button.setAttribute('aria-pressed', String(button.value === value));
    }
    if (decided) document.body.append(panel);
    else document.querySelector('#screen').prepend(panel);
    if (enabled) start();
  }
  for (const button of panel.querySelectorAll('button')) {
    button.addEventListener('click', () => {
      const editing = !summary.hidden;
      let temporary = false;
      try { localStorage.setItem(preference, button.value); } catch { temporary = true; }
      choose(button.value, temporary);
      if (editing) summary.focus({ preventScroll: true });
      feedback.textContent = (temporary ? '이번 방문에만 ' : '') +
        (button.value === 'yes' ? '방문 통계를 허용했어요.' : '방문 통계를 거절했어요.');
      dismiss = setTimeout(() => { feedback.textContent = ''; }, 2500);
    });
  }
  window.addEventListener('storage', event => {
    if (event.key === preference || event.key === null) choose(event.newValue);
  });
  let saved;
  try { saved = localStorage.getItem(preference); } catch { /* Ask before loading. */ }
  choose(saved);
})();
