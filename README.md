# 내꺼야! · 8초 왕관 쟁탈전

[게임 시작하기](https://universpace2.github.io/draw-game/)

항목 설정에서 이름을 2~8개 입력하고 **뽑기 시작**을 누르세요. 8초 후 왕관을 쓴 동물이 당첨자입니다.

- 추첨은 시작 시 브라우저의 Web Crypto로 진행합니다. 각 항목의 당첨 확률은 같고, 첫 왕관 주인과 경기 연출은 당첨 결과에 영향을 주지 않습니다.
- **음악**과 **효과음**은 처음에 모두 꺼져 있습니다. 음표와 스피커 버튼으로 각각 켜거나 끌 수 있습니다.
- 대기·결과 화면의 행진곡은 경기가 시작되면 8초짜리 추격 음악으로 바뀝니다. 출발 신호, 충돌, 병아리 응원과 당첨 축하는 효과음에 포함됩니다.
- 경기장을 좌우로 드래그하면 시점이 바뀝니다. 왼쪽 응원석에서 졸고 있는 병아리도 눌러 보세요.
- WebGL 2를 사용할 수 없는 환경에서는 실제 추첨 대신 예시 영상이 표시됩니다.

## 로컬 개발

Node.js와 Bun이 필요합니다.

```sh
npm ci
npm test
npm run build
```

`src/`를 수정한 후 다시 빌드하세요. `preview.html`은 영상까지 내장한 오프라인용 단일 파일입니다.

## 배포

GitHub Pages는 `main` 브랜치의 루트에서 서비스됩니다. 빌드로 생성한 `index.html`과 `sitemap.xml`을 소스와 함께 커밋하고 푸시하세요. 웹 버전은 `preview.png`와 `preview.mp4`를 상대 경로로 참조합니다.

## 구글 검색과 방문 통계 설정

두 설정은 서로 독립적입니다. `site.config.json`에는 아래의 공개 값만 넣고 비밀번호나 API 키는 넣지 마세요. 값을 바꾼 뒤에는 `npm run build`와 `npm test`를 실행하고 다시 배포하세요.

1. **검색 노출·클릭**: [Search Console](https://search.google.com/search-console/welcome)에서 **URL 접두사**로 `https://universpace2.github.io/draw-game/`을 추가합니다. [HTML 태그 확인 방법](https://support.google.com/webmasters/answer/9008080?hl=ko)에서 받은 메타 태그의 `content` 값만 `googleSiteVerification`에 넣습니다. 배포 후 소유권을 확인하고 [사이트맵](https://universpace2.github.io/draw-game/sitemap.xml)을 제출합니다. **URL 검사 → 색인 생성 요청**으로 게임 주소를 제출하세요. 소유권 확인 후에도 인증 값은 유지합니다.
2. **방문자 수·유입 경로**: [Google Analytics](https://analytics.google.com/)에서 [GA4 속성과 웹 데이터 스트림](https://support.google.com/analytics/answer/9304153?hl=ko)을 만듭니다. 방문 통계에 불필요한 양식 상호작용 등이 자동 수집되지 않도록 **향상된 측정**을 끄세요. 웹 스트림의 `G-`로 시작하는 측정 ID를 `gaMeasurementId`에 넣습니다. 배포 후 게임에서 방문 통계를 허용하고 **보고서 → 실시간**에서 확인하세요.

측정 ID가 비어 있으면 통계 스크립트가 포함되지 않습니다. 설정한 경우에도 공개 게임에서 방문자가 허용한 후에만 Google 태그를 불러옵니다. 선택은 브라우저에 저장되며 페이지 아래에서 바꿀 수 있습니다. 통계에는 동의한 방문만 반영되며, 게임은 입력 항목이나 당첨 결과를 통계 이벤트로 보내지 않습니다.
