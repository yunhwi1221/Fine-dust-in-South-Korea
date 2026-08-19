/**
 * 미세먼지 등급 판정 (PRD 5장 — 환경부 통합대기환경지수 기준).
 *
 * 서버(라우트 핸들러)와 클라이언트(배지·지도·차트) 양쪽에서 쓰이므로
 * 부수효과 없는 순수 모듈로 둔다.
 */

export type Grade = "good" | "moderate" | "bad" | "veryBad";
export type Pollutant = "pm10" | "pm25";

/**
 * 각 등급의 상한값(이하). 표의 "31~80" 같은 표기는 정수 기준이라
 * 30.5 같은 소수 평균값이 어느 등급에도 속하지 않는 일이 없도록 "이하"로 해석한다.
 */
const THRESHOLDS: Record<
  Pollutant,
  { good: number; moderate: number; bad: number }
> = {
  pm10: { good: 30, moderate: 80, bad: 150 },
  pm25: { good: 15, moderate: 35, bad: 75 },
};

export const GRADE_ORDER: readonly Grade[] = [
  "good",
  "moderate",
  "bad",
  "veryBad",
] as const;

export function gradeOf(pollutant: Pollutant, value: number): Grade {
  const t = THRESHOLDS[pollutant];
  if (value <= t.good) return "good";
  if (value <= t.moderate) return "moderate";
  if (value <= t.bad) return "bad";
  return "veryBad";
}

/** 차트 기준선(ReferenceLine)에 쓸 등급 경계값 (PRD 4.3) */
export function boundariesOf(pollutant: Pollutant) {
  const t = THRESHOLDS[pollutant];
  return [
    { value: t.moderate, grade: "bad" as Grade },
    { value: t.bad, grade: "veryBad" as Grade },
  ];
}

/** 범례에 쓸 수치 구간 문구 ("31~80" 형태) */
export function rangeLabel(pollutant: Pollutant, grade: Grade): string {
  const t = THRESHOLDS[pollutant];
  switch (grade) {
    case "good":
      return `0~${t.good}`;
    case "moderate":
      return `${t.good + 1}~${t.moderate}`;
    case "bad":
      return `${t.moderate + 1}~${t.bad}`;
    case "veryBad":
      return `${t.bad + 1}~`;
  }
}

export const GRADE_LABEL: Record<Grade, string> = {
  good: "좋음",
  moderate: "보통",
  bad: "나쁨",
  veryBad: "매우나쁨",
};

/**
 * 등급 색 (다크 표면 #141c2e 기준, 네 색 모두 대비 3:1 이상 확인).
 *
 * 환경부 관례(파랑-초록-주황-빨강)를 따르는데, 이 조합은 초록↔빨강이
 * 적록색약에서 구분되지 않는다(ΔE 4.1). 그래서 등급은 **색 단독으로는 절대
 * 표시하지 않는다** — 배지에는 항상 텍스트 라벨, 차트에는 수치와 등급 기준선,
 * 지도 선택 상태에는 테두리 굵기를 함께 붙인다.
 *
 * CSS var가 아니라 hex인 이유: SVG fill과 Recharts는 인라인 색 문자열을 요구하며,
 * var(...)를 넘기면 계산되지 않아 검게 렌더된다. globals.css의 --color-grade-*와
 * 값이 같아야 한다.
 */
export const GRADE_COLOR: Record<Grade, string> = {
  good: "#3987e5",
  moderate: "#0ca30c",
  bad: "#ec835a",
  veryBad: "#d03b3b",
};

export const POLLUTANT_LABEL: Record<Pollutant, string> = {
  pm10: "미세먼지",
  pm25: "초미세먼지",
};

export const POLLUTANT_SHORT: Record<Pollutant, string> = {
  pm10: "PM10",
  pm25: "PM2.5",
};

export const POLLUTANTS: readonly Pollutant[] = ["pm10", "pm25"] as const;

export const UNIT = "㎍/㎥";
