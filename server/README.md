# 휴먼톤 AI 서버 (Cloudflare Worker)

## 처음 한 번 준비
1. Node.js LTS 설치: https://nodejs.org
2. 이 폴더(server)에서 터미널을 열고 설치:
   ```
   npm install @anthropic-ai/sdk
   npm install -D wrangler
   ```
3. Claude API 키 만들기: https://platform.claude.com → API Keys

## 내 컴퓨터에서 테스트
1. 이 폴더에 `.dev.vars` 파일을 만들고 한 줄 입력 (이 파일은 절대 공유 금지):
   ```
   ANTHROPIC_API_KEY=sk-ant-...
   ```
2. `npm run dev` → http://localhost:8787 에서 서버가 켜짐
3. `../index.html`을 브라우저로 열고 "AI 변환"으로 변환

## 인터넷에 배포
```
npx wrangler login
npx wrangler secret put ANTHROPIC_API_KEY
npm run deploy
```
배포 후 나온 주소 뒤에 `/api/humanize`를 붙여 `../js/config.js`의 `API_URL`에 넣으세요.
사이트 주소가 정해지면 `wrangler.toml`의 `ALLOWED_ORIGIN`도 그 주소로 바꾸세요.

## 설정 값
- 모델: `claude-opus-5-5`, effort `low` (빠른 응답 위주)
- 입력 최대 5000자
- 안전 필터로 거절되면 다른 모델로 자동 재시도 (server-side fallback)
