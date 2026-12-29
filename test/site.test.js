import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import { runInNewContext } from 'node:vm';
import { publishedPage, sitemap, siteUrl } from '../site.js';

const template = readFileSync(new URL('../src/preview.html', import.meta.url), 'utf8');
const empty = { googleSiteVerification: '', cloudflareWebAnalyticsToken: '' };
const token = '0123456789abcdef0123456789abcdef';
const legacy = /analytics\.js|googletagmanager|google-analytics|gaMeasurementId|#statistics|방문 통계 설정/;

test('검색용 대표 주소와 사이트맵은 공개 게임 하나만 가리킨다', () => {
  const page = publishedPage(template, empty);
  assert.equal(siteUrl, 'https://universpace2.github.io/draw-game/');
  assert.deepEqual([...sitemap.matchAll(/<loc>(.+?)<\/loc>/g)].map(m => m[1]), [siteUrl]);
  assert.ok(page.includes(`<link rel="canonical" href="${siteUrl}">`));
  assert.ok(page.includes(`<meta property="og:image" content="${siteUrl}preview.png">`));
  assert.match(page, /<meta name="description" content="[^"]*랜덤/);
  assert.match(page, /<h1[^>]*>[^<]*랜덤 뽑기 게임<\/h1>/);
  assert.match(page, /poster="\.\/preview.png"/);
  assert.match(page, /src="\.\/preview.mp4"/);
  assert.doesNotMatch(page, /noindex/);
  assert.match(template, /name="robots" content="noindex"/);
  assert.doesNotMatch(template, /cloudflareinsights|data-cf-beacon|google-site-verification/);
  assert.doesNotMatch(template, legacy);
});

test('검색 소유권 확인은 통계 수집이나 외부 네트워크 허용 없이 가능하다', () => {
  const page = publishedPage(template, empty);
  assert.doesNotMatch(page, /google-site-verification|cloudflareinsights|data-cf-beacon/);
  assert.doesNotMatch(page, legacy);
  const verified = publishedPage(template, { ...empty, googleSiteVerification: 'abc_12-3' });
  assert.match(verified, /name="google-site-verification" content="abc_12-3"/);
  assert.doesNotMatch(verified, /cloudflareinsights|data-cf-beacon|connect-src/);
});

test('공개 게임에서만 Cloudflare를 한 번 로드하고 검색 인증을 유지한다', () => {
  const page = publishedPage(template, { googleSiteVerification: 'verified', cloudflareWebAnalyticsToken: token });
  assert.match(page, /name="google-site-verification" content="verified"/);
  assert.doesNotMatch(page, legacy);
  assert.match(page, /script-src [^"]*https:\/\/static\.cloudflareinsights\.com\/beacon\.min\.js/);
  assert.match(page, /connect-src https:\/\/cloudflareinsights\.com/);
  const loader = page.match(/<script>([^]*?)<\/script>/)[1];
  function scriptsAt(url) {
    const scripts = [];
    const document = {
      createElement(tag) {
        assert.equal(tag, 'script');
        return { setAttribute(key, value) { this[key] = value; } };
      },
      body: { append: node => scripts.push(node) },
    };
    runInNewContext(loader, { location: new URL(url), document });
    return scripts;
  }
  for (const url of [siteUrl, siteUrl + 'index.html?x=1#screen']) {
    const scripts = scriptsAt(url);
    assert.equal(scripts.length, 1);
    assert.equal(scripts[0].type, 'module');
    assert.equal(scripts[0].src, 'https://static.cloudflareinsights.com/beacon.min.js');
    assert.deepEqual(JSON.parse(scripts[0]['data-cf-beacon']), { token, spa: false });
  }
  for (const url of ['file:///tmp/index.html', 'http://localhost:8080/draw-game/',
    siteUrl + 'src/preview.html', 'https://universpace2.github.io/other/']) {
    assert.deepEqual(scriptsAt(url), []);
  }
});

test('잘못된 공개 토큰이나 HTML 코드를 통계 설정에 넣으면 빌드를 중단한다', () => {
  for (const value of ['G-TEST123456', '"><script>', 'not-a-token', null, [token]]) {
    assert.throws(() => publishedPage(template, { ...empty, cloudflareWebAnalyticsToken: value }));
  }
  assert.throws(() => publishedPage(template, { ...empty, googleSiteVerification: '"><script>' }));
});
