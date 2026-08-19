import { GradeBadge } from "./GradeBadge";
import {
  POLLUTANT_LABEL,
  POLLUTANT_SHORT,
  UNIT,
  type Pollutant,
} from "@/lib/grade";
import type { Summary } from "@/lib/types";

/**
 * 시/도 대표값 카드 (PRD 4.3).
 * 평균이라는 사실과 표본 수를 함께 적는다 — 측정소가 1곳뿐인 시/도도 있어서
 * "평균"이라는 말만 있으면 신뢰도를 오해할 수 있다.
 */
export function SummaryCard({
  pollutant,
  summary,
}: {
  pollutant: Pollutant;
  summary: Summary;
}) {
  return (
    <div className="rounded-xl border border-(--color-ink-700) bg-(--color-ink-800) p-4">
      <p className="text-sm text-(--color-fg-subtle)">
        {POLLUTANT_LABEL[pollutant]}
        <span className="ml-1 text-xs">{POLLUTANT_SHORT[pollutant]}</span>
      </p>

      {summary.value === null || summary.grade === null ? (
        <p className="mt-3 text-sm text-(--color-fg-subtle)">측정값 없음</p>
      ) : (
        <>
          <p className="mt-2 flex items-baseline gap-1.5">
            <span className="text-3xl font-bold tabular-nums">
              {summary.value}
            </span>
            <span className="text-sm text-(--color-fg-subtle)">{UNIT}</span>
          </p>
          <div className="mt-2 flex flex-wrap items-center gap-2">
            <GradeBadge grade={summary.grade} size="sm" />
            <span className="text-xs text-(--color-fg-subtle)">
              측정소 {summary.sampleCount}곳 평균
            </span>
          </div>
        </>
      )}
    </div>
  );
}
