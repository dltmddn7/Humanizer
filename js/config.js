/*
 * 사이트 설정
 * API_URL: AI 변환 서버 주소. 비워 두면 규칙 기반 변환만 사용합니다.
 *   - 내 컴퓨터에서 테스트할 때: "http://localhost:8787/api/humanize"
 *   - 배포 후: "https://humantone-api.<내계정>.workers.dev/api/humanize"
 */
window.HUMANTONE_CONFIG = {
  API_URL: "http://localhost:8787/api/humanize",
  MAX_CHARS: 5000
};
