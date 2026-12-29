import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import { publishedPage, sitemap, siteUrl } from '../site.js';

const template = readFileSync(new URL('../src/preview.html', import.meta.url), 'utf8');
const empty = { googleSiteVerification: '', gaMeasurementId: '' };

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
  assert.doesNotMatch(template, /analytics\.js|google-site-verification/);
});

test('검색 소유권 확인은 통계 수집이나 외부 네트워크 허용 없이 가능하다', () => {
  const page = publishedPage(template, empty);
  assert.doesNotMatch(page, /google-site-verification|analytics\.js|googletagmanager/);
  const verified = publishedPage(template, { ...empty, googleSiteVerification: 'abc_12-3' });
  assert.match(verified, /name="google-site-verification" content="abc_12-3"/);
  assert.doesNotMatch(verified, /analytics\.js|googletagmanager|connect-src/);
});

test('GA4를 설정해도 처음에는 로컬 동의 스크립트만 포함한다', () => {
  const page = publishedPage(template, { ...empty, gaMeasurementId: 'G-TEST123456' });
  assert.match(page, /src="\.\/src\/analytics\.js" data-id="G-TEST123456"/);
  assert.match(page, /connect-src [^"]*google-analytics\.com/);
  assert.doesNotMatch(page, /<script[^>]+src="https:|google-site-verification/);
  assert.throws(() => publishedPage(template, { ...empty, gaMeasurementId: 'UA-123' }));
  assert.throws(() => publishedPage(template, { ...empty, googleSiteVerification: '"><script>' }));
});
