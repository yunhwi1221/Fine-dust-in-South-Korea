"use client";

import { SIDO_LIST, type SidoCode } from "@/data/sido";
import { KOREA_MAP_REGIONS, MAP_VIEWBOX } from "@/data/koreaMapPaths";

/**
 * 대한민국 17개 시/도 SVG 지도 (PRD 4.1).
 *
 * 지도 라이브러리를 쓰지 않는 이유: 필요한 건 "고정된 17개 영역 클릭"뿐이라
 * scripts/build-map-paths.mjs가 만든 path 문자열만 있으면 충분하다.
 *
 * 선택 상태를 색만으로 표시하지 않고 테두리 굵기도 함께 바꾼다 — 색각 이상이나
 * 흑백 출력에서도 어디가 선택됐는지 알 수 있어야 하기 때문.
 */

/**
 * 도형이 너무 작아 클릭·터치가 어려운 지역.
 * 세종은 viewBox상 지름 30px 남짓이라 모바일에서 손가락으로 맞추기 어렵다.
 * 라벨 자리에 투명 원을 겹쳐 최소 터치 영역을 확보한다.
 */
const SMALL_REGIONS: readonly SidoCode[] = ["sejong"];
const SMALL_REGION_HIT_RADIUS = 26;

export function KoreaMap({
  selected,
  onSelect,
}: {
  selected: SidoCode | null;
  onSelect: (code: SidoCode) => void;
}) {
  const activate = (code: SidoCode) => () => onSelect(code);
  const activateByKey = (code: SidoCode) => (event: React.KeyboardEvent) => {
    /*
     * <path>/<circle>은 폼 컨트롤이 아니라 Enter/Space를 스스로 처리하지 않는다.
     * 칩 목록으로도 같은 조회가 되지만 지도가 메인 인터랙션이므로 키보드로도 되어야 한다.
     */
    if (event.key === "Enter" || event.key === " ") {
      event.preventDefault();
      onSelect(code);
    }
  };

  return (
    <svg
      viewBox={`0 0 ${MAP_VIEWBOX.width} ${MAP_VIEWBOX.height}`}
      className="mx-auto h-auto w-full max-w-[22rem] tablet:max-w-[26rem] desktop:max-w-[30rem]"
      role="group"
      aria-label="대한민국 시도별 대기질 지도"
    >
      {SIDO_LIST.map((sido) => {
        const isSelected = sido.code === selected;
        return (
          <path
            key={sido.code}
            d={KOREA_MAP_REGIONS[sido.code].d}
            role="button"
            tabIndex={0}
            aria-label={sido.label}
            aria-pressed={isSelected}
            onClick={activate(sido.code)}
            onKeyDown={activateByKey(sido.code)}
            // fill을 속성이 아니라 클래스로 주는 이유: 속성 fill은 CSS hover에 밀려
            // 상태별 전환이 어긋난다. 둘 중 하나로 통일해야 한다.
            className={`cursor-pointer transition-[fill,stroke-width] duration-150 focus:outline-none ${
              isSelected
                ? "fill-[#f8fafc] stroke-[#f8fafc]"
                : "fill-[#2c3a58] stroke-[#0b1220] hover:fill-[#42557d]"
            }`}
            strokeWidth={isSelected ? 6 : 2}
            strokeLinejoin="round"
          >
            <title>{sido.label}</title>
          </path>
        );
      })}

      {/* 작은 지역의 보조 터치 영역. 도형 위에 겹쳐야 클릭을 가져간다 */}
      {SIDO_LIST.filter((sido) => SMALL_REGIONS.includes(sido.code)).map((sido) => {
        const { label } = KOREA_MAP_REGIONS[sido.code];
        return (
          <circle
            key={`${sido.code}-hit`}
            cx={label.x}
            cy={label.y}
            r={SMALL_REGION_HIT_RADIUS}
            fill="transparent"
            role="button"
            tabIndex={0}
            aria-label={sido.label}
            aria-pressed={sido.code === selected}
            onClick={activate(sido.code)}
            onKeyDown={activateByKey(sido.code)}
            className="cursor-pointer focus:outline-none"
          >
            <title>{sido.label}</title>
          </circle>
        );
      })}

      {/* 라벨은 도형보다 뒤에 그려야 가려지지 않는다 */}
      {SIDO_LIST.map((sido) => {
        const { label } = KOREA_MAP_REGIONS[sido.code];
        const isSelected = sido.code === selected;
        return (
          <text
            key={`${sido.code}-label`}
            x={label.x}
            y={label.y}
            textAnchor="middle"
            dominantBaseline="middle"
            // 라벨을 눌렀을 때 밑의 지역이 선택되도록 이벤트를 통과시킨다
            className="pointer-events-none select-none"
            fontSize={22}
            fontWeight={isSelected ? 700 : 500}
            fill={isSelected ? "#0b1220" : "#c9d3e4"}
            // 어두운 지도 위 밝은 글씨가 도형 경계와 겹쳐도 읽히도록 얇은 외곽선
            paintOrder="stroke"
            stroke={isSelected ? "none" : "#0b1220"}
            strokeWidth={isSelected ? 0 : 3}
          >
            {sido.label}
          </text>
        );
      })}
    </svg>
  );
}
