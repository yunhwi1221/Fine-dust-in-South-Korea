"use client";

import { useMemo, useState } from "react";
import {
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  ReferenceLine,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";

import {
  boundariesOf,
  GRADE_COLOR,
  GRADE_LABEL,
  GRADE_ORDER,
  gradeOf,
  POLLUTANT_SHORT,
  rangeLabel,
  UNIT,
  type Pollutant,
} from "@/lib/grade";
import type { Station } from "@/lib/types";

/**
 * 측정소별 농도 비교 막대그래프 (PRD 4.3).
 *
 * 대표값(평균)은 상단 요약 카드가 맡고, 여기서는 개별 측정소를 나란히 비교한다.
 *
 * 막대 색을 값에 따라 바꾸는 건 보통 "길이를 색으로 중복 인코딩"하는 안티패턴이지만,
 * 여기서 색이 나타내는 건 값 자체가 아니라 환경부 4단계 등급이라는 이산적 상태다.
 * 사용자가 알고 싶은 건 "몇 ㎍/㎥인가"보다 "우리 동네가 나쁨인가"이므로
 * 등급 색이 실제 정보를 더한다. 다만 색만으로 전달하지 않도록
 * 기준선·범례·툴팁·표 보기를 함께 붙였다.
 */

/** 기본 노출 개수 (PRD 10장: 경기처럼 측정소가 많은 시/도 대응) */
const TOP_N = 10;

/** 막대 하나가 이 폭 밑으로 내려가면 측정소명이 읽히지 않는다 → 가로 스크롤 전환 */
const MIN_SLOT_WIDTH = 46;

const AXIS_TEXT = "#8fa0bd";
const GRID = "#1e2942";

type Row = { name: string; value: number };

export function StationChart({
  stations,
  pollutant,
}: {
  stations: Station[];
  pollutant: Pollutant;
}) {
  const [showAll, setShowAll] = useState(false);
  const [showTable, setShowTable] = useState(false);

  // 결측 측정소를 0으로 그리면 "깨끗한 동네"로 오독되므로 아예 제외한다
  const rows = useMemo<Row[]>(
    () =>
      stations
        .map((s) => ({ name: s.name, value: s[pollutant] }))
        .filter((r): r is Row => r.value !== null)
        .sort((a, b) => b.value - a.value),
    [stations, pollutant],
  );

  if (rows.length === 0) {
    return (
      <p className="rounded-lg bg-(--color-ink-700) px-4 py-6 text-center text-sm text-(--color-fg-subtle)">
        {POLLUTANT_SHORT[pollutant]}를 측정한 측정소가 없습니다.
      </p>
    );
  }

  const hidden = Math.max(0, rows.length - TOP_N);
  const visible = showAll ? rows : rows.slice(0, TOP_N);

  const boundaries = boundariesOf(pollutant);
  const maxValue = visible[0].value;
  // 기준선이 차트 밖으로 밀려나지 않도록 첫 경계값까지는 항상 보이게 잡는다
  const yMax = Math.max(maxValue, boundaries[0].value) * 1.15;
  const chartMinWidth = visible.length * MIN_SLOT_WIDTH;

  return (
    <section aria-label={`측정소별 ${POLLUTANT_SHORT[pollutant]} 비교`}>
      <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
        <h3 className="text-sm font-medium text-(--color-fg-muted)">
          측정소별 {POLLUTANT_SHORT[pollutant]} ({UNIT})
          {!showAll && hidden > 0 && (
            <span className="ml-1.5 font-normal text-(--color-fg-subtle)">
              · 농도 높은 순 {TOP_N}곳
            </span>
          )}
        </h3>
        <div className="flex gap-2">
          {hidden > 0 && (
            <button
              type="button"
              onClick={() => setShowAll((v) => !v)}
              className="rounded-md border border-(--color-ink-600) px-2.5 py-1 text-xs text-(--color-fg-muted) transition-colors hover:border-(--color-fg-subtle) hover:text-(--color-fg)"
            >
              {showAll ? `상위 ${TOP_N}곳만` : `전체 ${rows.length}곳 보기`}
            </button>
          )}
          <button
            type="button"
            onClick={() => setShowTable((v) => !v)}
            aria-pressed={showTable}
            className="rounded-md border border-(--color-ink-600) px-2.5 py-1 text-xs text-(--color-fg-muted) transition-colors hover:border-(--color-fg-subtle) hover:text-(--color-fg)"
          >
            {showTable ? "차트로 보기" : "표로 보기"}
          </button>
        </div>
      </div>

      {showTable ? (
        <StationTable rows={visible} pollutant={pollutant} />
      ) : (
        // 측정소가 많으면 막대가 눌려 라벨을 못 읽으므로 컨테이너를 가로 스크롤시킨다
        <div className="overflow-x-auto">
          <div style={{ minWidth: chartMinWidth }} className="h-72">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart
                data={visible}
                margin={{ top: 8, right: 12, bottom: 4, left: -12 }}
                barCategoryGap="18%"
              >
                {/* 격자는 실선 hairline으로 뒤로 물린다 */}
                <CartesianGrid stroke={GRID} strokeWidth={1} vertical={false} />
                <XAxis
                  dataKey="name"
                  tick={{ fill: AXIS_TEXT, fontSize: 11 }}
                  tickLine={false}
                  axisLine={{ stroke: GRID }}
                  interval={0}
                  angle={-35}
                  textAnchor="end"
                  height={64}
                />
                <YAxis
                  domain={[0, Math.ceil(yMax / 10) * 10]}
                  tick={{ fill: AXIS_TEXT, fontSize: 11 }}
                  tickLine={false}
                  axisLine={false}
                  width={44}
                />
                <Tooltip
                  cursor={{ fill: "#ffffff10" }}
                  content={<ChartTooltip pollutant={pollutant} />}
                />

                {/* 등급 경계선 — 색만이 아니라 값으로도 심각도를 읽게 한다 (PRD 4.3) */}
                {boundaries.map((b) => (
                  <ReferenceLine
                    key={b.value}
                    y={b.value}
                    stroke={GRADE_COLOR[b.grade]}
                    strokeWidth={1}
                    strokeDasharray="4 4"
                    // 선은 이전 등급의 상한(80)에 긋고 라벨은 다음 등급의 시작(81~)을
                    // 적는다. "나쁨 80"이라고 쓰면 80이 나쁨인 것처럼 읽힌다
                    label={{
                      value: `${GRADE_LABEL[b.grade]} ${b.value + 1}~`,
                      position: "insideTopRight",
                      fill: AXIS_TEXT,
                      fontSize: 10,
                    }}
                  />
                ))}

                {/*
                  막대 사이는 barCategoryGap이 만드는 여백으로 분리한다.
                  테두리를 둘러 분리하면 데이터가 아닌 잉크가 늘어난다.
                */}
                <Bar dataKey="value" maxBarSize={24} radius={[4, 4, 0, 0]}>
                  {visible.map((row) => (
                    <Cell
                      key={row.name}
                      fill={GRADE_COLOR[gradeOf(pollutant, row.value)]}
                    />
                  ))}
                </Bar>
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>
      )}

      <GradeLegend pollutant={pollutant} />
    </section>
  );
}

/** 색 → 등급 → 수치 구간을 한 줄에 묶어 색 단독 해석을 막는다 */
function GradeLegend({ pollutant }: { pollutant: Pollutant }) {
  return (
    <ul className="mt-3 flex flex-wrap gap-x-4 gap-y-1.5">
      {GRADE_ORDER.map((grade) => (
        <li
          key={grade}
          className="flex items-center gap-1.5 text-xs text-(--color-fg-subtle)"
        >
          <span
            aria-hidden
            className="size-2.5 shrink-0 rounded-sm"
            style={{ backgroundColor: GRADE_COLOR[grade] }}
          />
          {GRADE_LABEL[grade]}
          <span className="text-(--color-ink-600)">|</span>
          {rangeLabel(pollutant, grade)}
        </li>
      ))}
    </ul>
  );
}

function ChartTooltip({
  active,
  payload,
  pollutant,
}: {
  active?: boolean;
  payload?: { payload: Row }[];
  pollutant: Pollutant;
}) {
  if (!active || !payload?.length) return null;
  const row = payload[0].payload;
  const grade = gradeOf(pollutant, row.value);

  return (
    <div className="rounded-lg border border-(--color-ink-600) bg-(--color-ink-900) px-3 py-2 text-sm shadow-lg">
      <p className="font-medium">{row.name}</p>
      <p className="mt-0.5 flex items-center gap-1.5 text-(--color-fg-muted)">
        <span
          aria-hidden
          className="size-2 rounded-full"
          style={{ backgroundColor: GRADE_COLOR[grade] }}
        />
        {row.value} {UNIT} · {GRADE_LABEL[grade]}
      </p>
    </div>
  );
}

/** 차트를 읽기 어려운 경우를 위한 동등한 표 (스크린리더에도 이쪽이 유리하다) */
function StationTable({
  rows,
  pollutant,
}: {
  rows: Row[];
  pollutant: Pollutant;
}) {
  return (
    <div className="max-h-72 overflow-y-auto rounded-lg border border-(--color-ink-700)">
      <table className="w-full text-sm">
        <caption className="sr-only">
          측정소별 {POLLUTANT_SHORT[pollutant]} 농도
        </caption>
        <thead className="sticky top-0 bg-(--color-ink-700) text-left text-xs text-(--color-fg-subtle)">
          <tr>
            <th scope="col" className="px-3 py-2 font-medium">
              측정소
            </th>
            <th scope="col" className="px-3 py-2 text-right font-medium">
              {POLLUTANT_SHORT[pollutant]} ({UNIT})
            </th>
            <th scope="col" className="px-3 py-2 text-right font-medium">
              등급
            </th>
          </tr>
        </thead>
        <tbody>
          {rows.map((row) => (
            <tr key={row.name} className="border-t border-(--color-ink-700)">
              <td className="px-3 py-2 text-(--color-fg-muted)">{row.name}</td>
              <td className="px-3 py-2 text-right tabular-nums">{row.value}</td>
              <td className="px-3 py-2 text-right text-(--color-fg-muted)">
                {GRADE_LABEL[gradeOf(pollutant, row.value)]}
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
