/**
 * 17개 시/도 정적 데이터 (PRD 6.1).
 *
 * apiName이 label과 따로 있는 이유: 에어코리아 `sidoName` 파라미터는 정식 명칭이
 * 아니라 축약형("경기", "충북")만 받는다. "경기도"로 보내면 빈 배열이 돌아온다.
 */

export type Sido = {
  /** 내부 식별 코드. API 라우트 경로(`/api/air-quality/[sido]`)로도 쓰인다 */
  code: SidoCode;
  /** 화면에 노출할 짧은 이름 */
  label: string;
  /** 에어코리아 `sidoName` 파라미터로 보낼 값 */
  apiName: string;
};

export type SidoCode =
  | "seoul"
  | "busan"
  | "daegu"
  | "incheon"
  | "gwangju"
  | "daejeon"
  | "ulsan"
  | "sejong"
  | "gyeonggi"
  | "gangwon"
  | "chungbuk"
  | "chungnam"
  | "jeonbuk"
  | "jeonnam"
  | "gyeongbuk"
  | "gyeongnam"
  | "jeju";

/** 칩 목록과 지도 렌더 순서의 단일 출처. 수도권 → 광역시 → 도 순으로 둔다 */
export const SIDO_LIST: readonly Sido[] = [
  { code: "seoul", label: "서울", apiName: "서울" },
  { code: "incheon", label: "인천", apiName: "인천" },
  { code: "gyeonggi", label: "경기", apiName: "경기" },
  { code: "busan", label: "부산", apiName: "부산" },
  { code: "daegu", label: "대구", apiName: "대구" },
  { code: "gwangju", label: "광주", apiName: "광주" },
  { code: "daejeon", label: "대전", apiName: "대전" },
  { code: "ulsan", label: "울산", apiName: "울산" },
  { code: "sejong", label: "세종", apiName: "세종" },
  { code: "gangwon", label: "강원", apiName: "강원" },
  { code: "chungbuk", label: "충북", apiName: "충북" },
  { code: "chungnam", label: "충남", apiName: "충남" },
  { code: "jeonbuk", label: "전북", apiName: "전북" },
  { code: "jeonnam", label: "전남", apiName: "전남" },
  { code: "gyeongbuk", label: "경북", apiName: "경북" },
  { code: "gyeongnam", label: "경남", apiName: "경남" },
  { code: "jeju", label: "제주", apiName: "제주" },
] as const;

const SIDO_BY_CODE = new Map(SIDO_LIST.map((sido) => [sido.code, sido]));

/**
 * 라우트 파라미터처럼 신뢰할 수 없는 문자열을 시/도로 해석한다.
 * 여기서 걸러야 임의 값이 외부 API로 그대로 흘러가는 것을 막을 수 있다.
 */
export function findSido(code: string): Sido | undefined {
  return SIDO_BY_CODE.get(code as SidoCode);
}
