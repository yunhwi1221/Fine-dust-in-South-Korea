"use client";

import { SIDO_LIST, type SidoCode } from "@/data/sido";

/**
 * 지역명 칩 목록 (PRD 4.1).
 * 지도 클릭이 번거롭거나 화면이 좁을 때 쓰는 보조 검색 수단이라
 * 지도와 완전히 같은 핸들러를 호출한다.
 */
export function SidoChips({
  selected,
  onSelect,
}: {
  selected: SidoCode | null;
  onSelect: (code: SidoCode) => void;
}) {
  return (
    <div>
      <h2 className="mb-2 text-sm font-medium text-(--color-fg-subtle)">
        지역 선택
      </h2>
      <ul className="flex flex-wrap gap-2">
        {SIDO_LIST.map((sido) => {
          const isSelected = sido.code === selected;
          return (
            <li key={sido.code}>
              <button
                type="button"
                onClick={() => onSelect(sido.code)}
                aria-pressed={isSelected}
                className={`rounded-full border px-3 py-1.5 text-sm transition-colors ${
                  isSelected
                    ? "border-(--color-fg) bg-(--color-fg) font-medium text-(--color-ink-900)"
                    : "border-(--color-ink-600) text-(--color-fg-muted) hover:border-(--color-fg-subtle) hover:text-(--color-fg)"
                }`}
              >
                {sido.label}
              </button>
            </li>
          );
        })}
      </ul>
    </div>
  );
}
