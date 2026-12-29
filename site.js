// Only the published game is indexable. Keep analytics out of offline previews.
export const siteUrl = 'https://universpace2.github.io/draw-game/';
const title = '내꺼야! 8초 랜덤 뽑기 게임 | 점심 메뉴·당번 정하기';
const description = '점심 메뉴부터 오늘의 당번까지, 후보를 2~8개 입력하고 랜덤으로 하나를 뽑아 보세요. 귀여운 동물들이 8초 동안 왕관을 뺏고 뺏기며 당첨자를 공개해요.';

export const sitemap = `<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">
  <url><loc>${siteUrl}</loc></url>
</urlset>
`;

export function publishedPage(template, { googleSiteVerification, cloudflareWebAnalyticsToken }) {
  if (typeof googleSiteVerification !== 'string' || !/^[A-Za-z0-9_-]*$/.test(googleSiteVerification)) {
    throw new Error('googleSiteVerification: HTML 태그의 content 값만 입력하세요.');
  }
  if (typeof cloudflareWebAnalyticsToken !== 'string' ||
      (cloudflareWebAnalyticsToken && !/^[a-f0-9]{32}$/i.test(cloudflareWebAnalyticsToken))) {
    throw new Error('cloudflareWebAnalyticsToken: Web Analytics 설치 코드의 공개 token 값만 입력하세요.');
  }
  const head = [
    '<meta name="robots" content="index,follow,max-image-preview:large">',
    `<title>${title}</title>`,
    `<meta name="description" content="${description}">`,
    `<link rel="canonical" href="${siteUrl}">`,
    '<meta property="og:type" content="website">',
    '<meta property="og:locale" content="ko_KR">',
    `<meta property="og:title" content="${title}">`,
    `<meta property="og:description" content="${description}">`,
    `<meta property="og:url" content="${siteUrl}">`,
    `<meta property="og:image" content="${siteUrl}preview.png">`,
    '<meta property="og:image:alt" content="운동장에서 동물들이 왕관을 두고 다투는 내꺼야! 게임 화면">',
    '<meta name="twitter:card" content="summary_large_image">',
  ];
  if (googleSiteVerification) {
    head.push(`<meta name="google-site-verification" content="${googleSiteVerification}">`);
  }
  if (cloudflareWebAnalyticsToken) {
    const beacon = 'https://static.cloudflareinsights.com/beacon.min.js';
    const options = JSON.stringify({ token: cloudflareWebAnalyticsToken, spa: false });
    // The same index.html can be opened locally or served on another host.
    template = template
      .replace("script-src 'self' 'unsafe-inline'",
        `script-src 'self' 'unsafe-inline' ${beacon}; connect-src https://cloudflareinsights.com`)
      .replace('</body>', `  <script>
    if (['${siteUrl}', '${siteUrl}index.html'].includes(location.origin + location.pathname)) {
      const beacon = document.createElement('script');
      beacon.type = 'module';
      beacon.src = '${beacon}';
      beacon.setAttribute('data-cf-beacon', '${options}');
      document.body.append(beacon);
    }
  </script>
</body>`);
  }
  const page = template.replace(/<meta name="robots" content="noindex">\s*<title>[^<]+<\/title>/, head.join('\n  '));
  if (page === template) throw new Error('Missing preview metadata');
  return page.replace('../preview.png', './preview.png').replace('../preview.mp4', './preview.mp4');
}
