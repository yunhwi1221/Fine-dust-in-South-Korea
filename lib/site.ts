export const SITE_NAME = "전국 미세먼지 지도";
export const SITE_DESCRIPTION =
  "대한민국 17개 시/도의 실시간 미세먼지(PM10)·초미세먼지(PM2.5) 농도와 등급을 지도에서 바로 확인하세요. 한국환경공단 에어코리아 대기오염정보 기반.";
/** 배포 도메인이 정해지면 Vercel 환경변수로 덮어쓴다 */
export const SITE_URL =
  process.env.NEXT_PUBLIC_SITE_URL ?? "http://localhost:3000";
