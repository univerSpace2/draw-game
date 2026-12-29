// Only the published page is indexable. Never add Google tags to offline previews.
export const siteUrl = 'https://universpace2.github.io/draw-game/';
const title = '내꺼야! 8초 랜덤 뽑기 게임 | 점심 메뉴·당번 정하기';
const description = '점심 메뉴부터 오늘의 당번까지, 후보를 2~8개 입력하고 랜덤으로 하나를 뽑아 보세요. 귀여운 동물들이 8초 동안 왕관을 뺏고 뺏기며 당첨자를 공개해요.';

export const sitemap = `<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">
  <url><loc>${siteUrl}</loc></url>
</urlset>
`;

export function publishedPage(template, { googleSiteVerification, gaMeasurementId }) {
  if (typeof googleSiteVerification !== 'string' || !/^[A-Za-z0-9_-]*$/.test(googleSiteVerification)) {
    throw new Error('googleSiteVerification: HTML 태그의 content 값만 입력하세요.');
  }
  if (typeof gaMeasurementId !== 'string' || (gaMeasurementId && !/^G-[A-Z0-9]+$/.test(gaMeasurementId))) {
    throw new Error('gaMeasurementId: G-로 시작하는 측정 ID를 입력하세요.');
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
  if (gaMeasurementId) {
    // Keep the original no-network policy unless analytics is actually configured.
    const tag = 'https://www.googletagmanager.com';
    const endpoints = `${tag} https://*.google-analytics.com`;
    template = template
      .replace("img-src 'self' data:", `img-src 'self' data: ${endpoints}`)
      .replace("script-src 'self' 'unsafe-inline'", `script-src 'self' 'unsafe-inline' ${tag}; connect-src ${endpoints} https://*.google.com`);
    head.push(`<script defer src="./src/analytics.js" data-id="${gaMeasurementId}"></script>`);
  }
  const page = template.replace(/<meta name="robots" content="noindex">\s*<title>[^<]+<\/title>/, head.join('\n  '));
  if (page === template) throw new Error('Missing preview metadata');
  return page.replace('../preview.png', './preview.png').replace('../preview.mp4', './preview.mp4');
}
