# 전국 미세먼지 지도

대한민국 17개 시/도의 실시간 미세먼지(PM10)·초미세먼지(PM2.5) 농도와 등급을 지도에서 확인하는 서비스.
데이터 출처는 한국환경공단 에어코리아 대기오염정보(공공데이터포털)입니다.

기획 문서: [`air-quality-map-PRD_2.md`](./air-quality-map-PRD_2.md)

## 로컬 실행

```bash
npm install
cp .env.example .env.local   # 아래 안내대로 서비스키를 채운다
npm run dev
```

### 서비스키 발급

1. [공공데이터포털](https://www.data.go.kr)에서 **한국환경공단_에어코리아_대기오염정보** 활용 신청
2. 마이페이지에서 **일반 인증키(Decoding)** 를 복사
3. `.env.local`의 `AIRKOREA_SERVICE_KEY`에 붙여넣기

> **Encoding 키가 아니라 Decoding 키를 넣어야 합니다.**
> 서버가 쿼리스트링을 조립할 때 값을 한 번 인코딩하므로, Encoding 키를 넣으면
> `%2B`가 `%252B`로 이중 인코딩되어 `SERVICE_KEY_IS_NOT_REGISTERED_ERROR`가 발생합니다.

### 키 승인 전에 화면 먼저 보기

공공데이터포털은 활용신청이 게이트웨이에 반영되기까지 시간이 걸려, 키를 넣어도
한동안 `SERVICE_KEY_IS_NOT_REGISTERED_ERROR`(HTTP 403)가 납니다. 그동안은 목업
모드로 화면 전체를 눌러볼 수 있습니다.

```bash
# .env.local
AIRKOREA_USE_MOCK=1
```

키가 반영되면 이 줄을 지우거나 `0`으로 바꾸면 됩니다.

운영(`NODE_ENV=production`)에서는 이 플래그가 켜져 있어도 무시하고 항상 실데이터를
씁니다. 자동 폴백으로 만들지 않은 이유도 같습니다 — 키가 죽었는데 그럴듯한 가짜
수치가 나가면 장애를 눈치채지 못합니다.

## 구조

| 경로 | 역할 |
|---|---|
| `app/api/air-quality/[sido]/route.ts` | 에어코리아 프록시. 키 은닉·캐싱·타임아웃·에러 분류를 여기 한 곳에 모았다 |
| `components/AirQualityExplorer.tsx` | 선택 상태를 소유하는 유일한 컴포넌트. 지도·칩·패널은 props만 받는다 |
| `components/KoreaMap.tsx` | 17개 시/도 SVG 지도 (지도 라이브러리 없음) |
| `components/StationChart.tsx` | 측정소별 비교 막대그래프 (Recharts) |
| `lib/grade.ts` | 등급 판정·색·경계값의 단일 출처 |
| `data/koreaMapPaths.ts` | **생성물** — 아래 스크립트가 만든다 |

### 지도 데이터 재생성

```bash
npm run build:map
```

[southkorea-maps](https://github.com/southkorea/southkorea-maps)의 공개 행정구역 TopoJSON을
내려받아 SVG path로 변환합니다. 결과물(`data/koreaMapPaths.ts`)도 커밋되어 있으므로
빌드나 런타임에 네트워크가 필요하지 않고, 경계가 바뀔 때만 다시 실행하면 됩니다.

## 운영 메모

- 공공데이터포털 개발계정은 **일 500건** 한도입니다. 서버 라우트가 10분(`revalidate: 600`),
  클라이언트가 5분 캐시를 걸어 17개 시/도를 종일 조회해도 하루 약 245건에 머뭅니다.
- API가 실패해도 지도는 계속 동작하고 상세 패널만 에러 상태로 바뀝니다.
- 에어코리아는 키 오류·트래픽 초과를 **HTTP 200 + XML 에러 문서**로 내려주는 경우가 있어,
  라우트에서 `resultCode`와 본문 파싱 결과를 함께 확인합니다.

## 배포 (Vercel)

프로젝트 설정 > Environment Variables에 `AIRKOREA_SERVICE_KEY`(Decoding 키)를 추가한 뒤 배포합니다.
공유 카드/‌canonical URL을 위해 `NEXT_PUBLIC_SITE_URL`에 배포 도메인을 넣어두면 좋습니다.
