/**
 * 에어코리아 응답 파싱·집계 (PRD 6.2).
 * 라우트 핸들러에서만 쓰이지만, 순수 함수라 테스트/재사용이 쉽도록 분리한다.
 */

import { gradeOf, type Pollutant } from "./grade";
import type { Station, Summary } from "./types";

/** 에어코리아 items[] 한 건의 원본 형태 (필요한 필드만) */
export type RawStation = {
  stationName?: string;
  pm10Value?: string;
  pm25Value?: string;
  dataTime?: string;
};

/**
 * 에어코리아는 결측을 숫자가 아닌 문자열로 내려준다.
 * 실제로 관측된 값: "-", "", " ", "통신장애", "점검중".
 * Number("")가 0인 것도 함정이라 정규식으로 먼저 거른다.
 */
export function parseValue(raw: string | undefined): number | null {
  if (typeof raw !== "string") return null;
  const trimmed = raw.trim();
  if (!/^-?\d+(\.\d+)?$/.test(trimmed)) return null;
  const value = Number(trimmed);
  // 음수 농도는 물리적으로 불가능하므로 결측으로 취급한다
  return Number.isFinite(value) && value >= 0 ? value : null;
}

export function toStations(items: RawStation[]): Station[] {
  return items
    .map((item) => ({
      name: (item.stationName ?? "").trim(),
      pm10: parseValue(item.pm10Value),
      pm25: parseValue(item.pm25Value),
      dataTime: (item.dataTime ?? "").trim(),
    }))
    // 측정소명이 없으면 차트 X축 라벨을 만들 수 없다
    .filter((s) => s.name.length > 0)
    // PM10/PM2.5가 둘 다 결측이면 어느 화면에도 쓸 데가 없다
    .filter((s) => s.pm10 !== null || s.pm25 !== null);
}

/**
 * 시/도 대표값 = 해당 시/도 측정소들의 평균 (PRD 4.3).
 * 결측 측정소를 0으로 세면 평균이 실제보다 낮아지므로 분모에서 아예 제외한다.
 */
export function summarize(stations: Station[], pollutant: Pollutant): Summary {
  const values = stations
    .map((s) => s[pollutant])
    .filter((v): v is number => v !== null);

  if (values.length === 0) {
    return { value: null, grade: null, sampleCount: 0 };
  }

  const avg = Math.round(values.reduce((a, b) => a + b, 0) / values.length);
  return { value: avg, grade: gradeOf(pollutant, avg), sampleCount: values.length };
}

/**
 * 측정소마다 dataTime이 1시간씩 어긋나는 경우가 있어 가장 최신값을 대표로 쓴다.
 * 형식이 "YYYY-MM-DD HH:mm"으로 고정이라 문자열 비교로 충분하다.
 */
export function latestDataTime(stations: Station[]): string {
  return stations.reduce((latest, s) => (s.dataTime > latest ? s.dataTime : latest), "");
}
