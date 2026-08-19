"use client";

import { useState } from "react";

import { SummaryCard } from "./SummaryCard";
import { StationChart } from "./StationChart";
import { EmptyState } from "./states/EmptyState";
import { ErrorState } from "./states/ErrorState";
import { LoadingState } from "./states/LoadingState";
import { POLLUTANTS, POLLUTANT_SHORT, type Pollutant } from "@/lib/grade";
import type { AirQualityState } from "@/lib/useAirQuality";

/**
 * 상세 패널 (PRD 4.3~4.5).
 *
 * 로딩·에러·데이터없음을 모두 이 영역 안에서만 갈아끼운다.
 * 지도는 항상 그대로 유지되어야 하므로(PRD 7장) 상태 분기가 상위로 새지 않게 한다.
 */
export function DetailPanel({
  sidoLabel,
  state,
  onRetry,
  onClose,
}: {
  sidoLabel: string;
  state: AirQualityState;
  onRetry: () => void;
  onClose: () => void;
}) {
  const [pollutant, setPollutant] = useState<Pollutant>("pm10");

  return (
    <section
      aria-label={`${sidoLabel} 대기질 상세`}
      className="rounded-2xl border border-(--color-ink-700) bg-(--color-ink-800) p-4 tablet:p-5"
    >
      <header className="mb-4 flex items-start justify-between gap-3">
        <div>
          <h2 className="text-xl font-bold">{sidoLabel}</h2>
          {(state.status === "success" || state.status === "empty") && (
            <p className="mt-0.5 text-xs text-(--color-fg-subtle)">
              {state.data.dataTime
                ? `${state.data.dataTime} 기준`
                : "측정 기준시각 없음"}
            </p>
          )}
        </div>
        <button
          type="button"
          onClick={onClose}
          className="shrink-0 rounded-lg border border-(--color-ink-600) px-3 py-1.5 text-sm text-(--color-fg-muted) transition-colors hover:border-(--color-fg-subtle) hover:text-(--color-fg)"
        >
          닫기
        </button>
      </header>

      {state.status === "loading" && <LoadingState sidoLabel={sidoLabel} />}

      {state.status === "error" && (
        <ErrorState kind={state.kind} message={state.message} onRetry={onRetry} />
      )}

      {state.status === "empty" && (
        <EmptyState sidoLabel={sidoLabel} onRetry={onRetry} />
      )}

      {state.status === "success" && (
        <div className="space-y-5">
          <div className="grid grid-cols-2 gap-3">
            {POLLUTANTS.map((p) => (
              <SummaryCard key={p} pollutant={p} summary={state.data[p]} />
            ))}
          </div>

          {/* PM10/PM2.5 탭. 같은 차트를 pollutant만 바꿔 재사용한다 (PRD 4.3) */}
          <div role="tablist" aria-label="측정 항목" className="flex gap-1.5">
            {POLLUTANTS.map((p) => {
              const isActive = p === pollutant;
              return (
                <button
                  key={p}
                  type="button"
                  role="tab"
                  aria-selected={isActive}
                  onClick={() => setPollutant(p)}
                  className={`rounded-lg px-3 py-1.5 text-sm transition-colors ${
                    isActive
                      ? "bg-(--color-fg) font-medium text-(--color-ink-900)"
                      : "border border-(--color-ink-600) text-(--color-fg-muted) hover:border-(--color-fg-subtle) hover:text-(--color-fg)"
                  }`}
                >
                  {POLLUTANT_SHORT[p]}
                </button>
              );
            })}
          </div>

          <StationChart stations={state.data.stations} pollutant={pollutant} />
        </div>
      )}
    </section>
  );
}
