import type { Sido } from "@/data/sido";
import type { RawStation } from "./airQuality";

/**
 * 개발용 목업 데이터.
 *
 * 공공데이터포털은 활용신청이 게이트웨이에 반영되기까지 시간이 걸려서, 키를 넣어도
 * 한동안 SERVICE_KEY_IS_NOT_REGISTERED_ERROR가 난다. 그동안 UI 전체(요약 카드,
 * 탭, 차트, 상위 N개/전체 보기, 결측 처리)를 실제로 눌러보며 만들 수 있도록 둔다.
 *
 * **운영에서는 절대 켜지지 않는다** — route.ts가 NODE_ENV까지 함께 확인한다.
 * 자동 폴백으로 만들지 않은 이유: 키가 죽었는데 그럴듯한 가짜 수치가 나가면
 * 장애를 눈치채지 못한다.
 */

/** 시/도별 실제 측정소명. 에어코리아 응답 형태를 최대한 닮게 둔다 */
const STATIONS: Record<string, string[]> = {
  seoul: [
    "강남구", "강동구", "강북구", "강서구", "관악구", "광진구", "구로구",
    "금천구", "노원구", "도봉구", "동대문구", "동작구", "마포구", "서대문구",
    "서초구", "성동구", "성북구", "송파구", "양천구", "영등포구", "용산구",
    "은평구", "종로구", "중구", "중랑구",
  ],
  // 측정소가 많은 시/도. "상위 10곳 + 전체 보기" 동선을 확인하는 용도
  gyeonggi: [
    "수원시", "성남시", "고양시", "용인시", "부천시", "안산시", "안양시",
    "남양주시", "화성시", "평택시", "의정부시", "시흥시", "파주시", "광명시",
    "김포시", "군포시", "광주시", "이천시", "양주시", "오산시", "구리시",
    "안성시", "포천시", "의왕시", "하남시", "여주시", "동두천시", "과천시",
  ],
  incheon: ["중구", "동구", "미추홀구", "연수구", "남동구", "부평구", "계양구", "서구"],
  busan: ["중구", "서구", "동구", "영도구", "부산진구", "동래구", "남구", "해운대구", "사하구"],
  daegu: ["중구", "동구", "서구", "남구", "북구", "수성구", "달서구"],
  gwangju: ["동구", "서구", "남구", "북구", "광산구"],
  daejeon: ["동구", "중구", "서구", "유성구", "대덕구"],
  ulsan: ["중구", "남구", "동구", "북구", "울주군"],
  // 측정소가 한 곳뿐인 시/도도 있다 — "측정소 1곳 평균" 표기를 확인하는 용도
  sejong: ["세종시"],
  gangwon: ["춘천시", "원주시", "강릉시", "동해시", "속초시", "삼척시"],
  chungbuk: ["청주시", "충주시", "제천시", "음성군", "진천군"],
  chungnam: ["천안시", "공주시", "보령시", "아산시", "서산시", "당진시"],
  jeonbuk: ["전주시", "군산시", "익산시", "정읍시", "남원시"],
  jeonnam: ["목포시", "여수시", "순천시", "나주시", "광양시", "무안군"],
  gyeongbuk: ["포항시", "경주시", "김천시", "안동시", "구미시", "영주시"],
  gyeongnam: ["창원시", "진주시", "통영시", "사천시", "김해시", "거제시", "양산시"],
  jeju: ["제주시", "서귀포시"],
};

const FALLBACK_STATIONS = ["1측정소", "2측정소", "3측정소"];

/**
 * 문자열 해시 기반 의사난수.
 * Math.random을 쓰면 새로고침마다 값이 튀어 차트를 눈으로 비교하기 어렵다.
 * 시각까지 섞어 한 시간 동안은 같은 값이 나오게 한다.
 */
function seeded(seed: string): number {
  let h = 2166136261;
  for (let i = 0; i < seed.length; i++) {
    h ^= seed.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return ((h >>> 0) % 10000) / 10000;
}

/** "YYYY-MM-DD HH:00" — 에어코리아 dataTime 형식 */
function currentDataTime(now: Date): string {
  const p = (n: number) => String(n).padStart(2, "0");
  return `${now.getFullYear()}-${p(now.getMonth() + 1)}-${p(now.getDate())} ${p(now.getHours())}:00`;
}

export function mockItems(sido: Sido, now = new Date()): RawStation[] {
  const dataTime = currentDataTime(now);
  const names = STATIONS[sido.code] ?? FALLBACK_STATIONS;
  /*
   * 시/도마다 기준 농도를 달리해 지역별로 등급이 갈리게 한다.
   * 범위를 실제 평년보다 넓게 잡은 이유: 네 등급(좋음~매우나쁨)이 모두 화면에
   * 나와야 색·기준선·범례를 실제로 확인할 수 있어서다. 실데이터로 바꾸면
   * 자연히 좁아진다.
   */
  const base = 14 + seeded(`${sido.code}${dataTime}`) * 130;

  return names.map((name, index) => {
    const r = seeded(`${sido.code}:${name}:${dataTime}`);
    const pm10 = Math.round(base * (0.5 + r * 1.3));
    const pm25 = Math.round(pm10 * (0.4 + seeded(`${name}25${dataTime}`) * 0.3));

    // 실제 응답에도 점검 중인 측정소가 섞여 나오므로 결측을 재현한다
    const isOffline = index > 0 && index % 7 === 0;

    return {
      stationName: name,
      pm10Value: isOffline ? "-" : String(pm10),
      pm25Value: isOffline ? "-" : String(pm25),
      dataTime,
    };
  });
}
