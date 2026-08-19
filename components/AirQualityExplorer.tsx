"use client";

import { useCallback, useEffect, useRef, useState } from "react";

import { DetailPanel } from "./DetailPanel";
import { KoreaMap } from "./KoreaMap";
import { SidoChips } from "./SidoChips";
import { findSido, type SidoCode } from "@/data/sido";
import { useAirQuality } from "@/lib/useAirQuality";

/**
 * 메인 화면 (PRD 4.1).
 *
 * 선택 상태를 여기 한 곳에서만 들고, 지도·칩·상세 패널은 props만 받는다.
 * 그래서 "지도와 칩 중 무엇을 눌러도 동일하게 동작한다"는 요구가 구조적으로 보장된다.
 */
export function AirQualityExplorer() {
  const [selected, setSelected] = useState<SidoCode | null>(null);
  const { state, retry } = useAirQuality(selected);
  const panelRef = useRef<HTMLDivElement>(null);

  const handleSelect = useCallback((code: SidoCode) => setSelected(code), []);
  const handleClose = useCallback(() => setSelected(null), []);

  /*
   * 모바일에서는 상세 패널이 지도 아래에 있어 선택해도 화면 밖에 머문다.
   * 데스크톱(2단 레이아웃)에서는 이미 보이므로 스크롤하지 않는다.
   */
  useEffect(() => {
    if (!selected) return;
    if (window.matchMedia("(min-width: 1440px)").matches) return;
    panelRef.current?.scrollIntoView({ behavior: "smooth", block: "start" });
  }, [selected]);

  const sido = selected ? findSido(selected) : undefined;

  return (
    <div className="grid gap-6 desktop:grid-cols-[minmax(0,1fr)_minmax(0,26rem)] desktop:items-start desktop:gap-8">
      {/*
       * 모바일에서는 칩을 지도보다 먼저 보여준다 (PRD 7장: 지도 축소 시 칩 우선).
       * order 유틸로 뒤집으면 DOM 순서(=탭 순서)와 시각 순서가 어긋나므로
       * 마크업 자체를 칩 → 지도 순으로 두고, 태블릿 이상에서만 순서를 뒤집는다.
       */}
      <div className="flex flex-col gap-5 tablet:flex-col-reverse tablet:gap-6">
        <SidoChips selected={selected} onSelect={handleSelect} />
        <KoreaMap selected={selected} onSelect={handleSelect} />
      </div>

      <div ref={panelRef} className="desktop:sticky desktop:top-6">
        {sido ? (
          <DetailPanel
            sidoLabel={sido.label}
            state={state}
            onRetry={retry}
            onClose={handleClose}
          />
        ) : (
          <p className="rounded-2xl border border-dashed border-(--color-ink-700) px-6 py-10 text-center text-sm text-(--color-fg-subtle)">
            지도에서 지역을 누르거나 위 목록에서 선택하면
            <br />
            실시간 미세먼지 정보를 보여드립니다.
          </p>
        )}
      </div>
    </div>
  );
}
