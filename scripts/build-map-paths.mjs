/**
 * 대한민국 17개 시/도 SVG path 생성 스크립트 (1회성).
 *
 * PRD 10장 오픈 이슈 "지도 SVG를 직접 그릴지, 공개 SVG를 가져다 쓸지"의 답:
 * 공개 행정구역 TopoJSON을 내려받아 path 문자열로 변환한 뒤 저장소에 커밋한다.
 * 이렇게 하면 런타임에는 지도 라이브러리도, 네트워크 요청도 필요 없다.
 *
 * 실행: npm run build:map
 * 결과: data/koreaMapPaths.ts (생성물도 함께 커밋한다)
 */

import { writeFileSync } from "node:fs";
import { dirname, resolve } from "node:path";
import { fileURLToPath } from "node:url";

import { feature } from "topojson-client";

const SOURCE_URL =
  "https://raw.githubusercontent.com/southkorea/southkorea-maps/master/kostat/2018/json/skorea-provinces-2018-topo-simple.json";

const VIEWBOX_WIDTH = 800;
const VIEWBOX_HEIGHT = 1000;
const PADDING = 12;

/** 법정 시도코드 -> 우리 내부 sidoCode (data/sido.ts와 반드시 일치해야 한다) */
const CODE_TO_SIDO = {
  "11": "seoul",
  "21": "busan",
  "22": "daegu",
  "23": "incheon",
  "24": "gwangju",
  "25": "daejeon",
  "26": "ulsan",
  "29": "sejong",
  "31": "gyeonggi",
  "32": "gangwon",
  "33": "chungbuk",
  "34": "chungnam",
  "35": "jeonbuk",
  "36": "jeonnam",
  "37": "gyeongbuk",
  "38": "gyeongnam",
  "39": "jeju",
  "50": "jeju",
};

/**
 * 라벨 위치 보정 (viewBox 단위).
 * 서울/인천은 경기도 안에 박혀 있어 도형 중심점을 그대로 쓰면 라벨이 겹친다.
 * 광역시 라벨을 바깥으로 밀어내고 지시선을 그리는 대신, 소폭 오프셋으로 해결한다.
 */
const LABEL_OFFSET = {
  seoul: [-6, -10],
  incheon: [-26, 4],
  gyeonggi: [26, 26],
  sejong: [0, -2],
  daejeon: [10, 6],
  gwangju: [-14, 2],
  ulsan: [16, 2],
  busan: [10, 10],
};

/**
 * 화면 좌표 기준 단순화 허용 오차(px).
 * 원본 그대로 쓰면 path 데이터만 340KB라 클라이언트 번들에 얹기 부담스럽다.
 * 800x1000 viewBox에서 0.6px는 눈으로 구분되지 않는 수준이다.
 */
const SIMPLIFY_TOLERANCE = 0.6;

/** Douglas-Peucker. 재귀 대신 스택을 쓰는 이유는 링 하나가 수만 점일 수 있어서다 */
function simplify(points, tolerance) {
  if (points.length <= 4) return points;

  const keep = new Uint8Array(points.length);
  keep[0] = 1;
  keep[points.length - 1] = 1;
  const stack = [[0, points.length - 1]];
  const toleranceSq = tolerance * tolerance;

  while (stack.length > 0) {
    const [first, last] = stack.pop();
    if (last - first < 2) continue;

    const [ax, ay] = points[first];
    const [bx, by] = points[last];
    const dx = bx - ax;
    const dy = by - ay;
    const lenSq = dx * dx + dy * dy;

    let maxDistSq = -1;
    let maxIndex = -1;
    for (let i = first + 1; i < last; i++) {
      const [px, py] = points[i];
      let distSq;
      if (lenSq === 0) {
        distSq = (px - ax) ** 2 + (py - ay) ** 2;
      } else {
        // 선분 위로의 정사영 위치를 [0,1]로 clamp해 끝점 바깥도 올바르게 잰다
        let t = ((px - ax) * dx + (py - ay) * dy) / lenSq;
        t = t < 0 ? 0 : t > 1 ? 1 : t;
        distSq = (px - (ax + t * dx)) ** 2 + (py - (ay + t * dy)) ** 2;
      }
      if (distSq > maxDistSq) {
        maxDistSq = distSq;
        maxIndex = i;
      }
    }

    if (maxDistSq > toleranceSq) {
      keep[maxIndex] = 1;
      stack.push([first, maxIndex], [maxIndex, last]);
    }
  }

  return points.filter((_, i) => keep[i] === 1);
}

/**
 * 웹 메르카토르 투영. x/y 모두 라디안 단위로 맞춰야 한다.
 * x에 경도를 도(degree) 그대로 넣으면 y와 축척이 57배 어긋나 지도가 납작해진다.
 */
function project(lonDeg, latDeg) {
  const lat = (latDeg * Math.PI) / 180;
  return [(lonDeg * Math.PI) / 180, Math.log(Math.tan(Math.PI / 4 + lat / 2))];
}

function ringsOf(geometry) {
  if (geometry.type === "Polygon") return geometry.coordinates;
  if (geometry.type === "MultiPolygon") return geometry.coordinates.flat();
  return [];
}

/** 신발끈 공식. 부호는 버리고 크기만 쓴다 (가장 큰 링 = 본토 판별용) */
function ringArea(points) {
  let sum = 0;
  for (let i = 0, j = points.length - 1; i < points.length; j = i++) {
    sum += points[j][0] * points[i][1] - points[i][0] * points[j][1];
  }
  return Math.abs(sum) / 2;
}

function ringCentroid(points) {
  let cx = 0;
  let cy = 0;
  let signed = 0;
  for (let i = 0, j = points.length - 1; i < points.length; j = i++) {
    const cross = points[j][0] * points[i][1] - points[i][0] * points[j][1];
    signed += cross;
    cx += (points[j][0] + points[i][0]) * cross;
    cy += (points[j][1] + points[i][1]) * cross;
  }
  signed /= 2;
  // 면적이 0에 수렴하는 퇴화 링은 단순 평균으로 떨어뜨린다
  if (Math.abs(signed) < 1e-9) {
    const n = points.length;
    return [
      points.reduce((a, p) => a + p[0], 0) / n,
      points.reduce((a, p) => a + p[1], 0) / n,
    ];
  }
  return [cx / (6 * signed), cy / (6 * signed)];
}

async function main() {
  console.log("[map] 원본 다운로드:", SOURCE_URL);
  const response = await fetch(SOURCE_URL);
  if (!response.ok) {
    throw new Error(`원본 다운로드 실패: ${response.status}`);
  }
  const topology = await response.json();

  const objectKey = Object.keys(topology.objects)[0];
  const collection = feature(topology, topology.objects[objectKey]);
  console.log("[map] 시/도 개수:", collection.features.length);

  // 1) 경위도를 메르카토르 평면 좌표로 옮기고 전체 bbox를 잡는다
  const projected = collection.features.map((f) => {
    const sidoCode = CODE_TO_SIDO[f.properties.code];
    if (!sidoCode) {
      throw new Error(`매핑되지 않은 시도코드: ${f.properties.code} (${f.properties.name})`);
    }
    return {
      sidoCode,
      name: f.properties.name,
      rings: ringsOf(f.geometry).map((ring) =>
        ring.map(([lon, lat]) => project(lon, lat)),
      ),
    };
  });

  let minX = Infinity;
  let maxX = -Infinity;
  let minY = Infinity;
  let maxY = -Infinity;
  for (const f of projected) {
    for (const ring of f.rings) {
      for (const [x, y] of ring) {
        if (x < minX) minX = x;
        if (x > maxX) maxX = x;
        if (y < minY) minY = y;
        if (y > maxY) maxY = y;
      }
    }
  }

  // 2) 가로세로 비율을 유지한 채 viewBox 안에 맞춘다 (한쪽만 맞추면 지도가 찌그러진다)
  const scale = Math.min(
    (VIEWBOX_WIDTH - PADDING * 2) / (maxX - minX),
    (VIEWBOX_HEIGHT - PADDING * 2) / (maxY - minY),
  );
  const offsetX = (VIEWBOX_WIDTH - (maxX - minX) * scale) / 2;
  const offsetY = (VIEWBOX_HEIGHT - (maxY - minY) * scale) / 2;

  // SVG는 y축이 아래로 자라므로 위도를 뒤집는다
  const toScreen = ([x, y]) => [
    (x - minX) * scale + offsetX,
    (maxY - y) * scale + offsetY,
  ];
  const round = (n) => Math.round(n * 10) / 10;

  const regions = projected
    .map((f) => {
      const screenRings = f.rings
        .map((ring) => ring.map(toScreen))
        // 화면에서 점 하나로 뭉개지는 암초 수준의 링은 버린다 (path만 무거워진다)
        .filter((ring) => ring.length >= 3 && ringArea(ring) >= 0.4)
        // 단순화는 투영 후에 한다. 경위도 단계에서 하면 위도별로 오차가 달라진다
        .map((ring) => simplify(ring, SIMPLIFY_TOLERANCE))
        .filter((ring) => ring.length >= 3);

      if (screenRings.length === 0) {
        throw new Error(`${f.name}: 남은 링이 없습니다`);
      }

      const d = screenRings
        .map(
          (ring) =>
            `M${ring
              .map(([x, y]) => `${round(x)} ${round(y)}`)
              .join("L")}Z`,
        )
        .join("");

      // 라벨은 가장 큰 링(본토)의 중심에 둔다. 섬까지 포함한 평균을 쓰면
      // 전남처럼 섬이 많은 지역의 라벨이 바다 위에 놓인다.
      const mainRing = screenRings.reduce((a, b) =>
        ringArea(a) >= ringArea(b) ? a : b,
      );
      const [cx, cy] = ringCentroid(mainRing);
      const [dx, dy] = LABEL_OFFSET[f.sidoCode] ?? [0, 0];

      return {
        sidoCode: f.sidoCode,
        d,
        label: [round(cx + dx), round(cy + dy)],
      };
    })
    .sort((a, b) => a.sidoCode.localeCompare(b.sidoCode));

  const body = regions
    .map(
      (r) =>
        `  ${r.sidoCode}: {\n    d: "${r.d}",\n    label: { x: ${r.label[0]}, y: ${r.label[1]} },\n  },`,
    )
    .join("\n");

  const output = `// 이 파일은 scripts/build-map-paths.mjs가 생성합니다. 직접 수정하지 마세요.
// 원본: ${SOURCE_URL}
// 재생성: npm run build:map

import type { SidoCode } from "./sido";

export const MAP_VIEWBOX = { width: ${VIEWBOX_WIDTH}, height: ${VIEWBOX_HEIGHT} } as const;

export type MapRegion = {
  /** SVG path의 d 속성 */
  d: string;
  /** 지역명 라벨을 놓을 좌표 (viewBox 기준) */
  label: { x: number; y: number };
};

export const KOREA_MAP_REGIONS: Record<SidoCode, MapRegion> = {
${body}
};
`;

  const outPath = resolve(
    dirname(fileURLToPath(import.meta.url)),
    "../data/koreaMapPaths.ts",
  );
  writeFileSync(outPath, output, "utf8");
  console.log(
    `[map] 생성 완료: ${outPath} (${(output.length / 1024).toFixed(1)}KB)`,
  );
}

main().catch((error) => {
  console.error("[map] 실패:", error);
  process.exit(1);
});
