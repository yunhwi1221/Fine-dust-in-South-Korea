import type { Grade } from "./grade";
import type { SidoCode } from "@/data/sido";

/** 측정소 한 곳의 측정값. 결측은 null로 정규화한다 */
export type Station = {
  name: string;
  pm10: number | null;
  pm25: number | null;
  /** 측정소별로 다를 수 있는 측정 기준시각 */
  dataTime: string;
};

/** 대표값 한 쌍 (PRD 4.3 요약 카드) */
export type Summary = {
  /** 유효 측정값이 하나도 없으면 null */
  value: number | null;
  grade: Grade | null;
  /** 평균 계산에 실제로 쓰인 측정소 수 — "12개 측정소 평균" 표기에 쓴다 */
  sampleCount: number;
};

export type AirQualityResult = {
  sidoCode: SidoCode;
  sidoLabel: string;
  /** 시/도 대표 기준시각 (측정소 중 가장 최신) */
  dataTime: string;
  pm10: Summary;
  pm25: Summary;
  stations: Station[];
  /** 캐시된 응답인지 사용자가 판단할 수 있도록 내려준다 */
  fetchedAt: string;
};

/**
 * 에러 종류. 화면 문구와 재시도 가능 여부를 이걸로 가른다.
 * - config: 서버 환경변수 누락 → 사용자가 재시도해도 소용없음
 * - not_found: 알 수 없는 시/도 코드
 * - timeout / network / upstream: 재시도 가치가 있음
 */
export type AirQualityErrorKind =
  | "config"
  | "not_found"
  | "timeout"
  | "network"
  | "upstream";

export type AirQualityErrorBody = {
  error: { kind: AirQualityErrorKind; message: string };
};
